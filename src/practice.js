// 01. Practice problems: choose a concept and a difficulty, write the answer code, check it.
// The answer is compared with the accepted answers as text (src/grader.js); the code is not run.
// The hint of a problem opens only after the student has checked an answer at least once.
// Solved problems, tried problems and the written code are kept in this browser (localStorage), per student.
import { CONCEPTS, LEVELS } from './problems.js'
import { isCorrectAnswer } from './grader.js'
import { setupCodeEditor } from './code-editor.js'
import { renderMarkdown } from './markdown.js'
import { el } from './dom.js'

const MAX_CODE = 2000
const LEVEL_LABEL = Object.fromEntries(LEVELS.map((level) => [level.id, level.label]))
const TOTAL = CONCEPTS.reduce((sum, concept) => sum + concept.problems.length, 0)
const problemId = (concept, index) => `${concept.id}-${index + 1}`

export function setupPractice({ uid }) {
  const els = {
    concepts: document.querySelector('#pr-concepts'),
    levels: document.querySelector('#pr-levels'),
    title: document.querySelector('#pr-title'),
    progress: document.querySelector('#pr-progress'),
    total: document.querySelector('#pr-total'),
    summary: document.querySelector('#pr-summary'),
    list: document.querySelector('#pr-list'),
    empty: document.querySelector('#pr-empty'),
  }
  let conceptIndex = 0
  let levelId = 'all'

  // ---------- saved work: { [problemId]: { code, tried, solved } } ----------

  const storageKey = `codeguide:practice:${uid}`
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {}
  } catch {
    saved = {}
  }

  function remember(id, changes) {
    saved[id] = { ...saved[id], ...changes }
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved))
    } catch (error) {
      console.warn('Could not save the practice progress:', error)
    }
  }

  const solvedCount = (concept) => concept.problems.filter((_, i) => saved[problemId(concept, i)]?.solved).length

  // ---------- small builders ----------

  function markdown(className, text) {
    const node = el('div', `markdown ${className}`)
    renderMarkdown(node, text)
    return node
  }

  function filterButton(className, value, selected, ...children) {
    const button = el('button', className, '', ...children)
    button.type = 'button'
    button.dataset.value = value
    button.setAttribute('aria-pressed', String(selected))
    return button
  }

  function example(label, text) {
    return el('div', 'example', '', el('span', 'example__label', label), el('pre', 'code-block', text))
  }

  function verdict(state, text) {
    const node = el('p', 'verdict', text)
    node.dataset.state = state
    return node
  }

  /** Locked until the student has checked an answer for this problem at least once. */
  function hintBox(problem, unlocked) {
    if (!unlocked) return el('p', 'problem-hint problem-hint--locked', "🔒 힌트는 정답 코드를 써서 '정답 확인'을 한 번 이상 해 본 뒤에 볼 수 있어요.")
    return el('details', 'problem-hint', '', el('summary', '', '힌트 보기'), markdown('problem-hint__body', problem.hint))
  }

  // ---------- problem card ----------

  function problemCard(concept, problem, index) {
    const id = problemId(concept, index)
    const state = saved[id] ?? {}

    const level = el('span', 'level-badge', `난이도 ${LEVEL_LABEL[problem.level]}`)
    level.dataset.level = problem.level
    const done = el('span', 'done-badge', '✓ 완료')
    done.hidden = !state.solved

    const gutter = el('pre', 'code-editor__gutter', '1')
    gutter.setAttribute('aria-hidden', 'true')
    const code = el('textarea', 'code-editor__input')
    code.id = `pr-code-${id}`
    code.rows = 6
    code.wrap = 'off'
    code.spellcheck = false
    code.autocomplete = 'off'
    code.maxLength = MAX_CODE
    code.placeholder = '여기에 정답 코드를 써 보세요.'
    code.value = state.code ?? ''
    setupCodeEditor(code, gutter)

    const label = el('label', 'field__label', '정답 코드')
    label.htmlFor = code.id
    const check = el('button', 'button button--primary button--small', '정답 확인')
    check.type = 'button'
    const result = el('div', 'answer__result')
    result.setAttribute('aria-live', 'polite')
    let hint = hintBox(problem, Boolean(state.tried || state.solved))

    const card = el(
      'li',
      'problem-card',
      '',
      el(
        'header',
        'problem-card__head',
        '',
        el('span', 'problem-card__num mono', `${conceptIndex + 1}-${index + 1}`),
        el('h4', 'problem-card__title', problem.title),
        done,
        level,
      ),
      markdown('problem-card__task', problem.task),
      el(
        'div',
        'example-row',
        '',
        problem.input ? example('입력 예시', problem.input) : null,
        example('출력 예시', problem.output),
      ),
      hint,
      el('div', 'answer', '', label, el('div', 'code-editor', '', gutter, code), el('div', 'answer__actions', '', check), result),
    )
    card.dataset.solved = String(Boolean(state.solved))

    code.addEventListener('input', () => {
      remember(id, { code: code.value })
      result.replaceChildren() // the old result no longer describes this code
    })

    check.addEventListener('click', () => {
      if (!code.value.trim()) {
        result.replaceChildren(verdict('warn', '정답 코드를 먼저 써 주세요.'))
        code.focus()
        return
      }
      if (!saved[id]?.tried) {
        remember(id, { tried: true })
        const opened = hintBox(problem, true)
        hint.replaceWith(opened)
        hint = opened
      }
      if (isCorrectAnswer(problem, code.value)) {
        result.replaceChildren(verdict('pass', '🎉 정답이에요!'))
        if (!saved[id]?.solved) {
          remember(id, { solved: true })
          card.dataset.solved = 'true'
          done.hidden = false
          renderPickers()
        }
      } else {
        result.replaceChildren(
          verdict('fail', '아직 정답과 같지 않아요.'),
          el(
            'p',
            'answer__note',
            "출력 예시의 글자·기호·빈칸과 문제의 조건을 다시 확인해 보세요. 이제 '힌트 보기'도 열 수 있어요. 전혀 다른 방법으로 풀었다면 맞는 코드여도 정답으로 확인되지 않을 수 있으니, 그럴 때는 선생님께 보여 주세요.",
          ),
        )
      }
    })

    return card
  }

  // ---------- rendering ----------

  /** Concept buttons (with solved counts), difficulty buttons, and the progress texts. */
  function renderPickers() {
    const concept = CONCEPTS[conceptIndex]
    const count = (id) => concept.problems.filter((p) => id === 'all' || p.level === id).length

    els.concepts.replaceChildren(
      ...CONCEPTS.map((c, i) => {
        const solved = solvedCount(c)
        const progress = el('span', 'concept-tab__count', `${solved}/${c.problems.length}`)
        progress.dataset.complete = String(solved === c.problems.length)
        return filterButton('concept-tab', String(i), i === conceptIndex, el('span', 'concept-tab__num mono', String(i + 1)), el('span', '', c.title), progress)
      }),
    )
    els.levels.replaceChildren(
      ...[{ id: 'all', label: '전체' }, ...LEVELS].map((level) =>
        filterButton('level-button', level.id, level.id === levelId, el('span', '', level.label), el('span', 'level-button__count', String(count(level.id)))),
      ),
    )

    els.title.textContent = `${conceptIndex + 1}. ${concept.title}`
    els.progress.textContent = `맞힌 문제 ${solvedCount(concept)} / ${concept.problems.length}`
    els.total.textContent = `전체 ${CONCEPTS.reduce((sum, c) => sum + solvedCount(c), 0)} / ${TOTAL} 문제 완료`
    renderMarkdown(els.summary, concept.summary)
  }

  function renderList() {
    const concept = CONCEPTS[conceptIndex]
    // Keep each problem's own number (1-3 stays 1-3) even when a difficulty is filtered out.
    const cards = concept.problems
      .map((problem, i) => (levelId === 'all' || problem.level === levelId ? problemCard(concept, problem, i) : null))
      .filter(Boolean)
    els.list.replaceChildren(...cards)
    els.empty.hidden = cards.length > 0
  }

  // Re-rendering replaces the buttons, so put the focus back on the one that was pressed.
  function onPick(group, apply) {
    group.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-value]')
      if (!button) return
      apply(button.dataset.value)
      renderPickers()
      renderList()
      group.querySelector(`[data-value="${button.dataset.value}"]`)?.focus()
    })
  }

  onPick(els.concepts, (value) => {
    conceptIndex = Number(value)
  })
  onPick(els.levels, (value) => {
    levelId = value
  })

  renderPickers()
  renderList()
}
