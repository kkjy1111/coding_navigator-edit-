import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'

const page = (file) => fileURLToPath(new URL(file, import.meta.url))

// `npm run dev` only: answer /.netlify/functions/ai with the real Netlify Function
// (netlify/functions/ai.mjs), so AI works locally with the key in .env.local (AI_PROVIDER, AI_API_KEY,
// AI_MODEL). On Netlify the function runs on its own and reads the site's environment variables.
function localFunctions() {
  return {
    name: 'local-netlify-functions',
    apply: 'serve',
    configureServer(server) {
      // Every .env.local value (not only VITE_ ones) for the function; real environment variables win.
      const env = loadEnv(server.config.mode, server.config.root, '')
      for (const [key, value] of Object.entries(env)) process.env[key] ??= value

      server.middlewares.use('/.netlify/functions/ai', async (req, res) => {
        try {
          const chunks = []
          for await (const chunk of req) chunks.push(chunk)
          const request = new Request(`http://localhost${req.originalUrl ?? req.url}`, {
            method: req.method,
            headers: req.headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
          })
          const { default: handler } = await server.ssrLoadModule('/netlify/functions/ai.mjs')
          const response = await handler(request)
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (error) {
          console.error(error)
          res.statusCode = 500
          res.end()
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [localFunctions()],
  build: {
    rolldownOptions: {
      input: {
        index: page('./index.html'),
        student: page('./student.html'),
        teacherMonitor: page('./teacherMonitor.html'),
      },
    },
  },
})
