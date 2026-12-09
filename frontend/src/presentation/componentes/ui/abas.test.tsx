import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Abas, PainelAbas } from './abas'

const OPCOES = [
  { valor: 'abertas', rotulo: 'A pagar' },
  { valor: 'vencidas', rotulo: 'Vencidas' },
  { valor: 'todas', rotulo: 'Todas' },
] as const
type Valor = (typeof OPCOES)[number]['valor']

function Exemplo({ modo, aoMudar }: { modo: 'abas' | 'alternar'; aoMudar?: (v: Valor) => void }) {
  const [valor, setValor] = useState<Valor>('abertas')
  return (
    <>
      <Abas<Valor>
        modo={modo}
        id="visoes"
        rotulo="Visões"
        opcoes={OPCOES}
        valor={valor}
        aoMudar={(novo) => {
          setValor(novo)
          aoMudar?.(novo)
        }}
      />
      {modo === 'abas' && (
        <PainelAbas id="visoes" valor={valor}>
          Lista: {valor}
        </PainelAbas>
      )}
    </>
  )
}

describe('Abas', () => {
  it('no modo "abas", escolhe com o toque e liga a aba ao painel', async () => {
    render(<Exemplo modo="abas" />)
    expect(screen.getByRole('tablist', { name: 'Visões' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'A pagar' })).toHaveAttribute('aria-selected', 'true')

    await userEvent.click(screen.getByRole('tab', { name: 'Vencidas' }))
    expect(screen.getByRole('tab', { name: 'Vencidas' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'A pagar' })).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByRole('tabpanel', { name: 'Vencidas' })).toHaveTextContent('Lista: vencidas')
  })

  it('no modo "abas", o Tab entra só na escolhida e as setas andam e escolhem', async () => {
    const aoMudar = vi.fn()
    render(<Exemplo modo="abas" aoMudar={aoMudar} />)

    await userEvent.tab()
    expect(screen.getByRole('tab', { name: 'A pagar' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Vencidas' })).toHaveAttribute('tabindex', '-1')

    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Vencidas' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Vencidas' })).toHaveAttribute('aria-selected', 'true')

    // Da primeira, ← dá a volta até a última; Home volta ao começo.
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Todas' })).toHaveFocus()
    await userEvent.keyboard('{Home}')
    expect(screen.getByRole('tab', { name: 'A pagar' })).toHaveFocus()
    expect(aoMudar.mock.calls.map(([valor]) => valor)).toEqual([
      'vencidas',
      'abertas',
      'todas',
      'abertas',
    ])
  })

  it('no modo "alternar", são botões com aria-pressed e as setas não mudam nada', async () => {
    const aoMudar = vi.fn()
    render(<Exemplo modo="alternar" aoMudar={aoMudar} />)
    expect(screen.getByRole('group', { name: 'Visões' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'A pagar' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.tab()
    await userEvent.keyboard('{ArrowRight}')
    expect(aoMudar).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Todas' }))
    expect(screen.getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'true')
    expect(aoMudar).toHaveBeenCalledWith('todas')
  })
})
