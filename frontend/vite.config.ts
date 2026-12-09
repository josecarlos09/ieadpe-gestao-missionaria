import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Para onde o servidor de desenvolvimento encaminha as chamadas /missoes.
// Com o proxy, o navegador fala só com o Vite e não passa pelo CORS durante o desenvolvimento.
const destinoDaApi = process.env.API_PROXY_TARGET ?? 'http://localhost:8088'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rolldownOptions: {
      output: {
        // Bibliotecas em arquivos próprios: mudam pouco, então o navegador as guarda entre uma
        // versão e outra do app, e o arquivo principal fica só com o código do sistema.
        codeSplitting: {
          groups: [
            // O caminho do módulo chega sempre com "/", mesmo no Windows.
            { name: 'react', test: /node_modules\/.*\/(react|react-dom|scheduler)\// },
            { name: 'roteador', test: /node_modules\/.*\/react-router\// },
            { name: 'consultas', test: /node_modules\/.*\/@tanstack\// },
            { name: 'formularios', test: /node_modules\/.*\/(zod|react-hook-form|@hookform)\// },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/missoes': { target: destinoDaApi, changeOrigin: true },
    },
  },
})
