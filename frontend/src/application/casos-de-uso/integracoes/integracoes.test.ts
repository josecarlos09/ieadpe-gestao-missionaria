import { describe, expect, it, vi } from 'vitest'

import type { RepositorioRecuperacaoSenha } from '@/application/portas/repositorio-integracoes'

import { RecuperarSenha } from './integracoes'

describe('RecuperarSenha', () => {
  it('exige identificador e confirmação igual', () => {
    const repo = {
      solicitar: vi.fn(),
      redefinir: vi.fn(),
    } as unknown as RepositorioRecuperacaoSenha
    const casos = new RecuperarSenha(repo)
    expect(() => casos.solicitar('  ')).toThrow()
    expect(() => casos.redefinir('tok', 'Senha12345x', 'Outra12345x')).toThrow(/confirmação/)
    expect(() => casos.redefinir('', 'Senha12345x', 'Senha12345x')).toThrow(/link/i)
    expect(repo.redefinir).not.toHaveBeenCalled()
  })
})
