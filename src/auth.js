// Login helpers (Firebase Authentication): Google, and email + password (students sign up themselves).
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { auth, firebaseReady, googleProvider, missingFirebaseEnv } from './firebaseConfig.js'

export class AuthError extends Error {}

const FIREBASE_MISSING_MESSAGE = `Firebase 설정값이 없습니다. .env.local에 ${missingFirebaseEnv.join(', ')} 값을 입력한 뒤 개발 서버를 재시작하세요.`

function friendlyAuthError(error) {
  switch (error?.code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return null // the user closed the popup: nothing to report
    case 'auth/popup-blocked':
      return '브라우저가 로그인 팝업을 막았습니다. 주소창의 팝업 차단을 해제한 뒤 다시 시도하세요.'
    case 'auth/unauthorized-domain':
      return `이 주소(${location.hostname})는 Firebase에 등록되지 않았습니다. Firebase 콘솔 > Authentication > 설정 > 승인된 도메인에 추가하세요.`
    case 'auth/operation-not-allowed':
      return '이 로그인 방법이 꺼져 있습니다. Firebase 콘솔 > Authentication > 로그인 방법에서 사용 설정하세요.'
    // email + password
    case 'auth/invalid-email':
      return '이메일 주소 형식이 올바르지 않아요. 다시 확인해 주세요.'
    case 'auth/missing-password':
      return '비밀번호를 입력해 주세요.'
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return '이메일 또는 비밀번호가 맞지 않아요. 처음이라면 위에서 회원가입을 선택해 주세요.'
    case 'auth/email-already-in-use':
      return '이미 가입된 이메일이에요. 로그인을 선택해 로그인해 주세요. Google 계정으로 가입했다면 Google 로그인 버튼을 눌러 주세요.'
    case 'auth/weak-password':
      return '비밀번호가 너무 짧아요. 6자 이상으로 정해 주세요.'
    case 'auth/too-many-requests':
      return '시도가 너무 많아 잠시 막혔어요. 몇 분 뒤 다시 시도해 주세요.'
    case 'auth/user-disabled':
      return '사용이 중지된 계정이에요. 선생님께 문의해 주세요.'
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
      return 'Firebase API 키가 올바르지 않습니다. .env.local의 VITE_FIREBASE_API_KEY를 확인하세요.'
    case 'auth/network-request-failed':
      return '네트워크 오류로 로그인하지 못했습니다. 인터넷 연결을 확인하세요.'
    default:
      return `로그인하지 못했습니다. (${error?.code ?? error?.message ?? '알 수 없는 오류'})`
  }
}

/** Open the Google login popup. Returns the user, or null if the popup was closed. */
export async function signInWithGoogle() {
  if (!firebaseReady) throw new AuthError(FIREBASE_MISSING_MESSAGE)
  try {
    const result = await signInWithPopup(auth, googleProvider)
    return result.user
  } catch (error) {
    const message = friendlyAuthError(error)
    if (!message) return null
    console.error(error)
    throw new AuthError(message)
  }
}

function requireFirebase() {
  if (!firebaseReady) throw new AuthError(FIREBASE_MISSING_MESSAGE)
}

function toAuthError(error) {
  console.error(error)
  return new AuthError(friendlyAuthError(error) ?? '로그인하지 못했습니다.')
}

/** Log in with an email and password made on this site. */
export async function signInWithEmail(email, password) {
  requireFirebase()
  try {
    return (await signInWithEmailAndPassword(auth, email.trim(), password)).user
  } catch (error) {
    throw toAuthError(error)
  }
}

/**
 * Sign up with an email and password. The name is saved as the account's display name,
 * so records and the teacher dashboard show it (Google accounts get theirs from Google).
 */
export async function signUpWithEmail({ name, email, password }) {
  requireFirebase()
  let user
  try {
    user = (await createUserWithEmailAndPassword(auth, email.trim(), password)).user
  } catch (error) {
    throw toAuthError(error)
  }
  try {
    await updateProfile(user, { displayName: name.trim() })
    await user.reload()
  } catch (error) {
    // The account exists; only the name is missing. Records then show the email instead.
    console.warn('Could not save the name:', error)
  }
  return auth.currentUser ?? user
}

/** Send the "reset your password" email. */
export async function sendPasswordReset(email) {
  requireFirebase()
  try {
    await sendPasswordResetEmail(auth, email.trim())
  } catch (error) {
    // Firebase does not say whether an email is registered; only report real problems.
    if (error?.code === 'auth/user-not-found') return
    throw toAuthError(error)
  }
}

export async function signOutUser() {
  if (auth) await signOut(auth)
}

/** Call back with the user (or null) now and whenever the login state changes. */
export function watchUser(callback) {
  if (!firebaseReady) {
    callback(null)
    return () => {}
  }
  return onAuthStateChanged(auth, callback)
}

// ---------- administrators (teachers) ----------
// VITE_ADMIN_UIDS: comma-separated Firebase Auth UIDs.
// This only controls what the browser shows; Firestore rules (firestore.rules) must use the same UIDs
// so that data is actually protected.
export const ADMIN_UIDS = (import.meta.env.VITE_ADMIN_UIDS ?? '')
  .split(/[,\s]+/)
  .map((uid) => uid.trim())
  .filter(Boolean)

export function isAdmin(user) {
  return Boolean(user && ADMIN_UIDS.includes(user.uid))
}

/** Resolve with an administrator; anyone else goes back to the main page. */
export async function requireAdmin() {
  const user = await requireLogin()
  if (!isAdmin(user)) {
    location.replace('/')
    return new Promise(() => {}) // stop here while the page navigates away
  }
  return user
}

/** Resolve with the logged-in user, or send the visitor back to the main page to log in. */
export function requireLogin() {
  return new Promise((resolve) => {
    if (!firebaseReady) {
      location.replace('/?login=required')
      return
    }
    const stop = onAuthStateChanged(auth, (user) => {
      stop()
      if (user) resolve(user)
      else location.replace('/?login=required')
    })
  })
}

/** Fill the header user chip (#user-avatar, #user-name, #user-email) and wire #logout-button. */
export function showUserInHeader(user) {
  const name = user.displayName || user.email?.split('@')[0] || '사용자'
  const avatar = document.querySelector('#user-avatar')
  document.querySelector('#user-name').textContent = name
  document.querySelector('#user-email').textContent = user.email ?? ''
  if (avatar) {
    if (user.photoURL) {
      const img = document.createElement('img')
      img.src = user.photoURL
      img.alt = ''
      img.referrerPolicy = 'no-referrer'
      avatar.replaceChildren(img)
    } else {
      avatar.textContent = name.slice(0, 1)
    }
  }
  document.querySelector('#logout-button')?.addEventListener('click', async () => {
    await signOutUser()
    location.replace('/')
  })
}

export { FIREBASE_MISSING_MESSAGE }
