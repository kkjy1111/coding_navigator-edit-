// Main page (index.html): login entry
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import '@fontsource-variable/jetbrains-mono'
import './styles.css'
import './index.css'
import { showToast } from './toast.js'
import {
  FIREBASE_MISSING_MESSAGE,
  isAdmin,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  watchUser,
} from './auth.js'
import { firebaseReady } from './firebaseConfig.js'
import { saveMyProfile } from './store.js'

// ---------- view switching (home / features) ----------
// Uses the URL hash so the browser back button also works.
// Section ids differ from the hashes so the browser does not jump-scroll.
const views = {
  home: document.querySelector('#view-home'),
  features: document.querySelector('#view-features'),
}
const navLinks = document.querySelectorAll('[data-nav]')

function showView() {
  const name = location.hash === '#features' ? 'features' : 'home'
  for (const [key, el] of Object.entries(views)) el.hidden = key !== name
  for (const link of navLinks) {
    if (link.dataset.nav === name) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  window.scrollTo(0, 0)
}

window.addEventListener('hashchange', showView)
showView()

// ---------- login (Google, or email + password) ----------
// The student / teacher buttons are shown only after logging in.

const login = {
  panel: document.querySelector('#login-panel'),
  button: document.querySelector('#google-login'),
  label: document.querySelector('#google-login-label'),
  checking: document.querySelector('#login-checking'),
  error: document.querySelector('#login-error'),
  userPanel: document.querySelector('#user-panel'),
  avatar: document.querySelector('#user-avatar'),
  name: document.querySelector('#user-name'),
  email: document.querySelector('#user-email'),
  logout: document.querySelector('#logout-button'),
  teacherLink: document.querySelector('#teacher-link'),
}

function showLoginError(message) {
  login.error.textContent = message
  login.error.hidden = !message
}

// Sent back here from a page that needs a login (/?login=required, see requireLogin in auth.js).
const loginRequired = new URLSearchParams(location.search).get('login') === 'required'

function renderUser(user) {
  login.checking.hidden = true
  login.panel.hidden = Boolean(user)
  login.userPanel.hidden = !user
  if (!user) {
    if (loginRequired && firebaseReady && !login.error.textContent) showLoginError('먼저 로그인해 주세요.')
    return
  }
  // Logged in: the notice no longer applies, and a refresh must not bring it back.
  if (loginRequired) {
    showLoginError('')
    history.replaceState(null, '', location.pathname + location.hash)
  }

  const name = user.displayName || user.email?.split('@')[0] || '사용자'
  login.name.textContent = name
  login.email.textContent = user.email ?? ''
  // Teacher dashboard button: administrators (VITE_ADMIN_UIDS) only
  login.teacherLink.hidden = !isAdmin(user)
  if (user.photoURL) {
    const img = document.createElement('img')
    img.src = user.photoURL
    img.alt = ''
    img.referrerPolicy = 'no-referrer'
    login.avatar.replaceChildren(img)
  } else {
    login.avatar.textContent = name.slice(0, 1)
  }
}

login.button.addEventListener('click', async () => {
  showLoginError('')
  login.button.disabled = true
  login.label.textContent = '로그인 중…'
  try {
    const user = await signInWithGoogle()
    if (user) showToast(`${user.displayName ?? '사용자'}님, 환영합니다!`)
  } catch (error) {
    showLoginError(error.message)
  } finally {
    login.button.disabled = false
    login.label.textContent = 'Google 계정으로 로그인'
  }
})

// ---------- email + password ----------

const email = {
  tabs: document.querySelectorAll('.auth-tab'),
  form: document.querySelector('#email-form'),
  classNo: document.querySelector('#email-class'),
  number: document.querySelector('#email-number'),
  name: document.querySelector('#email-name'),
  address: document.querySelector('#email-address'),
  password: document.querySelector('#email-password'),
  password2: document.querySelector('#email-password2'),
  submit: document.querySelector('#email-submit'),
  reset: document.querySelector('#email-reset'),
}
let mode = 'login' // 'login' | 'signup'
let emailBusy = false

function setMode(next) {
  mode = next
  for (const tab of email.tabs) tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode))
  for (const node of email.form.querySelectorAll('[data-only]')) node.hidden = node.dataset.only !== mode
  email.password.autocomplete = mode === 'signup' ? 'new-password' : 'current-password'
  email.submit.textContent = mode === 'signup' ? '회원가입' : '이메일로 로그인'
  showLoginError('')
}

for (const tab of email.tabs) tab.addEventListener('click', () => setMode(tab.dataset.mode))

// 반 1~7, 번호 1~34 (also checked by firestore.rules)
const CLASS_MAX = 7
const NUMBER_MAX = 34

/** "3" -> 3; empty, not a number or outside 1~max -> null */
function smallNumber(input, max) {
  const text = input.value.trim()
  return /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= max ? Number(text) : null
}

/** What is wrong with the form, or '' when it can be sent. */
function formProblem() {
  if (mode === 'signup') {
    if (smallNumber(email.classNo, CLASS_MAX) === null) return `반은 1~${CLASS_MAX}까지의 숫자를 입력해 주세요.`
    if (smallNumber(email.number, NUMBER_MAX) === null) return `번호는 1~${NUMBER_MAX}까지의 숫자를 입력해 주세요.`
    if (!email.name.value.trim()) return '이름을 입력해 주세요.'
  }
  if (!email.address.value.trim()) return '이메일을 입력해 주세요.'
  if (!email.password.value) return '비밀번호를 입력해 주세요.'
  if (mode === 'signup') {
    if (email.password.value.length < 6) return '비밀번호는 6자 이상으로 정해 주세요.'
    if (email.password.value !== email.password2.value) return '비밀번호 확인이 비밀번호와 달라요.'
  }
  return ''
}

email.form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (emailBusy) return
  const problem = formProblem()
  showLoginError(problem)
  if (problem) return

  emailBusy = true
  email.submit.disabled = true
  email.submit.textContent = mode === 'signup' ? '가입하는 중…' : '로그인 중…'
  try {
    if (mode === 'signup') {
      const user = await signUpWithEmail({ name: email.name.value, email: email.address.value, password: email.password.value })
      try {
        // 반·번호·이름 for the teacher (users/{uid}); the teacher can fix them later
        await saveMyProfile({ classNo: smallNumber(email.classNo, CLASS_MAX), number: smallNumber(email.number, NUMBER_MAX), name: email.name.value })
      } catch (error) {
        console.warn('Could not save the class and number:', error)
      }
      renderUser(user) // shows the name saved just now
      showToast(`${user.displayName || '새 친구'}님, 가입을 환영해요!`)
    } else {
      const user = await signInWithEmail(email.address.value, email.password.value)
      showToast(`${user.displayName || '사용자'}님, 환영합니다!`)
    }
    email.password.value = ''
    email.password2.value = ''
  } catch (error) {
    showLoginError(error.message)
  } finally {
    emailBusy = false
    email.submit.disabled = false
    setModeLabel()
  }
})

function setModeLabel() {
  email.submit.textContent = mode === 'signup' ? '회원가입' : '이메일로 로그인'
}

email.reset.addEventListener('click', async () => {
  const address = email.address.value.trim()
  if (!address) {
    showLoginError('비밀번호를 다시 정할 이메일을 위 칸에 먼저 써 주세요.')
    email.address.focus()
    return
  }
  showLoginError('')
  email.reset.disabled = true
  try {
    await sendPasswordReset(address)
    showToast(`${address}(으)로 비밀번호 재설정 메일을 보냈어요. 메일이 없으면 스팸함도 확인해 주세요.`, 7000)
  } catch (error) {
    showLoginError(error.message)
  } finally {
    email.reset.disabled = false
  }
})

login.logout.addEventListener('click', async () => {
  await signOutUser()
  showToast('로그아웃했어요.')
})

if (!firebaseReady) showLoginError(FIREBASE_MISSING_MESSAGE)
watchUser(renderUser)
