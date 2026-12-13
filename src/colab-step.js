// "코드를 작성할 Colab 파일 만들기" drawer, opened from the Colab tab on the left edge (src/helper.js).
// Two numbered parts, each showing a file name to copy and a "새 Colab 파일 열기" link (a blank Colab
// notebook); the student renames the notebook in Colab (the folded how-to under the link explains it):
//   1. for 01 문제풀기:  "[문제풀기]_학번이름.ipynb" — 학번·이름 is typed here
//   2. for the project: "[프로젝트 제목]_학번이름.ipynb" — uses the 학번·이름 of part 1;
//      프로젝트 제목 starts as the project name of the plan (02 프로젝트 가이드) and follows it
//      until the student types a title here.
// 학번·이름 and the title are kept in this browser (localStorage), per student.
import { COLAB_NEW_URL, colabFileName } from './colab.js'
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
 * One "file name + 이름 복사 + 새 Colab 파일 열기" part.
 * @param {object} options
 * @param {string} options.prefix id prefix of the part's elements (cb1, cb2)
 * @param {() => string} options.fileName "[제목]_학번이름", or '' while something is missing
 * @param {string} options.placeholder shown instead of the file name while it is missing
 * @returns {{ update: () => void }}
 */
function setupPart({ prefix, fileName, placeholder }) {
  const name = document.querySelector(`#${prefix}-name`)
  const copy = document.querySelector(`#${prefix}-copy`)
  document.querySelector(`#${prefix}-blank`).href = COLAB_NEW_URL

  function update() {
    const value = fileName()
    name.textContent = value ? `${value}.ipynb` : placeholder
    name.classList.toggle('is-empty', !value)
    copy.disabled = !value
  }

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(`${fileName()}.ipynb`)
      showToast('파일 이름을 복사했어요.')
    } catch {
      showToast('복사하지 못했어요. 파일 이름을 직접 선택해서 복사해 주세요.', 5000)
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
  })
  const project = setupPart({
    prefix: 'cb2',
    fileName: () => named(title.value.trim()),
    placeholder: '[프로젝트 제목]_학번이름.ipynb',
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
