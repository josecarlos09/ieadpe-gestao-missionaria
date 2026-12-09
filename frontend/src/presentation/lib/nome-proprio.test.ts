import { describe, expect, it } from 'vitest'

import { capitalizarNome, nomeComparavel } from './nome-proprio'

describe('nome próprio', () => {
  it('põe maiúscula no que veio todo minúsculo ou maiúsculo, menos nas ligações', () => {
    expect(capitalizarNome('maria aparecida dos santos')).toBe('Maria Aparecida dos Santos')
    expect(capitalizarNome('  JOSÉ  DA SILVA ')).toBe('José da Silva')
    expect(capitalizarNome('ana e joão')).toBe('Ana e João')
  })

  it('não mexe em nome já escrito com cuidado', () => {
    expect(capitalizarNome('Ana McDonald')).toBe('Ana McDonald')
  })

  it('compara sem acento nem maiúsculas', () => {
    expect(nomeComparavel('José  Carlos')).toBe(nomeComparavel('jose carlos'))
  })
})
