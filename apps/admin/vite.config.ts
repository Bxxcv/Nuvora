import { defineConfig, loadEnv } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

type JsonRecord = Record<string, unknown>;

function readRequestBody(req: IncomingMessage): Promise<JsonRecord> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw) as JsonRecord);
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function adminApiDevMiddleware() {
  return async (req: IncomingMessage & { body?: JsonRecord; query?: Record<string, string> }, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/admin')) return next();
    try {
      // @ts-expect-error file JavaScript tanpa deklarasi tipe
      const mod = await import('./api/admin.js');
      const handler = mod.default;
      const url = new URL(req.url, 'http://localhost');
      req.query = Object.fromEntries(url.searchParams.entries());
      if ((req.method || 'GET').toUpperCase() !== 'GET') {
        req.body = await readRequestBody(req);
      }
      await handler(req, res);
    } catch (error) {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
      }
      const message = error instanceof Error ? error.message : 'Gangguan server admin.';
      res.end(JSON.stringify({ code: 'SYS-00', error: `SYS-00 — ${message}` }));
    }
  };
}

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'NEXT_PUBLIC_', 'SUPABASE_']);
  for (const [key, value] of Object.entries(env)) {
    process.env[key] = value;
  }
  const processEnvDefines: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    processEnvDefines[`process.env.${key}`] = JSON.stringify(value);
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'nuvora-admin-api-dev',
        configureServer(server: ViteDevServer) {
          server.middlewares.use(adminApiDevMiddleware());
        },
      },
    ],
    server: { host: process.env.NUVORA_DEV_HOST || '127.0.0.1', allowedHosts: true as const },
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: processEnvDefines,
  };
});
