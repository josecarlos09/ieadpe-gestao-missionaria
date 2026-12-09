import { describe, expect, it, vi } from 'vitest'

import { ErroNaoAutenticado, ErroValidacao } from '@/application/erros'
import { armazenamentoFalso, repositorioAutenticacaoFalso } from '@/testes/falsos'

import { Entrar } from './entrar'

const maria = { id: 'u1', login: 'maria', nome: 'Maria', perfil: 'COORDENACAO' as const }

describe('Entrar', () => {
  it('autentica com o login aparado e salva a sessão com o usuário devolvido pelo login', async () => {
    const repositorio = repositorioAutenticacaoFalso({
      autenticar: vi.fn().mockResolvedValue({ token: 'token-123', usuario: maria }),
    })
    const armazenamento = armazenamentoFalso()

    const sessao = await new Entrar(repositorio, armazenamento).executar({
      login: '  maria ',
      senha: 'Senha2026',
    })

    expect(repositorio.autenticar).toHaveBeenCalledWith({ login: 'maria', senha: 'Senha2026' })
    expect(repositorio.obterUsuarioLogado).not.toHaveBeenCalled()
    expect(sessao).toEqual({ token: 'token-123', usuario: maria })
    expect(armazenamento.salva).toEqual(sessao)
  })

  it('exige usuário e senha antes de chamar a API', async () => {
    const repositorio = repositorioAutenticacaoFalso()
    const erro = await new Entrar(repositorio, armazenamentoFalso())
      .executar({ login: '  ', senha: '' })
      .catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ErroValidacao)
    expect((erro as ErroValidacao).campos).toEqual({
      login: 'Informe o usuário.',
      senha: 'Informe a senha.',
    })
    expect(repositorio.autenticar).not.toHaveBeenCalled()
  })

  it('não salva sessão quando a API recusa', async () => {
    const armazenamento = armazenamentoFalso()
    const repositorio = repositorioAutenticacaoFalso({
      autenticar: vi.fn().mockRejectedValue(new ErroNaoAutenticado('Login ou senha inválidos.')),
    })
    await expect(
      new Entrar(repositorio, armazenamento).executar({ login: 'maria', senha: 'errada' }),
    ).rejects.toBeInstanceOf(ErroNaoAutenticado)
    expect(armazenamento.salva).toBeNull()
  })
})
