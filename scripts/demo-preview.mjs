import { build, preview } from 'vite'

// Use the same isolated output as npm run demo. Leave deployable dist untouched.
export async function demoPreview(options) {
  await build({ mode: 'demo', logLevel: 'error' })
  return preview({ ...options, mode: 'demo' })
}
