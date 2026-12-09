import { defineConfig, mergeConfig } from 'vitest/config'

import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/testes/configuracao.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      // CSS fica de fora dos testes, menos o global.css: o teste de contraste lê os tokens dele.
      css: { include: [/estilos[/\\]global\.css/] },
      // Telas inteiras renderizadas em paralelo: em máquina carregada, 5 s por teste é pouco.
      testTimeout: 15_000,
    },
  }),
)
