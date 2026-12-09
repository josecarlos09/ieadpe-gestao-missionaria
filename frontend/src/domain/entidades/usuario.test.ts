import { describe, expect, it } from 'vitest'

import { conferirSenha, rotuloPerfil, senhaForte } from './usuario'

describe('senha', () => {
  it('aceita 8 ou mais caracteres com letras e números, sem espaços', () => {
    expect(senhaForte('Missoes2026')).toBe(true)
    expect(senhaForte('abcdefg1')).toBe(true)
  })

  it('recusa senha curta, sem número, sem letra ou com espaço', () => {
    expect(senhaForte('abc123')).toBe(false)
    expect(senhaForte('somenteletras')).toBe(false)
    expect(senhaForte('12345678')).toBe(false)
    expect(senhaForte('com espaco 1')).toBe(false)
  })

  it('aceita letras acentuadas como letras', () => {
    expect(senhaForte('missões2026')).toBe(true)
  })

  it('detalha cada regra para o indicador do formulário', () => {
    expect(conferirSenha('abc')).toEqual({
      tamanho: false,
      letra: true,
      numero: false,
      semEspaco: true,
    })
  })
})

describe('rotuloPerfil', () => {
  it('traduz cada perfil para o nome exibido', () => {
    expect(rotuloPerfil('ADMIN')).toBe('Administrador')
    expect(rotuloPerfil('PASTOR')).toBe('Pastor')
    expect(rotuloPerfil('COORDENACAO')).toBe('Coordenação')
    expect(rotuloPerfil('FINANCEIRO')).toBe('Financeiro')
    expect(rotuloPerfil('AGENTE')).toBe('Agente missionário')
  })
})
