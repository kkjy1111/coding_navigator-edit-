// Colab / Jupyter notebook (.ipynb) helpers for 03 프로젝트 제출.
// An .ipynb file is JSON text. Two things are made from the file the student picks:
// - original: the file text exactly as it is (outputs included). The teacher downloads this.
//   It is saved in its own Firestore document, and one document can hold about 1 MB,
//   so larger files cannot be uploaded (Storage is not used).
// - notebook: a small copy with only the cells' text (code + markdown, no outputs).
//   The slides are built from it, and it is saved with the submission record.

export const MAX_FILE_BYTES = 1_000_000 // the original file; firestore.rules has the same limit
export const MAX_NOTEBOOK_CHARS = 250_000 // the small copy; also enforced by firestore.rules
export const MAX_FILE_NAME = 200 // also enforced by firestore.rules

export class NotebookError extends Error {}

const text = (source) => (Array.isArray(source) ? source.join('') : typeof source === 'string' ? source : '')

/**
 * Check the notebook text and make the small copy (cells' text only).
 * @returns {string} JSON text of a small, valid notebook
 */
export function slimNotebook(fileText) {
  let data
  try {
    data = JSON.parse(fileText)
  } catch {
    throw new NotebookError('ipynb 파일을 읽지 못했어요. Colab에서 [파일 > 다운로드 > .ipynb 다운로드]로 받은 파일인지 확인해 주세요.')
  }
  if (!Array.isArray(data?.cells)) {
    throw new NotebookError('노트북 형식이 아니에요. Colab에서 [파일 > 다운로드 > .ipynb 다운로드]로 받은 파일을 올려 주세요.')
  }

  const cells = data.cells
    .filter((cell) => cell?.cell_type === 'code' || cell?.cell_type === 'markdown')
    .map((cell) => {
      const source = text(cell.source)
      return cell.cell_type === 'code'
        ? { cell_type: 'code', metadata: {}, execution_count: null, outputs: [], source }
        : { cell_type: 'markdown', metadata: {}, source }
    })
  if (!cells.some((cell) => cell.cell_type === 'code' && cell.source.trim())) {
    throw new NotebookError('코드 셀이 비어 있어요. 완성한 코드가 들어 있는 파일을 올려 주세요.')
  }

  const notebook = JSON.stringify({ nbformat: 4, nbformat_minor: 5, metadata: {}, cells })
  if (notebook.length > MAX_NOTEBOOK_CHARS) {
    throw new NotebookError(`코드가 너무 길어요. (${notebook.length.toLocaleString()}자 / 최대 ${MAX_NOTEBOOK_CHARS.toLocaleString()}자)`)
  }
  return notebook
}

/** Cells of a notebook: [{ type: 'code' | 'markdown', source }] */
export function notebookCells(notebook) {
  try {
    return JSON.parse(notebook).cells.map((cell) => ({ type: cell.cell_type, source: text(cell.source) }))
  } catch {
    return []
  }
}

const ANSI_COLOURS = /\u001b\[[0-9;]*m/g // error messages in notebooks carry terminal colour codes

/**
 * Cells of the uploaded file as it is, with what each code cell printed:
 * [{ type, source, outputs: [{ kind: 'text' | 'error', text } | { kind: 'image', src }] }]
 */
export function notebookCellsWithOutputs(original) {
  let cells
  try {
    cells = JSON.parse(original).cells
  } catch {
    return []
  }
  if (!Array.isArray(cells)) return []
  return cells.map((cell) => ({
    type: cell?.cell_type,
    source: text(cell?.source),
    outputs: (Array.isArray(cell?.outputs) ? cell.outputs : []).flatMap((output) => {
      if (output?.output_type === 'stream') return [{ kind: 'text', text: text(output.text).replace(/\n$/, '') }]
      if (output?.output_type === 'error') {
        const trace = (Array.isArray(output.traceback) ? output.traceback.join('\n') : `${output.ename ?? ''}: ${output.evalue ?? ''}`).replace(ANSI_COLOURS, '')
        return [{ kind: 'error', text: trace }]
      }
      const data = output?.data ?? {}
      if (data['image/png']) return [{ kind: 'image', src: `data:image/png;base64,${text(data['image/png']).replace(/\s/g, '')}` }]
      if (data['text/plain']) return [{ kind: 'text', text: text(data['text/plain']) }]
      return []
    }),
  }))
}

/**
 * Read the file the student picked.
 * @param {File} file
 * @returns {Promise<{ fileName: string, notebook: string, original: string, size: number }>}
 */
export async function readNotebookFile(file) {
  if (!/\.ipynb$/i.test(file.name)) throw new NotebookError('.ipynb 파일만 올릴 수 있어요.')
  if (file.name.length > MAX_FILE_NAME) throw new NotebookError('파일 이름이 너무 길어요. 이름을 짧게 바꾼 뒤 다시 올려 주세요.')
  if (file.size > MAX_FILE_BYTES) {
    throw new NotebookError(
      `파일이 너무 커요(${fileSizeText(file.size)}). ${fileSizeText(MAX_FILE_BYTES)} 이하의 파일만 올릴 수 있어요. Colab에서 [수정 > 모든 출력 지우기]로 실행 결과와 그림을 지운 뒤 다시 내려받아 올려 주세요.`,
    )
  }
  const original = await file.text()
  return { fileName: file.name, notebook: slimNotebook(original), original, size: file.size }
}

/** 1234 -> "1.2KB" */
export function fileSizeText(bytes) {
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)}MB` : `${Math.max(0.1, bytes / 1000).toFixed(1)}KB`
}

/** Save notebook text as an .ipynb file (teacher dashboard). */
export function downloadNotebook(fileName, notebook) {
  const url = URL.createObjectURL(new Blob([notebook], { type: 'application/x-ipynb+json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = /\.ipynb$/i.test(fileName) ? fileName : `${fileName}.ipynb`
  link.click()
  URL.revokeObjectURL(url)
}
