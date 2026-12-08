// Code textarea helpers: line numbers, and Tab / Enter indentation for writing Python.
const INDENT = '    '

function insertText(textarea, text) {
  // execCommand keeps the browser's undo history; setRangeText is the fallback.
  if (document.execCommand('insertText', false, text)) return
  textarea.setRangeText(text, textarea.selectionStart, textarea.selectionEnd, 'end')
  textarea.dispatchEvent(new Event('input', { bubbles: true }))
}

/**
 * @param {HTMLTextAreaElement} textarea
 * @param {HTMLElement} gutter element that shows the line numbers
 */
export function setupCodeEditor(textarea, gutter) {
  function renderLineNumbers() {
    const count = textarea.value.split('\n').length
    gutter.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n')
    gutter.scrollTop = textarea.scrollTop
  }

  textarea.addEventListener('scroll', () => {
    gutter.scrollTop = textarea.scrollTop
  })
  textarea.addEventListener('input', renderLineNumbers)

  textarea.addEventListener('keydown', (event) => {
    // isComposing: Enter is finishing a Korean character, not starting a new line.
    if (event.isComposing || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === 'Tab') {
      event.preventDefault()
      insertText(textarea, INDENT)
    } else if (event.key === 'Enter') {
      // Keep the indentation of the current line; indent once more after a line ending with ':'.
      const before = textarea.value.slice(0, textarea.selectionStart)
      const line = before.slice(before.lastIndexOf('\n') + 1)
      event.preventDefault()
      insertText(textarea, `\n${line.match(/^[ \t]*/)[0]}${line.trimEnd().endsWith(':') ? INDENT : ''}`)
    }
  })

  renderLineNumbers()
}
