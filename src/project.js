// 02. Project guide: plan (①~⑧) -> AI step-by-step guide -> self-check list -> submit status to teacher.
import { ApiError, aiConfig, generateText } from './api.js'
import { MIN_PROJECT_STEPS, PROJECT_RETRY_NOTE, PROJECT_SYSTEM, buildProjectPrompt, parseProjectGuide } from './prompts.js'
import { PLAN_FIELDS } from './plan-fields.js'
import {
  DAILY_LIMITS,
  LimitError,
  countGuidesToday,
  getProjectDraft,
  publishProjectPlan,
  saveProjectDraft,
  storeErrorMessage,
  submitProjectStatus,
} from './store.js'
import { onAiReadyChange, reportAiError, reportAiSuccess } from './ai-status.js'
import { renderMarkdown } from './markdown.js'
import { el, errorBlock, formatDateTime, loadingBlock } from './dom.js'
import { showToast } from './toast.js'
import { setupColabStep } from './colab-step.js'

export async function setupProject() {
  const els = {
    form: document.querySelector('#project-form'),
    inputs: Object.fromEntries(PLAN_FIELDS.map((f) => [f.key, document.querySelector(`#pj-${f.key}`)])),
    submit: document.querySelector('#pj-submit'),
    submitLabel: document.querySelector('#pj-submit-label'),
    note: document.querySelector('#pj-note'),
    progressText: document.querySelector('#guide-progress-text'),
    modules: document.querySelector('#guide-modules'),
    moduleList: document.querySelector('#guide-module-list'),
    steps: document.querySelector('#guide-steps'),
    empty: document.querySelector('#guide-empty'),
    footer: document.querySelector('#guide-footer'),
    submitted: document.querySelector('#guide-submitted'),
    statusSubmit: document.querySelector('#guide-submit'),
    quota: document.querySelector('#pj-quota'),
  }
  const emptyState = [...els.empty.childNodes].map((n) => n.cloneNode(true))

  let draft = await getProjectDraft()
  let busy = false
  let aiReady = false
  let saveTimer
  let guidesToday = 0
  const guidesLeft = () => Math.max(0, DAILY_LIMITS.guides - guidesToday)

  // Daily limit for "코드 가이드라인 만들기" (first one + 2 rewrites). Also enforced by firestore.rules.
  async function refreshGuideQuota() {
    try {
      guidesToday = await countGuidesToday()
      els.quota.textContent = `오늘 남은 횟수 ${guidesLeft()} / ${DAILY_LIMITS.guides}회`
    } catch (error) {
      console.error(error)
      els.quota.textContent = '남은 횟수를 확인하지 못했어요'
    }
    els.quota.dataset.empty = String(guidesLeft() === 0)
    update()
  }

  const saveSoon = () => {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => saveProjectDraft(draft), 300)
  }

  const missingFields = () => PLAN_FIELDS.filter((f) => f.required && !draft.plan[f.key]?.trim())
  const trimmedPlan = () => Object.fromEntries(PLAN_FIELDS.map((f) => [f.key, (draft.plan[f.key] ?? '').trim()]))

  function update() {
    const missing = missingFields()
    const limitReached = guidesLeft() === 0
    els.submit.disabled = busy || !aiReady || missing.length > 0 || limitReached
    els.submitLabel.textContent = busy
      ? '가이드라인 만드는 중…'
      : draft.guide
        ? '코드 가이드라인 다시 만들기'
        : '코드 가이드라인 만들기'
    for (const input of Object.values(els.inputs)) input.disabled = busy
    els.statusSubmit.disabled = busy
    els.note.textContent = limitReached
      ? `오늘 가이드라인 만들기 ${DAILY_LIMITS.guides}번을 모두 사용했어요. 내일 다시 만들 수 있어요.`
      : !aiReady
        ? 'AI 키가 확인되면 가이드라인을 만들 수 있어요.'
        : missing.length
        ? `아직 비어 있는 항목: ${missing.map((f) => f.num || f.label).join(', ')}`
        : ''
  }

  // ---------- guide / self-check ----------

  const doneCount = () => (draft.guide?.steps ?? []).filter((s) => draft.checks[s.id]).length

  function renderProgress() {
    const total = draft.guide?.steps.length ?? 0
    els.progressText.hidden = !total
    els.progressText.textContent = `${doneCount()} / ${total} 단계 완료`
  }

  function renderSubmitted() {
    els.submitted.textContent = draft.submittedAt
      ? `마지막 제출: ${formatDateTime(draft.submittedAt)}`
      : '체크한 진행 상황을 선생님께 알리려면 제출하세요.'
  }

  function renderModules() {
    const modules = draft.guide?.modules ?? []
    els.modules.hidden = !modules.length
    els.moduleList.replaceChildren(
      ...modules.map((m) =>
        el(
          'li',
          'module-item',
          '',
          el('code', 'module-item__code', m.code),
          el('p', 'module-item__text', '', el('strong', '', m.name), document.createTextNode(m.description ? ` · ${m.description}` : '')),
        ),
      ),
    )
  }

  function stepCard(step, index, currentIndex) {
    const done = Boolean(draft.checks[step.id])
    const state = done ? 'done' : index === currentIndex ? 'current' : 'todo'
    const number = index + 1

    const circle = el('button', 'step-card__circle', done ? '' : String(number))
    circle.type = 'button'
    circle.setAttribute('role', 'checkbox')
    circle.setAttribute('aria-checked', String(done))
    circle.setAttribute('aria-label', `${number}단계 완료 표시`)
    circle.dataset.index = String(index)

    const tag =
      state === 'done' ? el('span', 'step-card__tag', '완료') : state === 'current' ? el('span', 'step-card__tag', '지금 여기!') : null

    const desc = el('div', 'markdown step-card__desc')
    renderMarkdown(desc, step.description)

    const think =
      state === 'current' && step.think
        ? el('div', 'think-box', '', el('strong', '', '스스로 생각해 보기'), el('p', '', step.think))
        : null

    const card = el(
      'li',
      'step-card',
      '',
      circle,
      el(
        'div',
        'step-card__body',
        '',
        el('h4', 'step-card__title', '', el('span', 'step-card__name', `${number}단계 · ${step.title}`), tag),
        desc,
        think,
      ),
    )
    card.dataset.state = state
    return card
  }

  function renderSteps(focusIndex) {
    const steps = draft.guide?.steps ?? []
    const currentIndex = steps.findIndex((s) => !draft.checks[s.id])
    els.steps.replaceChildren(...steps.map((s, i) => stepCard(s, i, currentIndex)))
    if (focusIndex !== undefined) els.steps.querySelector(`[data-index="${focusIndex}"]`)?.focus()
  }

  function renderGuide() {
    const guide = draft.guide
    els.empty.hidden = Boolean(guide)
    els.footer.hidden = !guide
    renderModules()
    renderSteps()
    renderProgress()
    renderSubmitted()
  }

  function showGuideMessage(node) {
    els.modules.hidden = true
    els.footer.hidden = true
    els.progressText.hidden = true
    els.steps.replaceChildren()
    els.empty.hidden = false
    els.empty.replaceChildren(node)
  }

  const restoreEmptyState = () => els.empty.replaceChildren(...emptyState.map((n) => n.cloneNode(true)))

  // Clicking a circle toggles that step (event delegation).
  els.steps.addEventListener('click', (event) => {
    const circle = event.target.closest('.step-card__circle')
    if (!circle || busy) return
    const index = Number(circle.dataset.index)
    const step = draft.guide.steps[index]
    if (draft.checks[step.id]) delete draft.checks[step.id]
    else draft.checks[step.id] = true
    saveSoon()
    renderSteps(index)
    renderProgress()
  })

  // ---------- actions ----------

  els.form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (busy || els.submit.disabled) return
    if (
      draft.guide &&
      Object.keys(draft.checks).length &&
      !confirm('가이드라인을 다시 만들면 지금까지 체크한 내용이 초기화됩니다. 계속할까요?')
    ) {
      return
    }

    const previous = draft.guide
    const previousDraft = structuredClone(draft)
    busy = true
    update()
    // Check the daily limit before calling the AI.
    await refreshGuideQuota()
    if (guidesLeft() === 0) {
      busy = false
      update()
      showToast(`오늘 가이드라인 만들기 ${DAILY_LIMITS.guides}번을 모두 사용했어요.`, 5000)
      return
    }
    showGuideMessage(loadingBlock('계획서를 읽고 단계별 안내를 만들고 있어요…'))

    try {
      const plan = trimmedPlan()
      const prompt = buildProjectPrompt(plan)
      const messages = []
      const ask = async (user) => {
        const answer = await generateText({ system: PROJECT_SYSTEM, user })
        messages.push({ role: 'user', content: user }, { role: 'assistant', content: answer })
        return parseProjectGuide(answer)
      }
      let guide = await ask(prompt)
      // Students follow the guide step by step, so ask once more if it came back too short.
      if (!guide || guide.steps.length < MIN_PROJECT_STEPS) guide = await ask(prompt + PROJECT_RETRY_NOTE)
      if (!guide) {
        throw new ApiError('형식 오류', 'AI가 안내를 올바른 형식으로 만들지 못했어요. 다시 시도해 주세요.')
      }
      if (guide.steps.length < MIN_PROJECT_STEPS) {
        throw new ApiError('단계 부족', `안내가 ${MIN_PROJECT_STEPS}단계보다 적게 만들어졌어요. 계획서를 조금 더 자세히 쓰고 다시 시도해 주세요.`)
      }
      reportAiSuccess()
      draft = { ...draft, guide, checks: {}, guideCreatedAt: new Date().toISOString(), submittedAt: null }
      await saveProjectDraft(draft)
      restoreEmptyState()
      renderGuide()
      try {
        // Firestore: name, email + 프로젝트 가이드 content (plan, guide, full exchange)
        await publishProjectPlan({
          plan,
          guide,
          guideCreatedAt: draft.guideCreatedAt,
          provider: aiConfig.providerId,
          model: aiConfig.model,
          messages,
        })
        showToast('가이드라인을 만들었어요. 계획서가 선생님께 제출되었어요.')
      } catch (saveError) {
        console.error(saveError)
        if (saveError instanceof LimitError) {
          // The limit was reached meanwhile (e.g. another tab): keep the previous guide.
          draft = previousDraft
          await saveProjectDraft(draft)
          renderGuide()
          showToast(saveError.message, 6000)
        } else {
          showToast(`가이드라인은 만들었지만 선생님께 제출하지 못했어요. ${storeErrorMessage(saveError)}`, 7000)
        }
      }
    } catch (error) {
      console.error(error)
      if (error instanceof ApiError && !['형식 오류', '단계 부족'].includes(error.label)) reportAiError(error)
      if (previous) {
        restoreEmptyState()
        renderGuide()
        showToast(`${error.label ?? '오류'}: ${error.message}`, 5000)
      } else {
        showGuideMessage(errorBlock(error))
      }
    } finally {
      busy = false
      await refreshGuideQuota()
    }
  })

  els.statusSubmit.addEventListener('click', async () => {
    if (!draft.guide || busy) return
    clearTimeout(saveTimer)
    els.statusSubmit.disabled = true
    try {
      // Firestore: name, email + checked / unchecked steps
      const submission = await submitProjectStatus({ plan: trimmedPlan(), guide: draft.guide, checks: draft.checks })
      draft.submittedAt = submission.submittedAt
      await saveProjectDraft(draft)
      renderSubmitted()
      showToast(`선생님께 제출했어요! (${submission.doneCount} / ${submission.total} 단계 완료)`)
    } catch (error) {
      console.error(error)
      showToast(`제출하지 못했어요. ${storeErrorMessage(error)}`, 7000)
    } finally {
      els.statusSubmit.disabled = busy
    }
  })

  for (const { key } of PLAN_FIELDS) {
    const input = els.inputs[key]
    input.value = draft.plan[key] ?? ''
    input.addEventListener('input', () => {
      draft.plan[key] = input.value
      saveSoon()
      update()
    })
  }

  // "Colab에서 코드 작성하기" card: the file name uses the 프로젝트 이름 typed above.
  setupColabStep({ titleInput: els.inputs.title })

  onAiReadyChange((ready) => {
    aiReady = ready
    update()
  })
  renderGuide()
  refreshGuideQuota()

  // 03 프로젝트 제출 builds the slides from the plan and the checks being edited here.
  return { getDraft: () => draft }
}
