// Presentation slides (발표 슬라이드), shared by the student page (03 프로젝트 제출) and the teacher dashboard.
// The deck below is fixed (same slides, same order, same design); only the student's own
// writing (plan ①~⑧), the checked steps and the uploaded code change from deck to deck.
//
//   표지 → 프로젝트 소개 → 입력과 출력 → 변수와 자료형 → 제어 구조 → 제작 과정
//   → 완성 코드 (as many slides as the code needs) → 마무리
// (⑧ 걱정되는 부분 is for the AI guide and the teacher only; it is not shown in the presentation.)
// (제어 구조 becomes one slide per structure when the writing is too long for one slide.)
//
// Required plan items (프로젝트 소개, 입력, 출력, 필요한 변수와 자료형, 선택 구조, 반복 구조) are always
// on the slides; one that is still empty shows a grey "(작성하지 않음)".
// Optional parts are left out completely while they are empty: no ⑦ 중첩 제어 구조 row,
// no 제작 과정 slide before the guide is made, no 완성 코드 slide before a file is uploaded.
//
// Sizes inside a slide use container units (cqw), so a slide looks the same at any width:
// preview, full screen, teacher dashboard and paper.
import { PLAN_FIELDS } from './plan-fields.js'
import { el } from './dom.js'

const EMPTY = '(작성하지 않음)'
const PLAN_LABEL = Object.fromEntries(PLAN_FIELDS.map((field) => [field.key, field.label]))
const REQUIRED = new Set(PLAN_FIELDS.filter((field) => field.required).map((field) => field.key))

// One code slide holds about this much (see .slide__code in app.css).
const CODE_COLUMNS = 84
const CODE_ROWS = 14
const MAX_CODE_SLIDES = 12
// The three control structures share one slide up to this many letters in total.
const CONTROL_ON_ONE_SLIDE = 450

function dateText(iso) {
  return new Date(iso).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
}

/** Longer writing gets smaller letters so that it still fits on the slide (a new line counts as 30 letters). */
function sizeOf(...texts) {
  const length = texts.reduce((sum, text) => sum + text.length + (text.split('\n').length - 1) * 30, 0)
  return length <= 140 ? 'l' : length <= 360 ? 'm' : length <= 800 ? 's' : 'xs'
}

/** What the student wrote, or a grey "(작성하지 않음)". */
function writing(value, className = 'slide__text') {
  return el('p', value ? className : `${className} is-empty`, value || EMPTY)
}

function box(label, value) {
  return el('div', 'slide__box', '', el('span', 'slide__label', label), writing(value))
}

// ---------- code -> pages ----------

/** Korean and other wide letters take two columns in the code font. */
const columns = (line) => [...line].reduce((sum, ch) => sum + (ch.codePointAt(0) > 0x2e7f ? 2 : 1), 0)
const rowsOf = (line) => Math.max(1, Math.ceil(columns(line) / CODE_COLUMNS))

function codePages(cells) {
  const lines = cells
    .filter((cell) => cell.type === 'code' && cell.source.trim())
    .flatMap((cell, i) => [...(i ? [''] : []), ...cell.source.replace(/\t/g, '    ').replace(/\s+$/, '').split('\n')])
  const pages = []
  let page = []
  let rows = 0
  for (const line of lines) {
    if (page.length && rows + rowsOf(line) > CODE_ROWS) {
      pages.push(page)
      page = []
      rows = 0
    }
    if (!page.length && !line.trim()) continue // no blank line at the top of a slide
    page.push(line)
    rows += rowsOf(line)
  }
  if (page.length) pages.push(page)
  return pages.map((p) => p.join('\n'))
}

// ---------- slides ----------

/**
 * @param {object} data
 * @param {object} data.plan plan items (see plan-fields.js)
 * @param {{ title: string, done: boolean }[]} data.steps guide steps and whether each is checked
 * @param {{ type: string, source: string }[]} data.cells notebook cells (see notebook.js)
 * @param {string} data.fileName uploaded file name ('' when there is no file yet)
 * @param {string} data.author student name
 * @param {string} data.date ISO date shown on the cover
 * @returns {HTMLElement[]} the slides, in order
 */
export function buildSlides({ plan = {}, steps = [], cells = [], fileName = '', author = '', date }) {
  const value = (key) => (plan[key] ?? '').trim()
  const title = value('title') || '(프로젝트 이름 없음)'
  const slides = []

  function add(kind, heading, ...body) {
    const page = el(
      'div',
      'slide__page',
      '',
      heading ? el('header', 'slide__head', '', el('h4', 'slide__title', heading)) : null,
      el('div', 'slide__body', '', ...body),
    )
    const slide = el('section', 'slide', '', page)
    slide.dataset.kind = kind
    slides.push(slide)
    return slide
  }

  // 표지
  add(
    'cover',
    '',
    el('p', 'slide__kicker', '코드길라잡이 · 프로젝트 발표'),
    el('h4', value('title') ? 'slide__cover-title' : 'slide__cover-title is-empty', title),
    el('p', 'slide__cover-meta', [author, dateText(date ?? new Date().toISOString())].filter(Boolean).join(' · ')),
  )

  // 프로젝트 소개
  add('about', '프로젝트 소개', el('span', 'slide__label', PLAN_LABEL.about), writing(value('about'), 'slide__text slide__text--lead')).dataset.size = sizeOf(value('about'))

  // 입력과 출력
  const flow = el('div', 'slide__flow', '', box(PLAN_LABEL.input, value('input')), el('span', 'slide__arrow', '→'), box(PLAN_LABEL.output, value('output')))
  add('io', '입력과 출력', flow).dataset.size = sizeOf(value('input'), value('output'))

  // 변수와 자료형
  add('variables', '변수와 자료형', box(PLAN_LABEL.variables, value('variables'))).dataset.size = sizeOf(value('variables'))

  // 제어 구조: 선택 구조 and 반복 구조 always; 중첩 제어 구조 (optional) only when written
  const structures = ['selection', 'loop', 'nested'].filter((key) => REQUIRED.has(key) || value(key))
  if (structures.reduce((sum, key) => sum + value(key).length, 0) <= CONTROL_ON_ONE_SLIDE) {
    add(
      'control',
      '제어 구조',
      el('dl', 'slide__rows', '', ...structures.flatMap((key) => [el('dt', '', PLAN_LABEL[key]), el('dd', value(key) ? '' : 'is-empty', value(key) || EMPTY)])),
    ).dataset.size = sizeOf(...structures.map(value))
  } else {
    for (const key of structures) add('control', `제어 구조 · ${PLAN_LABEL[key]}`, box(PLAN_LABEL[key], value(key))).dataset.size = sizeOf(value(key))
  }

  // 제작 과정
  const doneCount = steps.filter((step) => step.done).length
  const stepList = el(
    'ol',
    'slide__steps',
    '',
    ...steps.map((step, i) => el('li', step.done ? 'is-done' : '', '', el('span', 'slide__check', step.done ? '✓' : ''), el('span', 'slide__step-title', `${i + 1}. ${step.title}`))),
  )
  stepList.dataset.columns = steps.length > 6 ? '2' : '1'
  if (steps.length) add('steps', '제작 과정', el('p', 'slide__note', `길라잡이의 안내 ${steps.length}단계 중 ${doneCount}단계 완료`), stepList)

  // 완성 코드
  const pages = codePages(cells)
  const shown = pages.slice(0, MAX_CODE_SLIDES)
  shown.forEach((code, i) => {
    const last = i === shown.length - 1
    add(
      'code',
      shown.length > 1 ? `완성 코드 (${i + 1} / ${shown.length})` : '완성 코드',
      el('pre', 'slide__code', code),
      last && pages.length > shown.length ? el('p', 'slide__note', `코드가 길어 앞부분만 실었어요. 전체 코드는 제출한 파일(${fileName})에 있어요.`) : null,
    )
  })

  // 마무리
  add('end', '', el('h4', 'slide__end-title', '감사합니다'), el('p', 'slide__cover-meta', '궁금한 점이 있으면 질문해 주세요.'))

  // footer: project name + page number (not on the cover and the last slide)
  slides.forEach((slide, i) => {
    slide.setAttribute('aria-label', `슬라이드 ${i + 1} / ${slides.length}`)
    if (slide.dataset.kind === 'cover' || slide.dataset.kind === 'end') return
    slide.firstElementChild.append(el('footer', 'slide__foot', '', el('span', '', title), el('span', 'mono', `${i + 1} / ${slides.length}`)))
  })
  return slides
}

// ---------- viewer ----------

/**
 * A deck that shows one slide at a time, with previous / next buttons and a full-screen
 * presentation mode (arrow keys, Space or a click move on; Esc ends it).
 * When printing, every slide is printed on its own page (see the print rules in student.css).
 * @returns {{ element: HTMLElement, setSlides: (slides: HTMLElement[]) => void, present: () => void }}
 */
export function createDeck() {
  const stage = el('div', 'deck__stage')
  stage.tabIndex = 0
  stage.setAttribute('aria-roledescription', '슬라이드 쇼')
  const prev = el('button', 'button button--small button--outline', '‹ 이전')
  const next = el('button', 'button button--small button--outline', '다음 ›')
  prev.type = next.type = 'button'
  const count = el('span', 'deck__count mono')
  count.setAttribute('aria-live', 'polite')
  const element = el('div', 'deck', '', stage, el('div', 'deck__bar', '', prev, count, next))

  let slides = []
  let index = 0

  function show(target) {
    index = Math.min(Math.max(target, 0), Math.max(slides.length - 1, 0))
    slides.forEach((slide, i) => {
      slide.dataset.current = String(i === index)
    })
    count.textContent = slides.length ? `${index + 1} / ${slides.length}` : ''
    prev.disabled = index === 0
    next.disabled = index >= slides.length - 1
  }

  prev.addEventListener('click', () => show(index - 1))
  next.addEventListener('click', () => show(index + 1))

  stage.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, Enter: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Backspace: -1 }[event.key]
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? slides.length - 1 : step ? index + step : null
    if (target === null) return
    event.preventDefault()
    show(target)
  })
  // While presenting, a click moves to the next slide.
  stage.addEventListener('click', () => {
    if (document.fullscreenElement === stage) show(index + 1)
  })

  return {
    element,
    /** Replace the slides; the viewer stays on the same slide number. */
    setSlides(nextSlides) {
      slides = nextSlides
      stage.replaceChildren(...slides)
      show(index)
    },
    /** Start the full-screen presentation from the slide being shown. */
    present() {
      stage.requestFullscreen?.().then(() => stage.focus())
    },
  }
}
