// AI requests go through the server: the Netlify Function netlify/functions/ai.mjs holds the API key
// (AI_PROVIDER, AI_API_KEY, AI_MODEL) and calls OpenAI / Claude / Upstage. The browser only sends the
// student's text with their Firebase login, so the key is never in the page.
// In `npm run dev` the same function runs inside the Vite dev server (vite.config.js).
import { auth } from './firebaseConfig.js'
import { ANALYSIS_SYSTEM, HINT_SYSTEM, PROJECT_SYSTEM } from './prompts.js'

const ENDPOINT = '/.netlify/functions/ai'
const REQUEST_TIMEOUT_MS = 65_000 // the server gives up after about 55 seconds

// The server picks the system prompt from the kind (the function accepts only these three).
const KIND_BY_SYSTEM = new Map([
  [HINT_SYSTEM, 'hint'],
  [PROJECT_SYSTEM, 'guide'],
  [ANALYSIS_SYSTEM, 'analysis'],
])

/** Which AI the server uses. Filled in by verifyApiKey() and every reply (saved with each record). */
export const aiConfig = { providerId: '', label: 'AI', model: '' }

export class ApiError extends Error {
  /**
   * @param {string} label   short status label
   * @param {string} message explanation for students/teachers
   * @param {{ detail?: string, fatal?: boolean }} [opts] fatal: key/permission problem, keep AI disabled
   */
  constructor(label, message, { detail = '', fatal = false } = {}) {
    super(message)
    this.name = 'ApiError'
    this.label = label
    this.detail = detail
    this.fatal = fatal
  }
}

async function callServer(body) {
  const user = auth?.currentUser
  if (!user) throw new ApiError('로그인 필요', '로그인한 뒤 다시 시도하세요.', { fatal: true })
  let res
  try {
    const token = await user.getIdToken()
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new ApiError('시간 초과', '응답이 너무 오래 걸립니다. 잠시 후 다시 시도하세요.')
    }
    throw new ApiError(
      '네트워크 오류',
      '서버에 연결하지 못했습니다. 인터넷 연결을 확인하거나, 브라우저 확장 프로그램·학교 네트워크가 요청을 막고 있는지 확인하세요.',
      { detail: error?.message ?? '' },
    )
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    const e = data?.error
    if (e) throw new ApiError(e.label, e.message, { detail: e.detail, fatal: e.fatal })
    // No JSON: the function is not there (e.g. `vite preview`, or not deployed) or it crashed.
    throw new ApiError(
      res.status === 404 ? 'AI 서버 없음' : '서버 오류',
      res.status === 404
        ? 'AI 요청을 처리할 서버 함수를 찾지 못했습니다. npm run dev 또는 Netlify에 배포한 사이트에서 사용하세요.'
        : `AI 서버에서 오류가 났습니다. (HTTP ${res.status}) 잠시 후 다시 시도하세요.`,
      { fatal: res.status === 404 },
    )
  }
  aiConfig.providerId = data.provider
  aiConfig.label = data.label
  aiConfig.model = data.model
  return data
}

/** Ask the server to check its key with a free "list models" request (no tokens used). */
export async function verifyApiKey() {
  await callServer({ action: 'status' })
}

/**
 * Send one system + user prompt and return the reply text.
 * @param {{ system: string, user: string }} prompt system must be one of the prompts in prompts.js
 */
export async function generateText({ system, user }) {
  const kind = KIND_BY_SYSTEM.get(system)
  if (!kind) throw new ApiError('잘못된 요청', '알 수 없는 AI 요청입니다.')
  const { text } = await callServer({ action: 'generate', kind, user })
  return text
}
