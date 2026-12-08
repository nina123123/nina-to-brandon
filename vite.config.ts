import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
 * `npm run dev` serves the chat's AI (api/chat.js, a Vercel Function on the live site) at
 * /api/chat too. It answers only with an ANTHROPIC_API_KEY in .env.local (never committed);
 * without one, the Ask page keeps to Nina's pre-written answers, as it would live.
 */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const key of [
        'ANTHROPIC_API_KEY',
        'ANTHROPIC_BASE_URL',
        'CHAT_MODEL',
        'CHAT_DAILY_LIMIT',
        'CHAT_PRIVATE_WORDS',
        'SUPABASE_URL',
        'SUPABASE_PUBLISHABLE_KEY',
      ]) {
        if (env[key] && !process.env[key]) process.env[key] = env[key]
      }
      server.middlewares.use('/api/chat', async (req, res) => {
        try {
          const api = await server.ssrLoadModule('/api/chat.js')
          const handler = api[req.method ?? 'GET']
          if (typeof handler !== 'function') {
            res.statusCode = 405
            res.end()
            return
          }
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(chunk as Buffer)
          const headers = new Headers()
          for (const name of ['content-type', 'origin', 'host']) {
            const value = req.headers[name]
            if (typeof value === 'string') headers.set(name, value)
          }
          headers.set('x-forwarded-for', req.socket.remoteAddress ?? 'local')
          const request = new Request(`http://${req.headers.host ?? 'localhost'}/api/chat`, {
            method: req.method,
            headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
          })
          const response: Response = await handler(request)
          res.statusCode = response.status
          response.headers.forEach((value, name) => res.setHeader(name, value))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (error) {
          server.config.logger.error(`/api/chat: ${error instanceof Error ? error.message : String(error)}`)
          res.statusCode = 500
          res.end()
        }
      })
    },
  }
}

/**
 * Link previews (og:image, og:url in index.html) need the site's full address. On Vercel the
 * build knows it (VERCEL_PROJECT_PRODUCTION_URL); anywhere else set VITE_SITE_URL, e.g.
 * https://example.com. With neither, the addresses stay relative.
 */
function siteUrl(): Plugin {
  return {
    name: 'site-url',
    transformIndexHtml(html) {
      const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
      const url = (process.env.VITE_SITE_URL || (vercel ? `https://${vercel}` : '')).replace(/\/+$/, '')
      return html.replaceAll('%SITE_URL%', url)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the build works at any path: the top of a domain (Vercel) or a sub-folder.
  base: './',
  // Lets several dev servers run side by side without fighting over the dep-optimizer cache.
  cacheDir: process.env.VITE_CACHE_DIR || 'node_modules/.vite',
  plugins: [react(), devApi(), siteUrl()],
})
