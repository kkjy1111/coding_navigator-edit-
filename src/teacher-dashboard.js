// Teacher dashboard: date / student filters (left sidebar) + records by step with delete buttons.
// Data: Firestore collections practice / questions / analyses / projectLogs / submissions (live updates).
import { deleteRecord, getSubmissionFile, storeErrorMessage, subscribeAllRecords } from './store.js'
import { PLAN_FIELDS } from './plan-fields.js'
import { renderMarkdown } from './markdown.js'
import { CONCEPTS } from './problems.js'
import { downloadNotebook, notebookCells, notebookCellsWithOutputs } from './notebook.js'
import { buildNotebookView } from './notebook-view.js'
import { buildSlides } from './slides.js'
import { chips, el } from './dom.js'
import { showToast } from './toast.js'

const PRACTICE_TOTAL = CONCEPTS.reduce((sum, concept) => sum + concept.problems.length, 0)

const STEPS = [
  { key: 'practice', collection: 'practice', label: '문제풀기' },
  { key: 'questions', collection: 'questions', label: '오류 피드백' },
  { key: 'analyses', collection: 'analyses', label: '학습 분석' },
  { key: 'projects', collection: 'projectLogs', label: '프로젝트 가이드' },
  { key: 'submissions', collection: 'submissions', label: '프로젝트 제출' },
]
const SIDEBAR_KEY = 'codeguide:teacher-sidebar'

// ---------- date helpers (local time) ----------

const pad = (n) => String(n).padStart(2, '0')

function dateKey(iso) {
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function timeText(iso) {
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function dateLabel(key) {
  const [y, m, d] = key.split('-').map(Number)
  const day = '일월화수목금토'[new Date(y, m - 1, d).getDay()]
  return `${y}. ${m}. ${d}. (${day})`
}

const userName = (r) => r.name || r.email || '이름 없음'
/** "사용자 이름 (날짜, 시간)" */
const recordTitle = (r) => `${userName(r)} (${dateKey(r.createdAt)}, ${timeText(r.createdAt)})`

export function setupTeacherDashboard() {
  const els = {
    layout: document.querySelector('#teacher-layout'),
    toggle: document.querySelector('#sidebar-toggle'),
    toggleLabel: document.querySelector('#sidebar-toggle-label'),
    dateList: document.querySelector('#date-list'),
    dateEmpty: document.querySelector('#date-empty'),
    userList: document.querySelector('#user-list'),
    userEmpty: document.querySelector('#user-empty'),
    summary: document.querySelector('#filter-summary'),
    stats: {
      students: document.querySelector('#stat-students'),
      practice: document.querySelector('#stat-practice'),
      questions: document.querySelector('#stat-questions'),
      analyses: document.querySelector('#stat-analyses'),
      projects: document.querySelector('#stat-projects'),
      submissions: document.querySelector('#stat-submissions'),
    },
  }

  let records = { practice: [], questions: [], analyses: [], projectLogs: [], submissions: [] }
  let selectedDates = new Set()
  const excludedUsers = new Set()
  const openIds = new Set() // keep opened records open when the list re-renders
  let firstLoad = true

  const allRecords = () => STEPS.flatMap((step) => records[step.collection])
  const inSelectedDates = (r) => selectedDates.has(dateKey(r.createdAt))
  const visible = (r) => inSelectedDates(r) && !excludedUsers.has(r.uid)

  // ---------- sidebar: collapse / expand ----------

  function setSidebar(open) {
    els.layout.dataset.sidebar = open ? 'open' : 'collapsed'
    els.toggle.setAttribute('aria-expanded', String(open))
    els.toggleLabel.textContent = open ? '숨기기' : '펼치기'
    els.toggle.title = open ? '메뉴 숨기기' : '메뉴 펼치기'
    els.toggle.setAttribute('aria-label', els.toggle.title) // the text label is hidden when collapsed
    localStorage.setItem(SIDEBAR_KEY, open ? 'open' : 'collapsed')
  }

  els.toggle.addEventListener('click', () => setSidebar(els.layout.dataset.sidebar !== 'open'))
  setSidebar(localStorage.getItem(SIDEBAR_KEY) !== 'collapsed')

  // ---------- sidebar: dates ----------

  function checkItem({ value, checked, label, meta, onChange }) {
    const input = el('input')
    input.type = 'checkbox'
    input.value = value
    input.checked = checked
    input.addEventListener('change', () => onChange(input.checked))
    const labelNodes = [].concat(label)
    return el('li', '', '', el('label', 'check-row', '', input, el('span', 'check-row__label', '', ...labelNodes), el('span', 'check-row__meta', meta)))
  }

  function renderDates() {
    const counts = new Map()
    for (const r of allRecords()) counts.set(dateKey(r.createdAt), (counts.get(dateKey(r.createdAt)) ?? 0) + 1)
    const keys = [...counts.keys()].sort().reverse()

    // First load: show the most recent day. Afterwards keep the teacher's choice.
    if (firstLoad && keys.length) {
      selectedDates = new Set([keys[0]])
      firstLoad = false
    }
    selectedDates = new Set([...selectedDates].filter((k) => counts.has(k)))

    els.dateList.replaceChildren(
      ...keys.map((key) =>
        checkItem({
          value: key,
          checked: selectedDates.has(key),
          label: dateLabel(key),
          meta: `${counts.get(key)}건`,
          onChange: (checked) => {
            if (checked) selectedDates.add(key)
            else selectedDates.delete(key)
            renderUsers()
            renderRecords()
          },
        }),
      ),
    )
    els.dateEmpty.hidden = keys.length > 0
  }

  // ---------- sidebar: students ----------

  function renderUsers() {
    const users = new Map()
    for (const r of allRecords().filter(inSelectedDates)) {
      const u = users.get(r.uid) ?? { uid: r.uid, name: userName(r), email: r.email ?? '', count: 0 }
      u.count += 1
      users.set(r.uid, u)
    }
    const list = [...users.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko'))
    els.userList.replaceChildren(
      ...list.map((u) =>
        checkItem({
          value: u.uid,
          checked: !excludedUsers.has(u.uid),
          label: [el('strong', '', u.name), el('small', '', u.email)],
          meta: `${u.count}건`,
          onChange: (checked) => {
            if (checked) excludedUsers.delete(u.uid)
            else excludedUsers.add(u.uid)
            renderRecords()
          },
        }),
      ),
    )
    els.userEmpty.hidden = list.length > 0
    els.userEmpty.textContent = selectedDates.size ? '선택한 날짜에 기록이 있는 학생이 없어요.' : '날짜를 선택하면 학생이 표시돼요.'
  }

  // ---------- records ----------

  function badgeFor(r) {
    if (r.collection === 'practice') return `총 ${(r.solved ?? []).length} / ${PRACTICE_TOTAL}문제`
    if (r.collection === 'questions') {
      return (r.errorMessage || '').split('\n').find((line) => line.trim()) || '오류 메시지 없이 질문'
    }
    if (r.collection === 'analyses') return `질문 ${r.questionCount ?? 0}개 분석`
    if (r.collection === 'submissions') return r.fileName ?? '프로젝트 제출'
    if (r.submission) return `${r.action ?? '현재 상태 제출'} · ${r.submission.doneCount} / ${r.submission.total}단계`
    return r.action ?? '코드 가이드라인 만들기'
  }

  function section(title, ...content) {
    const nodes = content.filter(Boolean)
    return nodes.length ? el('section', 'record__section', '', el('h4', '', title), ...nodes) : null
  }

  function markdownBlock(text) {
    const box = el('div', 'markdown')
    renderMarkdown(box, text ?? '')
    return box
  }

  function planList(plan) {
    if (!plan) return null
    return el(
      'dl',
      'plan-list',
      '',
      ...PLAN_FIELDS.flatMap((f) => (plan[f.key] ? [el('dt', '', `${f.num} ${f.label}`.trim()), el('dd', '', plan[f.key])] : [])),
    )
  }

  /** 문제풀기: for each concept, how many problems are solved and which ones. */
  function practiceTable(r) {
    const solved = new Set(r.solved ?? [])
    const cell = (tag, text, className = '') => el(tag, className, text)
    const rows = CONCEPTS.map((concept, c) => {
      const numbers = concept.problems.map((_, i) => i + 1).filter((n) => solved.has(`${concept.id}-${n}`))
      const marks = el(
        'td',
        'practice-table__marks',
        '',
        ...concept.problems.map((_, i) => {
          const done = numbers.includes(i + 1)
          const mark = el('span', done ? 'practice-mark is-solved' : 'practice-mark', String(i + 1))
          mark.title = `${c + 1}-${i + 1} ${concept.problems[i].title} · ${done ? '풀었음' : '아직'}`
          return mark
        }),
        el('span', 'practice-table__list', numbers.length ? `${numbers.map((n) => `${n}번`).join(', ')}` : '아직 없음'),
      )
      return el('tr', '', '', cell('th', `${c + 1}. ${concept.title}`), cell('td', `${numbers.length} / ${concept.problems.length}`, 'mono'), marks)
    })
    const table = el(
      'table',
      'practice-table',
      '',
      el('thead', '', '', el('tr', '', '', cell('th', '단계'), cell('th', '푼 개수'), cell('th', '푼 문제 번호'))),
      el('tbody', '', '', ...rows),
      el('tfoot', '', '', el('tr', '', '', cell('th', '전체'), cell('td', `${solved.size} / ${PRACTICE_TOTAL}`, 'mono'), cell('td', `모두 ${solved.size}문제를 풀었어요.`))),
    )
    return table
  }

  function fillBody(body, r) {
    const meta = r.model ? el('p', 'record__meta', `AI: ${r.provider ?? ''} · ${r.model}`) : null
    if (r.collection === 'practice') {
      body.append(section('단계별로 푼 문제', practiceTable(r)), el('p', 'record__meta', '날짜와 시간은 마지막으로 문제를 푼 때예요.'))
      return
    }
    if (r.collection === 'questions') {
      body.append(
        ...[
          section('학생 코드', el('pre', 'code-block', r.code ?? '')),
          r.errorMessage ? section('오류 메시지', el('pre', 'code-block code-block--error', r.errorMessage)) : null,
          r.question ? section('궁금한 점', el('p', '', r.question)) : null,
          section('길라잡이의 힌트', markdownBlock(r.hint)),
          r.concepts?.length ? section('관련 개념', chips(r.concepts)) : null,
          meta,
        ].filter(Boolean),
      )
    } else if (r.collection === 'analyses') {
      body.append(...[section('학습 분석 결과', markdownBlock(r.result)), meta].filter(Boolean))
    } else if (r.collection === 'submissions') {
      // The uploaded file as it is. It is read only when asked for, so the record list stays light.
      let original // Promise<string | null>
      const loadOriginal = () => (original ??= getSubmissionFile(r.id).catch((error) => {
        original = undefined
        throw error
      }))

      // what is in the file: code and text cells at once, printed results after "실행 결과도 보기"
      const view = el('div', 'notebook-wrap', '', buildNotebookView(notebookCells(r.notebook ?? '')))
      const withOutputs = el('button', 'button button--small button--outline', '실행 결과도 보기')
      withOutputs.type = 'button'
      withOutputs.addEventListener('click', async () => {
        withOutputs.disabled = true
        try {
          const text = await loadOriginal()
          if (text === null) {
            showToast('원본 파일이 없는 제출이라 실행 결과는 볼 수 없어요.', 6000)
            return
          }
          view.replaceChildren(buildNotebookView(notebookCellsWithOutputs(text)))
          withOutputs.hidden = true
        } catch (error) {
          console.error(error)
          showToast(`파일을 불러오지 못했어요. ${storeErrorMessage(error)}`, 6000)
        } finally {
          withOutputs.disabled = false
        }
      })

      const download = el('button', 'button button--small button--outline', '.ipynb 원본 내려받기')
      download.type = 'button'
      download.addEventListener('click', async () => {
        download.disabled = true
        try {
          const text = await loadOriginal()
          if (text === null) showToast('원본 파일이 없는 제출이에요. 코드와 설명 글만 담은 파일로 내려받아요.', 6000)
          downloadNotebook(r.fileName ?? 'project.ipynb', text ?? r.notebook ?? '')
        } catch (error) {
          console.error(error)
          showToast(`파일을 내려받지 못했어요. ${storeErrorMessage(error)}`, 6000)
        } finally {
          download.disabled = false
        }
      })

      body.append(
        el('div', 'record__actions', '', withOutputs, download),
        section(`제출한 Colab 파일 · ${r.fileName ?? ''}`, view),
        section(
          '발표 슬라이드',
          el(
            'div',
            'slide-grid',
            '',
            ...buildSlides({
              plan: r.plan,
              steps: r.steps ?? [],
              cells: notebookCells(r.notebook ?? ''),
              fileName: r.fileName ?? '',
              author: userName(r),
              date: r.createdAt,
            }),
          ),
        ),
      )
    } else {
      const parts = [section('프로젝트 계획서', planList(r.plan))]
      if (r.submission) {
        const percent = r.submission.total ? Math.round((r.submission.doneCount / r.submission.total) * 100) : 0
        const bar = el('div', 'progress__bar')
        bar.style.width = `${percent}%`
        parts.push(
          section(
            `길라잡이의 안내 체크 현황 (${r.submission.doneCount} / ${r.submission.total}단계)`,
            el('div', 'progress', '', bar),
            el(
              'ol',
              'step-status',
              '',
              ...r.submission.steps.map((s, i) =>
                el(
                  'li',
                  s.done ? 'is-done' : '',
                  '',
                  el('span', 'step-status__mark', s.done ? '✓' : ''),
                  el('span', 'step-status__num mono', `STEP ${i + 1}`),
                  el('span', '', s.title),
                  el('span', 'step-status__state', s.done ? '완료' : '미완료'),
                ),
              ),
            ),
          ),
        )
      } else if (r.guide?.steps?.length) {
        parts.push(
          section(
            `길라잡이의 안내 (${r.guide.steps.length}단계)`,
            el(
              'ol',
              'guide-steps',
              '',
              ...r.guide.steps.map((s, i) => el('li', '', '', el('strong', '', `${i + 1}단계 · ${s.title}`), markdownBlock(s.description))),
            ),
          ),
        )
      }
      parts.push(meta)
      body.append(...parts.filter(Boolean))
    }
  }

  async function onDelete(r, step, button) {
    if (!confirm(`${recordTitle(r)}의 '${step.label}' 기록을 삭제할까요?\n삭제하면 되돌릴 수 없어요.`)) return
    button.disabled = true
    button.textContent = '삭제 중…'
    try {
      await deleteRecord(r.collection, r.id) // the live listener removes it from the list
      openIds.delete(r.id)
      showToast('기록을 삭제했어요.')
    } catch (error) {
      console.error(error)
      showToast(`삭제하지 못했어요. ${storeErrorMessage(error)}`, 6000)
      button.disabled = false
      button.textContent = '삭제'
    }
  }

  function recordCard(r, step) {
    const open = openIds.has(r.id)
    const body = el('div', 'record__body')
    body.hidden = !open
    if (open) fillBody(body, r)

    const toggle = el(
      'button',
      'record__toggle',
      '',
      el('span', 'record__avatar', userName(r).slice(0, 1)),
      el('span', 'record__title', '', el('strong', '', recordTitle(r)), el('small', '', r.email ?? '')),
      el('span', r.collection === 'questions' ? 'record__badge record__badge--code' : 'record__badge', badgeFor(r)),
      el('span', 'record__chevron', ''),
    )
    toggle.type = 'button'
    toggle.setAttribute('aria-expanded', String(open))
    toggle.addEventListener('click', () => {
      const opening = body.hidden
      if (opening && !body.childElementCount) fillBody(body, r)
      body.hidden = !opening
      toggle.setAttribute('aria-expanded', String(opening))
      if (opening) openIds.add(r.id)
      else openIds.delete(r.id)
    })

    const del = el('button', 'record__delete', '삭제')
    del.type = 'button'
    del.setAttribute('aria-label', `${recordTitle(r)} 기록 삭제`)
    del.addEventListener('click', () => onDelete(r, step, del))

    return el('article', 'record', '', el('header', 'record__head', '', toggle, del), body)
  }

  function renderRecords() {
    const students = new Set()
    for (const step of STEPS) {
      const list = records[step.collection].filter(visible)
      list.forEach((r) => students.add(r.uid))
      document.querySelector(`#list-${step.key}`).replaceChildren(...list.map((r) => recordCard(r, step)))
      document.querySelector(`#empty-${step.key}`).hidden = list.length > 0
      document.querySelector(`#count-${step.key}`).textContent = String(list.length)
      els.stats[step.key].textContent = String(list.length)
    }
    els.stats.students.textContent = String(students.size)

    const dates = [...selectedDates].sort().reverse()
    els.summary.textContent = dates.length
      ? `${dateLabel(dates[0])}${dates.length > 1 ? ` 외 ${dates.length - 1}일` : ''} · 학생 ${students.size}명의 기록`
      : '왼쪽에서 날짜를 선택해 주세요.'
  }

  function renderAll() {
    renderDates()
    renderUsers()
    renderRecords()
  }

  // ---------- bulk buttons ----------

  document.querySelector('#dates-all').addEventListener('click', () => {
    selectedDates = new Set(allRecords().map((r) => dateKey(r.createdAt)))
    renderAll()
  })
  document.querySelector('#dates-none').addEventListener('click', () => {
    selectedDates = new Set()
    renderAll()
  })
  document.querySelector('#users-all').addEventListener('click', () => {
    excludedUsers.clear()
    renderUsers()
    renderRecords()
  })
  document.querySelector('#users-none').addEventListener('click', () => {
    for (const r of allRecords().filter(inSelectedDates)) excludedUsers.add(r.uid)
    renderUsers()
    renderRecords()
  })

  // ---------- data ----------

  els.summary.textContent = '기록을 불러오고 있어요…'
  subscribeAllRecords(
    (next) => {
      records = next
      renderAll()
    },
    (error, name) => {
      // The other collections are still shown, so report this one in a toast.
      console.error(name, error)
      const label = STEPS.find((step) => step.collection === name)?.label ?? name
      showToast(`'${label}' 기록을 불러오지 못했어요. ${storeErrorMessage(error)}`, 9000)
    },
  )
}
