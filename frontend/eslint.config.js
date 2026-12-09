import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/**
 * Regra de dependência da Clean Architecture, verificada pelo lint.
 * As setas só apontam para dentro: presentation/infrastructure -> application -> domain.
 * Apenas "main" (raiz de composição) conhece todas as camadas.
 */
const CAMADAS = ['domain', 'application', 'infrastructure', 'presentation', 'main']

function proibirCamadas(camadaAtual, proibidas, bibliotecasProibidas = []) {
  const padroes = proibidas.map((camada) => ({
    group: [`@/${camada}`, `@/${camada}/**`, `**/${camada}/**`],
    message: `Regra de dependência: "${camadaAtual}" não pode importar de "${camada}".`,
  }))
  if (bibliotecasProibidas.length > 0) {
    padroes.push({
      group: bibliotecasProibidas,
      message: `"${camadaAtual}" não pode depender de framework ou biblioteca de interface.`,
    })
  }
  return { 'no-restricted-imports': ['error', { patterns: padroes }] }
}

const BIBLIOTECAS_DE_INTERFACE = ['react', 'react-*', 'react/**', '@tanstack/*', 'msw', 'msw/*']

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['src/domain/**'],
    rules: proibirCamadas(
      'domain',
      CAMADAS.filter((c) => c !== 'domain'),
      BIBLIOTECAS_DE_INTERFACE,
    ),
  },
  {
    files: ['src/application/**'],
    rules: proibirCamadas(
      'application',
      ['infrastructure', 'presentation', 'main'],
      BIBLIOTECAS_DE_INTERFACE,
    ),
  },
  {
    files: ['src/infrastructure/**'],
    rules: proibirCamadas('infrastructure', ['presentation', 'main']),
  },
  {
    files: ['src/presentation/**'],
    rules: proibirCamadas('presentation', ['infrastructure', 'main']),
  },
])
