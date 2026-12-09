import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { codigoAleatorio, resumo, useChaveEnvio } from './chave-envio'

describe('chave de envio (Idempotency-Key)', () => {
  it('repetir o mesmo envio reusa a chave; outro conteúdo é outra chave', () => {
    const { result } = renderHook(() => useChaveEnvio())
    const primeira = result.current.para({ valor: 30 })
    expect(result.current.para({ valor: 30 })).toBe(primeira)
    expect(result.current.para({ valor: 40 })).not.toBe(primeira)
    // O formato que a API aceita: 8 a 100 caracteres, letras, números e . - _ :
    expect(primeira).toMatch(/^[A-Za-z0-9_\-:.]{8,100}$/)
  })

  it('depois de um envio que deu certo, o mesmo conteúdo ganha chave nova', () => {
    const { result } = renderHook(() => useChaveEnvio())
    const antes = result.current.para({ valor: 30 })
    result.current.renovar()
    expect(result.current.para({ valor: 30 })).not.toBe(antes)
  })

  it('código aleatório e resumo estável', () => {
    expect(codigoAleatorio()).toMatch(/^[0-9a-f]{32}$/)
    expect(codigoAleatorio()).not.toBe(codigoAleatorio())
    expect(resumo('abc')).toBe(resumo('abc'))
    expect(resumo('abc')).not.toBe(resumo('abd'))
  })
})
