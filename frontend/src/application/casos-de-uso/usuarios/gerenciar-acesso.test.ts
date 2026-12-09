import { describe, expect, it } from 'vitest'

import { ErroValidacao } from '@/application/erros'
import { repositorioUsuariosFalso } from '@/testes/falsos'

import { AlterarStatusUsuario, RedefinirSenhaUsuario } from './gerenciar-acesso'

describe('AlterarStatusUsuario', () => {
  it('repassa a nova situação', async () => {
    const repositorio = repositorioUsuariosFalso()
    await new AlterarStatusUsuario(repositorio).executar('u1', 'INATIVO')
    expect(repositorio.alterarStatus).toHaveBeenCalledWith('u1', 'INATIVO')
  })
})

describe('RedefinirSenhaUsuario', () => {
  it('redefine com senha válida', async () => {
    const repositorio = repositorioUsuariosFalso()
    await new RedefinirSenhaUsuario(repositorio).executar('u1', 'Nova12345')
    expect(repositorio.redefinirSenha).toHaveBeenCalledWith('u1', 'Nova12345')
  })

  it('recusa senha fraca sem chamar a API', async () => {
    const repositorio = repositorioUsuariosFalso()
    await expect(
      new RedefinirSenhaUsuario(repositorio).executar('u1', 'fraca'),
    ).rejects.toBeInstanceOf(ErroValidacao)
    expect(repositorio.redefinirSenha).not.toHaveBeenCalled()
  })
})
