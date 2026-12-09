import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Trash2 } from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'

import { Botao } from './botao'
import { Dica } from './dica'

function Exemplo({ aoClicar = () => {} }: { aoClicar?: () => void }) {
  return (
    <>
      <button type="button">Antes</button>
      <Dica texto="Excluir" nome="Excluir Maria da Silva">
        <Botao variante="fantasma" tamanho="pequeno" onClick={aoClicar}>
          <Trash2 aria-hidden />
        </Botao>
      </Dica>
    </>
  )
}

describe('Dica', () => {
  it('dá ao botão só com ícone um nome acessível, sem title do navegador', () => {
    render(<Exemplo />)
    const botao = screen.getByRole('button', { name: 'Excluir Maria da Silva' })
    expect(botao).not.toHaveAttribute('title')
  })

  it('usa o próprio texto como nome quando não há nome mais preciso', () => {
    render(
      <Dica texto="Excluir">
        <button type="button">
          <Trash2 aria-hidden />
        </button>
      </Dica>,
    )
    expect(screen.getByRole('button', { name: 'Excluir' })).toBeInTheDocument()
  })

  it('aparece ao chegar pelo teclado e some com Esc e ao sair', async () => {
    render(<Exemplo />)
    expect(screen.queryByText('Excluir')).not.toBeInTheDocument()

    await userEvent.tab()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Excluir Maria da Silva' })).toHaveFocus()
    expect(screen.getByText('Excluir')).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByText('Excluir')).not.toBeInTheDocument()

    await userEvent.tab({ shift: true })
    await userEvent.tab()
    expect(screen.getByText('Excluir')).toBeInTheDocument()
    await userEvent.tab({ shift: true })
    expect(screen.queryByText('Excluir')).not.toBeInTheDocument()
  })

  it('aparece ao passar o mouse e não atrapalha o clique', async () => {
    const aoClicar = vi.fn()
    render(<Exemplo aoClicar={aoClicar} />)
    const botao = screen.getByRole('button', { name: 'Excluir Maria da Silva' })

    await userEvent.hover(botao)
    expect(await screen.findByText('Excluir')).toBeInTheDocument()
    await userEvent.unhover(botao)
    await vi.waitFor(() => expect(screen.queryByText('Excluir')).not.toBeInTheDocument())

    await userEvent.click(botao)
    expect(aoClicar).toHaveBeenCalledOnce()
  })
})
