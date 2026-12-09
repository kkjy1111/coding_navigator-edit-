// "Colab에서 코드 작성하기" drawer, opened from the Colab tab on the left edge (src/helper.js).
// Two numbered parts, each making a new Colab notebook in the student's Google Drive (src/colab.js):
//   1. for 01 문제풀기:  "[문제풀기]_학번이름.ipynb" — 학번·이름 is typed here
//   2. for the project: "[프로젝트 제목]_학번이름.ipynb" — uses the 학번·이름 of part 1;
//      프로젝트 제목 starts as the project name of the plan (02 프로젝트 가이드) and follows it
//      until the student types a title here.
// 학번·이름, the title and the file made last in each part are kept in this browser (localStorage), per student.
import { COLAB_NEW_URL, ColabError, colabFileName, createColabNotebook } from './colab.js'
import { getCurrentStudent } from './store.js'
import { showToast } from './toast.js'

const PRACTICE_TITLE = '문제풀기'

function save(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch (error) {
    console.warn('Could not save', key, error)
  }
}

function load(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/**
 * One "file name + 이름 복사 + 새 Colab 파일 만들기" part.
 * @param {object} options
 * @param {string} options.prefix id prefix of the part's elements (cb1, cb2)
 * @param {() => string} options.fileName "[제목]_학번이름", or '' while something is missing
 * @param {string} options.placeholder shown instead of the file name while it is missing
 * @param {string} options.fileKey localStorage key of the Colab file made last
 * @returns {{ update: () => void }}
 */
function setupPart({ prefix, fileName, placeholder, fileKey }) {
  const $ = (name) => document.querySelector(`#${prefix}-${name}`)
  const els = {
    name: $('name'),
    copy: $('copy'),
    create: $('create'),
    note: $('note'),
    made: $('made'),
    madeName: $('made-name'),
    open: $('open'),
    fallback: $('fallback'),
    blank: $('blank'),
  }
  let file = null // { name, url }
  let busy = false
  let problem = '' // why the last try failed
  try {
    file = JSON.parse(load(fileKey) ?? 'null')
  } catch {
    file = null
  }
  els.blank.href = COLAB_NEW_URL

  function update() {
    const name = fileName()
    els.name.textContent = name ? `${name}.ipynb` : placeholder
    els.name.classList.toggle('is-empty', !name)
    els.copy.disabled = !name
    els.create.disabled = busy || !name
    els.create.textContent = busy ? '파일 만드는 중…' : '이 이름으로 새 Colab 파일 만들기'
    els.note.textContent = problem
    els.note.classList.toggle('form-note--error', Boolean(problem))
    els.fallback.hidden = !problem
    els.made.hidden = !file
    if (file) {
      els.madeName.textContent = file.name
      els.open.href = file.url
    }
  }

  els.copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(`${fileName()}.ipynb`)
      showToast('파일 이름을 복사했어요.')
    } catch {
      showToast('복사하지 못했어요. 파일 이름을 직접 선택해서 복사해 주세요.', 5000)
    }
  })

  els.create.addEventListener('click', async () => {
    const name = fileName()
    if (busy || !name) return
    if (file && !confirm(`이미 만든 파일이 있어요.\n${file.name}\n\n새 파일을 하나 더 만들까요?`)) return
    busy = true
    problem = ''
    update()
    try {
      const created = await createColabNotebook(name)
      file = { name: created.name, url: created.url }
      save(fileKey, JSON.stringify(file))
      // Browsers often block a new tab that opens this late after the click; the link below always works.
      const tab = window.open(created.url, '_blank')
      if (tab) tab.opener = null
      showToast(tab ? 'Colab 파일을 만들어서 새 탭으로 열었어요.' : "Colab 파일을 만들었어요. 'Colab에서 열기'를 눌러 주세요.", 6000)
    } catch (error) {
      if (!(error instanceof ColabError)) console.error(error)
      problem = error instanceof ColabError ? error.message : '파일을 만들지 못했어요. 다시 시도해 주세요.'
    } finally {
      busy = false
      update()
    }
  })

  update()
  return { update }
}

/**
 * @param {object} options
 * @param {HTMLInputElement} options.titleInput the plan's 프로젝트 이름 input (already filled in), the default title
 */
export function setupColabStep({ titleInput }) {
  const who = document.querySelector('#cb-who')
  const title = document.querySelector('#cb-title')
  const { uid } = getCurrentStudent()
  const whoKey = `codeguide:student-id:${uid}`
  const titleKey = `codeguide:colab-title:${uid}`

  who.value = load(whoKey) ?? ''
  const savedTitle = load(titleKey)
  let titleEdited = savedTitle !== null // typed here: stop following the plan's project name
  title.value = savedTitle ?? titleInput.value.trim()

  const named = (heading) => {
    const id = who.value.trim()
    return heading && id ? colabFileName(heading, id) : ''
  }

  const practice = setupPart({
    prefix: 'cb1',
    fileName: () => named(PRACTICE_TITLE),
    placeholder: `[${PRACTICE_TITLE}]_학번이름.ipynb`,
    fileKey: `codeguide:colab-practice-file:${uid}`,
  })
  const project = setupPart({
    prefix: 'cb2',
    fileName: () => named(title.value.trim()),
    placeholder: '[프로젝트 제목]_학번이름.ipynb',
    fileKey: `codeguide:colab-file:${uid}`,
  })

  who.addEventListener('input', () => {
    save(whoKey, who.value)
    practice.update()
    project.update()
  })
  title.addEventListener('input', () => {
    titleEdited = true
    save(titleKey, title.value)
    project.update()
  })
  titleInput.addEventListener('input', () => {
    if (titleEdited) return
    title.value = titleInput.value.trim()
    project.update()
  })
}
