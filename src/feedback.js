// Error feedback (the 오류 도우미 drawer): paste code (+ error message) -> AI hint (never the answer code).
import { aiConfig, generateText } from './api.js'
import { HINT_SYSTEM, buildHintPrompt, extractConcepts } from './prompts.js'
import { DAILY_LIMITS, addQuestion, countQuestionsToday, storeErrorMessage } from './store.js'
import { onAiReadyChange, reportAiError, reportAiSuccess } from './ai-status.js'
import { renderMarkdown } from './markdown.js'
import { el, errorBlock, formatDateTime, loadingBlock } from './dom.js'

const MAX_CODE = 1000 // also enforced by firestore.rules
const DAILY_QUESTION_LIMIT = DAILY_LIMITS.questions

export function setupFeedback({ onQuestionAdded } = {}) {
  const els = {
    form: document.querySelector('#feedback-form'),
    code: document.querySelector('#fb-code'),
    lines: document.querySelector('#fb-code-lines'),
    error: document.querySelector('#fb-error'),
    question: document.querySelector('#fb-question'),
    count: document.querySelector('#fb-code-count'),
    submit: document.querySelector('#fb-submit'),
    clear: document.querySelector('#fb-clear'),
    note: document.querySelector('#fb-note'),
    result: document.querySelector('#fb-result'),
    quota: document.querySelector('#fb-quota'),
  }
  const emptyState = els.result.firstElementChild.cloneNode(true)
  let busy = false
  let aiReady = false
  let usedToday = 0

  const remaining = () => Math.max(0, DAILY_QUESTION_LIMIT - usedToday)

  // ---------- line numbers ----------

  function renderLineNumbers() {
    const count = els.code.value.split('\n').length
    els.lines.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n')
    els.lines.scrollTop = els.code.scrollTop
  }

  els.code.addEventListener('scroll', () => {
    els.lines.scrollTop = els.code.scrollTop
  })

  // ---------- daily limit ----------

  async function refreshQuota() {
    try {
      usedToday = await countQuestionsToday()
      els.quota.textContent = `오늘 남은 질문 ${remaining()} / ${DAILY_QUESTION_LIMIT}회`
    } catch (error) {
      console.error(error)
      els.quota.textContent = '남은 질문 횟수를 확인하지 못했어요'
    }
    els.quota.dataset.empty = String(remaining() === 0)
    update()
  }

  // ---------- state ----------

  function update() {
    const hasCode = els.code.value.trim().length > 0
    const limitReached = remaining() === 0
    els.count.textContent = `${els.code.value.length} / ${MAX_CODE}자`
    els.submit.disabled = busy || !aiReady || !hasCode || limitReached
    els.submit.textContent = busy ? '힌트 찾는 중…' : '힌트 받기'
    for (const input of [els.code, els.error, els.question, els.clear]) input.disabled = busy
    els.note.textContent = limitReached
      ? `오늘 질문 ${DAILY_QUESTION_LIMIT}번을 모두 사용했어요. 내일 다시 질문할 수 있어요. 지금까지 받은 힌트를 다시 살펴보세요!`
      : !aiReady
        ? 'AI 키가 확인되면 힌트 받기 버튼이 활성화됩니다.'
        : !hasCode
          ? '오류가 난 코드를 붙여넣으면 힌트를 받을 수 있어요.'
          : ''
  }

  function showResult(...nodes) {
    els.result.replaceChildren(...nodes)
  }

  function showHint(hint, createdAt, saveError = '') {
    const body = el('div', 'markdown')
    renderMarkdown(body, hint)
    showResult(
      el('header', 'result-card__head', '', el('strong', '', '💡 길라잡이의 힌트'), el('span', 'card__meta', formatDateTime(createdAt))),
      body,
      saveError
        ? el('p', 'result-card__foot result-card__foot--warn', `⚠ ${saveError}`)
        : el('p', 'result-card__foot', "이 질문과 힌트는 '학습 분석'의 질문 기록에 저장되었어요. 힌트를 보고 코드를 고쳐 본 뒤, 또 막히면 다시 물어보세요!"),
    )
  }

  // ---------- actions ----------

  els.form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (busy || els.submit.disabled) return

    busy = true
    update()
    // Re-check right before sending (e.g. another tab, or the date changed).
    await refreshQuota()
    if (remaining() === 0) {
      busy = false
      update()
      return
    }

    const data = {
      code: els.code.value.replace(/\s+$/, ''),
      errorMessage: els.error.value.trim(),
      question: els.question.value.trim(),
    }
    showResult(loadingBlock('길라잡이가 코드를 살펴보고 있어요…'))

    try {
      const userPrompt = buildHintPrompt(data)
      const hint = await generateText({ system: HINT_SYSTEM, user: userPrompt })
      reportAiSuccess()
      try {
        // Firestore: name, email + 오류 피드백 content (input, AI hint, full exchange)
        const record = await addQuestion({
          ...data,
          hint,
          concepts: extractConcepts(hint),
          provider: aiConfig.providerId,
          model: aiConfig.model,
          messages: [
            { role: 'user', content: userPrompt },
            { role: 'assistant', content: hint },
          ],
        })
        await refreshQuota()
        showHint(hint, record.createdAt)
        onQuestionAdded?.(record)
      } catch (saveError) {
        console.error(saveError)
        showHint(hint, new Date().toISOString(), storeErrorMessage(saveError))
      }
    } catch (error) {
      // Failed requests do not count toward the daily limit.
      console.error(error)
      reportAiError(error)
      showResult(errorBlock(error))
    } finally {
      busy = false
      await refreshQuota()
    }
  })

  els.clear.addEventListener('click', () => {
    els.code.value = ''
    els.error.value = ''
    els.question.value = ''
    renderLineNumbers()
    showResult(emptyState.cloneNode(true))
    update()
    els.code.focus()
  })

  els.code.addEventListener('input', renderLineNumbers)
  for (const input of [els.code, els.error, els.question]) input.addEventListener('input', update)
  onAiReadyChange((ready) => {
    aiReady = ready
    update()
  })
  renderLineNumbers()
  refreshQuota()
}
