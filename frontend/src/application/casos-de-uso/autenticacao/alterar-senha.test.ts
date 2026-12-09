import { describe, expect, it } from 'vitest'

import type { ErroValidacao } from '@/application/erros'
import { armazenamentoFalso, repositorioAutenticacaoFalso } from '@/testes/falsos'

import { AlterarSenha } from './alterar-senha'

const sessao = {
  token: 't',
  usuario: { id: 'u1', login: 'ana', nome: 'Ana', perfil: 'AGENTE' as const },
}

describe('AlterarSenha', () => {
  it('troca a senha e encerra a sessão local (a API derruba todas as sessões)', async () => {
    const repositorio = repositorioAutenticacaoFalso()
    const armazenamento = armazenamentoFalso(sessao)
    await new AlterarSenha(repositorio, armazenamento).executar({
      senhaAtual: 'Antiga123',
      novaSenha: 'NovaSenha456',
      confirmacao: 'NovaSenha456',
    })
    expect(repositorio.alterarSenha).toHaveBeenCalledWith('Antiga123', 'NovaSenha456')
    expect(armazenamento.salva).toBeNull()
  })

  it('valida regra, diferença e confirmação sem chamar a API', async () => {
    const repositorio = repositorioAutenticacaoFalso()
    const erro = await new AlterarSenha(repositorio, armazenamentoFalso(sessao))
      .executar({ senhaAtual: '', novaSenha: 'curta', confirmacao: 'outra' })
      .catch((e: unknown) => e)
    expect((erro as ErroValidacao).campos).toEqual({
      senhaAtual: 'Informe a senha atual.',
      novaSenha: 'Use pelo menos 8 caracteres, com letras e números, sem espaços.',
      confirmacao: 'As senhas não conferem.',
    })
    expect(repositorio.alterarSenha).not.toHaveBeenCalled()
  })

  it('recusa nova senha igual à atual', async () => {
    const erro = await new AlterarSenha(repositorioAutenticacaoFalso(), armazenamentoFalso(sessao))
      .executar({ senhaAtual: 'Mesma1234', novaSenha: 'Mesma1234', confirmacao: 'Mesma1234' })
      .catch((e: unknown) => e)
    expect((erro as ErroValidacao).campos.novaSenha).toBe(
      'A nova senha precisa ser diferente da atual.',
    )
  })
})
