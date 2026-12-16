import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import type { ProxyOptions } from 'vite'

/**
 * Proxy de desarrollo hacia Azure DevOps.
 *
 * El navegador pide /ado/... y el servidor de Vite reenvía a
 * https://dev.azure.com/{AZDO_ORG}/... agregando el PAT. El token se lee del .env
 * en el servidor (sin prefijo VITE_), así que nunca llega al navegador.
 * En producción, este mismo trabajo lo hará una Azure Function.
 */
function azureDevOpsProxy(env: Record<string, string>): Record<string, ProxyOptions> | undefined {
  if (!env.AZDO_ORG || !env.AZDO_PAT) return undefined
  const token = Buffer.from(`:${env.AZDO_PAT}`).toString('base64')

  return {
    '/ado': {
      target: env.AZDO_BASE_URL || 'https://dev.azure.com',
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/ado/, `/${encodeURIComponent(env.AZDO_ORG)}`),
      headers: { Authorization: `Basic ${token}` },
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // '' = carga TODAS las variables del .env (no solo las VITE_), solo en el servidor.
  const env = loadEnv(mode, process.cwd(), '')
  const proxy = azureDevOpsProxy(env)

  return {
    plugins: [react(), tailwindcss()],
    server: { proxy },
    preview: { proxy },
  }
})
