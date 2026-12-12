import { afterEach, describe, expect, it } from 'vitest'

import { iniciarModoDemonstracao, modoDemonstracaoLigado } from './modo-demonstracao'

describe('modo demonstração', () => {
  afterEach(() => {
    window.localStorage.clear()
    document.documentElement.classList.remove('modo-demonstracao')
  })

  it('liga com ?demonstracao=1 e continua ligado nas próximas aberturas', () => {
    expect(iniciarModoDemonstracao('?demonstracao=1')).toBe(true)
    expect(modoDemonstracaoLigado()).toBe(true)
    document.documentElement.classList.remove('modo-demonstracao')
    expect(iniciarModoDemonstracao('')).toBe(true)
  })

  it('desliga com ?demonstracao=0', () => {
    iniciarModoDemonstracao('?demonstracao=1')
    expect(iniciarModoDemonstracao('?demonstracao=0')).toBe(false)
    expect(modoDemonstracaoLigado()).toBe(false)
    expect(iniciarModoDemonstracao('')).toBe(false)
  })

  it('fica desligado sem pedido', () => {
    expect(iniciarModoDemonstracao('')).toBe(false)
  })
})
