import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter, type RouteObject } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { vi } from 'vitest'

import type { Sessao } from '@/application/portas/armazenamento-sessao'
import { rotas } from '@/presentation/app/rotas'
import { type CasosDeUso, ContextoCasosDeUso } from '@/presentation/contexto/casos-de-uso'

/**
 * Casos de uso falsos e uma sessão controlável, para testar telas sem API nem rede.
 * Sobrescreva só o que o teste precisar.
 */
export function criarCasosDeUsoFalsos(sessaoInicial: Sessao | null = null) {
  let sessao = sessaoInicial
  const ouvintes = new Set<(s: Sessao | null) => void>()
  const definirSessao = (nova: Sessao | null) => {
    sessao = nova
    ouvintes.forEach((ouvinte) => ouvinte(nova))
  }

  const casos: CasosDeUso = {
    autenticacao: {
      entrar: { executar: vi.fn() },
      sair: {
        executar: vi.fn(() => {
          definirSessao(null)
          return Promise.resolve()
        }),
      },
      sessao: {
        atual: () => sessao,
        observar: (ouvinte) => {
          ouvintes.add(ouvinte)
          return () => ouvintes.delete(ouvinte)
        },
      },
      alterarSenha: { executar: vi.fn() },
    },
    usuarios: {
      listar: { executar: vi.fn() },
      buscar: { executar: vi.fn() },
      salvar: { executar: vi.fn() },
      alterarStatus: { executar: vi.fn() },
      redefinirSenha: { executar: vi.fn() },
    },
    auditoria: {
      listar: { executar: vi.fn() },
    },
    gestao: {
      apoio: { listar: vi.fn(), todos: vi.fn(), salvar: vi.fn(), alterarAtivo: vi.fn() },
      agentes: {
        listar: vi.fn(),
        buscar: vi.fn(),
        salvar: vi.fn(),
        alterarSituacao: vi.fn(),
        criarAcesso: vi.fn(),
        excluir: vi.fn(),
      },
      taloes: {
        listar: vi.fn(),
        buscar: vi.fn(),
        salvar: vi.fn(),
        cadastrarEmLote: vi.fn(),
        alterarAtivo: vi.fn(),
        entregar: vi.fn(),
        encerrar: vi.fn(),
        historico: vi.fn(),
        excluir: vi.fn(),
        extrato: vi.fn(),
      },
      me: {
        meuCadastro: vi.fn(),
        meusTaloes: vi.fn(),
        meuTalao: vi.fn(),
        minhasAssociacoes: vi.fn(),
        meuExtrato: vi.fn(),
      },
    },
    financeiro: {
      prestacoes: { listar: vi.fn(), total: vi.fn(), registrar: vi.fn(), estornar: vi.fn() },
      painel: { carregar: vi.fn() },
      relatorios: { gerar: vi.fn(), arquivo: vi.fn() },
      meu: { minhasPrestacoes: vi.fn(), meuResumo: vi.fn(), minhasEntregas: vi.fn() },
    },
    integracoes: {
      emails: {
        habilitado: vi.fn(async () => true),
        enviar: vi.fn(),
        reenviar: vi.fn(),
        listar: vi.fn(),
      },
      importacoes: {
        enviar: vi.fn(),
        previa: vi.fn(),
        confirmar: vi.fn(),
        descartar: vi.fn(),
        buscar: vi.fn(),
        listar: vi.fn(),
        linhas: vi.fn(),
        modelo: vi.fn(),
      },
      recuperacao: {
        disponivel: vi.fn(async () => false),
        solicitar: vi.fn(),
        redefinir: vi.fn(),
      },
    },
  }
  return { casos, definirSessao }
}

/**
 * No app, as telas chegam sob demanda (`lazy`). Nos testes elas já vêm carregadas: o que se testa
 * é a tela, e não a espera pelo arquivo dela. Carregadas uma vez, para todos os testes do arquivo.
 */
async function carregarTelas(lista: RouteObject[]): Promise<RouteObject[]> {
  return Promise.all(
    lista.map(async (rota) => {
      const { lazy, children, ...resto } = rota
      const carregado = typeof lazy === 'function' ? await lazy() : {}
      return {
        ...resto,
        ...carregado,
        ...(children && { children: await carregarTelas(children) }),
      } as RouteObject
    }),
  )
}

const rotasCarregadas = await carregarTelas(rotas)

/** Sessões prontas para os testes de tela. */
export function sessaoDe(perfil: Sessao['usuario']['perfil'], nome = 'Maria da Silva'): Sessao {
  return { token: 'tk', usuario: { id: 'u1', login: 'maria', nome, perfil } }
}

export function renderizarEm(caminho: string, casos: CasosDeUso) {
  const roteador = createMemoryRouter(rotasCarregadas, { initialEntries: [caminho] })
  const clienteConsultas = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <ContextoCasosDeUso value={casos}>
      <QueryClientProvider client={clienteConsultas}>
        <RouterProvider router={roteador} />
      </QueryClientProvider>
    </ContextoCasosDeUso>,
  )
  return { roteador }
}
