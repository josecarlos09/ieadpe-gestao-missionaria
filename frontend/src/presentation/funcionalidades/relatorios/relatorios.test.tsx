import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Relatorio } from '@/domain/entidades/financeiro'
import { abrirArquivoEmAba, baixarArquivo } from '@/presentation/lib/abrir-arquivo'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

vi.mock('@/presentation/lib/abrir-arquivo', () => ({
  abrirArquivoEmAba: vi.fn(async (gerar: () => Promise<unknown>) => {
    await gerar()
  }),
  baixarArquivo: vi.fn(async (gerar: () => Promise<unknown>) => {
    await gerar()
  }),
}))

const relatorio: Relatorio = {
  tipo: 'por-area',
  titulo: 'Arrecadação por área',
  filtros: 'Período: 01/12/2026 a 10/12/2026',
  periodo: '01/12/2026 a 10/12/2026',
  filtrosAplicados: [],
  resumo: {
    valor: 350,
    prestacoes: 4,
    taloes: 3,
    folhas: 15,
    agentes: 2,
    congregacoes: 2,
    areas: 2,
  },
  colunas: [
    { chave: 'nome', titulo: 'Área', tipo: 'texto' },
    { chave: 'folhas', titulo: 'Folhas', tipo: 'inteiro' },
    { chave: 'valor', titulo: 'Valor', tipo: 'moeda' },
  ],
  linhas: [
    { nome: 'Agreste Central', folhas: 10, valor: 100 },
    { nome: 'Sertão', folhas: 5, valor: 250 },
  ],
  totais: { folhas: 15, valor: 350 },
  geradoEm: new Date(2026, 11, 10, 9, 30),
}

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
  vi.mocked(casos.gestao.apoio.todos).mockResolvedValue([])
  vi.mocked(casos.financeiro.relatorios.gerar).mockResolvedValue(relatorio)
  vi.mocked(casos.financeiro.relatorios.arquivo).mockResolvedValue({
    conteudo: new Blob(['x']),
    nomeArquivo: 'r.pdf',
  })
  return casos
}

describe('Relatórios', () => {
  beforeEach(() => sessionStorage.clear())

  const ultimaConsulta = (casos: ReturnType<typeof preparar>) =>
    vi.mocked(casos.financeiro.relatorios.gerar).mock.calls.at(-1) ?? []

  it('troca o relatório, muda o período e só consulta ao gerar', async () => {
    const casos = preparar()
    renderizarEm('/relatorios', casos)
    expect(
      await screen.findByRole('heading', { name: 'Relatórios da Secretaria de Missões' }),
    ).toBeInTheDocument()
    await waitFor(() => expect(ultimaConsulta(casos)[0]).toBe('arrecadacao-periodo'))
    await userEvent.click(screen.getByRole('radio', { name: /Por área/ }))
    await waitFor(() => expect(ultimaConsulta(casos)[0]).toBe('por-area'))
    const chamadas = vi.mocked(casos.financeiro.relatorios.gerar).mock.calls.length

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-11-01' } })
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-11-30' } })
    expect(screen.getByText(/Os filtros mudaram/)).toBeInTheDocument()
    expect(casos.financeiro.relatorios.gerar).toHaveBeenCalledTimes(chamadas)

    await userEvent.click(screen.getByRole('button', { name: /Gerar relatório/ }))
    await waitFor(() => {
      const [tipo, filtros] = ultimaConsulta(casos)
      expect(tipo).toBe('por-area')
      expect(filtros?.desde.toDateString()).toBe(new Date(2026, 10, 1).toDateString())
      expect(filtros?.ate.toDateString()).toBe(new Date(2026, 10, 30).toDateString())
    })
    const tabela = await screen.findByRole('table', { name: 'Arrecadação por área' })
    const ultima = within(tabela).getAllByRole('row').at(-1) as HTMLElement
    expect(ultima).toHaveTextContent('Total geral')
    expect(ultima).toHaveTextContent(/R\$\s*350,00/)
  })

  it('abre o PDF para imprimir e baixa o Excel do mesmo relatório; não há envio por e-mail', async () => {
    const casos = preparar()
    renderizarEm('/relatorios?tipo=por-area&desde=2026-12-01&ate=2026-12-10', casos)
    await userEvent.click(await screen.findByRole('button', { name: /Imprimir ou salvar PDF/ }))
    await userEvent.click(screen.getByRole('button', { name: /Baixar Excel/ }))
    await waitFor(() => expect(casos.financeiro.relatorios.arquivo).toHaveBeenCalledTimes(2))
    const [pdf, excel] = vi.mocked(casos.financeiro.relatorios.arquivo).mock.calls
    expect(pdf?.[0]).toBe('por-area')
    expect(pdf?.[2]).toBe('pdf')
    expect(excel?.[2]).toBe('xlsx')
    expect(abrirArquivoEmAba).toHaveBeenCalled()
    expect(baixarArquivo).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /e-mail/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /e-mail/i })).not.toBeInTheDocument()
  })

  it('período inválido avisa, não consulta e não deixa gerar', async () => {
    const casos = preparar()
    renderizarEm('/relatorios?desde=2026-12-10&ate=2026-12-01', casos)
    expect(await screen.findByText('A data final é anterior à inicial.')).toBeInTheDocument()
    expect(casos.financeiro.relatorios.gerar).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /Gerar relatório/ })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /PDF/ })).not.toBeInTheDocument()
  })

  it('mostra o histórico mensal quando o relatório traz', async () => {
    const casos = preparar()
    vi.mocked(casos.financeiro.relatorios.gerar).mockResolvedValue({
      ...relatorio,
      historico: {
        meses: ['nov/2026', 'dez/2026'],
        linhas: [{ rotulo: 'Sertão', valores: [50, 200], total: 250 }],
        totais: [50, 200],
      },
    })
    renderizarEm('/relatorios?tipo=por-area&desde=2026-11-01&ate=2026-12-10', casos)
    const tabela = await screen.findByRole('table', { name: 'Histórico mensal' })
    expect(within(tabela).getByRole('columnheader', { name: 'dez/2026' })).toBeInTheDocument()
    const linha = within(tabela).getByRole('row', { name: /Sertão/ })
    expect(linha).toHaveTextContent(/R\$\s*200,00/)
    expect(linha).toHaveTextContent(/R\$\s*250,00/)
  })

  it('mostra os indicadores do período, iguais aos do PDF', async () => {
    const casos = preparar()
    renderizarEm('/relatorios?tipo=por-area&desde=2026-12-01&ate=2026-12-10', casos)
    const resumo = await screen.findByLabelText('Resumo do período')
    expect(resumo).toHaveTextContent(/Total arrecadado\s*R\$\s*350,00/)
    expect(within(resumo).getByText('Talões').nextSibling).toHaveTextContent('3')
    expect(within(resumo).getByText('Congregações').nextSibling).toHaveTextContent('2')
  })

  it('cada relatório oferece só os recortes que fazem sentido', async () => {
    const casos = preparar()
    renderizarEm('/relatorios?tipo=por-area&desde=2026-12-01&ate=2026-12-10&areaId=a1', casos)
    await screen.findByRole('table', { name: 'Arrecadação por área' })
    expect(screen.queryByRole('combobox', { name: /Área/ })).not.toBeInTheDocument()
    // O recorte de área que sobrou na URL não vai para a consulta do relatório por área.
    expect(ultimaConsulta(casos)[1]).not.toHaveProperty('areaId')

    await userEvent.click(screen.getByRole('radio', { name: /Por período/ }))
    expect(await screen.findByRole('combobox', { name: /Agente/ })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /Congregação/ })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Número do talão' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: /Por talão/ }))
    expect(await screen.findByRole('textbox', { name: 'Número do talão' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /Agente/ })).toBeInTheDocument()
  })

  it('por talão gera o relatório pelo número informado', async () => {
    const casos = preparar()
    renderizarEm('/relatorios?tipo=por-talao&desde=2026-12-01&ate=2026-12-10', casos)
    const campo = await screen.findByRole('textbox', { name: 'Número do talão' })
    await userEvent.type(campo, ' 13951 ')
    await userEvent.click(screen.getByRole('button', { name: /Gerar relatório/ }))
    await waitFor(() => {
      const [tipo, filtros] = ultimaConsulta(casos)
      expect(tipo).toBe('por-talao')
      expect(filtros).toMatchObject({ talao: '13951' })
    })
    // Enter no campo também gera.
    await userEvent.clear(campo)
    await userEvent.type(campo, '200{Enter}')
    await waitFor(() => expect(ultimaConsulta(casos)[1]).toMatchObject({ talao: '200' }))
  })

  it('os filtros de uma aba não passam para as outras e voltam ao retornar', async () => {
    const casos = preparar()
    renderizarEm('/relatorios?tipo=por-talao&desde=2026-11-01&ate=2026-11-30', casos)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Número do talão' }), '13951')
    await userEvent.click(screen.getByRole('button', { name: /Gerar relatório/ }))
    await waitFor(() => expect(ultimaConsulta(casos)[1]).toMatchObject({ talao: '13951' }))

    await userEvent.click(screen.getByRole('radio', { name: /Por agente/ }))
    await waitFor(() => expect(ultimaConsulta(casos)[0]).toBe('por-agente'))
    const [, doAgente] = ultimaConsulta(casos)
    expect(doAgente).not.toHaveProperty('talao')
    // Por agente nunca foi usado: mês corrente, e não o novembro de "Por talão".
    expect(doAgente?.desde.getMonth()).toBe(new Date().getMonth())
    expect(screen.getByLabelText('De')).not.toHaveValue('2026-11-01')

    await userEvent.click(screen.getByRole('radio', { name: /Por talão/ }))
    await waitFor(() => expect(ultimaConsulta(casos)[0]).toBe('por-talao'))
    expect(ultimaConsulta(casos)[1]).toMatchObject({ talao: '13951' })
    expect(screen.getByRole('textbox', { name: 'Número do talão' })).toHaveValue('13951')
    expect(screen.getByLabelText('De')).toHaveValue('2026-11-01')
  })

  it('limpar filtros volta ao mês corrente sem recortes', async () => {
    const casos = preparar()
    renderizarEm('/relatorios?tipo=por-talao&desde=2026-11-01&ate=2026-11-30&talao=77', casos)
    await waitFor(() => expect(ultimaConsulta(casos)[1]).toMatchObject({ talao: '77' }))
    await userEvent.click(screen.getByRole('button', { name: /Limpar filtros/ }))
    await waitFor(() => expect(ultimaConsulta(casos)[1]).not.toHaveProperty('talao'))
    expect(screen.getByRole('textbox', { name: 'Número do talão' })).toHaveValue('')
  })

  it('não tem subtotais: cada linha uma vez, o total geral no fim, 20 por página', async () => {
    const casos = preparar()
    const linhas = Array.from({ length: 25 }, (_, i) => ({
      nome: `Congregação ${String(i + 1).padStart(2, '0')}`,
      area: i < 22 ? 'Agreste' : 'Sertão',
      valor: 10,
    }))
    vi.mocked(casos.financeiro.relatorios.gerar).mockResolvedValue({
      ...relatorio,
      tipo: 'por-congregacao',
      titulo: 'Arrecadação por congregação',
      colunas: [
        { chave: 'nome', titulo: 'Congregação', tipo: 'texto' },
        { chave: 'area', titulo: 'Área', tipo: 'texto' },
        { chave: 'valor', titulo: 'Valor', tipo: 'moeda' },
      ],
      linhas,
      totais: { valor: 250 },
    })
    renderizarEm('/relatorios?tipo=por-congregacao&desde=2026-12-01&ate=2026-12-10', casos)
    const tabela = await screen.findByRole('table', { name: 'Arrecadação por congregação' })
    // Cabeçalho + 20 linhas + total geral.
    expect(within(tabela).getAllByRole('row')).toHaveLength(22)
    expect(within(tabela).getByText('Congregação 20')).toBeInTheDocument()
    expect(within(tabela).queryByText('Congregação 21')).not.toBeInTheDocument()
    expect(within(tabela).queryByText(/Subtotal/)).not.toBeInTheDocument()
    expect(within(tabela).getAllByRole('row').at(-1)).toHaveTextContent(
      /Total geral\s*R\$\s*250,00/,
    )

    await userEvent.click(screen.getByRole('button', { name: /Próxima/ }))
    expect(within(tabela).getByText('Congregação 21')).toBeInTheDocument()
    expect(within(tabela).getAllByRole('row')).toHaveLength(7)
    expect(within(tabela).queryByText(/Subtotal|continuação/)).not.toBeInTheDocument()
  })
})
