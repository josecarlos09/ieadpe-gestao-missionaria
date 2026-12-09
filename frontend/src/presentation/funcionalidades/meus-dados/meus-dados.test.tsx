import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

describe('Meus dados', () => {
  it('mostra os dados do agente e o aviso dos talões', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('AGENTE', 'João Batista'))
    renderizarEm('/meus-dados', casos)
    const dados = await screen.findByRole('region', { name: 'Identificação' })
    expect(within(dados).getByText('João Batista')).toBeInTheDocument()
    expect(within(dados).getByText('maria')).toBeInTheDocument()
    expect(within(dados).getByText('Agente missionário')).toBeInTheDocument()
    expect(
      screen.getByText('Seus talões e prestações de contas aparecerão aqui.'),
    ).toBeInTheDocument()
  })

  it('administrativo não acessa a área do agente', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('ADMIN'))
    renderizarEm('/meus-dados', casos)
    expect(await screen.findByText('Acesso negado')).toBeInTheDocument()
  })

  it('agente não acessa usuários nem o histórico', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('AGENTE'))
    renderizarEm('/usuarios', casos)
    expect(await screen.findByText('Acesso negado')).toBeInTheDocument()
  })
})
