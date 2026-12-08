// Main page (index.html): login entry
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import '@fontsource-variable/jetbrains-mono'
import './styles.css'
import './index.css'
import { showToast } from './toast.js'
import { FIREBASE_MISSING_MESSAGE, isAdmin, signInWithGoogle, signOutUser, watchUser } from './auth.js'
import { firebaseReady } from './firebaseConfig.js'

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

// ---------- Google login ----------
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

function renderUser(user) {
  login.checking.hidden = true
  login.panel.hidden = Boolean(user)
  login.userPanel.hidden = !user
  if (!user) return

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

login.logout.addEventListener('click', async () => {
  await signOutUser()
  showToast('로그아웃했어요.')
})

if (!firebaseReady) showLoginError(FIREBASE_MISSING_MESSAGE)
if (new URLSearchParams(location.search).get('login') === 'required' && firebaseReady) {
  showLoginError('먼저 Google 계정으로 로그인해 주세요.')
}
watchUser(renderUser)
