// Teacher page: the 문제 정답 screen, opened by the button in the header.
// It looks like the student's 01 문제풀기 screen (concept buttons, difficulty filter,
// problem cards), but instead of an answer box every card shows the hint, the model
// answers students see after solving it (solutions.js), and every answer the grader
// accepts (problems.js `answers`; <<a||b>> choices are shown as [ a | b ]).
import { CONCEPTS, LEVELS } from './problems.js'
import { expandAnswer } from './grader.js'
import { renderMarkdown } from './markdown.js'
import { el, numberedCode } from './dom.js'
import { showToast } from './toast.js'

const LEVEL_LABEL = Object.fromEntries(LEVELS.map((level) => [level.id, level.label]))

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

/** Put text on the clipboard; falls back to a hidden text box where the clipboard API is not allowed. */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const box = el('textarea')
    box.value = text
    box.setAttribute('readonly', '')
    box.style.cssText = 'position:fixed;top:-1000px;opacity:0'
    document.body.append(box)
    box.select()
    const ok = document.execCommand('copy')
    box.remove()
    return ok
  }
}

/** A small "복사" button that copies the code it belongs to. */
function copyButton(code, label = '복사', done = '코드를 복사했어요.') {
  const button = el('button', 'copy-button', '')
  button.type = 'button'
  button.append(el('span', 'copy-button__icon', '⧉'), el('span', 'copy-button__label', label))
  button.addEventListener('click', async () => {
    const ok = await copyText(code)
    showToast(ok ? done : '복사하지 못했어요. 코드를 직접 선택해서 복사해 주세요.', ok ? 2500 : 5000)
    if (!ok) return
    button.dataset.copied = 'true'
    button.querySelector('.copy-button__label').textContent = '복사됨'
    setTimeout(() => {
      delete button.dataset.copied
      button.querySelector('.copy-button__label').textContent = label
    }, 1600)
  })
  return button
}

/** An accepted answer written with choices, as nodes: <<a||b>> -> [ a | b ] (choices can be nested). */
function templateNodes(template) {
  let pos = 0

  function sequence() {
    const nodes = []
    while (pos < template.length && !template.startsWith('||', pos) && !template.startsWith('>>', pos)) {
      if (template.startsWith('<<', pos)) {
        pos += 2
        const choice = el('span', 'choice')
        choice.append(el('span', 'choice__mark', '['), ...sequence())
        while (template.startsWith('||', pos)) {
          pos += 2
          choice.append(el('span', 'choice__mark', ' | '), ...sequence())
        }
        pos += 2 // '>>'
        choice.append(el('span', 'choice__mark', ']'))
        nodes.push(choice)
      } else {
        const next = ['<<', '||', '>>'].map((mark) => template.indexOf(mark, pos)).filter((i) => i !== -1)
        const end = next.length ? Math.min(...next) : template.length
        nodes.push(document.createTextNode(template.slice(pos, end)))
        pos = end
      }
    }
    return nodes
  }

  return sequence()
}

function problemCard(conceptIndex, problem, index) {
  const several = problem.solutions.length > 1
  const solutionCodes = new Set(problem.solutions.map((solution) => solution.code))
  const templates = problem.answers.filter((answer) => !solutionCodes.has(answer))
  const forms = problem.answers.reduce((sum, answer) => sum + expandAnswer(answer).length, 0)

  const level = el('span', 'level-badge', `난이도 ${LEVEL_LABEL[problem.level]}`)
  level.dataset.level = problem.level

  const hint = el('details', 'problem-hint', '', el('summary', '', '힌트'), markdown('problem-hint__body', problem.hint))
  hint.open = true

  const solutions = el(
    'div',
    'solutions solutions--teacher',
    '',
    el('p', 'solutions__heading', several ? `💡 서로 다른 풀이 ${problem.solutions.length}가지` : '📘 모범 답안'),
    ...problem.solutions.map((solution, i) =>
      el(
        'div',
        'solutions__item',
        '',
        el('div', 'solutions__bar', '', several ? el('strong', 'solutions__title', `방법 ${i + 1}. ${solution.title}`) : el('span'), copyButton(solution.code)),
        numberedCode(solution.code),
      ),
    ),
  )

  const accepted = el(
    'details',
    'accepted',
    '',
    el('summary', '', `정답으로 인정하는 코드 모두 보기 (${forms.toLocaleString()}가지)`),
    el('p', 'accepted__note', '[ A | B ]는 A와 B 중 어느 쪽으로 써도 정답이라는 뜻이에요. 위의 풀이도 정답으로 인정해요.'),
    ...templates.map((template, i) =>
      el(
        'div',
        'accepted__item',
        '',
        el('span', 'accepted__num mono', `#${i + 1}`),
        el(
          'div',
          'accepted__body',
          '',
          el('pre', 'code-block accepted__code', '', ...templateNodes(template)),
          // [ A | B ] cannot be run as it is: copy the code made of the first choices
          copyButton(expandAnswer(template)[0], '첫 번째 선택지로 복사', '첫 번째 선택지로 만든 코드를 복사했어요.'),
        ),
      ),
    ),
  )

  return el(
    'li',
    'problem-card',
    '',
    el(
      'header',
      'problem-card__head',
      '',
      el('span', 'problem-card__num mono', `${conceptIndex + 1}-${index + 1}`),
      el('h4', 'problem-card__title', problem.title),
      several ? el('span', 'done-badge', `풀이 ${problem.solutions.length}가지`) : null,
      level,
    ),
    markdown('problem-card__task', problem.task),
    el('div', 'example-row', '', problem.input ? example('입력 예시', problem.input) : null, example('출력 예시', problem.output)),
    hint,
    solutions,
    templates.length ? accepted : null,
  )
}

export function setupAnswerView() {
  const els = {
    button: document.querySelector('#answers-button'),
    view: document.querySelector('#answer-view'),
    back: document.querySelector('#answer-back'),
    layout: document.querySelector('#teacher-layout'),
    concepts: document.querySelector('#av-concepts'),
    levels: document.querySelector('#av-levels'),
    title: document.querySelector('#av-title'),
    summary: document.querySelector('#av-summary'),
    list: document.querySelector('#av-list'),
  }
  let conceptIndex = 0
  let levelId = 'all'

  function render() {
    const concept = CONCEPTS[conceptIndex]
    const count = (id) => concept.problems.filter((p) => id === 'all' || p.level === id).length
    els.concepts.replaceChildren(
      ...CONCEPTS.map((c, i) =>
        filterButton(
          'concept-tab',
          String(i),
          i === conceptIndex,
          el('span', 'concept-tab__label', '', el('span', 'concept-tab__num mono', String(i + 1)), document.createTextNode(c.title)),
          el('span', 'concept-tab__count', `${c.problems.length}문제`),
        ),
      ),
    )
    els.levels.replaceChildren(
      ...[{ id: 'all', label: '전체' }, ...LEVELS].map((level) =>
        filterButton('level-button', level.id, level.id === levelId, el('span', '', level.label), el('span', 'level-button__count', String(count(level.id)))),
      ),
    )
    els.title.textContent = `${conceptIndex + 1}. ${concept.title}`
    renderMarkdown(els.summary, concept.summary)
    els.list.replaceChildren(
      ...concept.problems.map((problem, i) => (levelId === 'all' || problem.level === levelId ? problemCard(conceptIndex, problem, i) : null)).filter(Boolean),
    )
  }

  function onPick(group, apply) {
    group.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-value]')
      if (!button) return
      apply(button.dataset.value)
      render()
      group.querySelector(`[data-value="${button.dataset.value}"]`)?.focus()
    })
  }
  onPick(els.concepts, (value) => {
    conceptIndex = Number(value)
  })
  onPick(els.levels, (value) => {
    levelId = value
  })

  // The records dashboard and this screen take turns; the dashboard keeps its filters meanwhile.
  function show(on) {
    els.view.hidden = !on
    els.layout.hidden = on
    els.button.setAttribute('aria-pressed', String(on))
    if (on && !els.list.childElementCount) render()
    window.scrollTo({ top: 0 })
  }
  els.button.addEventListener('click', () => show(els.view.hidden))
  els.back.addEventListener('click', () => {
    show(false)
    els.button.focus()
  })
}
