import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { AvisoErro } from './aviso'

describe('AvisoErro', () => {
  it('sem aoTentarDeNovo, é só a mensagem', () => {
    render(<AvisoErro>Sem conexão com o servidor.</AvisoErro>)
    expect(screen.getByRole('alert')).toHaveTextContent('Sem conexão com o servidor.')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('"Tentar de novo" chama aoTentarDeNovo', async () => {
    const tentar = vi.fn()
    render(<AvisoErro aoTentarDeNovo={tentar}>Sem conexão com o servidor.</AvisoErro>)
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(tentar).toHaveBeenCalledOnce()
  })

  it('enquanto tenta, avisa e não repete o pedido', async () => {
    const tentar = vi.fn()
    render(
      <AvisoErro aoTentarDeNovo={tentar} tentando>
        Sem conexão com o servidor.
      </AvisoErro>,
    )
    const botao = screen.getByRole('button', { name: 'Tentando…' })
    expect(botao).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(botao)
    expect(tentar).not.toHaveBeenCalled()
  })
})
