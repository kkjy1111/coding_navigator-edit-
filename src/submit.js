// 05. Project submission: upload the finished Colab file (.ipynb) -> presentation slides -> send to the teacher.
// The slides are built from what the student wrote in 04 프로젝트 가이드 (plan + checked steps)
// and the code in the uploaded file; the deck's format is fixed (src/slides.js).
import { PLAN_FIELDS } from './plan-fields.js'
import { addSubmission, getCurrentStudent, getLatestSubmission, getSubmissionFile, storeErrorMessage } from './store.js'
import { NotebookError, fileSizeText, notebookCells, readNotebookFile } from './notebook.js'
import { buildSlides, createDeck } from './slides.js'
import { formatDateTime } from './dom.js'
import { showToast } from './toast.js'

/**
 * @param {object} options
 * @param {() => Promise<{ plan: object, guide: object | null, checks: object }>} options.getProject
 *   the student's current project (the same object 04 프로젝트 가이드 is editing)
 */
export function setupSubmit({ getProject }) {
  const els = {
    panel: document.querySelector('#panel-submit'),
    drop: document.querySelector('#sb-drop'),
    file: document.querySelector('#sb-file'),
    info: document.querySelector('#sb-file-info'),
    fileName: document.querySelector('#sb-file-name'),
    fileMeta: document.querySelector('#sb-file-meta'),
    remove: document.querySelector('#sb-file-remove'),
    fileError: document.querySelector('#sb-file-error'),
    note: document.querySelector('#sb-note'),
    submit: document.querySelector('#sb-submit'),
    status: document.querySelector('#sb-status'),
    slides: document.querySelector('#sb-slides'),
    present: document.querySelector('#sb-present'),
    print: document.querySelector('#sb-print'),
  }
  const deck = createDeck()
  els.slides.append(deck.element)

  // The file picked now: { fileName, notebook, original, size }
  // or the one submitted last: { fileName, notebook, submissionId } (its original stays in Firestore)
  let upload = null
  let project = { plan: {}, guide: null, checks: {} }
  let submittedAt = null
  let busy = false

  const trimmedPlan = () => Object.fromEntries(PLAN_FIELDS.map((f) => [f.key, (project.plan[f.key] ?? '').trim()]))
  const steps = () => (project.guide?.steps ?? []).map((s) => ({ id: s.id, title: s.title, done: Boolean(project.checks[s.id]) }))
  const missingFields = () => PLAN_FIELDS.filter((f) => f.required && !(project.plan[f.key] ?? '').trim())

  // ---------- rendering ----------

  function update() {
    const missing = missingFields()
    els.submit.disabled = busy || !upload || missing.length > 0
    els.submit.textContent = busy ? '제출하는 중…' : submittedAt ? '선생님께 다시 제출' : '선생님께 제출'
    els.note.textContent = missing.length
      ? `'프로젝트 가이드'의 계획서에 아직 비어 있는 항목이 있어요: ${missing.map((f) => f.num || f.label).join(', ')}`
      : !upload
        ? '완성한 Colab 파일(.ipynb)을 올리면 제출할 수 있어요.'
        : ''
    els.status.textContent = submittedAt ? `마지막 제출: ${formatDateTime(submittedAt)}` : '아직 제출하지 않았어요.'

    els.info.hidden = !upload
    if (upload) {
      const code = notebookCells(upload.notebook).filter((cell) => cell.type === 'code' && cell.source.trim())
      const lineCount = code.reduce((sum, cell) => sum + cell.source.trim().split('\n').length, 0)
      els.fileName.textContent = upload.fileName
      els.fileMeta.textContent = [`코드 셀 ${code.length}개`, `${lineCount}줄`, upload.size ? fileSizeText(upload.size) : '제출한 파일'].join(' · ')
    }
  }

  function renderSlides() {
    deck.setSlides(
      buildSlides({
        plan: trimmedPlan(),
        steps: steps(),
        cells: upload ? notebookCells(upload.notebook) : [],
        fileName: upload?.fileName ?? '',
        author: getCurrentStudent().name,
        date: new Date().toISOString(),
      }),
    )
  }

  /** Read the latest plan / checks from 04 프로젝트 가이드 and redraw. */
  async function refresh() {
    try {
      project = await getProject()
    } catch (error) {
      console.error(error)
    }
    update()
    renderSlides()
  }

  // ---------- file ----------

  async function pick(file) {
    if (!file || busy) return
    els.fileError.textContent = ''
    try {
      upload = await readNotebookFile(file)
    } catch (error) {
      if (!(error instanceof NotebookError)) console.error(error)
      els.fileError.textContent = error instanceof NotebookError ? error.message : '파일을 읽지 못했어요. 다시 시도해 주세요.'
    }
    els.file.value = '' // picking the same file again should work
    update()
    renderSlides()
  }

  els.file.addEventListener('change', () => pick(els.file.files[0]))

  els.drop.addEventListener('dragover', (event) => {
    event.preventDefault()
    els.drop.dataset.over = 'true'
  })
  els.drop.addEventListener('dragleave', () => delete els.drop.dataset.over)
  els.drop.addEventListener('drop', (event) => {
    event.preventDefault()
    delete els.drop.dataset.over
    pick(event.dataTransfer.files[0])
  })

  els.remove.addEventListener('click', () => {
    upload = null
    els.fileError.textContent = ''
    update()
    renderSlides()
  })

  // ---------- actions ----------

  els.submit.addEventListener('click', async () => {
    await refresh() // submit what the plan says right now
    if (busy || els.submit.disabled) return
    busy = true
    update()
    try {
      // Submitting again without picking a new file: send the file of the last submission again.
      upload.original ??= await getSubmissionFile(upload.submissionId).catch((error) => {
        console.warn('Could not read the submitted file:', error)
        return null
      })
      if (upload.original === null) {
        upload = null
        els.fileError.textContent = '지난번에 제출한 파일을 찾지 못했어요. 파일을 다시 올려 주세요.'
        return
      }
      // Firestore: name, email + plan, checked steps, cells of the notebook; and the uploaded file as it is
      const record = await addSubmission({
        plan: trimmedPlan(),
        steps: steps(),
        fileName: upload.fileName,
        notebook: upload.notebook,
        original: upload.original,
      })
      submittedAt = record.createdAt
      showToast('발표 슬라이드와 파일을 선생님께 제출했어요!')
    } catch (error) {
      console.error(error)
      showToast(`제출하지 못했어요. ${storeErrorMessage(error)}`, 7000)
    } finally {
      busy = false
      update()
      renderSlides()
    }
  })

  els.present.addEventListener('click', () => deck.present())
  // The print styles (student.css) print one slide per page and nothing else.
  els.print.addEventListener('click', () => window.print())

  // The plan may have changed in 04 프로젝트 가이드 since the last time this tab was open.
  els.panel.addEventListener('tabshow', refresh)

  // ---------- start ----------

  refresh()
  getLatestSubmission()
    .then((latest) => {
      if (!latest) return
      submittedAt = latest.createdAt
      upload ??= { fileName: latest.fileName, notebook: latest.notebook, submissionId: latest.id }
      update()
      renderSlides()
    })
    .catch((error) => console.warn('Could not load the last submission:', error))
}
