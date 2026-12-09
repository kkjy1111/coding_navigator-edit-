// Teacher page (teacherMonitor.html): monitoring dashboard
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import '@fontsource-variable/jetbrains-mono'
import './styles.css'
import './app.css'
import './practice.css'
import './teacher.css'
import { setupTabs } from './tabs.js'
import { setupTeacherDashboard } from './teacher-dashboard.js'
import { setupAnswerView } from './teacher-answers.js'
import { requireAdmin, showUserInHeader } from './auth.js'

setupTabs(document.querySelector('.tabs'))

async function start() {
  // Administrators (VITE_ADMIN_UIDS) only; everyone else goes back to the main page.
  const user = await requireAdmin()
  document.body.dataset.auth = 'ok'
  showUserInHeader(user)
  setupTeacherDashboard()
  setupAnswerView()
}

start()
