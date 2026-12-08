// AI connection status bar (student page).
// The buttons that call the AI are enabled only after the key is actually verified.
import { aiConfig, verifyApiKey } from './api.js'

const listeners = new Set()
let state = 'missing' // missing | checking | ready | success | error
let fatal = false

const els = {
  badge: document.querySelector('#ai-status-badge'),
  label: document.querySelector('#ai-status-label'),
  detail: document.querySelector('#ai-status-detail'),
  retry: document.querySelector('#ai-status-retry'),
}

function render(label, detail) {
  els.badge.dataset.state = state
  els.label.textContent = label
  els.detail.textContent = detail
  els.retry.hidden = !(state === 'error')
  for (const fn of listeners) fn(isAiReady())
}

const modelText = () => `${aiConfig.label} · ${aiConfig.model}`

/** True when AI buttons may be used. */
export function isAiReady() {
  return state === 'ready' || state === 'success' || (state === 'error' && !fatal)
}

/** Subscribe to readiness changes. */
export function onAiReadyChange(fn) {
  listeners.add(fn)
  fn(isAiReady())
}

export async function checkAi() {
  if (!aiConfig.apiKey) {
    state = 'missing'
    fatal = true
    render('키 미설정', '.env.local 파일에 VITE_AI_PROVIDER와 VITE_API_KEY를 입력한 뒤 개발 서버를 재시작하세요.')
    return
  }
  state = 'checking'
  render('키 확인 중…', `${aiConfig.label} API Key를 확인하고 있습니다.`)
  try {
    await verifyApiKey()
    state = 'ready'
    fatal = false
    render('키 확인됨', modelText())
  } catch (error) {
    state = 'error'
    fatal = true // could not verify -> keep AI buttons disabled until it succeeds
    render(error.label ?? '확인 실패', error.message ?? '키를 확인하지 못했습니다.')
  }
}

/** Report the result of a real AI request. */
export function reportAiSuccess() {
  state = 'success'
  fatal = false
  render('요청 성공', `${modelText()} — 마지막 요청이 성공했습니다.`)
}

export function reportAiError(error) {
  state = 'error'
  fatal = Boolean(error.fatal)
  render(error.label ?? '요청 실패', error.message ?? '알 수 없는 오류가 발생했습니다.')
}

els.retry.addEventListener('click', checkAi)
