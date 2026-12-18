import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = dirname(fileURLToPath(import.meta.url))
const localLayers = new Set(
  process.env.CI
    ? []
    : (process.env.LOCAL_LAYERS || '')
        .split(',')
        .map(item => item.trim())
        .filter(Boolean),
)

const localCoreDir = join(currentDir, '../sgi-core-frontend')
const coreExtend =
  localLayers.has('core') && existsSync(localCoreDir)
    ? localCoreDir
    : '@jonaslimadev/sgi-core-frontend'

export default defineNuxtConfig({
  $meta: {
    name: 'gerencia-estacionamento',
  },

  extends: [coreExtend],

  runtimeConfig: {
    public: {
      estacionamentoApiBase:
        process.env.NUXT_PUBLIC_ESTACIONAMENTO_API_BASE || 'http://localhost:8001',
    },
  },
})