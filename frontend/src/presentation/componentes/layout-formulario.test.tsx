import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LayoutFormulario } from './layout-formulario'

function antes(primeiro: Node, segundo: Node) {
  return Boolean(primeiro.compareDocumentPosition(segundo) & Node.DOCUMENT_POSITION_FOLLOWING)
}

function Formulario({ erro }: { erro?: string }) {
  return (
    <form>
      <LayoutFormulario
        resumo={<p>Resumo</p>}
        erro={erro}
        acoes={
          <>
            <button type="submit">Salvar</button>
            <a href="/lista">Cancelar</a>
          </>
        }
      >
        <section aria-label="Dados">
          <input aria-label="Nome" />
        </section>
      </LayoutFormulario>
    </form>
  )
}

describe('LayoutFormulario', () => {
  it('sem erro, não mostra aviso', () => {
    render(<Formulario />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('o erro de gravação aparece uma vez só, depois das seções e logo acima das ações', () => {
    render(<Formulario erro="Sem conexão. Tente de novo." />)
    const avisos = screen.getAllByRole('alert')
    expect(avisos).toHaveLength(1)
    const aviso = avisos[0] as HTMLElement
    expect(aviso).toHaveTextContent('Sem conexão. Tente de novo.')

    expect(antes(screen.getByRole('region', { name: 'Dados' }), aviso)).toBe(true)
    expect(antes(screen.getByText('Resumo'), aviso)).toBe(true)
    expect(antes(aviso, screen.getByRole('button', { name: 'Salvar' }))).toBe(true)
  })
})
