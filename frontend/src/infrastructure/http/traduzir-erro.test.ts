import { describe, expect, it } from 'vitest'

import {
  ErroAcessoNegado,
  ErroConflito,
  ErroIndisponivel,
  ErroNaoEncontrado,
  ErroRegraNegocio,
  ErroValidacao,
} from '@/application/erros'

import { paraFrase, traduzirErro } from './traduzir-erro'

const api = (codigoErro: number, mensagemErro: string, detalhesErro?: Record<string, string>) => ({
  codigoErro,
  mensagemErro,
  detalhesErro,
})

describe('traduzirErro: mensagens reais da API', () => {
  it('último ADMIN ativo explica o que fazer', () => {
    const erro = traduzirErro(409, api(409, 'O sistema precisa de pelo menos um ADMIN ativo.'))
    expect(erro).toBeInstanceOf(ErroConflito)
    expect(erro.message).toBe('O sistema precisa de pelo menos um ADMIN ativo.')
    expect(erro.orientacao).toMatch(/outro ADMIN/)
  })

  it('alterar o próprio perfil é negado com orientação', () => {
    const erro = traduzirErro(403, api(403, 'Você não pode alterar o próprio perfil ou situação.'))
    expect(erro).toBeInstanceOf(ErroAcessoNegado)
    expect(erro.orientacao).toMatch(/outra pessoa da administração/)
  })

  it('senha atual errada é regra de negócio com orientação', () => {
    const erro = traduzirErro(422, api(422, 'A senha atual não confere.'))
    expect(erro).toBeInstanceOf(ErroRegraNegocio)
    expect(erro.orientacao).toMatch(/senha que você usa hoje/)
  })

  it('404 em caixa alta vira frase', () => {
    const erro = traduzirErro(404, api(404, 'ERRO, USUÁRIO NÃO ENCONTRADO!'))
    expect(erro).toBeInstanceOf(ErroNaoEncontrado)
    expect(erro.message).toBe('Usuário não encontrado.')
  })

  it('400 com detalhes por campo é validação, com os detalhes preservados', () => {
    const erro = traduzirErro(
      400,
      api(400, 'Filtro inválido.', { statusCliente: "O valor 'XYZ' não é válido" }),
    ) as ErroValidacao
    expect(erro).toBeInstanceOf(ErroValidacao)
    expect(erro.campos.statusCliente).toMatch(/XYZ/)
    expect(erro.orientacao).toBeDefined()
  })

  it('403 usa a mensagem da API; 500 nunca expõe detalhes', () => {
    const negado = traduzirErro(
      403,
      api(403, 'Acesso negado: somente os perfis GERENTE e FINANCEIRO podem alterar fichas.'),
    )
    expect(negado).toBeInstanceOf(ErroAcessoNegado)
    expect(negado.message).toMatch(/GERENTE e FINANCEIRO/)
    const interno = traduzirErro(500, api(500, 'NullPointerException em X'))
    expect(interno).toBeInstanceOf(ErroIndisponivel)
    expect(interno.message).toBe('O servidor encontrou um erro.')
  })

  it('sem corpo, usa o texto padrão do código', () => {
    expect(traduzirErro(401, null).message).toBe('Sua sessão expirou.')
  })
})

describe('paraFrase', () => {
  it('só mexe em texto todo em maiúsculas', () => {
    expect(paraFrase('CLIENTE NÃO ENCONTRADO!')).toBe('Cliente não encontrado.')
    expect(paraFrase('Nome de usuário ou senha inválidos.')).toBe(
      'Nome de usuário ou senha inválidos.',
    )
  })
})
