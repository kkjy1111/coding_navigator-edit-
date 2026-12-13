// Teacher page, 06 학생 정보 tab: every student's 반 · 번호 · 이름 (Firestore users/{uid}) with a 저장 button per row.
// The data comes from src/teacher-dashboard.js (profiles + the students found in the records).
import { deleteStudentData, saveStudentProfile, storeErrorMessage } from './store.js'
import { el } from './dom.js'
import { showToast } from './toast.js'

// 반 1~7, 번호 1~34 (the same as the sign-up form and firestore.rules)
const CLASS_MAX = 7
const NUMBER_MAX = 34

/** "3" -> 3; anything but a whole number from 1 to max -> null */
function smallNumber(text, max) {
  const value = String(text).trim()
  return /^\d{1,2}$/.test(value) && Number(value) >= 1 && Number(value) <= max ? Number(value) : null
}

/** Sort: 반, then 번호 (students without them last), then name. */
export function compareStudents(a, b) {
  const big = 1000
  return (
    (a.classNo ?? big) - (b.classNo ?? big) ||
    (a.number ?? big) - (b.number ?? big) ||
    (a.name ?? '').localeCompare(b.name ?? '', 'ko')
  )
}

export function setupStudentTable() {
  const els = {
    rows: document.querySelector('#student-rows'),
    empty: document.querySelector('#student-empty'),
    count: document.querySelector('#count-students'),
    filter: document.querySelector('#student-class-filter'),
    summary: document.querySelector('#student-summary'),
  }
  // Unsaved edits survive a redraw (a redraw happens whenever any student's data changes).
  const drafts = new Map()
  let students = []

  function input(value, { numeric, max, label }) {
    const node = document.createElement('input')
    node.className = numeric ? 'student-input student-input--num' : 'student-input'
    node.type = 'text'
    node.maxLength = max
    if (numeric) node.inputMode = 'numeric'
    node.value = value ?? ''
    node.setAttribute('aria-label', label)
    return node
  }

  function row(student) {
    const draft = drafts.get(student.uid)
    const who = student.name || student.email || '이 학생'
    const classInput = input(draft?.classNo ?? student.classNo, { numeric: true, max: 2, label: `${who} 반` })
    const numberInput = input(draft?.number ?? student.number, { numeric: true, max: 2, label: `${who} 번호` })
    const nameInput = input(draft?.name ?? student.name, { numeric: false, max: 30, label: `${who} 이름` })
    const save = el('button', 'button button--small button--primary', '저장')
    save.type = 'button'
    const remove = el('button', 'button button--small student-delete', '삭제')
    remove.type = 'button'
    remove.setAttribute('aria-label', `${who} 학생 삭제`)

    const tr = el(
      'tr',
      student.hasProfile ? '' : 'student-row--missing',
      '',
      el('td', '', '', classInput),
      el('td', '', '', numberInput),
      el('td', '', '', nameInput),
      el('td', 'student-email', '', el('span', '', student.email || '-'), student.hasProfile ? null : el('span', 'student-missing', '미입력')),
      el('td', 'student-actions', '', save, remove),
    )

    const changed = () =>
      String(classInput.value).trim() !== String(student.classNo ?? '') ||
      String(numberInput.value).trim() !== String(student.number ?? '') ||
      nameInput.value.trim() !== (student.name ?? '')

    const sync = () => {
      if (changed()) drafts.set(student.uid, { classNo: classInput.value, number: numberInput.value, name: nameInput.value })
      else drafts.delete(student.uid)
      save.disabled = !changed()
      tr.classList.toggle('student-row--dirty', changed())
    }
    for (const node of [classInput, numberInput, nameInput]) {
      node.addEventListener('input', sync)
      node.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !save.disabled) save.click()
      })
    }
    sync()

    save.addEventListener('click', async () => {
      const classNo = smallNumber(classInput.value, CLASS_MAX)
      const number = smallNumber(numberInput.value, NUMBER_MAX)
      const name = nameInput.value.trim()
      const problem =
        classNo === null
          ? `반은 1~${CLASS_MAX}까지의 숫자를 입력해 주세요.`
          : number === null
            ? `번호는 1~${NUMBER_MAX}까지의 숫자를 입력해 주세요.`
            : !name
              ? '이름을 입력해 주세요.'
              : ''
      if (problem) {
        showToast(problem)
        return
      }
      save.disabled = true
      save.textContent = '저장 중…'
      try {
        await saveStudentProfile(student.uid, student.email, { classNo, number, name })
        drafts.delete(student.uid)
        showToast(`${classNo}반 ${number}번 ${name} 학생의 정보를 저장했어요.`)
        // the live update redraws the table with the saved values
      } catch (error) {
        console.error(error)
        showToast(`저장하지 못했어요. ${storeErrorMessage(error)}`, 9000)
        save.disabled = false
        save.textContent = '저장'
      }
    })
    remove.addEventListener('click', async () => {
      const label = [student.classNo ? `${student.classNo}반 ${student.number}번` : '', student.name || student.email].filter(Boolean).join(' ')
      const ok = confirm(
        `${label} 학생을 삭제할까요?\n\n` +
          '반·번호·이름과 이 학생의 모든 기록(문제풀기, 오류 피드백, 학습 분석, 프로젝트 가이드, 프로젝트 제출)이 지워지고 되돌릴 수 없어요.\n' +
          '로그인 계정은 Firebase 콘솔 > Authentication > 사용자에서 따로 삭제해야 해요.',
      )
      if (!ok) return
      remove.disabled = true
      save.disabled = true
      remove.textContent = '삭제 중…'
      try {
        const count = await deleteStudentData(student.uid)
        drafts.delete(student.uid)
        showToast(`${label} 학생의 정보와 기록 ${count}건을 삭제했어요. 로그인 계정은 Firebase 콘솔에서 삭제해 주세요.`, 9000)
        // the live updates remove the row
      } catch (error) {
        console.error(error)
        showToast(`삭제하지 못했어요. ${storeErrorMessage(error)}`, 9000)
        remove.disabled = false
        remove.textContent = '삭제'
        sync()
      }
    })
    return tr
  }

  function renderFilter() {
    const classes = [...new Set(students.map((s) => s.classNo).filter((c) => c != null))].sort((a, b) => a - b)
    const current = els.filter.value
    const options = [
      ['all', '전체'],
      ...classes.map((c) => [String(c), `${c}반`]),
      ...(students.some((s) => s.classNo == null) ? [['none', '미입력']] : []),
    ]
    els.filter.replaceChildren(...options.map(([value, label]) => Object.assign(document.createElement('option'), { value, textContent: label })))
    els.filter.value = options.some(([value]) => value === current) ? current : 'all'
  }

  function render() {
    renderFilter()
    const choice = els.filter.value
    const shown = students.filter((s) =>
      choice === 'all' ? true : choice === 'none' ? s.classNo == null : String(s.classNo) === choice,
    )
    els.rows.replaceChildren(...shown.map(row))
    els.empty.hidden = shown.length > 0
    els.count.textContent = String(students.length)
    const missing = students.filter((s) => !s.hasProfile).length
    els.summary.textContent = `학생 ${shown.length}명${missing ? ` · 미입력 ${missing}명` : ''}`
  }

  els.filter.addEventListener('change', render)

  return {
    /** list: [{ uid, email, name, classNo, number, hasProfile }] */
    update(list) {
      students = [...list].sort(compareStudents)
      render()
    },
  }
}
