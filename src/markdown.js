// Render AI answers (markdown) safely: marked -> HTML, DOMPurify removes anything unsafe.
import { marked } from 'marked'
import DOMPurify from 'dompurify'

marked.setOptions({ gfm: true, breaks: true })

export function renderMarkdown(element, text) {
  element.innerHTML = DOMPurify.sanitize(marked.parse(text ?? ''))
}
