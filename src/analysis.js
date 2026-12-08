// Learning analysis (the 학습 분석 screen): question history + AI analysis of strengths / weaknesses.
import { aiConfig, generateText } from './api.js'
import { ANALYSIS_SYSTEM, buildAnalysisPrompt } from './prompts.js'
import { addAnalysis, getLatestAnalysis, getQuestions, storeErrorMessage } from './store.js'
import { onAiReadyChange, reportAiError, reportAiSuccess } from './ai-status.js'
import { renderMarkdown } from './markdown.js'
import { chips, el, errorBlock, formatDateTime, loadingBlock } from './dom.js'

export function setupAnalysis() {
  const els = {
    count: document.querySelector('#an-count'),
    last: document.querySelector('#an-last'),
    concepts: document.querySelector('#an-concepts'),
    submit: document.querySelector('#an-submit'),
    note: document.querySelector('#an-note'),
    result: document.querySelector('#an-result'),
    historyList: document.querySelector('#history-list'),
    historyCount: document.querySelector('#history-count'),
    historyEmpty: document.querySelector('#history-empty'),
  }
  let questions = []
  let latest = null
  let busy = false
  let aiReady = false

  function update() {
    els.submit.disabled = busy || !aiReady || questions.length === 0
    els.submit.textContent = busy ? '분석 중…' : '학습 분석 받기'
    const newCount = latest ? questions.length - latest.questionCount : 0
    els.note.textContent = !aiReady
      ? 'AI 키가 확인되면 학습 분석을 받을 수 있어요.'
      : questions.length === 0
        ? "아직 질문 기록이 없어요. 화면 왼쪽의 '오류 도우미'에서 먼저 질문해 보세요."
        : newCount > 0
          ? `마지막 분석 이후 새 질문이 ${newCount}개 추가되었어요. 다시 분석해 보세요.`
          : ''
  }

  // ---------- stats ----------

  function renderStats() {
    els.count.textContent = String(questions.length)
    els.last.textContent = questions[0] ? formatDateTime(questions[0].createdAt) : '–'

    const freq = new Map()
    for (const q of questions) for (const c of q.concepts ?? []) freq.set(c, (freq.get(c) ?? 0) + 1)
    const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
    els.concepts.replaceChildren(
      ...(top.length
        ? top.map(([name, n]) => el('span', 'chip', `${name} · ${n}회`))
        : [el('span', 'chips__empty', '–')]),
    )
  }

  // ---------- history ----------

  function historyItem(q) {
    const firstLine = (q.errorMessage || '').split('\n').find((line) => line.trim()) || '오류 메시지 없이 질문'
    const summary = el(
      'summary',
      'history__summary',
      '',
      el('span', 'history__date', formatDateTime(q.createdAt)),
      el('span', 'history__title', firstLine),
      q.concepts?.length ? chips(q.concepts) : null,
    )
    const hint = el('div', 'markdown')
    renderMarkdown(hint, q.hint)
    const body = el(
      'div',
      'history__body',
      '',
      el('h4', '', '내가 보낸 코드'),
      el('pre', 'code-block', q.code),
      q.errorMessage ? el('h4', '', '오류 메시지') : null,
      q.errorMessage ? el('pre', 'code-block code-block--error', q.errorMessage) : null,
      q.question ? el('h4', '', '궁금한 점') : null,
      q.question ? el('p', '', q.question) : null,
      el('h4', '', '길라잡이의 힌트'),
      hint,
    )
    const details = el('details', 'history__item', '', summary, body)
    return el('li', '', '', details)
  }

  function renderHistory() {
    els.historyList.replaceChildren(...questions.map(historyItem))
    els.historyEmpty.hidden = questions.length > 0
    els.historyCount.textContent = questions.length ? `${questions.length}개` : ''
  }

  // ---------- analysis ----------

  function renderAnalysis(record) {
    const body = el('div', 'markdown')
    renderMarkdown(body, record.result)
    els.result.replaceChildren(
      el('p', 'card__meta analysis-meta', `${formatDateTime(record.createdAt)} · 질문 ${record.questionCount}개를 바탕으로 분석했어요.`),
      body,
    )
  }

  els.submit.addEventListener('click', async () => {
    if (busy || els.submit.disabled) return
    busy = true
    update()
    els.result.replaceChildren(loadingBlock('질문 기록을 살펴보며 학습을 분석하고 있어요…'))
    try {
      const userPrompt = buildAnalysisPrompt(questions)
      const result = await generateText({ system: ANALYSIS_SYSTEM, user: userPrompt })
      reportAiSuccess()
      const data = {
        result,
        questionCount: questions.length,
        provider: aiConfig.providerId,
        model: aiConfig.model,
        messages: [
          { role: 'user', content: userPrompt },
          { role: 'assistant', content: result },
        ],
      }
      try {
        // Firestore: name, email + 학습 분석 content
        latest = await addAnalysis(data)
        renderAnalysis(latest)
      } catch (saveError) {
        console.error(saveError)
        latest = { ...data, createdAt: new Date().toISOString() }
        renderAnalysis(latest)
        els.result.append(errorBlock({ label: '저장 실패', message: storeErrorMessage(saveError) }))
      }
    } catch (error) {
      console.error(error)
      reportAiError(error)
      els.result.replaceChildren(errorBlock(error))
    } finally {
      busy = false
      update()
    }
  })

  async function refresh() {
    try {
      questions = await getQuestions()
    } catch (error) {
      console.error(error)
      els.historyEmpty.textContent = `질문 기록을 불러오지 못했어요. ${storeErrorMessage(error)}`
    }
    renderStats()
    renderHistory()
    update()
  }

  async function init() {
    try {
      latest = await getLatestAnalysis()
      if (latest) renderAnalysis(latest)
    } catch (error) {
      console.error(error)
    }
    await refresh()
  }

  onAiReadyChange((ready) => {
    aiReady = ready
    update()
  })
  init()

  return { refresh }
}
