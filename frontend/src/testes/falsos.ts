import { vi } from 'vitest'

import type { ArmazenamentoSessao, Sessao } from '@/application/portas/armazenamento-sessao'
import type { RepositorioAuditoria } from '@/application/portas/repositorio-auditoria'
import type { RepositorioAutenticacao } from '@/application/portas/repositorio-autenticacao'
import type { RepositorioUsuarios } from '@/application/portas/repositorio-usuarios'
import type { Usuario } from '@/domain/entidades/usuario'

/** Armazenamento de sessão em memória para os testes. */
export function armazenamentoFalso(
  inicial: Sessao | null = null,
): ArmazenamentoSessao & { salva: Sessao | null } {
  return {
    salva: inicial,
    obter() {
      return this.salva
    },
    salvar(sessao) {
      this.salva = sessao
    },
    limpar() {
      this.salva = null
    },
    observar: () => () => {},
  }
}

export function repositorioAutenticacaoFalso(
  sobrescrever: Partial<RepositorioAutenticacao> = {},
): RepositorioAutenticacao {
  return {
    autenticar: vi.fn(),
    obterUsuarioLogado: vi.fn(),
    alterarSenha: vi.fn().mockResolvedValue(undefined),
    encerrarSessao: vi.fn().mockResolvedValue(undefined),
    ...sobrescrever,
  }
}

export function repositorioUsuariosFalso(
  sobrescrever: Partial<RepositorioUsuarios> = {},
): RepositorioUsuarios {
  return {
    listar: vi
      .fn()
      .mockResolvedValue({ itens: [], numero: 0, tamanho: 10, totalItens: 0, totalPaginas: 0 }),
    buscarPorId: vi.fn(),
    cadastrar: vi.fn(),
    atualizar: vi.fn(),
    alterarStatus: vi.fn(),
    redefinirSenha: vi.fn().mockResolvedValue(undefined),
    ...sobrescrever,
  }
}

export function repositorioAuditoriaFalso(
  sobrescrever: Partial<RepositorioAuditoria> = {},
): RepositorioAuditoria {
  return {
    listar: vi.fn().mockResolvedValue({
      itens: [],
      numero: 0,
      tamanho: 20,
      totalItens: 0,
      totalPaginas: 0,
      totalLimitado: false,
    }),
    detalhar: vi.fn(),
    ...sobrescrever,
  }
}

export function usuarioExemplo(sobrescrever: Partial<Usuario> = {}): Usuario {
  return {
    id: 'u1',
    login: 'maria.silva',
    nome: 'Maria da Silva',
    email: 'maria@exemplo.org',
    perfil: 'COORDENACAO',
    status: 'ATIVO',
    criadoEm: new Date(2026, 11, 9, 10, 0),
    atualizadoEm: new Date(2026, 11, 9, 10, 0),
    versao: 0,
    ...sobrescrever,
  }
}
