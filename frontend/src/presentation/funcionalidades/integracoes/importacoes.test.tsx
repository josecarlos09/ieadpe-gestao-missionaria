import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Importacao, LinhaImportacao } from '@/domain/entidades/integracoes'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const campos = [
  { chave: 'nome', rotulo: 'Nome', obrigatorio: true, exemplo: 'Maria' },
  { chave: 'congregacao', rotulo: 'Congregação', obrigatorio: true, exemplo: 'Sede' },
  { chave: 'cpf', rotulo: 'CPF', obrigatorio: false, exemplo: '' },
]

const enviada: Importacao = {
  id: 'i1',
  tipo: 'AGENTES',
  arquivoNome: 'agentes.xlsx',
  situacao: 'ENVIADA',
  colunas: ['Nome completo', 'Igreja', 'Documento'],
  mapeamento: { nome: 'Nome completo', congregacao: 'Igreja' },
  campos,
  linhasTotal: 3,
  linhasValidas: 0,
  linhasDuplicadas: 0,
  linhasErro: 0,
  linhasImportadas: 0,
  jaImportado: false,
  enviadoPor: 'Maria',
  criadoEm: new Date(2026, 11, 10, 9, 0),
}
const validada: Importacao = { ...enviada, situacao: 'VALIDADA', linhasValidas: 2, linhasErro: 1 }
const linhas: LinhaImportacao[] = [
  { numeroLinha: 2, dados: { nome: 'Ana', congregacao: 'Sede' }, situacao: 'VALIDA', mensagens: [] },
  { numeroLinha: 4, dados: { nome: '', congregacao: 'Sede' }, situacao: 'ERRO', mensagens: ['Nome é obrigatório.'] },
]

function preparar(importacao: Importacao = enviada) {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
  vi.mocked(casos.integracoes.importacoes.buscar).mockResolvedValue(importacao)
  vi.mocked(casos.integracoes.importacoes.linhas).mockResolvedValue({
    itens: linhas,
    numero: 0,
    tamanho: 10,
    totalItens: linhas.length,
    totalPaginas: 1,
  })
  vi.mocked(casos.integracoes.importacoes.listar).mockResolvedValue({
    itens: [validada],
    numero: 0,
    tamanho: 10,
    totalItens: 1,
    totalPaginas: 1,
  })
  return casos
}

describe('Importação de planilhas', () => {
  it('lista as importações e leva à nova', async () => {
    const casos = preparar()
    renderizarEm('/importacoes', casos)
    const tabela = await screen.findByRole('table', { name: 'Importações' })
    expect(within(tabela).getByText('agentes.xlsx')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Nova importação/ })).toHaveAttribute('href', '/importacoes/nova')
  })

  it('envia a planilha escolhida com o tipo', async () => {
    const casos = preparar()
    vi.mocked(casos.integracoes.importacoes.enviar).mockResolvedValue(enviada)
    renderizarEm('/importacoes/nova', casos)
    await userEvent.click(await screen.findByRole('radio', { name: /Talões/ }))
    const arquivo = new File(['x'], 'taloes.xlsx')
    await userEvent.upload(screen.getByLabelText(/Planilha/), arquivo)
    await userEvent.click(screen.getByRole('button', { name: /Enviar e analisar/ }))
    await waitFor(() => expect(casos.integracoes.importacoes.enviar).toHaveBeenCalledWith('TALOES', arquivo))
  })

  it('mapeia as colunas e pede a prévia', async () => {
    const casos = preparar()
    vi.mocked(casos.integracoes.importacoes.previa).mockResolvedValue(validada)
    renderizarEm('/importacoes/i1', casos)
    const cpf = await screen.findByRole('combobox', { name: /CPF/ })
    expect(screen.getByRole('combobox', { name: /Nome/ })).toHaveValue('Nome completo')
    await userEvent.selectOptions(cpf, 'Documento')
    await userEvent.click(screen.getByRole('button', { name: /Ver prévia/ }))
    await waitFor(() =>
      expect(casos.integracoes.importacoes.previa).toHaveBeenCalledWith('i1', {
        nome: 'Nome completo',
        congregacao: 'Igreja',
        cpf: 'Documento',
      }),
    )
  })

  it('mostra a prévia com as inconsistências e confirma', async () => {
    const casos = preparar(validada)
    vi.mocked(casos.integracoes.importacoes.confirmar).mockResolvedValue({
      ...validada,
      situacao: 'CONCLUIDA',
      linhasImportadas: 2,
    })
    renderizarEm('/importacoes/i1', casos)
    const tabela = await screen.findByRole('table', { name: 'Linhas da planilha' })
    expect(within(tabela).getByText('Nome é obrigatório.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Importar 2 linhas/ }))
    await waitFor(() => expect(casos.integracoes.importacoes.confirmar).toHaveBeenCalledWith('i1', false))
    expect(await screen.findByText(/2 linhas importadas/)).toBeInTheDocument()
  })

  it('planilha já importada antes exige confirmação explícita', async () => {
    const casos = preparar({ ...validada, jaImportado: true })
    renderizarEm('/importacoes/i1', casos)
    const botao = await screen.findByRole('button', { name: /Importar 2 linhas/ })
    expect(botao).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox', { name: /Importar mesmo assim/ }))
    expect(botao).toBeEnabled()
  })
})
