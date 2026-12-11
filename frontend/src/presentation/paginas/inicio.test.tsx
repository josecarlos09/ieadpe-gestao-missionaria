import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Painel } from '@/domain/entidades/financeiro'

import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const painel: Painel = {
  desde: new Date(2026, 11, 1),
  ate: new Date(2026, 11, 10),
  indicadores: {
    folhasVendidas: 85,
    arrecadado: 1250,
    quantidadePrestacoes: 9,
    taloesEntregues: 7,
    taloesFinalizados: 2,
    taloesDistribuidos: 4,
    taloesComAgente: 12,
    taloesDisponiveis: 30,
    agentesAtivos: 15,
    agentesInativos: 1,
    arrecadadoHoje: 100,
    arrecadadoMes: 1250,
  },
  evolucaoMensal: Array.from({ length: 12 }, (_, i) => {
    const mes = new Date(2026, i, 1)
    return { mes: `${mes.getFullYear()}-${String(i + 1).padStart(2, '0')}`, valor: i * 100, folhas: i }
  }),
  porArea: [{ id: 'ar1', nome: 'Agreste Central', valor: 1250, folhas: 85 }],
  porCongregacao: [{ id: 'cg1', nome: 'Templo Central', valor: 1250, folhas: 85 }],
  desempenhoAgentes: [{ id: 'ag1', nome: 'Maria das Dores', valor: 1250, folhas: 85 }],
  situacaoTaloes: [
    { situacao: 'COM_AGENTE', quantidade: 12 },
    { situacao: 'DISPONIVEL', quantidade: 30 },
  ],
  ultimasPrestacoes: [],
}

function prepararPainel() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
  vi.mocked(casos.financeiro.painel.carregar).mockResolvedValue(painel)
  vi.mocked(casos.gestao.apoio.todos).mockImplementation(async (tipo) =>
    tipo === 'areas'
      ? [{ id: 'ar1', nome: 'Agreste Central', ativo: true, versao: 0 }]
      : [{ id: 'cg1', nome: 'Templo Central', ativo: true, versao: 0 }],
  )
  return casos
}

describe('Início', () => {
  it('saúda o administrativo e mostra o perfil, sem seção de atalhos', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('PASTOR', 'José Pereira'))
    vi.mocked(casos.financeiro.painel.carregar).mockResolvedValue(painel)
    vi.mocked(casos.gestao.apoio.todos).mockResolvedValue([])
    renderizarEm('/', casos)
    expect(await screen.findByRole('heading', { level: 1, name: 'Paz do Senhor, José!' })).toBeInTheDocument()
    expect(screen.getAllByText('Pastor').length).toBeGreaterThan(0)
    // O Início é só de indicadores (pedido de 10/12/2026): a navegação fica no menu.
    expect(screen.queryByRole('region', { name: 'Acesso rápido' })).toBeNull()
    expect(screen.queryByText('Acesso rápido')).toBeNull()
  })

  it('mostra os indicadores do período vindos da API', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    const indicadores = await screen.findByRole('region', { name: 'Indicadores do departamento' })
    expect((await within(indicadores).findByText('Arrecadado no período')).nextSibling).toHaveTextContent(
      /R\$\s*1\.250,00/,
    )
    expect(within(indicadores).getByText('Folhas vendidas').nextSibling).toHaveTextContent('85')
    expect(within(indicadores).getByText('Talões disponíveis').nextSibling).toHaveTextContent('30')
    expect(within(indicadores).queryByText('No estoque')).toBeNull()
    expect(within(indicadores).queryByText(/Caruaru · sede/)).toBeNull()
    const ranking = within(indicadores).getByRole('table', { name: 'Agentes que mais arrecadaram' })
    expect(within(ranking).getByText('Maria das Dores')).toBeInTheDocument()
  })

  it('escolher a área recarrega o painel com o filtro', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    const area = await screen.findByRole('combobox', { name: 'Área' })
    await within(area).findByRole('option', { name: 'Agreste Central' })
    await userEvent.selectOptions(area, 'ar1')
    await waitFor(() =>
      expect(casos.financeiro.painel.carregar).toHaveBeenLastCalledWith({ areaId: 'ar1' }),
    )
  })

  it('o gráfico tem tabela acessível com os mesmos números', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    const tabela = await screen.findByRole('table', { name: 'Arrecadação nos últimos 12 meses' })
    expect(within(tabela).getAllByRole('row')).toHaveLength(13)
    expect(within(tabela).getByText(/dezembro de 2026/)).toBeInTheDocument()
  })

  it('leva o agente para o Meu painel', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('AGENTE'))
    const { roteador } = renderizarEm('/', casos)
    expect(await screen.findByRole('heading', { level: 1, name: /Olá, Maria/ })).toBeInTheDocument()
    expect(roteador.state.location.pathname).toBe('/meu-painel')
  })
})
