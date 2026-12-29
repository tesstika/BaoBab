import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, isPreview, mode }) => {
  const env = loadEnv(mode, process.cwd(), ['SITE_DEMO', 'VITE_SITE_DEMO'])
  const demo =
    mode === 'demo' ||
    (process.env.SITE_DEMO ?? process.env.VITE_SITE_DEMO ?? env.VITE_SITE_DEMO ?? env.SITE_DEMO) === 'true'
  return {
    define: { __SITE_DEMO__: demo },
    build: { outDir: mode === 'demo' ? 'tmp/demo' : 'dist' },
    server: {
      proxy:
        command === 'serve' && !isPreview
          ? {
              '/api': {
                target: 'http://localhost:3001',
                configure(proxy) {
                  // A missing dev backend is expected for a standalone Vite session.
                  proxy.on('error', (_, req, res) => {
                    if (req.url === '/api/health' && 'writeHead' in res && !res.headersSent)
                      res
                        .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
                        .end('{"ok":false}')
                  })
                },
              },
            }
          : undefined,
    },
  }
})
