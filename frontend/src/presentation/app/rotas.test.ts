import type { RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'

import { rotas } from './rotas'

function todas(lista: RouteObject[]): RouteObject[] {
  return lista.flatMap((rota) => [rota, ...todas(rota.children ?? [])])
}

describe('Rotas', () => {
  // O primeiro acesso baixa só a casca e o Início; cada tela nova chega quando é aberta.
  it('toda tela com caminho, menos o Início, vem sob demanda', () => {
    const comCaminho = todas(rotas).filter((rota) => rota.path)
    expect(comCaminho.length).toBeGreaterThanOrEqual(8)
    for (const rota of comCaminho) {
      expect(rota.lazy, `rota ${rota.path} carregada junto com o app`).toBeTypeOf('function')
      expect(rota.element, `rota ${rota.path} com element fixo`).toBeUndefined()
    }
  })

  it('a tela sob demanda chega pronta para mostrar', async () => {
    const meusDados = todas(rotas).find((rota) => rota.path === 'meus-dados')
    const carregada = typeof meusDados?.lazy === 'function' ? await meusDados.lazy() : {}
    expect(carregada).toHaveProperty('element')
    // A primeira importação compila a tela e suas dependências: em máquina carregada passa de 15 s.
  }, 60_000)
})
