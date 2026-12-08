// AI client for OpenAI / Claude / Upstage.
//
// WARNING: VITE_ variables are embedded in the browser bundle, so the key is
// visible to anyone who opens the page. Use this only for local testing.
// For deployment, move these requests to a Netlify Function or backend.
//
// Docs
// - OpenAI Responses API: https://developers.openai.com/api/reference/resources/responses/methods/create
// - Claude Messages API (official SDK @anthropic-ai/sdk): https://platform.claude.com/docs
// - Upstage Chat Completions: https://console.upstage.ai/docs/capabilities/chat
export const PROVIDERS = {
  openai: { label: 'OpenAI', defaultModel: 'gpt-6-luna' },
  claude: { label: 'Claude', defaultModel: 'claude-opus-5-5' },
  upstage: { label: 'Upstage', defaultModel: 'solar-pro-4' },
}

const REQUEST_TIMEOUT_MS = 120_000
const VERIFY_TIMEOUT_MS = 15_000

const env = import.meta.env
const providerId = (env.VITE_AI_PROVIDER ?? '').trim().toLowerCase() || 'openai'
const provider = PROVIDERS[providerId]

export const aiConfig = {
  providerId,
  providerValid: Boolean(provider),
  label: provider?.label ?? providerId,
  model: (env.VITE_AI_MODEL ?? '').trim() || provider?.defaultModel || '',
  apiKey: (env.VITE_API_KEY ?? '').trim(),
}

// ---------- errors ----------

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

// Guess which service a key belongs to (only used to explain 401 errors).
function guessProviderFromKey(key) {
  if (key.startsWith('sk-ant-')) return 'claude'
  if (key.startsWith('up_')) return 'upstage'
  if (key.startsWith('sk-')) return 'openai'
  return null
}

function authError(detail) {
  const guessed = guessProviderFromKey(aiConfig.apiKey)
  const mismatch =
    guessed && guessed !== providerId
      ? ` 입력한 키는 ${PROVIDERS[guessed].label} 키로 보입니다. VITE_AI_PROVIDER 값을 확인하세요.`
      : ''
  return new ApiError(
    '인증 실패',
    `${aiConfig.label} API Key가 올바르지 않습니다.${mismatch} .env.local을 고친 뒤 개발 서버를 재시작하세요.`,
    { detail, fatal: true },
  )
}

const QUOTA_CODES = new Set([
  // OpenAI
  'insufficient_quota',
  'credit_balance_exhausted',
  'organization_spend_limit_exceeded',
  'project_spend_limit_exceeded',
  'organization_usage_limit_exceeded',
  // Upstage
  'usage_limit_exceeded',
])

// Map an HTTP error (OpenAI / Upstage / Claude) to a friendly ApiError.
function httpError(status, code, detail) {
  if (status === 401) return authError(detail)
  if (status === 402 || code === 'api_key_is_not_allowed') {
    return new ApiError('크레딧 부족', '남은 크레딧이 없거나 결제 수단이 등록되지 않았습니다. 결제 설정을 확인하세요.', {
      detail,
      fatal: true,
    })
  }
  if (status === 403) {
    return new ApiError('접근 거부', '이 키로는 요청할 수 없습니다. 지원 지역이나 계정 권한을 확인하세요.', {
      detail,
      fatal: true,
    })
  }
  if (status === 404) {
    return new ApiError('모델 없음', `모델(${aiConfig.model})을 찾을 수 없거나 이 키로 사용할 수 없습니다. VITE_AI_MODEL을 확인하세요.`, {
      detail,
    })
  }
  if (status === 400) {
    return new ApiError('잘못된 요청', '요청 형식이나 모델 이름이 올바르지 않습니다.', { detail })
  }
  if (status === 429 && QUOTA_CODES.has(code)) {
    return new ApiError('사용 한도 초과', '사용 한도에 도달했습니다. 결제·한도 설정을 확인하세요. 다시 시도해도 해결되지 않습니다.', {
      detail,
    })
  }
  if (status === 429) {
    return new ApiError('요청 과다', '짧은 시간에 요청이 너무 많습니다. 잠시 후 다시 시도하세요.', { detail })
  }
  if (status >= 500) {
    return new ApiError('서버 오류', `${aiConfig.label} 서버에 일시적인 문제가 있습니다. 잠시 후 다시 시도하세요.`, { detail })
  }
  return new ApiError('요청 실패', `알 수 없는 오류가 발생했습니다. (HTTP ${status})`, { detail })
}

function networkError(error) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
    return new ApiError('시간 초과', '응답이 너무 오래 걸립니다. 잠시 후 다시 시도하세요.')
  }
  return new ApiError(
    '네트워크 오류',
    '서버에 연결하지 못했습니다. 인터넷 연결을 확인하거나, 브라우저 확장 프로그램·학교 네트워크가 요청을 막고 있는지 확인하세요.',
    { detail: error?.message ?? '' },
  )
}

// ---------- fetch helper (OpenAI / Upstage) ----------

async function requestJson(url, { method = 'GET', body, timeout = REQUEST_TIMEOUT_MS } = {}) {
  let res
  try {
    res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${aiConfig.apiKey}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
    })
  } catch (error) {
    throw networkError(error)
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw httpError(res.status, data?.error?.code, data?.error?.message ?? '')
  return data
}

// ---------- OpenAI (Responses API) ----------

const openai = {
  verify: () => requestJson('https://api.openai.com/v1/models', { timeout: VERIFY_TIMEOUT_MS }),

  async generate({ system, user }) {
    const data = await requestJson('https://api.openai.com/v1/responses', {
      method: 'POST',
      body: {
        model: aiConfig.model,
        instructions: system,
        input: [{ role: 'user', content: user }],
        store: false,
      },
    })
    if (data.status === 'failed' || data.error) {
      throw new ApiError('응답 실패', '모델이 답변을 만들지 못했습니다. 잠시 후 다시 시도하세요.', {
        detail: data.error?.message ?? '',
      })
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

// ---------- Upstage (Chat Completions) ----------

const upstage = {
  verify: () => requestJson('https://api.upstage.ai/v1/models', { timeout: VERIFY_TIMEOUT_MS }),

  async generate({ system, user }) {
    const data = await requestJson('https://api.upstage.ai/v1/chat/completions', {
      method: 'POST',
      body: {
        model: aiConfig.model,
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

// The SDK is loaded only when Claude is selected, to keep the page light.
let Anthropic
let anthropicClient
async function getAnthropic() {
  if (!Anthropic) {
    try {
      ;({ default: Anthropic } = await import('@anthropic-ai/sdk'))
    } catch (error) {
      throw networkError(error)
    }
  }
  anthropicClient ??= new Anthropic({
    apiKey: aiConfig.apiKey,
    dangerouslyAllowBrowser: true, // local testing only: the key is exposed in the browser
    timeout: REQUEST_TIMEOUT_MS,
    maxRetries: 1,
  })
  return anthropicClient
}

function claudeError(error) {
  if (!Anthropic || error instanceof ApiError) return error
  if (error instanceof Anthropic.APIConnectionTimeoutError) return networkError({ name: 'TimeoutError' })
  if (error instanceof Anthropic.APIConnectionError) return networkError(error)
  if (error instanceof Anthropic.AuthenticationError) return authError(error.message)
  if (error instanceof Anthropic.APIError && error.status) {
    if (error.status === 529) {
      return new ApiError('서버 혼잡', 'Claude 서버가 혼잡합니다. 잠시 후 다시 시도하세요.', { detail: error.message })
    }
    return httpError(error.status, error.type, error.message)
  }
  return error
}

// Models that accept server-side refusal fallbacks and the effort setting.
const CLAUDE_FALLBACK_MODELS = /^claude-(opus-5-5|opus-5|fable-5-[12]|sonnet-5-5)$/
const CLAUDE_EFFORT_MODELS = /^claude-(opus|sonnet|haiku|fable)-5/

const claude = {
  async verify() {
    try {
      const client = await getAnthropic()
      return await client.models.list({ limit: 1 }, { timeout: VERIFY_TIMEOUT_MS })
    } catch (error) {
      throw claudeError(error)
    }
  },

  async generate({ system, user }) {
    const params = {
      model: aiConfig.model,
      max_tokens: 16000,
      system,
      messages: [{ role: 'user', content: user }],
    }
    if (CLAUDE_EFFORT_MODELS.test(aiConfig.model)) params.output_config = { effort: 'medium' }
    if (CLAUDE_FALLBACK_MODELS.test(aiConfig.model)) {
      params.betas = ['server-side-fallback-2026-07-01']
      params.fallbacks = 'default'
    }

    let res
    try {
      const client = await getAnthropic()
      res = await client.beta.messages.create(params)
    } catch (error) {
      throw claudeError(error)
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

// ---------- public API ----------

/** Check the key with a free "list models" request (no tokens used). */
export async function verifyApiKey() {
  if (!aiConfig.providerValid) {
    throw new ApiError('설정 오류', 'VITE_AI_PROVIDER는 openai, claude, upstage 중 하나여야 합니다.', { fatal: true })
  }
  if (!aiConfig.apiKey) throw new ApiError('키 미설정', '.env.local에 API Key를 입력하세요.', { fatal: true })
  await clients[providerId].verify()
}

/**
 * Send one system + user prompt and return the reply text.
 * @param {{ system: string, user: string }} prompt
 */
export async function generateText(prompt) {
  const { text, truncated } = await clients[providerId].generate(prompt)
  if (!text) {
    throw new ApiError('빈 응답', 'AI가 빈 답변을 보냈습니다. 다시 시도하세요.')
  }
  return truncated ? `${text}\n\n_(답변이 길이 제한으로 중간에 끊겼습니다.)_` : text
}
