// New Colab notebook with a chosen file name (03 프로젝트 제출, step ①).
//
// Colab's own "new notebook" address (COLAB_NEW_URL) cannot set the file name, so the
// notebook is created in the student's own Google Drive with the Drive API and then
// opened in Colab by its file id.
//
// What this needs:
// - Google Cloud console (the Firebase project's own project): "Google Drive API" enabled.
// - The student's consent in a Google popup. Only the scope drive.file is requested:
//   this site can use the files it creates itself, and nothing else in the Drive.
// When either is missing, createColabNotebook() throws a ColabError and the page offers
// the empty-notebook address instead.
import { GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth'
import { auth } from './firebaseConfig.js'

/** Colab's "new notebook" address: an empty notebook named Untitled. */
export const COLAB_NEW_URL = 'https://colab.research.google.com/#create=true'

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name'
const COLAB_MIME = 'application/vnd.google.colaboratory'
const TOKEN_MINUTES = 45 // Google access tokens last one hour

// An empty Python notebook with one code cell, as Colab itself makes it.
const EMPTY_NOTEBOOK = JSON.stringify({
  nbformat: 4,
  nbformat_minor: 0,
  metadata: { colab: { provenance: [] }, kernelspec: { name: 'python3', display_name: 'Python 3' }, language_info: { name: 'python' } },
  cells: [{ cell_type: 'code', execution_count: null, metadata: {}, outputs: [], source: [] }],
})

/** A problem the student can read (the message is shown on the page). */
export class ColabError extends Error {}

/**
 * File name "[프로젝트 제목]_학번이름" (without .ipynb).
 * Letters that file names cannot have ( \ / : * ? " < > | ) are left out, so the name
 * stays the same when the student later downloads the notebook from Colab.
 */
export function colabFileName(title, who) {
  const clean = (text) => text.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim()
  return `[${clean(title)}]_${clean(who)}`
}

// ---------- permission ----------

let cached = null // { token, expiresAt }
// After Google said the permission was not given, show the full consent screen again,
// so that the student can tick the Google Drive item this time.
let askAgain = false

function popupMessage(error) {
  switch (error?.code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '구글 권한 창이 닫혀서 파일을 만들지 못했어요.'
    case 'auth/popup-blocked':
      return '브라우저가 구글 권한 창(팝업)을 막았어요. 주소창의 팝업 차단을 해제한 뒤 다시 눌러 주세요.'
    case 'auth/user-mismatch':
      return '이 사이트에 로그인한 것과 같은 구글 계정을 골라 주세요.'
    default:
      return `구글 드라이브 권한을 받지 못했어요. (${error?.code ?? error?.message ?? '알 수 없는 오류'})`
  }
}

/** Ask Google (popup) for permission to create files in the signed-in student's own Drive. */
async function driveToken() {
  if (cached && cached.expiresAt > Date.now()) return cached.token
  const user = auth?.currentUser
  if (!user) throw new ColabError('로그인이 필요해요.')
  // The Drive permission comes from a Google account; an email + password account has none.
  if (!user.providerData.some((p) => p.providerId === 'google.com')) {
    throw new ColabError('구글 계정으로 로그인하지 않고, 이메일로 가입한 계정은 구글 드라이브에 파일을 바로 만들 수 없어요.')
  }

  const provider = new GoogleAuthProvider()
  provider.addScope(DRIVE_SCOPE)
  provider.setCustomParameters({
    ...(user.email ? { login_hint: user.email } : {}),
    ...(askAgain ? { prompt: 'consent' } : {}),
  })
  let result
  try {
    // "re-authenticate" keeps the student signed in and only accepts the same Google account,
    // so the file is always made in the Drive of the account used on this site.
    result = await reauthenticateWithPopup(user, provider)
  } catch (error) {
    console.error(error)
    throw new ColabError(popupMessage(error))
  }
  const token = GoogleAuthProvider.credentialFromResult(result)?.accessToken
  if (!token) throw new ColabError('구글 드라이브 권한을 받지 못했어요.')
  cached = { token, expiresAt: Date.now() + TOKEN_MINUTES * 60 * 1000 }
  return token
}

/** Tell apart the usual reasons Google refuses (the error JSON of Google APIs). */
function driveErrorMessage(status, error) {
  const message = String(error.message ?? '')
  const reasons = [
    ...(error.errors ?? []).map((e) => e.reason),
    ...(error.details ?? []).map((d) => d.reason),
    error.status,
  ]
    .filter(Boolean)
    .join(' ')
  const has = (...words) => words.some((word) => reasons.includes(word) || message.includes(word))

  if (has('SERVICE_DISABLED', 'accessNotConfigured', 'has not been used', 'is disabled')) {
    const project = message.match(/project (\d+)/)?.[1]
    return (
      'Google Drive API가 이 사이트의 Google 프로젝트에서 아직 켜져 있지 않아요.' +
      (project ? ` (프로젝트 번호 ${project})` : '') +
      ' 방금 켰다면 5분쯤 뒤 다시 눌러 보고, 계속되면 선생님께 알려 주세요.'
    )
  }
  if (has('ACCESS_TOKEN_SCOPE_INSUFFICIENT', 'insufficientPermissions', 'insufficient authentication scopes', 'Insufficient Permission')) {
    askAgain = true
    return "구글 권한 창에서 '구글 드라이브' 항목을 허용하지 않았어요. 다시 누르면 권한 창이 다시 떠요. 드라이브 항목에 체크한 뒤 '계속'을 눌러 주세요."
  }
  if (status === 401) return '구글 로그인 정보가 만료됐어요. 다시 눌러 주세요.'
  return `구글 드라이브에 파일을 만들지 못했어요. (오류 ${status}${message ? ` · ${message}` : ''})`
}

// ---------- create ----------

/**
 * Create an empty notebook called `${name}.ipynb` in the student's Google Drive.
 * @returns {Promise<{ id: string, name: string, url: string }>} url opens the notebook in Colab
 * @throws {ColabError}
 */
export async function createColabNotebook(name) {
  const token = await driveToken()
  const boundary = `codeguide-${crypto.randomUUID()}`
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify({ name: `${name}.ipynb`, mimeType: COLAB_MIME }),
    `--${boundary}`,
    `Content-Type: ${COLAB_MIME}`,
    '',
    EMPTY_NOTEBOOK,
    `--${boundary}--`,
    '',
  ].join('\r\n')

  let response
  try {
    response = await fetch(UPLOAD_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    })
  } catch (error) {
    console.error(error)
    throw new ColabError('네트워크 문제로 구글 드라이브에 연결하지 못했어요.')
  }

  if (!response.ok) {
    cached = null // ask for permission again next time
    const error = (await response.json().catch(() => null))?.error ?? {}
    console.error('Google Drive API', response.status, error)
    throw new ColabError(driveErrorMessage(response.status, error))
  }

  askAgain = false
  const file = await response.json()
  return { id: file.id, name: file.name, url: `https://colab.research.google.com/drive/${file.id}` }
}
