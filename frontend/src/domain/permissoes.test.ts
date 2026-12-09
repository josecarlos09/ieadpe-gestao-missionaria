import { describe, expect, it } from 'vitest'

import { PERFIS_ADMINISTRATIVOS, PERFIS_USUARIO } from './entidades/enumeracoes'
import { ACOES, podeExecutar } from './permissoes'

describe('podeExecutar', () => {
  it('libera tudo o que é administrativo para os quatro perfis administrativos', () => {
    for (const perfil of PERFIS_ADMINISTRATIVOS) {
      expect(podeExecutar(perfil, 'usuarios:gerenciar')).toBe(true)
      expect(podeExecutar(perfil, 'auditoria:ver')).toBe(true)
      expect(podeExecutar(perfil, 'painel:ver')).toBe(true)
    }
  })

  it('o AGENTE só vê os próprios dados', () => {
    const permitidas = ACOES.filter((acao) => podeExecutar('AGENTE', acao))
    expect(permitidas).toEqual(['meus-dados:ver', 'conta:gerenciar'])
  })

  it('todos os perfis gerenciam a própria conta', () => {
    expect(PERFIS_USUARIO.every((perfil) => podeExecutar(perfil, 'conta:gerenciar'))).toBe(true)
  })

  it('os perfis administrativos não usam a área do agente', () => {
    for (const perfil of PERFIS_ADMINISTRATIVOS) {
      expect(podeExecutar(perfil, 'meus-dados:ver')).toBe(false)
    }
  })
})
