import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, type Mock, vi } from 'vitest'

import type { EstadoConexao, FonteConexao } from '@/application/portas/conexao'
import { ContextoConexao } from '@/presentation/contexto/conexao'

import { AvisoConexao } from './aviso-conexao'

function fonteFixa(estado: EstadoConexao): FonteConexao & { tentarAgora: Mock<() => void> } {
  return {
    estado: () => estado,
    observar: () => () => {},
    tentarAgora: vi.fn<() => void>(),
    aoRestabelecer: () => () => {},
  }
}

function mudarSinal(conectado: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(conectado)
  act(() => {
    window.dispatchEvent(new Event(conectado ? 'online' : 'offline'))
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('AvisoConexao', () => {
  it('com internet, não mostra nada', () => {
    render(<AvisoConexao />)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('avisa quando o sinal cai e, quando volta, avisa por um instante', () => {
    vi.useFakeTimers()
    render(<AvisoConexao />)

    mudarSinal(false)
    expect(screen.getByRole('status')).toHaveTextContent('Sem internet agora.')
    expect(screen.getByRole('status')).toHaveTextContent('para salvar, espere o sinal voltar')

    mudarSinal(true)
    expect(screen.getByRole('status')).toHaveTextContent('A internet voltou.')

    act(() => {
      vi.advanceTimersByTime(4000)
    })
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('sistema fora do ar (com internet): diz que nada é gravado e oferece "Tentar agora"', async () => {
    const fonte = fonteFixa({
      situacao: 'servidor-indisponivel',
      tentativas: 8,
      esgotou: true,
      ultimaQueda: 'servidor',
    })
    render(
      <ContextoConexao value={fonte}>
        <AvisoConexao />
      </ContextoConexao>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('O sistema não está respondendo.')
    expect(screen.getByRole('status')).toHaveTextContent('Paramos de tentar sozinhos.')
    await userEvent.click(screen.getByRole('button', { name: 'Tentar agora' }))
    expect(fonte.tentarAgora).toHaveBeenCalledTimes(1)
  })

  it('a conexão com o sistema voltou: avisa que foi restabelecida', () => {
    render(
      <ContextoConexao
        value={fonteFixa({
          situacao: 'restabelecida',
          tentativas: 0,
          esgotou: false,
          ultimaQueda: 'servidor',
        })}
      >
        <AvisoConexao />
      </ContextoConexao>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Conexão restabelecida')
  })
})
