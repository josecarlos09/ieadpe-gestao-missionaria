import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Folha } from './folha'

afterEach(() => {
  vi.useRealTimers()
})

describe('Folha', () => {
  it('com algo digitado, fechar pergunta; "Continuar" fica e "Fechar sem salvar" fecha', async () => {
    const aoFechar = vi.fn()
    render(
      <Folha aberta sujo titulo="Registrar pagamento" aoFechar={aoFechar}>
        <p>Campo</p>
      </Folha>,
    )
    const folha = screen.getByRole('dialog', { name: 'Registrar pagamento' })

    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.getByRole('alert')).toHaveTextContent('O que você digitou vai se perder.')
    expect(screen.getByRole('button', { name: 'Continuar preenchendo' })).toHaveFocus()

    await userEvent.click(screen.getByRole('button', { name: 'Continuar preenchendo' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(folha).toHaveAttribute('open')

    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Fechar sem salvar' }))
    await waitFor(() => expect(aoFechar).toHaveBeenCalled())
  })

  it('sem nada digitado, fecha direto', async () => {
    const aoFechar = vi.fn()
    render(
      <Folha aberta titulo="Folha" aoFechar={aoFechar}>
        <p>Campo</p>
      </Folha>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await waitFor(() => expect(aoFechar).toHaveBeenCalled())
  })

  it('reaberta enquanto ainda desce, continua aberta', () => {
    vi.useFakeTimers()
    const { rerender } = render(
      <Folha aberta titulo="Sair sem salvar?" aoFechar={vi.fn()}>
        <p>Conteúdo</p>
      </Folha>,
    )
    const folha = screen.getByRole('dialog', { name: 'Sair sem salvar?' })
    expect(folha).toHaveAttribute('open')

    rerender(
      <Folha aberta={false} titulo="Sair sem salvar?" aoFechar={vi.fn()}>
        <p>Conteúdo</p>
      </Folha>,
    )
    rerender(
      <Folha aberta titulo="Sair sem salvar?" aoFechar={vi.fn()}>
        <p>Conteúdo</p>
      </Folha>,
    )
    // A saída que começou antes acabaria aqui e fecharia a folha pedida de volta.
    act(() => vi.advanceTimersByTime(1000))
    expect(folha).toHaveAttribute('open')
    expect(folha).not.toHaveAttribute('data-saindo')
  })

  it('fechada, desce e só então fecha', () => {
    vi.useFakeTimers()
    const { rerender } = render(
      <Folha aberta titulo="Folha" aoFechar={vi.fn()}>
        <p>Conteúdo</p>
      </Folha>,
    )
    const folha = screen.getByRole('dialog', { name: 'Folha' })
    rerender(
      <Folha aberta={false} titulo="Folha" aoFechar={vi.fn()}>
        <p>Conteúdo</p>
      </Folha>,
    )
    expect(folha).toHaveAttribute('data-saindo')
    act(() => vi.advanceTimersByTime(1000))
    expect(folha).not.toHaveAttribute('open')
  })
})
