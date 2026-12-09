import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { EstadoVazio } from './estado-vazio'

describe('EstadoVazio', () => {
  it('sem ação, mostra só a frase', () => {
    render(<EstadoVazio titulo="Nenhuma cesta cadastrada ainda." />)
    expect(screen.getByText('Nenhuma cesta cadastrada ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('"nada ainda" leva a cadastrar o primeiro', () => {
    render(
      <MemoryRouter>
        <EstadoVazio
          titulo="Nenhuma cesta cadastrada ainda."
          acao={{ rotulo: 'Cadastrar a primeira cesta', para: '/cestas/nova' }}
        />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Cadastrar a primeira cesta' })).toHaveAttribute(
      'href',
      '/cestas/nova',
    )
  })

  it('"sem resultado" desfaz o filtro na própria tela', async () => {
    const limpar = vi.fn()
    render(
      <EstadoVazio
        motivo="filtro"
        titulo="Nenhum cliente com esses filtros."
        descricao="Confira o nome ou limpe a busca."
        acao={{ rotulo: 'Limpar a busca', aoClicar: limpar }}
      />,
    )
    expect(screen.getByText('Confira o nome ou limpe a busca.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Limpar a busca' }))
    expect(limpar).toHaveBeenCalledOnce()
  })
})
