import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Prestacao } from '@/domain/entidades/financeiro'
import type { Agente, Talao } from '@/domain/entidades/gestao'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const maria: Agente = {
  id: 'ag1',
  nome: 'Maria das Dores',
  congregacao: { id: 'cg1', nome: 'Templo Central' },
  area: { id: 'ar1', nome: 'Agreste Central' },
  situacao: 'ATIVO',
  dataCadastro: new Date(2026, 0, 10),
  quantidadeTaloesComAgente: 2,
  versao: 0,
}

const taloes: Talao[] = [
  {
    id: 't1',
    numero: '0457',
    valorFace: 10,
    situacao: 'COM_AGENTE',
    agenteAtual: maria,
    criadoEm: new Date(),
    versao: 1,
  },
  {
    id: 't2',
    numero: '0900',
    valorFace: 50,
    situacao: 'COM_AGENTE',
    agenteAtual: maria,
    criadoEm: new Date(),
    versao: 1,
  },
]

const prestacao: Prestacao = {
  id: 'p1',
  talao: { id: 't1', numero: '0457', valorFace: 10 },
  agente: { id: 'ag1', nome: 'Maria das Dores' },
  congregacao: { id: 'cg1', nome: 'Templo Central' },
  area: { id: 'ar1', nome: 'Agreste Central' },
  dataPrestacao: new Date(2026, 11, 10),
  quantidadeFolhas: 3,
  valorUnitario: 10,
  valorTotal: 30,
  finalizaTalao: false,
  origem: 'MANUAL',
  registradoEm: new Date(2026, 11, 10, 9),
}

function pagina<T>(itens: T[]) {
  return { itens, numero: 0, tamanho: 20, totalItens: itens.length, totalPaginas: 1 }
}

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
  vi.mocked(casos.gestao.apoio.todos).mockResolvedValue([])
  vi.mocked(casos.gestao.agentes.listar).mockResolvedValue(pagina([maria]))
  vi.mocked(casos.gestao.taloes.listar).mockResolvedValue(pagina(taloes))
  vi.mocked(casos.financeiro.prestacoes.listar).mockResolvedValue(pagina([prestacao]))
  vi.mocked(casos.financeiro.prestacoes.total).mockResolvedValue({
    quantidade: 1,
    folhas: 3,
    valor: 30,
  })
  vi.mocked(casos.financeiro.prestacoes.registrar).mockResolvedValue([prestacao])
  vi.mocked(casos.financeiro.prestacoes.excluir).mockResolvedValue(undefined)
  return casos
}

async function escolherMaria() {
  await userEvent.type(await screen.findByRole('combobox', { name: /Agente/ }), 'mar')
  await userEvent.click(await screen.findByRole('option', { name: /Maria das Dores/ }))
}

describe('Contribuições', () => {
  it('consulta numa seção própria: De e Até na mesma linha, aplicados ao tocar em Pesquisar', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes?desde=&ate=', casos)
    const consulta = await screen.findByRole('region', { name: 'Consultar contribuições' })
    await userEvent.type(within(consulta).getByLabelText('De'), '2026-11-01')
    await userEvent.type(within(consulta).getByLabelText('Até'), '2026-11-30')
    await userEvent.click(within(consulta).getByRole('button', { name: 'Pesquisar' }))
    await waitFor(() =>
      expect(casos.financeiro.prestacoes.listar).toHaveBeenLastCalledWith(
        { desde: new Date(2026, 10, 1), ate: new Date(2026, 10, 30) },
        expect.objectContaining({ pagina: 0 }),
      ),
    )
  })

  it('listagem com o total recebido no topo e a congregação em coluna própria', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes', casos)
    const listagem = await screen.findByRole('region', {
      name: /Prestações de contas|Resultado da consulta/,
    })
    const resumo = within(listagem).getByRole('region', { name: 'Total do filtro' })
    await waitFor(() => expect(resumo).toHaveTextContent('3 folhas'))
    expect(resumo).toHaveTextContent(/R\$\s*30,00/)
    const tabela = await within(listagem).findByRole('table')
    expect(
      within(tabela)
        .getAllByRole('columnheader')
        .map((c) => c.textContent?.trim()),
    ).toContain('Congregação')
  })

  it('registrar mostra o total para conferência e confirma antes de gravar', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes/nova', casos)
    await escolherMaria()
    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Folhas vendidas do talão 0457' }),
      '3',
    )
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Folhas vendidas do talão 0900' }),
      '2',
    )
    await userEvent.click(screen.getByRole('checkbox', { name: 'Talão 0900 acabou' }))
    expect(screen.getAllByText(/R\$\s*130,00/).length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: 'Registrar prestação' }))
    const confirmacao = await screen.findByRole('dialog', {
      name: /Confirmar o recebimento de R\$\s*130,00\?/,
    })
    expect(confirmacao).toHaveTextContent('Um talão será finalizado')
    await userEvent.click(within(confirmacao).getByRole('button', { name: 'Registrar prestação' }))
    await waitFor(() =>
      expect(casos.financeiro.prestacoes.registrar).toHaveBeenCalledWith({
        agenteId: 'ag1',
        dataPrestacao: expect.any(Date),
        itens: [
          { talaoId: 't1', quantidadeFolhas: 3, finalizaTalao: false },
          { talaoId: 't2', quantidadeFolhas: 2, finalizaTalao: true },
        ],
      }),
    )
  })

  it('sem folhas não envia', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes/nova', casos)
    await escolherMaria()
    await screen.findByRole('textbox', { name: 'Folhas vendidas do talão 0457' })
    await userEvent.click(screen.getByRole('button', { name: 'Registrar prestação' }))
    expect(
      await screen.findByText('Informe as folhas vendidas de ao menos um talão.'),
    ).toBeInTheDocument()
    expect(casos.financeiro.prestacoes.registrar).not.toHaveBeenCalled()
  })

  it('não existe estorno: corrige excluindo a prestação, depois de confirmar', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes', casos)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Excluir prestação do talão 0457' }),
    )
    const pergunta = await screen.findByRole('dialog', {
      name: 'Excluir a prestação do talão nº 0457?',
    })
    // O registro em linhas (talão, valor, agente, data) e o que acontece, em itens.
    expect(within(pergunta).getByText('nº 0457')).toBeInTheDocument()
    expect(within(pergunta).getByText('O que acontece')).toBeInTheDocument()
    expect(
      within(pergunta).getByText('A exclusão fica registrada no Histórico de operações.'),
    ).toBeInTheDocument()
    await userEvent.click(within(pergunta).getByRole('button', { name: 'Voltar' }))
    expect(casos.financeiro.prestacoes.excluir).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Excluir prestação do talão 0457' }))
    const denovo = await screen.findByRole('dialog', {
      name: 'Excluir a prestação do talão nº 0457?',
    })
    await userEvent.click(within(denovo).getByRole('button', { name: 'Excluir' }))
    await waitFor(() => expect(casos.financeiro.prestacoes.excluir).toHaveBeenCalledWith('p1'))
    expect(screen.queryByText(/estorn/i)).toBeNull()
    expect(screen.queryByRole('combobox', { name: /Situação/ })).toBeNull()
  })

  it('os atalhos de período ficam fora do quadro de consulta, logo acima dele', async () => {
    renderizarEm('/contribuicoes', preparar())
    const consulta = await screen.findByRole('region', { name: 'Consultar contribuições' })
    const periodo = screen.getByRole('group', { name: 'Período' })
    expect(consulta).not.toContainElement(periodo)
    expect(
      periodo.compareDocumentPosition(consulta) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      within(periodo)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Hoje', 'Este mês', 'Mês passado', 'Todas'])
  })

  it('o atalho Hoje filtra o dia de hoje na API', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes', casos)
    await screen.findByRole('button', { name: 'Excluir prestação do talão 0457' })
    await userEvent.click(screen.getByRole('button', { name: /^Hoje/ }))
    const hoje = new Date()
    await waitFor(() => {
      const ultimo = vi.mocked(casos.financeiro.prestacoes.listar).mock.calls.at(-1)?.[0]
      expect(ultimo?.desde?.toDateString()).toBe(hoje.toDateString())
      expect(ultimo?.ate?.toDateString()).toBe(hoje.toDateString())
    })
    expect(
      vi.mocked(casos.financeiro.prestacoes.total).mock.calls.at(-1)?.[0].desde?.toDateString(),
    ).toBe(hoje.toDateString())
  })

  it('não lista talões antes de escolher o agente e mostra todos, mesmo além da primeira página', async () => {
    const casos = preparar()
    const muitos: Talao[] = Array.from({ length: 25 }, (_, n) => ({
      id: `m${n}`,
      numero: String(1000 + n),
      valorFace: 10,
      situacao: 'COM_AGENTE',
      agenteAtual: maria,
      criadoEm: new Date(),
      versao: 1,
    }))
    vi.mocked(casos.gestao.taloes.listar).mockImplementation(async (_f, p) => ({
      itens: muitos.slice(p.pagina * 20, p.pagina * 20 + 20),
      numero: p.pagina,
      tamanho: 20,
      totalItens: 25,
      totalPaginas: 2,
    }))
    renderizarEm('/contribuicoes/nova', casos)
    await screen.findByRole('combobox', { name: /Agente/ })
    expect(casos.gestao.taloes.listar).not.toHaveBeenCalled()
    await escolherMaria()
    expect(
      await screen.findByRole('textbox', { name: 'Folhas vendidas do talão 1024' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('textbox', { name: /Folhas vendidas do talão/ })).toHaveLength(25)
  })

  it('folhas acima de 1000 e acabou sem folhas são recusados na tela', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes/nova', casos)
    await escolherMaria()
    const campo = await screen.findByRole('textbox', { name: 'Folhas vendidas do talão 0457' })
    expect(screen.getByRole('checkbox', { name: 'Talão 0457 acabou' })).toBeDisabled()
    await userEvent.type(campo, '1500')
    await userEvent.click(screen.getByRole('button', { name: 'Registrar prestação' }))
    expect(await screen.findByText(/no máximo 1000 folhas/i)).toBeInTheDocument()
    expect(casos.financeiro.prestacoes.registrar).not.toHaveBeenCalled()
  })

  it('filtra por talão vindo do link do talão', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes?talaoId=t1', casos)
    await waitFor(() =>
      expect(casos.financeiro.prestacoes.listar).toHaveBeenCalledWith(
        expect.objectContaining({ talaoId: 't1' }),
        expect.anything(),
      ),
    )
  })

  it('aberta pelo Início: filtra pela agente e congregação, mostra os nomes nas pílulas e destaca a prestação', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.agentes.buscar).mockResolvedValue(maria)
    vi.mocked(casos.gestao.apoio.buscar).mockResolvedValue({
      id: 'cg1',
      nome: 'Templo Central',
      ativo: true,
      versao: 0,
    })
    renderizarEm('/contribuicoes?agenteId=ag1&congregacaoId=cg1&destaque=p1', casos)
    await waitFor(() =>
      expect(casos.financeiro.prestacoes.listar).toHaveBeenLastCalledWith(
        { agenteId: 'ag1', congregacaoId: 'cg1' },
        expect.objectContaining({ pagina: 0 }),
      ),
    )
    expect(await screen.findByText('Maria das Dores', { selector: 'strong' })).toBeInTheDocument()
    expect(await screen.findByText('Templo Central', { selector: 'strong' })).toBeInTheDocument()
    const tabela = await screen.findByRole('table')
    const linha = (await within(tabela).findByText('Maria das Dores', { selector: 'a' })).closest(
      'tr',
    )
    expect(linha).toHaveAttribute('aria-current', 'true')
    // Não carrega a lista inteira de congregações e áreas.
    expect(casos.gestao.apoio.todos).not.toHaveBeenCalled()
  })

  it('tirar a pílula da agente mantém a congregação', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.agentes.buscar).mockResolvedValue(maria)
    vi.mocked(casos.gestao.apoio.buscar).mockResolvedValue({
      id: 'cg1',
      nome: 'Templo Central',
      ativo: true,
      versao: 0,
    })
    renderizarEm('/contribuicoes?agenteId=ag1&congregacaoId=cg1', casos)
    await screen.findByText('Maria das Dores', { selector: 'strong' })
    await userEvent.click(screen.getByRole('button', { name: /Tirar o filtro: Agente/ }))
    await waitFor(() =>
      expect(casos.financeiro.prestacoes.listar).toHaveBeenLastCalledWith(
        { congregacaoId: 'cg1' },
        expect.objectContaining({ pagina: 0 }),
      ),
    )
  })
})
