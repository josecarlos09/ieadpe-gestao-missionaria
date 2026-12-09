import { describe, expect, it } from 'vitest'

import { senhaForte } from '@/domain/entidades/usuario'

import { gerarSenha } from './gerar-senha'

describe('gerarSenha', () => {
  it('sempre cumpre a regra da API', () => {
    for (let vez = 0; vez < 200; vez++) {
      const senha = gerarSenha()
      expect(senhaForte(senha), senha).toBe(true)
    }
  })
})
