// 01. Practice problems: choose a concept and a difficulty, write the answer code, check it.
// The answer is compared with the accepted answers as text (src/grader.js); the code is not run.
// The hint of a problem opens only after the student has checked an answer at least once.
// Solved problems, tried problems and the written code are kept in this browser (localStorage), per student.
// The list of solved problems is also saved through saveSolved (Firestore) for the teacher dashboard.
import { CONCEPTS, LEVELS } from './problems.js'
import { isCorrectAnswer } from './grader.js'
import { setupCodeEditor } from './code-editor.js'
import { renderMarkdown } from './markdown.js'
import { el, numberedCode } from './dom.js'
import { fireworks } from './fireworks.js'

const MAX_CODE = 2000
const LEVEL_LABEL = Object.fromEntries(LEVELS.map((level) => [level.id, level.label]))
const TOTAL = CONCEPTS.reduce((sum, concept) => sum + concept.problems.length, 0)
// Reward: finishing every problem of a concept gives the hamster (#pr-pet) the gift of that concept.
// todo / done complete the sentences "'출력' 문제를 모두 풀면 ….", "'출력' 완료! …."
const PET_GIFTS = {
  // done ends with its own punctuation; it is used as it is in the caption and the notice
  output: { todo: "햄스터가 '안녕!♥' 말을 해요", done: "햄스터가 '안녕!♥' 말을 하게 됐어요." },
  variables: { todo: '햄스터의 볼주머니가 통통해져요', done: '햄스터의 볼주머니가 통통해졌어요!' },
  input: { todo: '햄스터의 귀가 쫑긋 생겨요', done: '햄스터의 귀가 쫑긋 생겼어요!' },
  selection: { todo: '햄스터가 두 팔을 활짝 벌려요', done: '햄스터가 두 팔을 활짝 벌렸어요!' },
  loop: { todo: '쳇바퀴가 생겨요', done: '쳇바퀴가 생겼어요.' },
  list: { todo: '햄스터가 해바라기씨를 줄줄이 모아요', done: '해바라기씨를 줄줄이 모았어요.' },
}
/** Copy text to the clipboard (with a fallback for browsers that block the clipboard API). */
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

const problemId = (concept, index) => `${concept.id}-${index + 1}`

/**
 * @param {object} options
 * @param {string} options.uid student UID (key of the saved work in this browser)
 * @param {() => Promise<string[]>} [options.loadSolved] ids of the problems solved before (e.g. on another device)
 * @param {(ids: string[]) => Promise<void>} [options.saveSolved] called with every solved id when a problem is solved
 */
export function setupPractice({ uid, loadSolved, saveSolved }) {
  const els = {
    concepts: document.querySelector('#pr-concepts'),
    levels: document.querySelector('#pr-levels'),
    title: document.querySelector('#pr-title'),
    progress: document.querySelector('#pr-progress'),
    total: document.querySelector('#pr-total'),
    summary: document.querySelector('#pr-summary'),
    pet: document.querySelector('#pr-pet'),
    petCount: document.querySelector('#pr-pet-count'),
    petHint: document.querySelector('#pr-pet-hint'),
    list: document.querySelector('#pr-list'),
    empty: document.querySelector('#pr-empty'),
    nav: document.querySelector('#pr-nav'),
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

  /** Ids of every solved problem, in the order of the problems. */
  const solvedIds = () => CONCEPTS.flatMap((concept) => concept.problems.map((_, i) => problemId(concept, i))).filter((id) => saved[id]?.solved)

  function shareProgress() {
    saveSolved?.(solvedIds()).catch((error) => console.warn('Could not save the practice progress for the teacher:', error))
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

  /** Model answers, shown once the problem is solved. Several = really different ways to solve it. */
  function solutionsBox(problem) {
    const list = problem.solutions ?? []
    if (!list.length) return null
    const several = list.length > 1
    return el(
      'details',
      'solutions',
      '',
      el('summary', '', several ? `💡 다른 방법으로도 풀 수 있어요 (${list.length}가지)` : '📘 모범 답안 보기'),
      several ? el('p', 'solutions__note', '내가 쓴 코드와 비교해 보세요. 결과는 같아도 푸는 방법이 달라요.') : null,
      ...list.map((solution, i) =>
        el('div', 'solutions__item', '', el('strong', 'solutions__title', several ? `방법 ${i + 1}. ${solution.title}` : solution.title), numberedCode(solution.code)),
      ),
    )
  }

  /** A notice (no sound): which concept is done and what the hamster got for it. */
  function celebrate(concept, everything) {
    document.querySelector('.celebrate')?.remove()
    const gift = PET_GIFTS[concept.id]
    const close = el('button', 'button button--primary button--small celebrate__close', '좋아요!')
    close.type = 'button'
    const notice = el(
      'div',
      'celebrate',
      '',
      el('span', 'celebrate__icon', everything ? '🏆' : '🎉'),
      el(
        'div',
        'celebrate__text',
        '',
        el('strong', 'celebrate__title', everything ? '모든 단계를 완료했어요!' : `'${concept.title}' 단계 완료!`),
        el('p', '', everything ? `햄스터 만들기: ${gift.done}\n이제 햄스터 친구가 완성됐어요!` : `햄스터 만들기: ${gift.done}`),
      ),
      close,
    )
    notice.setAttribute('role', 'status')
    document.body.append(notice)
    const remove = () => {
      notice.dataset.leaving = 'true'
      setTimeout(() => notice.remove(), 250)
    }
    close.addEventListener('click', remove)
    setTimeout(() => notice.isConnected && remove(), everything ? 9000 : 6000)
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
    // copies everything in the answer box (e.g. to paste it into Colab)
    const copy = el('button', 'button button--outline button--small answer__copy', '📋 코드 전체 복사')
    copy.type = 'button'
    const syncCopy = () => (copy.disabled = !code.value.trim())
    syncCopy()
    code.addEventListener('input', syncCopy)
    copy.addEventListener('click', async () => {
      const ok = await copyText(code.value)
      copy.textContent = ok ? '✓ 복사했어요' : '복사하지 못했어요'
      setTimeout(() => (copy.textContent = '📋 코드 전체 복사'), 1600)
    })
    const result = el('div', 'answer__result')
    result.setAttribute('aria-live', 'polite')
    let hint = hintBox(problem, Boolean(state.tried || state.solved))
    const solutions = el('div', 'answer__solutions')
    if (state.solved) solutions.replaceChildren(...[solutionsBox(problem)].filter(Boolean))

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
      el('div', 'answer', '', label, el('div', 'code-editor', '', gutter, code), el('div', 'answer__actions', '', copy, check), result, solutions),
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
        if (!solutions.childElementCount) {
          const box = solutionsBox(problem)
          if (box) {
            box.open = true // the first time: show them right away
            solutions.replaceChildren(box)
          }
        }
        if (!saved[id]?.solved) {
          remember(id, { solved: true })
          shareProgress()
          card.dataset.solved = 'true'
          done.hidden = false
          renderPickers()
          // This answer finished the concept: fireworks (more of them when every concept is done).
          if (solvedCount(concept) === concept.problems.length) {
            const everything = CONCEPTS.every((c) => solvedCount(c) === c.problems.length)
            fireworks(everything ? { bursts: 12, grand: true } : { bursts: 7 })
            celebrate(concept, everything)
          }
        }
      } else {
        // A known slip of this problem gets its own explanation.
        const mistake = (problem.mistakes ?? []).find((m) => m.test(code.value))
        result.replaceChildren(
          verdict('fail', '아직 정답과 같지 않아요.'),
          mistake
            ? markdown('answer__note answer__note--mistake', `🔎 ${mistake.message}`)
            : el(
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

  /** The hamster: one gift per finished concept; all of them -> the crowned, cheering hamster. */
  function renderPet() {
    const complete = (concept) => solvedCount(concept) === concept.problems.length
    const finished = CONCEPTS.filter(complete)
    for (const concept of CONCEPTS) {
      els.pet.querySelector(`[data-part="${concept.id}"]`).dataset.on = String(complete(concept))
    }
    // one more heart in the background for every finished concept
    els.pet.querySelectorAll('.pet__heart-bg').forEach((heart, i) => {
      heart.dataset.on = String(i < finished.length)
    })
    const all = finished.length === CONCEPTS.length
    els.pet.dataset.complete = String(all)
    els.petCount.textContent = all ? '🎉 햄스터 친구 완성!' : `햄스터 만들기 ${finished.length} / ${CONCEPTS.length}`

    const concept = CONCEPTS[conceptIndex]
    const gift = PET_GIFTS[concept.id]
    els.petHint.textContent = all
      ? '모든 개념의 문제를 다 풀었어요.\n정말 대단해요!'
      : complete(concept)
        ? `'${concept.title}' 완료!\n${gift.done}`
        : `'${concept.title}' 문제를 모두 풀면\n${gift.todo}.`
  }

  /** Concept buttons (with solved counts), difficulty buttons, and the progress texts. */
  function renderPickers() {
    const concept = CONCEPTS[conceptIndex]
    const count = (id) => concept.problems.filter((p) => id === 'all' || p.level === id).length

    els.concepts.replaceChildren(
      ...CONCEPTS.map((c, i) => {
        const solved = solvedCount(c)
        const progress = el('span', 'concept-tab__count', `${solved}/${c.problems.length}`)
        progress.dataset.complete = String(solved === c.problems.length)
        // label (number + title, may wrap inside the button) above the solved count
        const label = el('span', 'concept-tab__label', '', el('span', 'concept-tab__num mono', String(i + 1)), document.createTextNode(c.title))
        return filterButton('concept-tab', String(i), i === conceptIndex, label, progress)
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
    renderPet()
  }

  function renderList() {
    const concept = CONCEPTS[conceptIndex]
    // Keep each problem's own number (1-3 stays 1-3) even when a difficulty is filtered out.
    const cards = concept.problems
      .map((problem, i) => (levelId === 'all' || problem.level === levelId ? problemCard(concept, problem, i) : null))
      .filter(Boolean)
    els.list.replaceChildren(...cards)
    els.empty.hidden = cards.length > 0
    renderNav()
  }

  /** Buttons under the problems: go to the previous / next concept. */
  function renderNav() {
    const go = (index, className, text) => {
      const button = el('button', `concept-nav__button ${className}`, '')
      button.type = 'button'
      button.append(...text)
      button.addEventListener('click', () => {
        conceptIndex = index
        renderPickers()
        renderList()
        // back to the top of the new concept's problems
        document.querySelector('.practice-head')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
      return button
    }
    const prev = CONCEPTS[conceptIndex - 1]
    const next = CONCEPTS[conceptIndex + 1]
    els.nav.replaceChildren(
      prev
        ? go(conceptIndex - 1, 'concept-nav__button--prev', [
            el('small', '', '← 이전 개념'),
            el('strong', '', `${conceptIndex}. ${prev.title}`),
          ])
        : el('span'),
      next
        ? go(conceptIndex + 1, 'concept-nav__button--next', [
            el('small', '', '다음 개념 →'),
            el('strong', '', `${conceptIndex + 2}. ${next.title}`),
          ])
        : el('span', 'concept-nav__end', '🎉 마지막 개념이에요!'),
    )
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

  // Bring this browser and the saved progress together: problems solved on another device
  // count here too, and problems solved here before the teacher view existed are sent once.
  loadSolved?.()
    .then((ids) => {
      const known = new Set(ids)
      const missingHere = ids.filter((id) => !saved[id]?.solved)
      for (const id of missingHere) remember(id, { solved: true, tried: true })
      if (missingHere.length) {
        renderPickers()
        renderList()
      }
      if (solvedIds().some((id) => !known.has(id))) shareProgress()
    })
    .catch((error) => console.warn('Could not load the saved practice progress:', error))
}
