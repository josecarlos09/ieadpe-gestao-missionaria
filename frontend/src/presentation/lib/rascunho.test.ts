import { describe, expect, it } from 'vitest'

import { apagarRascunhosDoUsuario, mesmoConteudo } from './rascunho'

describe('apagarRascunhosDoUsuario', () => {
  it('apaga só os rascunhos do usuário que saiu', () => {
    localStorage.setItem('missoes:rascunho:u1:cliente:novo', '{"valores":{"cpf":"52998224725"}}')
    localStorage.setItem('missoes:rascunho:u1:ficha:nova', '{}')
    localStorage.setItem('missoes:rascunho:u2:cliente:novo', '{}')
    localStorage.setItem('missoes:barra-recolhida', '1')

    apagarRascunhosDoUsuario('u1')

    expect(localStorage.getItem('missoes:rascunho:u1:cliente:novo')).toBeNull()
    expect(localStorage.getItem('missoes:rascunho:u1:ficha:nova')).toBeNull()
    expect(localStorage.getItem('missoes:rascunho:u2:cliente:novo')).not.toBeNull()
    expect(localStorage.getItem('missoes:barra-recolhida')).toBe('1')
  })

  it('não confunde um id que é prefixo de outro', () => {
    localStorage.setItem('missoes:rascunho:u10:cliente:novo', '{}')
    apagarRascunhosDoUsuario('u1')
    expect(localStorage.getItem('missoes:rascunho:u10:cliente:novo')).not.toBeNull()
  })
})

describe('mesmoConteudo', () => {
  it('formulário aberto e não mexido não é rascunho: vazio vale o mesmo que ausente', () => {
    expect(mesmoConteudo({ nome: '', perfil: '' }, { nome: '' })).toBe(true)
    expect(mesmoConteudo({ endereco: { rua: '' } }, { endereco: {} })).toBe(true)
    expect(mesmoConteudo({ nome: 'Ana' }, { nome: '' })).toBe(false)
  })
})
