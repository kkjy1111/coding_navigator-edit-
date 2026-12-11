// AI requests, run on the server (Netlify Function) so the API key never reaches the browser.
//
//   POST /.netlify/functions/ai   Authorization: Bearer <Firebase ID token>
//     { action: 'status' }                       -> { provider, label, model }   (checks the key, no tokens used)
//     { action: 'generate', kind, user }          -> { text, provider, label, model }
//   kind: 'hint' (오류 도우미) | 'guide' (코드 가이드라인) | 'analysis' (학습 분석)
//   Errors: { error: { label, message, detail, fatal } } with an HTTP status.
//
// The system prompt is chosen here from kind (src/prompts.js), so the function cannot be used as a
// general-purpose AI by someone who only has a login. 'hint' and 'guide' are refused once today's
// limit in Firestore (dailyCounts, the same counter firestore.rules checks) is used up.
//
// Settings (Netlify: Site configuration > Environment variables; local: .env.local)
//   AI_PROVIDER  openai | claude | upstage
//   AI_API_KEY   the provider's API key (no VITE_ prefix: it must not be put in the page)
//   AI_MODEL     optional, defaults below
//   VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID  already set for the site; used to check the login
//
// Docs
// - OpenAI Responses API: https://developers.openai.com/api/reference/resources/responses/methods/create
// - Claude Messages API (official SDK @anthropic-ai/sdk): https://platform.claude.com/docs
// - Upstage Chat Completions: https://console.upstage.ai/docs/capabilities/chat
import Anthropic from '@anthropic-ai/sdk'
import { ANALYSIS_SYSTEM, HINT_SYSTEM, PROJECT_SYSTEM } from '../../src/prompts.js'

const PROVIDERS = {
  openai: { label: 'OpenAI', defaultModel: 'gpt-6-luna' },
  claude: { label: 'Claude', defaultModel: 'claude-opus-5-5' },
  upstage: { label: 'Upstage', defaultModel: 'solar-pro-4' },
}

// What each kind may send, and the daily counter it uses (null: no daily limit).
const KINDS = {
  hint: { system: HINT_SYSTEM, maxUser: 16000, counter: 'questions' },
  guide: { system: PROJECT_SYSTEM, maxUser: 8000, counter: 'guides' },
  analysis: { system: ANALYSIS_SYSTEM, maxUser: 150000, counter: null },
}
const DAILY_LIMIT = 3 // same as DAILY_LIMITS in src/store.js and firestore.rules

// Netlify stops a function after about 60 seconds, so give up a little earlier with a clear message.
const REQUEST_TIMEOUT_MS = 55_000
const VERIFY_TIMEOUT_MS = 15_000

function settings() {
  const env = process.env
  const providerId = (env.AI_PROVIDER ?? '').trim().toLowerCase() || 'openai'
  const provider = PROVIDERS[providerId]
  return {
    providerId,
    provider,
    label: provider?.label ?? providerId,
    model: (env.AI_MODEL ?? '').trim() || provider?.defaultModel || '',
    apiKey: (env.AI_API_KEY ?? '').trim(),
    firebaseKey: (env.VITE_FIREBASE_API_KEY ?? env.FIREBASE_API_KEY ?? '').trim(),
    projectId: (env.VITE_FIREBASE_PROJECT_ID ?? env.FIREBASE_PROJECT_ID ?? '').trim(),
  }
}

// ---------- errors ----------

class ApiError extends Error {
  constructor(label, message, { detail = '', fatal = false, status = 502 } = {}) {
    super(message)
    this.label = label
    this.detail = detail
    this.fatal = fatal
    this.status = status
  }
}

function guessProviderFromKey(key) {
  if (key.startsWith('sk-ant-')) return 'claude'
  if (key.startsWith('up_')) return 'upstage'
  if (key.startsWith('sk-')) return 'openai'
  return null
}

function authError(config, detail) {
  const guessed = guessProviderFromKey(config.apiKey)
  const mismatch =
    guessed && guessed !== config.providerId
      ? ` 입력한 키는 ${PROVIDERS[guessed].label} 키로 보입니다. AI_PROVIDER 값을 확인하세요.`
      : ''
  return new ApiError('인증 실패', `${config.label} API Key가 올바르지 않습니다.${mismatch} AI_API_KEY 값을 확인하세요.`, {
    detail,
    fatal: true,
  })
}

const QUOTA_CODES = new Set([
  'insufficient_quota',
  'credit_balance_exhausted',
  'organization_spend_limit_exceeded',
  'project_spend_limit_exceeded',
  'organization_usage_limit_exceeded',
  'usage_limit_exceeded',
])

function httpError(config, status, code, detail) {
  if (status === 401) return authError(config, detail)
  if (status === 402 || code === 'api_key_is_not_allowed') {
    return new ApiError('크레딧 부족', '남은 크레딧이 없거나 결제 수단이 등록되지 않았습니다. 결제 설정을 확인하세요.', { detail, fatal: true })
  }
  if (status === 403) {
    return new ApiError('접근 거부', '이 키로는 요청할 수 없습니다. 지원 지역이나 계정 권한을 확인하세요.', { detail, fatal: true })
  }
  if (status === 404) {
    return new ApiError('모델 없음', `모델(${config.model})을 찾을 수 없거나 이 키로 사용할 수 없습니다. AI_MODEL을 확인하세요.`, { detail })
  }
  if (status === 400) return new ApiError('잘못된 요청', '요청 형식이나 모델 이름이 올바르지 않습니다.', { detail })
  if (status === 429 && QUOTA_CODES.has(code)) {
    return new ApiError('사용 한도 초과', '사용 한도에 도달했습니다. 결제·한도 설정을 확인하세요. 다시 시도해도 해결되지 않습니다.', { detail })
  }
  if (status === 429) return new ApiError('요청 과다', '짧은 시간에 요청이 너무 많습니다. 잠시 후 다시 시도하세요.', { detail })
  if (status >= 500) {
    return new ApiError('서버 오류', `${config.label} 서버에 일시적인 문제가 있습니다. 잠시 후 다시 시도하세요.`, { detail })
  }
  return new ApiError('요청 실패', `알 수 없는 오류가 발생했습니다. (HTTP ${status})`, { detail })
}

function networkError(error) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
    return new ApiError('시간 초과', '응답이 너무 오래 걸립니다. 잠시 후 다시 시도하세요.', { status: 504 })
  }
  return new ApiError('네트워크 오류', 'AI 서버에 연결하지 못했습니다. 잠시 후 다시 시도하세요.', { detail: error?.message ?? '' })
}

// ---------- OpenAI / Upstage (fetch) ----------

async function requestJson(config, url, { method = 'GET', body, timeout = REQUEST_TIMEOUT_MS } = {}) {
  let res
  try {
    res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${config.apiKey}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
    })
  } catch (error) {
    throw networkError(error)
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw httpError(config, res.status, data?.error?.code, data?.error?.message ?? '')
  return data
}

const openai = {
  verify: (config) => requestJson(config, 'https://api.openai.com/v1/models', { timeout: VERIFY_TIMEOUT_MS }),
  async generate(config, { system, user }) {
    const data = await requestJson(config, 'https://api.openai.com/v1/responses', {
      method: 'POST',
      body: { model: config.model, instructions: system, input: [{ role: 'user', content: user }], store: false },
    })
    if (data.status === 'failed' || data.error) {
      throw new ApiError('응답 실패', '모델이 답변을 만들지 못했습니다. 잠시 후 다시 시도하세요.', { detail: data.error?.message ?? '' })
    }
    // Raw REST responses have no `output_text` (SDK-only): collect text from `output`.
    const parts = []
    for (const item of data.output ?? []) {
      if (item.type !== 'message') continue
      for (const part of item.content ?? []) {
        if (part.type === 'output_text') parts.push(part.text)
        else if (part.type === 'refusal') parts.push(part.refusal)
      }
    }
    return { text: parts.join('\n').trim(), truncated: data.status === 'incomplete' }
  },
}

const upstage = {
  verify: (config) => requestJson(config, 'https://api.upstage.ai/v1/models', { timeout: VERIFY_TIMEOUT_MS }),
  async generate(config, { system, user }) {
    const data = await requestJson(config, 'https://api.upstage.ai/v1/chat/completions', {
      method: 'POST',
      body: {
        model: config.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      },
    })
    const choice = data?.choices?.[0]
    return { text: (choice?.message?.content ?? '').trim(), truncated: choice?.finish_reason === 'length' }
  },
}

// ---------- Claude (official SDK, Messages API) ----------

function claudeError(config, error) {
  if (error instanceof ApiError) return error
  if (error instanceof Anthropic.APIConnectionTimeoutError) return networkError({ name: 'TimeoutError' })
  if (error instanceof Anthropic.APIConnectionError) return networkError(error)
  if (error instanceof Anthropic.AuthenticationError) return authError(config, error.message)
  if (error instanceof Anthropic.APIError && error.status) {
    if (error.status === 529) {
      return new ApiError('서버 혼잡', 'Claude 서버가 혼잡합니다. 잠시 후 다시 시도하세요.', { detail: error.message })
    }
    return httpError(config, error.status, error.type, error.message)
  }
  return error
}

// Models that accept server-side refusal fallbacks and the effort setting.
const CLAUDE_FALLBACK_MODELS = /^claude-(opus-5-5|opus-5|fable-5-[12]|sonnet-5-5)$/
const CLAUDE_EFFORT_MODELS = /^claude-(opus|sonnet|haiku|fable)-5/

const claude = {
  async verify(config) {
    try {
      const client = new Anthropic({ apiKey: config.apiKey, timeout: VERIFY_TIMEOUT_MS, maxRetries: 0 })
      return await client.models.list({ limit: 1 })
    } catch (error) {
      throw claudeError(config, error)
    }
  },
  async generate(config, { system, user }) {
    const params = { model: config.model, max_tokens: 16000, system, messages: [{ role: 'user', content: user }] }
    if (CLAUDE_EFFORT_MODELS.test(config.model)) params.output_config = { effort: 'medium' }
    if (CLAUDE_FALLBACK_MODELS.test(config.model)) {
      params.betas = ['server-side-fallback-2026-07-01']
      params.fallbacks = 'default'
    }
    let res
    try {
      const client = new Anthropic({ apiKey: config.apiKey, timeout: REQUEST_TIMEOUT_MS, maxRetries: 0 })
      res = await client.beta.messages.create(params)
    } catch (error) {
      throw claudeError(config, error)
    }
    if (res.stop_reason === 'refusal') {
      throw new ApiError('답변 거절', 'AI가 이 요청에 답할 수 없다고 판단했습니다. 질문 내용을 바꿔 다시 시도하세요.', {
        detail: res.stop_details?.explanation ?? '',
      })
    }
    const text = res.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('')
      .trim()
    return { text, truncated: res.stop_reason === 'max_tokens' }
  },
}

const clients = { openai, upstage, claude }

// ---------- login and daily limit ----------

/** The Firebase user of the ID token, checked by Google. */
async function signedInUser(config, request) {
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) throw new ApiError('로그인 필요', '로그인한 뒤 다시 시도하세요.', { status: 401 })
  if (!config.firebaseKey) {
    throw new ApiError('설정 오류', '서버에 VITE_FIREBASE_API_KEY가 없어 로그인을 확인할 수 없습니다.', { fatal: true, status: 500 })
  }
  let res
  try {
    res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(config.firebaseKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    })
  } catch (error) {
    throw networkError(error)
  }
  const data = await res.json().catch(() => null)
  const user = data?.users?.[0]
  if (!res.ok || !user?.localId) {
    throw new ApiError('로그인 만료', '로그인이 만료되었어요. 페이지를 새로고침한 뒤 다시 시도하세요.', { status: 401 })
  }
  return { uid: user.localId, token }
}

/** Today's count of one daily-limited feature, read with the student's own login (firestore.rules applies). */
async function todayCount(config, { uid, token }, field) {
  const day = Math.floor((Date.now() + 9 * 60 * 60 * 1000) / 86_400_000) // Korean time, as in src/store.js
  const url = `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents/dailyCounts/${uid}_${day}`
  let res
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS) })
  } catch (error) {
    throw networkError(error)
  }
  if (res.status === 404) return 0
  if (!res.ok) {
    throw new ApiError('횟수 확인 실패', '오늘 사용한 횟수를 확인하지 못했어요. Firestore 보안 규칙을 확인하세요.', { status: 502 })
  }
  const data = await res.json()
  return Number(data.fields?.[field]?.integerValue ?? 0)
}

// ---------- handler ----------

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })

const fail = (error) =>
  json(error.status ?? 500, {
    error: { label: error.label ?? '요청 실패', message: error.message, detail: error.detail ?? '', fatal: Boolean(error.fatal) },
  })

export default async function handler(request) {
  if (request.method !== 'POST') return json(405, { error: { label: '잘못된 요청', message: 'POST로 요청하세요.' } })
  const config = settings()
  try {
    if (!config.provider) {
      throw new ApiError('설정 오류', 'AI_PROVIDER는 openai, claude, upstage 중 하나여야 합니다.', { fatal: true, status: 500 })
    }
    if (!config.apiKey) {
      throw new ApiError('키 미설정', '서버에 AI_API_KEY가 없습니다. Netlify 환경 변수(로컬은 .env.local)에 AI_PROVIDER와 AI_API_KEY를 입력하세요.', {
        fatal: true,
        status: 500,
      })
    }
    const user = await signedInUser(config, request)
    const body = await request.json().catch(() => ({}))
    const about = { provider: config.providerId, label: config.label, model: config.model }

    if (body.action === 'status') {
      await clients[config.providerId].verify(config)
      return json(200, about)
    }

    if (body.action === 'generate') {
      const kind = KINDS[body.kind]
      if (!kind) throw new ApiError('잘못된 요청', '알 수 없는 요청 종류입니다.', { status: 400 })
      if (typeof body.user !== 'string' || !body.user.trim() || body.user.length > kind.maxUser) {
        throw new ApiError('잘못된 요청', '보낸 내용이 비어 있거나 너무 깁니다.', { status: 400 })
      }
      if (kind.counter && (await todayCount(config, user, kind.counter)) >= DAILY_LIMIT) {
        throw new ApiError('오늘 횟수 끝', `오늘 사용할 수 있는 ${DAILY_LIMIT}번을 모두 사용했어요. 내일 다시 시도하세요.`, { status: 429 })
      }
      const { text, truncated } = await clients[config.providerId].generate(config, { system: kind.system, user: body.user })
      if (!text) throw new ApiError('빈 응답', 'AI가 빈 답변을 보냈습니다. 다시 시도하세요.')
      return json(200, { ...about, text: truncated ? `${text}\n\n_(답변이 길이 제한으로 중간에 끊겼습니다.)_` : text })
    }

    throw new ApiError('잘못된 요청', '알 수 없는 요청입니다.', { status: 400 })
  } catch (error) {
    if (!(error instanceof ApiError)) console.error(error)
    return fail(error instanceof ApiError ? error : new ApiError('서버 오류', '요청을 처리하지 못했습니다. 잠시 후 다시 시도하세요.', { status: 500 }))
  }
}
