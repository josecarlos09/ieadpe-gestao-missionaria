import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Combobox } from './combobox'

interface Fruta {
  id: string
  nome: string
  emFalta?: boolean
}

const FRUTAS: Fruta[] = [
  { id: '1', nome: 'Abacaxi' },
  { id: '2', nome: 'Banana', emFalta: true },
  { id: '3', nome: 'Caju' },
]

function Exemplo({
  aoEscolher,
  itens = FRUTAS,
}: {
  aoEscolher: (f: Fruta) => void
  itens?: Fruta[]
}) {
  const [texto, setTexto] = useState('')
  const visiveis = itens.filter((fruta) => fruta.nome.toLowerCase().includes(texto.toLowerCase()))
  return (
    <form onSubmit={(evento) => evento.preventDefault()}>
      <Combobox
        rotulo="Fruta"
        valor={texto}
        aoDigitar={setTexto}
        itens={visiveis}
        chaveDoItem={(fruta) => fruta.id}
        mostrarItem={(fruta) => fruta.nome}
        itemDesabilitado={(fruta) => Boolean(fruta.emFalta)}
        aoEscolher={aoEscolher}
        vazio="Nenhuma fruta com esse nome."
      />
      <p>Embaixo</p>
    </form>
  )
}

function campo() {
  return screen.getByRole('combobox', { name: 'Fruta' })
}

describe('Combobox', () => {
  it('fechado de início; abre ao tocar no campo e filtra enquanto se digita', async () => {
    render(<Exemplo aoEscolher={vi.fn()} />)
    expect(campo()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    await userEvent.click(campo())
    expect(campo()).toHaveAttribute('aria-expanded', 'true')
    const lista = screen.getByRole('listbox', { name: 'Fruta' })
    expect(campo()).toHaveAttribute('aria-controls', lista.id)
    expect(within(lista).getAllByRole('option')).toHaveLength(3)

    await userEvent.type(campo(), 'ca')
    expect(
      within(lista)
        .getAllByRole('option')
        .map((opcao) => opcao.textContent),
    ).toEqual(['Abacaxi', 'Caju'])

    await userEvent.type(campo(), 'qui')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getAllByText('Nenhuma fruta com esse nome.').length).toBeGreaterThan(0)
  })

  it('as setas andam pelas opções e Enter escolhe, sem enviar o formulário', async () => {
    const aoEscolher = vi.fn()
    render(<Exemplo aoEscolher={aoEscolher} />)
    await userEvent.click(campo())

    await userEvent.keyboard('{ArrowDown}')
    const opcoes = screen.getAllByRole('option')
    expect(campo()).toHaveAttribute('aria-activedescendant', opcoes[0]?.id)
    expect(opcoes[0]).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    expect(campo()).toHaveAttribute('aria-activedescendant', opcoes[2]?.id)
    // Do último, volta ao primeiro; e para cima, do primeiro vai ao último.
    await userEvent.keyboard('{ArrowDown}')
    expect(campo()).toHaveAttribute('aria-activedescendant', opcoes[0]?.id)
    await userEvent.keyboard('{ArrowUp}')
    expect(campo()).toHaveAttribute('aria-activedescendant', opcoes[2]?.id)

    await userEvent.keyboard('{Enter}')
    expect(aoEscolher).toHaveBeenCalledExactlyOnceWith(FRUTAS[2])
    expect(campo()).toHaveAttribute('aria-expanded', 'false')
    expect(campo()).not.toHaveAttribute('aria-activedescendant')
  })

  it('Esc fecha a lista sem apagar o que foi digitado', async () => {
    render(<Exemplo aoEscolher={vi.fn()} />)
    await userEvent.type(campo(), 'a')
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(campo()).toHaveAttribute('aria-expanded', 'false')
    expect(campo()).toHaveValue('a')
    expect(campo()).toHaveFocus()

    // A seta para baixo abre de novo.
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('tocar numa opção escolhe; opção desabilitada não é escolhida nem pelo toque nem pelo Enter', async () => {
    const aoEscolher = vi.fn()
    render(<Exemplo aoEscolher={aoEscolher} />)
    await userEvent.click(campo())

    const banana = screen.getByRole('option', { name: 'Banana' })
    expect(banana).toHaveAttribute('aria-disabled', 'true')

    // As setas param nela (o leitor de tela diz que está indisponível), mas Enter não escolhe.
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(campo()).toHaveAttribute('aria-activedescendant', banana.id)
    expect(aoEscolher).not.toHaveBeenCalled()

    await userEvent.click(banana)
    expect(aoEscolher).not.toHaveBeenCalled()
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('option', { name: 'Caju' }))
    expect(aoEscolher).toHaveBeenCalledExactlyOnceWith(FRUTAS[2])
  })

  it('mostra no máximo 8 opções', async () => {
    const muitas = Array.from({ length: 12 }, (_, indice) => ({
      id: String(indice),
      nome: `Fruta ${indice}`,
    }))
    render(<Exemplo aoEscolher={vi.fn()} itens={muitas} />)
    await userEvent.click(campo())
    expect(screen.getAllByRole('option')).toHaveLength(8)
  })

  it('a ação fica embaixo do campo e, com a lista aberta, dentro dela (uma de cada vez)', async () => {
    const aoAgir = vi.fn()
    render(
      <Combobox
        rotulo="Fruta"
        valor=""
        aoDigitar={vi.fn()}
        itens={FRUTAS}
        chaveDoItem={(fruta) => fruta.id}
        mostrarItem={(fruta) => fruta.nome}
        aoEscolher={vi.fn()}
        acao={
          <button type="button" onClick={aoAgir}>
            Cadastrar fruta
          </button>
        }
      />,
    )
    expect(screen.getAllByRole('button', { name: 'Cadastrar fruta' })).toHaveLength(1)

    await userEvent.click(campo())
    const acao = screen.getByRole('button', { name: 'Cadastrar fruta' })
    await userEvent.click(acao)
    expect(aoAgir).toHaveBeenCalledOnce()
    // O toque na ação não tira o foco do campo, então a lista não fecha antes do clique valer.
    expect(campo()).toHaveFocus()
  })
})
