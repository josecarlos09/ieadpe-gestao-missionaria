import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { PilulaFiltro } from './pilula-filtro'

describe('PilulaFiltro', () => {
  it('diz o que tira e tira o filtro com um toque', async () => {
    const aoRemover = vi.fn()
    render(
      <PilulaFiltro aoRemover={aoRemover}>
        Vendas de <strong>Ana Lima</strong>
      </PilulaFiltro>,
    )
    const pilula = screen.getByRole('button', { name: 'Tirar o filtro: Vendas de Ana Lima' })
    await userEvent.click(pilula)
    expect(aoRemover).toHaveBeenCalledOnce()
  })

  it('aceita outro começo para o nome acessível', () => {
    render(
      <PilulaFiltro aoRemover={vi.fn()} rotuloRemover="Mostrar todas">
        Entrega: <strong>A entregar</strong>
      </PilulaFiltro>,
    )
    expect(
      screen.getByRole('button', { name: 'Mostrar todas: Entrega: A entregar' }),
    ).toBeInTheDocument()
  })
})
