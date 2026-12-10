import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { EnvioEmail } from '@/domain/entidades/integracoes'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const base: EnvioEmail = {
  id: 'e1',
  relatorio: 'por-area',
  titulo: 'Arrecadação por área',
  formato: 'pdf',
  filtros: { desde: '2026-12-01', ate: '2026-12-10' },
  destinatario: 'pastor@igreja.org',
  assunto: 'Arrecadação por área — 01/12/2026 a 10/12/2026',
  situacao: 'ENVIADO',
  tentativas: 1,
  enviadoPor: 'Maria',
  criadoEm: new Date(2026, 11, 10, 9, 0),
  enviadoEm: new Date(2026, 11, 10, 9, 0),
}

function preparar(envios: EnvioEmail[]) {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('FINANCEIRO'))
  vi.mocked(casos.integracoes.emails.listar).mockResolvedValue({
    itens: envios,
    numero: 0,
    tamanho: 10,
    totalItens: envios.length,
    totalPaginas: 1,
  })
  return casos
}

describe('Envios por e-mail', () => {
  it('lista os envios com a situação de cada um', async () => {
    const casos = preparar([base, { ...base, id: 'e2', situacao: 'FALHOU', erro: 'Servidor recusou.' }])
    renderizarEm('/relatorios/envios', casos)
    const tabela = await screen.findByRole('table', { name: 'Envios por e-mail' })
    expect(within(tabela).getAllByText('pastor@igreja.org')).toHaveLength(2)
    expect(within(tabela).getByText('Enviado')).toBeInTheDocument()
    expect(within(tabela).getByText('Falhou')).toBeInTheDocument()
    expect(within(tabela).getByText('Servidor recusou.')).toBeInTheDocument()
  })

  it('reenvia o que falhou', async () => {
    const casos = preparar([{ ...base, situacao: 'FALHOU', erro: 'Servidor recusou.' }])
    vi.mocked(casos.integracoes.emails.reenviar).mockResolvedValue({ ...base, id: 'e9' })
    renderizarEm('/relatorios/envios', casos)
    await userEvent.click(await screen.findByRole('button', { name: /Reenviar/ }))
    await waitFor(() => expect(casos.integracoes.emails.reenviar).toHaveBeenCalledWith('e1'))
  })

  it('filtra só os que falharam', async () => {
    const casos = preparar([])
    renderizarEm('/relatorios/envios', casos)
    await userEvent.click(await screen.findByRole('button', { name: /Falharam/ }))
    await waitFor(() =>
      expect(casos.integracoes.emails.listar).toHaveBeenLastCalledWith('FALHOU', expect.anything()),
    )
  })
})
