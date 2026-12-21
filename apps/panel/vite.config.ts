import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const devHost = process.env.NUVORA_DEV_HOST || '127.0.0.1'

type ApiRequest = IncomingMessage & { query?: Record<string, string>; body?: unknown }
type ApiResponse = ServerResponse & {
  status: (code: number) => ApiResponse
  json: (body: unknown) => ApiResponse
}

function readBody(req: IncomingMessage): Promise<unknown> {
  if (req.method === 'GET' || req.method === 'HEAD') return Promise.resolve(undefined)
  return new Promise((resolve) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      if (!raw) return resolve(undefined)
      try {
        resolve(JSON.parse(raw))
      } catch {
        resolve(raw)
      }
    })
    req.on('error', () => resolve(undefined))
  })
}

function panelDevApi(env: Record<string, string>): Plugin {
  return {
    name: 'nuvora-panel-dev-api',
    apply: 'serve',
    configureServer(server) {
      for (const [key, value] of Object.entries(env)) {
        if (value && process.env[key] === undefined) process.env[key] = value
      }

      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost')
        const match = url.pathname.match(/^\/api\/v2\/panel\/([^/]+)\/?$/)
        if (!match) return next()

        void (async () => {
          const apiRes = res as ApiResponse
          try {
            const mod = (await import(
              pathToFileURL(path.join(rootDir, 'api/v2/panel/[resource].js')).href
            )) as { default: (req: ApiRequest, res: ApiResponse) => Promise<void> }
            const query = Object.fromEntries(url.searchParams.entries())
            const apiReq = req as ApiRequest
            apiReq.query = { ...query, resource: decodeURIComponent(match[1]) }
            apiReq.body = await readBody(req)
            apiRes.status = (code) => {
              res.statusCode = code
              return apiRes
            }
            apiRes.json = (body) => {
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify(body))
              return apiRes
            }
            await mod.default(apiReq, apiRes)
          } catch (err) {
            console.error('[panel-dev-api]', err)
            if (!res.headersSent) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify({
                code: 'SYS-00',
                title: 'Permintaan Panel Merchant Gagal',
                message: 'Server pengembangan API Panel gagal memproses permintaan.',
                action: 'Periksa log terminal lalu coba lagi.',
              }))
            } else {
              res.end()
            }
          }
        })()
      })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), panelDevApi(loadEnv(mode, rootDir, ''))],
  server: { host: devHost, port: 4174, allowedHosts: true as const },
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
}))
