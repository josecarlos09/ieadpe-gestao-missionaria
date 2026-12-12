import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ErroConflito, ErroValidacao } from '@/application/erros'
import type { Agente, Associacao, Talao } from '@/domain/entidades/gestao'
import { abrirArquivoEmAba } from '@/presentation/lib/abrir-arquivo'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

vi.mock('@/presentation/lib/abrir-arquivo', () => ({
  abrirArquivoEmAba: vi.fn(async (gerar: () => Promise<unknown>) => {
    await gerar()
  }),
}))

const talao: Talao = {
  id: 't1',
  numero: '0457',
  valorFace: 10,
  situacao: 'COM_AGENTE',
  agenteAtual: { id: 'ag1', nome: 'Maria das Dores' },
  criadoEm: new Date(2026, 0, 2),
  versao: 3,
}

const joao: Agente = {
  id: 'ag2',
  nome: 'João Batista',
  congregacao: { id: 'cg1', nome: 'Templo Central' },
  area: { id: 'ar1', nome: 'Agreste Central' },
  situacao: 'ATIVO',
  dataCadastro: new Date(2026, 0, 10),
  quantidadeTaloesComAgente: 0,
  versao: 0,
}

const historico: Associacao[] = [
  { id: 's2', agente: { id: 'ag1', nome: 'Maria das Dores' }, inicio: new Date(2026, 1, 1, 9, 0) },
  {
    id: 's1',
    agente: { id: 'ag3', nome: 'Pedro Alves' },
    inicio: new Date(2026, 0, 5, 9, 0),
    fim: new Date(2026, 1, 1, 9, 0),
    motivoFim: 'TRANSFERENCIA',
    responsavel: 'coordenacao',
  },
]

function pagina<T>(itens: T[]) {
  return { itens, numero: 0, tamanho: 10, totalItens: itens.length, totalPaginas: 1 }
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('missoes:modo-lista:taloes', 'tabela')
})

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
  const { gestao } = casos
  vi.mocked(gestao.taloes.listar).mockResolvedValue(pagina([talao]))
  vi.mocked(gestao.taloes.buscar).mockResolvedValue(talao)
  vi.mocked(gestao.taloes.historico).mockResolvedValue(historico)
  vi.mocked(gestao.agentes.listar).mockResolvedValue(pagina([joao]))
  return casos
}

describe('Talões', () => {
  it('consulta numa seção própria e tabela com Número, Valor, Com quem está, Entregue em e Situação', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.taloes.listar).mockResolvedValue(
      pagina([{ ...talao, entregueEm: new Date(2026, 1, 1, 9, 0) }]),
    )
    renderizarEm('/taloes', casos)
    const consulta = await screen.findByRole('region', { name: 'Consultar talões' })
    expect(within(consulta).getByRole('button', { name: 'Pesquisar' })).toBeInTheDocument()
    const listagem = screen.getByRole('region', { name: 'Talões cadastrados' })
    const tabela = await within(listagem).findByRole('table')
    expect(
      within(tabela)
        .getAllByRole('columnheader')
        .map((c) => c.textContent?.trim()),
    ).toEqual(['Número', 'Valor da folha', 'Com quem está', 'Entregue em', 'Situação'])
    await within(tabela).findByText('Maria das Dores')
    expect(tabela).toHaveTextContent('01/02/2026')
    expect(within(listagem).getByText('1 registro')).toBeInTheDocument()
  })

  it('vindo do agente, o filtro aparece como pílula com o nome e sai com um toque', async () => {
    localStorage.setItem('missoes:modo-lista:taloes', 'lista')
    const casos = preparar()
    vi.mocked(casos.gestao.agentes.buscar).mockResolvedValue({
      ...joao,
      id: 'ag1',
      nome: 'Maria das Dores',
    })
    renderizarEm('/taloes?agenteAtualId=ag1', casos)
    await waitFor(() =>
      expect(casos.gestao.taloes.listar).toHaveBeenCalledWith(
        { agenteAtualId: 'ag1' },
        expect.objectContaining({ pagina: 0 }),
      ),
    )
    expect(await screen.findByText(/Com o agente:/)).toHaveTextContent(
      'Com o agente: Maria das Dores',
    )
    expect(await screen.findByRole('list', { name: 'Lista de talões' })).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: /Remover filtro.*Maria das Dores|Com o agente/ }),
    )
    await waitFor(() =>
      expect(casos.gestao.taloes.listar).toHaveBeenLastCalledWith(
        {},
        expect.objectContaining({ pagina: 0 }),
      ),
    )
  })

  it('o valor do talão só pode ser um dos cinco da tabela', async () => {
    const casos = preparar()
    renderizarEm('/taloes/novo', casos)
    const grupo = await screen.findByRole('radiogroup', { name: /Valor de cada folha/ })
    expect(
      within(grupo)
        .getAllByRole('radio')
        .map((r) => r.getAttribute('value')),
    ).toEqual(['2', '10', '20', '50', '100'])
    await userEvent.type(screen.getByRole('textbox', { name: /Números/ }), '101')
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar talões' }))
    expect(await screen.findByText('Escolha o valor do talão.')).toBeInTheDocument()
    expect(casos.gestao.taloes.cadastrarEmLote).not.toHaveBeenCalled()
  })

  it('cadastro em lote informa quais números falharam', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.taloes.cadastrarEmLote).mockResolvedValue({
      criados: ['101', '103'],
      falhas: [
        {
          numero: '102',
          erro: new ErroValidacao('Duplicado', { numero: 'Já existe o talão 102 de R$ 10,00.' }),
        },
      ],
    })
    renderizarEm('/taloes/novo', casos)
    await userEvent.type(await screen.findByRole('textbox', { name: /Números/ }), '101, 102-103')
    await userEvent.click(screen.getByRole('radio', { name: /R\$\s*10,00/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar talões' }))
    await waitFor(() =>
      expect(casos.gestao.taloes.cadastrarEmLote).toHaveBeenCalledWith(['101', '102', '103'], {
        valorFace: 10,
        observacoes: undefined,
      }),
    )
    const falhas = await screen.findByRole('list', { name: 'Números que não entraram' })
    expect(within(falhas).getByText('Já existe o talão 102 de R$ 10,00.')).toBeInTheDocument()
    expect(screen.getByText(/2 talões cadastrados/)).toBeInTheDocument()
  })

  it('transferir pede confirmação com os dois nomes', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.taloes.entregar).mockResolvedValue({
      ...talao,
      agenteAtual: { id: 'ag2', nome: 'João Batista' },
    })
    renderizarEm('/taloes/t1', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Transferir' }))
    const folha = await screen.findByRole('dialog', { name: 'Transferir talão' })
    await userEvent.type(within(folha).getByRole('combobox', { name: /Agente/ }), 'joão')
    await userEvent.click(await within(folha).findByRole('option', { name: /João Batista/ }))
    await userEvent.click(within(folha).getByRole('button', { name: 'Transferir' }))
    const confirmacao = await screen.findByRole('dialog', { name: 'Transferir o talão 0457?' })
    expect(confirmacao).toHaveTextContent('Maria das Dores')
    expect(confirmacao).toHaveTextContent('João Batista')
    await userEvent.click(within(confirmacao).getByRole('button', { name: 'Transferir' }))
    await waitFor(() =>
      expect(casos.gestao.taloes.entregar).toHaveBeenCalledWith('t1', 'ag2', true),
    )
  })

  it('conflito 409 mostra a mensagem e recarrega o talão', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.taloes.encerrar).mockRejectedValue(
      new ErroConflito('O talão 0457 já não está com Maria das Dores.'),
    )
    renderizarEm('/taloes/t1', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar devolução' }))
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: /Devolução do talão 0457/ })).getByRole(
        'button',
        {
          name: 'Registrar devolução',
        },
      ),
    )
    expect(
      await screen.findByText('O talão 0457 já não está com Maria das Dores.'),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(vi.mocked(casos.gestao.taloes.buscar).mock.calls.length).toBeGreaterThan(1),
    )
  })

  it('a linha do tempo mostra a transferência', async () => {
    const casos = preparar()
    renderizarEm('/taloes/t1', casos)
    const linha = await screen.findByRole('list', { name: 'Linha do tempo do talão' })
    const itens = within(linha).getAllByRole('listitem')
    expect(itens[0]).toHaveTextContent('Maria das Dores')
    expect(itens[0]).toHaveTextContent('Com o agente')
    expect(itens[1]).toHaveTextContent('Pedro Alves')
    expect(itens[1]).toHaveTextContent('Transferido')
  })

  it('baixar o extrato pede o arquivo do talão', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.taloes.extrato).mockResolvedValue({
      conteudo: new Blob(['%PDF']),
      nomeArquivo: 'extrato.pdf',
    })
    renderizarEm('/taloes/t1', casos)
    await userEvent.click(await screen.findByRole('button', { name: /Extrato em PDF/ }))
    await waitFor(() => expect(casos.gestao.taloes.extrato).toHaveBeenCalledWith('t1'))
    expect(abrirArquivoEmAba).toHaveBeenCalled()
  })

  it('o detalhe mostra a situação, com quem está e as ações; editar fica no cabeçalho', async () => {
    renderizarEm('/taloes/t1', preparar())
    const folha = await screen.findByRole('region', { name: /Situação agora/ })
    expect(within(folha).getByRole('link', { name: 'Maria das Dores' })).toHaveAttribute(
      'href',
      '/agentes/ag1',
    )
    expect(within(folha).getByText('R$ 10,00')).toBeInTheDocument()
    for (const acao of ['Transferir', 'Registrar devolução', 'Finalizar talão'])
      expect(within(folha).getByRole('button', { name: acao })).toBeInTheDocument()
    // Excluir só existe para talão no estoque.
    expect(within(folha).queryByRole('button', { name: /Excluir/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Editar/ })).toHaveAttribute(
      'href',
      '/taloes/t1/editar',
    )
  })

  it('o detalhe do talão leva às prestações de contas dele', async () => {
    const casos = preparar()
    renderizarEm('/taloes/t1', casos)
    expect(await screen.findByRole('link', { name: /Ver prestações de contas/ })).toHaveAttribute(
      'href',
      '/contribuicoes?talaoId=t1',
    )
  })
})
