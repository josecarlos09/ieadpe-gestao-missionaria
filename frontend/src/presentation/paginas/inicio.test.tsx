import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

describe('Início', () => {
  it('saúda o administrativo, mostra o perfil e os atalhos que ele pode usar', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('PASTOR', 'José Pereira'))
    renderizarEm('/', casos)
    expect(await screen.findByRole('heading', { level: 1, name: /José/ })).toBeInTheDocument()
    expect(screen.getAllByText('Pastor').length).toBeGreaterThan(0)
    const atalhos = screen.getByRole('region', { name: 'Acesso rápido' })
    expect(within(atalhos).getByRole('link', { name: /Usuários/ })).toHaveAttribute(
      'href',
      '/usuarios',
    )
    expect(within(atalhos).getByRole('link', { name: /Histórico de operações/ })).toHaveAttribute(
      'href',
      '/auditoria',
    )
  })

  it('não inventa indicadores: avisa quando eles aparecerão', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
    renderizarEm('/', casos)
    expect(
      await screen.findByText(
        'Os indicadores de arrecadação aparecerão aqui quando as prestações de contas começarem a ser registradas.',
      ),
    ).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/R\$/)
  })

  it('leva o agente para o Meu painel', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('AGENTE'))
    const { roteador } = renderizarEm('/', casos)
    expect(await screen.findByRole('heading', { level: 1, name: /Olá, Maria/ })).toBeInTheDocument()
    expect(roteador.state.location.pathname).toBe('/meu-painel')
  })
})
