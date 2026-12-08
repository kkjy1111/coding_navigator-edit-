// Shows the cells of a Colab notebook on the page (teacher dashboard: 프로젝트 제출 기록).
// Code is plain text, text cells are rendered as markdown (sanitized by markdown.js),
// and what a code cell printed is shown under it when the cells carry outputs.
import { renderMarkdown } from './markdown.js'
import { el } from './dom.js'

/**
 * @param {{ type: string, source: string, outputs?: { kind: 'text' | 'error' | 'image', text?: string, src?: string }[] }[]} cells
 *   from notebookCells() or notebookCellsWithOutputs() in notebook.js
 * @returns {HTMLElement}
 */
export function buildNotebookView(cells) {
  const shown = cells.filter((cell) => (cell.type === 'code' || cell.type === 'markdown') && cell.source.trim())
  let codeNumber = 0

  return el(
    'ol',
    'notebook',
    '',
    ...shown.map((cell) => {
      if (cell.type === 'markdown') {
        const text = el('div', 'markdown notebook__text')
        renderMarkdown(text, cell.source)
        return el('li', 'notebook__cell notebook__cell--text', '', el('span', 'notebook__tag', '글'), text)
      }

      codeNumber += 1
      const outputs = (cell.outputs ?? []).map((output) => {
        if (output.kind === 'image') {
          const image = el('img', 'notebook__image')
          image.src = output.src
          image.alt = '실행 결과 그림'
          return image
        }
        return el('pre', output.kind === 'error' ? 'code-block code-block--error' : 'notebook__output', output.text)
      })
      return el(
        'li',
        'notebook__cell',
        '',
        el('span', 'notebook__tag mono', `[${codeNumber}]`),
        el('div', 'notebook__body', '', el('pre', 'code-block', cell.source.replace(/\s+$/, '')), ...outputs),
      )
    }),
  )
}
