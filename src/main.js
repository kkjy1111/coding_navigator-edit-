// Student page (student.html): student activities
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import '@fontsource-variable/jetbrains-mono'
import './styles.css'
import './app.css'
import './student.css'
import { setupTabs } from './tabs.js'
import { checkAi } from './ai-status.js'
import { setupFeedback } from './feedback.js'
import { setupAnalysis } from './analysis.js'
import { setupProject } from './project.js'
import { requireLogin, showUserInHeader } from './auth.js'

setupTabs(document.querySelector('.tabs'))

async function start() {
  // Only logged-in users can use this page (others go back to the main page).
  const user = await requireLogin()
  document.body.dataset.auth = 'ok'
  showUserInHeader(user)

  const analysis = setupAnalysis()
  setupFeedback({ onQuestionAdded: () => analysis.refresh() })
  setupProject()

  // Verify the API key; AI buttons stay disabled until this succeeds.
  checkAi()
}

start()
