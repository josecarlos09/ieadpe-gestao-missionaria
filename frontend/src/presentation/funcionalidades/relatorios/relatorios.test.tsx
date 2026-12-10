import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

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
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('FINANCEIRO'))
  vi.mocked(casos.gestao.apoio.todos).mockResolvedValue([])
  vi.mocked(casos.financeiro.relatorios.gerar).mockResolvedValue(relatorio)
  vi.mocked(casos.financeiro.relatorios.arquivo).mockResolvedValue({
    conteudo: new Blob(['x']),
    nomeArquivo: 'r.pdf',
  })
  return casos
}

describe('Relatórios', () => {
  it('troca o relatório e os filtros, e mostra o total', async () => {
    const casos = preparar()
    renderizarEm('/relatorios', casos)
    await waitFor(() =>
      expect(casos.financeiro.relatorios.gerar).toHaveBeenCalledWith('arrecadacao-periodo', expect.anything()),
    )
    await userEvent.click(screen.getByRole('radio', { name: /Por área/ }))
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-11-01' } })
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-11-30' } })
    await waitFor(() => {
      const [tipo, filtros] = vi.mocked(casos.financeiro.relatorios.gerar).mock.calls.at(-1) ?? []
      expect(tipo).toBe('por-area')
      expect(filtros?.desde.toDateString()).toBe(new Date(2026, 10, 1).toDateString())
      expect(filtros?.ate.toDateString()).toBe(new Date(2026, 10, 30).toDateString())
    })
    const tabela = await screen.findByRole('table', { name: 'Arrecadação por área' })
    const ultima = within(tabela).getAllByRole('row').at(-1) as HTMLElement
    expect(ultima).toHaveTextContent('Total')
    expect(ultima).toHaveTextContent(/R\$\s*350,00/)
  })

  it('baixa o mesmo relatório em PDF e em Excel', async () => {
    const casos = preparar()
    renderizarEm('/relatorios?tipo=por-area&desde=2026-12-01&ate=2026-12-10', casos)
    await userEvent.click(await screen.findByRole('button', { name: /Baixar PDF/ }))
    await userEvent.click(screen.getByRole('button', { name: /Baixar Excel/ }))
    await waitFor(() => expect(casos.financeiro.relatorios.arquivo).toHaveBeenCalledTimes(2))
    const [pdf, excel] = vi.mocked(casos.financeiro.relatorios.arquivo).mock.calls
    expect(pdf?.[0]).toBe('por-area')
    expect(pdf?.[2]).toBe('pdf')
    expect(excel?.[2]).toBe('xlsx')
    expect(abrirArquivoEmAba).toHaveBeenCalled()
    expect(baixarArquivo).toHaveBeenCalled()
  })

  it('período inválido avisa e não consulta', async () => {
    const casos = preparar()
    renderizarEm('/relatorios?desde=2026-12-10&ate=2026-12-01', casos)
    expect(await screen.findByText('A data final é anterior à inicial.')).toBeInTheDocument()
    expect(casos.financeiro.relatorios.gerar).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /Baixar PDF/ })).not.toBeInTheDocument()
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

  it('envia o relatório por e-mail com os mesmos filtros', async () => {
    const casos = preparar()
    vi.mocked(casos.integracoes.emails.enviar).mockResolvedValue({ situacao: 'ENVIADO' } as never)
    renderizarEm('/relatorios?tipo=por-area&desde=2026-12-01&ate=2026-12-10', casos)
    await userEvent.click(await screen.findByRole('button', { name: /Enviar por e-mail/ }))
    const folha = await screen.findByRole('dialog', { name: /Enviar relatório por e-mail/ })
    await userEvent.type(within(folha).getByRole('textbox', { name: /Destinatário/ }), 'pastor@igreja.org')
    await userEvent.click(within(folha).getByRole('radio', { name: /Excel/ }))
    await userEvent.click(within(folha).getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(casos.integracoes.emails.enviar).toHaveBeenCalled())
    expect(vi.mocked(casos.integracoes.emails.enviar).mock.calls[0]?.[0]).toMatchObject({
      tipo: 'por-area',
      formato: 'xlsx',
      destinatario: 'pastor@igreja.org',
    })
  })

  it('sem servidor de e-mail configurado, o envio fica indisponível', async () => {
    const casos = preparar()
    vi.mocked(casos.integracoes.emails.habilitado).mockResolvedValue(false)
    renderizarEm('/relatorios?tipo=por-area&desde=2026-12-01&ate=2026-12-10', casos)
    await waitFor(() => expect(screen.getByRole('button', { name: /Enviar por e-mail/ })).toBeDisabled())
  })
})
