// Two tools of the student page that are not steps:
//
// - 오류 도우미: a tab on the left edge. Pressing it shows the error feedback screen
//   (#panel-feedback, src/feedback.js) on top of whatever step is open, as a drawer on the left.
//   The rest of the page stays usable, e.g. to copy code from a practice answer.
// - 학습 분석: a button in the header, next to 메인 화면. It swaps the steps for the
//   learning analysis screen (#panel-analysis, src/analysis.js) and back.

export function setupErrorHelper() {
  const tab = document.querySelector('#helper-tab')
  const label = document.querySelector('#helper-tab-label')
  const close = document.querySelector('#helper-close')
  const drawer = document.querySelector('#panel-feedback')
  const code = document.querySelector('#fb-code')

  function show(open) {
    drawer.hidden = !open
    tab.setAttribute('aria-expanded', String(open))
    label.textContent = open ? '도우미 닫기' : '오류 도우미'
    if (open) code.focus()
    else tab.focus()
  }

  tab.addEventListener('click', () => show(drawer.hidden))
  close.addEventListener('click', () => show(false))
  drawer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') show(false)
  })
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
