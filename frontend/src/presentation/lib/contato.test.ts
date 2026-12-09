import { describe, expect, it } from 'vitest'

import { linkLigar, linkWhatsApp, numeroWhatsApp } from './contato'

describe('contato', () => {
  it('põe o 55 no celular com DDD e aceita máscara', () => {
    expect(numeroWhatsApp('(81) 9 9999-0000')).toBe('5581999990000')
    expect(numeroWhatsApp('5581999990000')).toBe('5581999990000')
    expect(numeroWhatsApp('9999')).toBe('')
    expect(numeroWhatsApp(undefined)).toBe('')
  })

  it('monta os links ou não monta nada', () => {
    expect(linkLigar('(81) 99999-0000')).toBe('tel:81999990000')
    expect(linkLigar('')).toBeUndefined()
    expect(linkWhatsApp('(81) 99999-0000')).toBe('https://wa.me/5581999990000')
    expect(linkWhatsApp('(81) 99999-0000', 'Oi, Maria')).toBe(
      'https://wa.me/5581999990000?text=Oi%2C%20Maria',
    )
    expect(linkWhatsApp(undefined)).toBeUndefined()
  })
})
