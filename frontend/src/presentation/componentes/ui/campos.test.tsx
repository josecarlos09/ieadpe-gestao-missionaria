import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { CampoTexto, GrupoCampo } from './campos'

describe('GrupoCampo', () => {
  it('campo obrigatório: o asterisco aparece ao lado do rótulo e o campo leva aria-required', () => {
    render(
      <GrupoCampo rotulo="Nome completo" obrigatorio>
        {(a11y) => <CampoTexto {...a11y} />}
      </GrupoCampo>,
    )
    const campo = screen.getByLabelText('Nome completo')
    expect(campo).toBeRequired()
    expect(screen.getByText('*')).toBeInTheDocument()
  })

  it('campo opcional não leva a marca', () => {
    render(<GrupoCampo rotulo="Celular">{(a11y) => <CampoTexto {...a11y} />}</GrupoCampo>)
    expect(screen.getByLabelText('Celular')).not.toBeRequired()
    expect(screen.queryByText('*')).not.toBeInTheDocument()
  })
})
