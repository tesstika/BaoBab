import { defineConfig } from 'vite'
export default defineConfig(({ command, isPreview }) => ({
  server: { proxy: command === 'serve' && !isPreview ? { '/api': 'http://localhost:3001' } : undefined },
}))
