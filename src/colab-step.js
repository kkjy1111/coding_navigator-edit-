// 02 프로젝트 가이드: "Colab에서 코드 만들기" card (above 길라잡이의 안내 · 자기점검표).
// Makes a new Colab notebook named "[프로젝트 이름]_학번이름" in the student's Google Drive (src/colab.js).
// The project name is the one written in the plan on the left; only 학번·이름 is typed here.
// 학번·이름 and the file made last are kept in this browser (localStorage), per student.
import { COLAB_NEW_URL, ColabError, colabFileName, createColabNotebook } from './colab.js'
import { getCurrentStudent } from './store.js'
import { showToast } from './toast.js'

/**
 * @param {object} options
 * @param {HTMLInputElement} options.titleInput the plan's 프로젝트 이름 input (already filled in)
 */
export function setupColabStep({ titleInput }) {
  const els = {
    who: document.querySelector('#cb-who'),
    name: document.querySelector('#cb-name'),
    copy: document.querySelector('#cb-copy'),
    create: document.querySelector('#cb-create'),
    note: document.querySelector('#cb-note'),
    made: document.querySelector('#cb-made'),
    madeName: document.querySelector('#cb-made-name'),
    open: document.querySelector('#cb-open'),
    fallback: document.querySelector('#cb-fallback'),
    blank: document.querySelector('#cb-blank'),
  }
  const { uid } = getCurrentStudent()
  const whoKey = `codeguide:student-id:${uid}`
  const fileKey = `codeguide:colab-file:${uid}`

  let file = null // { name, url } — the Colab file made last
  let busy = false
  let problem = '' // why the last try failed
  try {
    els.who.value = localStorage.getItem(whoKey) ?? ''
    file = JSON.parse(localStorage.getItem(fileKey) ?? 'null')
  } catch {
    file = null
  }
  els.blank.href = COLAB_NEW_URL

  /** "[프로젝트 이름]_학번이름", or '' while the project name or 학번·이름 is missing. */
  function fileName() {
    const title = titleInput.value.trim()
    const who = els.who.value.trim()
    return title && who ? colabFileName(title, who) : ''
  }

  function update() {
    const name = fileName()
    els.name.textContent = name ? `${name}.ipynb` : '[프로젝트 이름]_학번이름.ipynb'
    els.name.classList.toggle('is-empty', !name)
    els.copy.disabled = !name
    els.create.disabled = busy || !name
    els.create.textContent = busy ? '파일 만드는 중…' : '이 이름으로 새 Colab 파일 만들기'
    els.note.textContent =
      problem ||
      (!titleInput.value.trim()
        ? '왼쪽 계획서에 프로젝트 이름을 먼저 써 주세요.'
        : !els.who.value.trim()
          ? '학번과 이름을 쓰면 파일 이름이 정해져요.'
          : '')
    els.note.classList.toggle('form-note--error', Boolean(problem))
    els.fallback.hidden = !problem
    els.made.hidden = !file
    if (file) {
      els.madeName.textContent = file.name
      els.open.href = file.url
    }
  }

  titleInput.addEventListener('input', update)
  els.who.addEventListener('input', () => {
    try {
      localStorage.setItem(whoKey, els.who.value)
    } catch (error) {
      console.warn('Could not save 학번·이름:', error)
    }
    update()
  })

  els.copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(fileName())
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
      try {
        localStorage.setItem(fileKey, JSON.stringify(file))
      } catch (error) {
        console.warn('Could not remember the Colab file:', error)
      }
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
}
