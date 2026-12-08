import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const page = (file) => fileURLToPath(new URL(file, import.meta.url))

export default defineConfig({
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
