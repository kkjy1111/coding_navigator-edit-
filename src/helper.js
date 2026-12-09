// Two tools of the student page that are not steps:
//
// - 오류 도우미 and Colab 작성: tabs on the left edge. Each shows its screen on top of whatever
//   step is open, as a drawer on the left: error feedback (#panel-feedback, src/feedback.js) and
//   the new Colab file card (#colab-drawer, src/colab-step.js).
//   The rest of the page stays usable, e.g. to copy code from a practice answer.
// - 학습 분석: a button in the header, next to 메인 화면. It swaps the steps for the
//   learning analysis screen (#panel-analysis, src/analysis.js) and back.

// Drawers opened from the tabs on the left edge (#side-tabs). One is open at a time;
// the tabs move to the right edge of the open drawer.
const DRAWERS = [
  { key: 'feedback', tab: '#helper-tab', label: '#helper-tab-label', drawer: '#panel-feedback', close: '#helper-close', focus: '#fb-code', name: '오류 도우미' },
  { key: 'colab', tab: '#colab-tab', label: '#colab-tab-label', drawer: '#colab-drawer', close: '#colab-close', focus: '#cb-who', name: 'Colab 작성' },
]

export function setupErrorHelper() {
  const tabs = document.querySelector('#side-tabs')
  const drawers = DRAWERS.map((d) => ({
    ...d,
    tab: document.querySelector(d.tab),
    label: document.querySelector(d.label),
    drawer: document.querySelector(d.drawer),
    close: document.querySelector(d.close),
    focus: document.querySelector(d.focus),
  }))

  function show(key) {
    for (const d of drawers) {
      const open = d.key === key
      d.drawer.hidden = !open
      d.tab.setAttribute('aria-expanded', String(open))
      d.label.textContent = open ? '닫기' : d.name
    }
    tabs.dataset.open = key ?? ''
  }

  for (const d of drawers) {
    d.tab.addEventListener('click', () => {
      const opening = d.drawer.hidden
      show(opening ? d.key : null)
      if (opening) d.focus.focus()
    })
    d.close.addEventListener('click', () => {
      show(null)
      d.tab.focus()
    })
    d.drawer.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return
      show(null)
      d.tab.focus()
    })
  }
}

export function setupAnalysisView() {
  const main = document.querySelector('.app-main')
  const button = document.querySelector('#analysis-button')
  const back = document.querySelector('#analysis-back')
  const panel = document.querySelector('#panel-analysis')

  // The step tabs and their panels are hidden by CSS while main has data-view="analysis",
  // so the step that was open is still open when the student comes back.
  function show(on) {
    main.dataset.view = on ? 'analysis' : 'steps'
    panel.hidden = !on
    button.setAttribute('aria-pressed', String(on))
    if (on) window.scrollTo({ top: 0 })
  }

  button.addEventListener('click', () => show(panel.hidden))
  back.addEventListener('click', () => {
    show(false)
    button.focus()
  })
}
