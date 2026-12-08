// Accessible tab switching shared by student.html and teacherMonitor.html
export function setupTabs(tablist) {
  if (!tablist) return
  const tabs = [...tablist.querySelectorAll('[role="tab"]')]

  function select(tab) {
    for (const t of tabs) {
      const selected = t === tab
      t.setAttribute('aria-selected', String(selected))
      t.tabIndex = selected ? 0 : -1
      const panel = document.getElementById(t.getAttribute('aria-controls'))
      panel.hidden = !selected
      if (selected) panel.dispatchEvent(new Event('tabshow')) // e.g. submit.js redraws the slides
    }
    tab.focus()
  }

  tablist.addEventListener('click', (event) => {
    const tab = event.target.closest('[role="tab"]')
    if (tab) select(tab)
  })

  // Arrow keys / Home / End move between tabs
  tablist.addEventListener('keydown', (event) => {
    const i = tabs.indexOf(document.activeElement)
    if (i === -1) return
    const next = {
      ArrowRight: tabs[(i + 1) % tabs.length],
      ArrowLeft: tabs[(i - 1 + tabs.length) % tabs.length],
      Home: tabs[0],
      End: tabs[tabs.length - 1],
    }[event.key]
    if (next) {
      event.preventDefault()
      select(next)
    }
  })
}
