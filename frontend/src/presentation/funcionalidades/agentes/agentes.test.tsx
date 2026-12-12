import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ErroConflito } from '@/application/erros'
import type { Agente, Talao } from '@/domain/entidades/gestao'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const area = { id: 'ar1', nome: 'Agreste Central', ativo: true, versao: 0 }
const congregacao = { id: 'cg1', nome: 'Templo Central', ativo: true, versao: 0 }

const maria: Agente = {
  id: 'ag1',
  nome: 'Maria das Dores',
  congregacao: { id: 'cg1', nome: 'Templo Central' },
  area: { id: 'ar1', nome: 'Agreste Central' },
  situacao: 'ATIVO',
  dataCadastro: new Date(2026, 0, 10),
  quantidadeTaloesComAgente: 2,
  versao: 1,
}

const talao: Talao = {
  id: 't1',
  numero: '0457',
  valorFace: 10,
  situacao: 'COM_AGENTE',
  agenteAtual: { id: 'ag1', nome: 'Maria das Dores' },
  criadoEm: new Date(2026, 0, 2),
  versao: 0,
}

function pagina<T>(itens: T[]) {
  return { itens, numero: 0, tamanho: 10, totalItens: itens.length, totalPaginas: 1 }
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('missoes:modo-lista:agentes', 'tabela')
})

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
  const { gestao } = casos
  vi.mocked(gestao.apoio.todos).mockImplementation(async (tipo) =>
    tipo === 'areas' ? [area] : [congregacao],
  )
  vi.mocked(gestao.agentes.listar).mockResolvedValue(pagina([maria]))
  vi.mocked(gestao.agentes.buscar).mockResolvedValue(maria)
  vi.mocked(gestao.taloes.listar).mockResolvedValue(pagina([talao]))
  return casos
}

async function preencherBasico() {
  await userEvent.type(
    await screen.findByRole('textbox', { name: /Nome completo/ }),
    'João Batista',
  )
  await userEvent.selectOptions(await screen.findByRole('combobox', { name: /Congregação/ }), 'cg1')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: /Área/ }), 'ar1')
}

describe('Agentes missionários', () => {
  it('mostra que está pesquisando enquanto a lista não chega', async () => {
    const casos = preparar()
    renderizarEm('/agentes', casos)
    const busca = await screen.findByRole('searchbox', { name: /Nome/ })
    await screen.findByRole('table')
    vi.mocked(casos.gestao.agentes.listar).mockImplementation(() => new Promise(() => {}))
    await userEvent.type(busca, 'jose')
    expect(await screen.findByRole('status', { name: 'Pesquisando' })).toBeInTheDocument()
  })

  it('o botão de limpar a pesquisa apaga o texto e a lista volta a mostrar todos', async () => {
    const casos = preparar()
    renderizarEm('/agentes?nome=maria', casos)
    const busca = await screen.findByRole('searchbox', { name: /Nome/ })
    expect(busca).toHaveValue('maria')
    await userEvent.click(screen.getByRole('button', { name: 'Limpar pesquisa' }))
    expect(busca).toHaveValue('')
    expect(busca).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Limpar pesquisa' })).toBeNull()
    await waitFor(() =>
      expect(casos.gestao.agentes.listar).toHaveBeenLastCalledWith(
        {},
        expect.objectContaining({ pagina: 0 }),
      ),
    )
  })

  it('tabela com as colunas Agente, Congregação, Área, Talões em mãos, Situação e Ações', async () => {
    const casos = preparar()
    renderizarEm('/agentes', casos)
    const tabela = await screen.findByRole('table')
    expect(
      within(tabela)
        .getAllByRole('columnheader')
        .map((c) => c.textContent?.trim()),
    ).toEqual(['Agente', 'Congregação', 'Área', 'Talões vinculados', 'Situação', 'Ações'])
    await within(tabela).findByText('Maria das Dores')
    expect(tabela).toHaveTextContent('Desde 10/01/2026')
    const listagem = screen.getByRole('region', { name: 'Agentes cadastrados' })
    expect(within(listagem).getByText('1 registro')).toBeInTheDocument()
  })

  it('modo Lista: cada agente mostra vínculo, talões vinculados e situação, e o menu tem as ações', async () => {
    localStorage.setItem('missoes:modo-lista:agentes', 'lista')
    const casos = preparar()
    renderizarEm('/agentes', casos)
    const lista = await screen.findByRole('list', { name: 'Lista de agentes' })
    const item = within(lista).getAllByRole('listitem')[0] as HTMLElement
    expect(within(item).getByRole('link', { name: 'Maria das Dores' })).toHaveAttribute(
      'href',
      '/agentes/ag1',
    )
    // Congregação e área em colunas separadas, cada uma com o seu título.
    expect(within(item).getByText('Templo Central')).toHaveTextContent(
      'Congregação: Templo Central',
    )
    expect(within(item).getByText('Agreste Central')).toHaveTextContent('Área: Agreste Central')
    expect(
      within(item).getByRole('link', { name: '2 talões vinculados a Maria das Dores' }),
    ).toHaveAttribute('href', '/taloes?agenteAtualId=ag1')
    expect(screen.queryByRole('table')).toBeNull()
    await userEvent.click(within(item).getByRole('button', { name: /Mais ações: Maria das Dores/ }))
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('menuitem', { name: /Ver ficha/ })).toHaveAttribute(
      'href',
      '/agentes/ag1',
    )
    expect(within(menu).getByRole('menuitem', { name: /Editar cadastro/ })).toHaveAttribute(
      'href',
      '/agentes/ag1/editar',
    )
    expect(within(menu).getByRole('menuitem', { name: /Prestações de contas/ })).toHaveAttribute(
      'href',
      '/contribuicoes?agenteId=ag1',
    )
    expect(within(menu).getByRole('menuitem', { name: /Talões vinculados/ })).toHaveAttribute(
      'href',
      '/taloes?agenteAtualId=ag1',
    )
  })

  it('a consulta fica numa seção própria: "Limpar" tira todos os filtros', async () => {
    const casos = preparar()
    renderizarEm('/agentes?situacao=ATIVO&comTalao=sim', casos)
    const consulta = await screen.findByRole('region', { name: 'Consultar agentes' })
    expect(await screen.findByRole('region', { name: 'Resultado da consulta' })).toBeInTheDocument()
    await userEvent.click(within(consulta).getByRole('button', { name: 'Limpar' }))
    await waitFor(() =>
      expect(casos.gestao.agentes.listar).toHaveBeenLastCalledWith(
        {},
        expect.objectContaining({ pagina: 0 }),
      ),
    )
    expect(within(consulta).getByRole('button', { name: 'Limpar' })).toBeDisabled()
  })

  it('"Pesquisar" aplica o nome digitado na hora e busca a lista de novo', async () => {
    const casos = preparar()
    renderizarEm('/agentes', casos)
    const consulta = await screen.findByRole('region', { name: 'Consultar agentes' })
    await screen.findByRole('table')
    await userEvent.type(within(consulta).getByRole('searchbox', { name: /Nome/ }), 'maria')
    const antes = vi.mocked(casos.gestao.agentes.listar).mock.calls.length
    await userEvent.click(within(consulta).getByRole('button', { name: 'Pesquisar' }))
    await waitFor(() =>
      expect(casos.gestao.agentes.listar).toHaveBeenLastCalledWith(
        { nome: 'maria' },
        expect.objectContaining({ pagina: 0 }),
      ),
    )
    expect(vi.mocked(casos.gestao.agentes.listar).mock.calls.length).toBeGreaterThan(antes)
  })

  it('não carrega a lista inteira de congregações e áreas', async () => {
    const casos = preparar()
    renderizarEm('/agentes', casos)
    await screen.findByRole('table')
    expect(casos.gestao.apoio.todos).not.toHaveBeenCalled()
  })

  it('lê os filtros da URL e envia para a API', async () => {
    const casos = preparar()
    renderizarEm('/agentes?nome=maria&situacao=ATIVO&comTalao=sim&areaId=ar1', casos)
    await waitFor(() =>
      expect(casos.gestao.agentes.listar).toHaveBeenCalledWith(
        { nome: 'maria', situacao: 'ATIVO', comTalao: true, areaId: 'ar1' },
        expect.objectContaining({ pagina: 0 }),
      ),
    )
    const tabela = await screen.findByRole('table')
    expect(within(tabela).getByText('Templo Central')).toBeInTheDocument()
  })

  it('cadastra sem acesso ao sistema', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.agentes.salvar).mockResolvedValue({
      ...maria,
      id: 'ag2',
      nome: 'João Batista',
    })
    renderizarEm('/agentes/novo', casos)
    await preencherBasico()
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar agente' }))
    await waitFor(() =>
      expect(casos.gestao.agentes.salvar).toHaveBeenCalledWith(
        expect.objectContaining({
          nome: 'João Batista',
          congregacaoId: 'cg1',
          areaId: 'ar1',
          acesso: undefined,
        }),
        undefined,
      ),
    )
  })

  it('a área vem da congregação escolhida, sem precisar escolher', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.apoio.todos).mockImplementation(async (tipo) =>
      tipo === 'areas'
        ? [area]
        : [{ ...congregacao, area: { id: 'ar1', nome: 'Agreste Central', ativo: true } }],
    )
    vi.mocked(casos.gestao.agentes.salvar).mockResolvedValue({ ...maria, id: 'ag2' })
    renderizarEm('/agentes/novo', casos)
    await userEvent.type(
      await screen.findByRole('textbox', { name: /Nome completo/ }),
      'João Batista',
    )
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: /Congregação/ }),
      'cg1',
    )
    const areaDefinida = await screen.findByRole('textbox', { name: /Área/ })
    expect(areaDefinida).toHaveValue('Agreste Central')
    expect(areaDefinida).toHaveAttribute('readonly')
    expect(screen.queryByRole('combobox', { name: /Área/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar agente' }))
    await waitFor(() =>
      expect(casos.gestao.agentes.salvar).toHaveBeenCalledWith(
        expect.objectContaining({ congregacaoId: 'cg1', areaId: 'ar1' }),
        undefined,
      ),
    )
  })

  it('cadastra com acesso e mostra a senha uma vez', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.agentes.salvar).mockResolvedValue({
      ...maria,
      id: 'ag2',
      nome: 'João Batista',
      usuarioLogin: 'joao.batista',
    })
    renderizarEm('/agentes/novo', casos)
    await preencherBasico()
    await userEvent.click(screen.getByRole('checkbox', { name: /Criar acesso ao sistema/ }))
    await userEvent.type(screen.getByRole('textbox', { name: /Login/ }), 'joao.batista')
    await userEvent.click(screen.getByRole('button', { name: /Gerar/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar agente' }))
    const folha = await screen.findByRole('dialog', { name: 'Acesso criado' })
    expect(within(folha).getByText('joao.batista')).toBeInTheDocument()
    const enviado = vi.mocked(casos.gestao.agentes.salvar).mock.calls[0]![0]
    expect(enviado.acesso?.login).toBe('joao.batista')
    expect(within(folha).getByText(enviado.acesso!.senha)).toBeInTheDocument()
  })

  it('CPF inválido mostra o erro no campo', async () => {
    const casos = preparar()
    renderizarEm('/agentes/novo', casos)
    await preencherBasico()
    await userEvent.type(screen.getByRole('textbox', { name: /CPF/ }), '11111111111')
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar agente' }))
    expect(await screen.findByText(/CPF inválido/)).toBeInTheDocument()
    expect(casos.gestao.agentes.salvar).not.toHaveBeenCalled()
  })

  it('inativar agente com talão mostra a mensagem do servidor', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.agentes.alterarSituacao).mockRejectedValue(
      new ErroConflito('Maria das Dores está com 2 talões. Recolha antes de inativar.'),
    )
    renderizarEm('/agentes/ag1', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Inativar agente' }))
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Inativar' }),
    )
    expect(await screen.findByText(/está com 2 talões/)).toBeInTheDocument()
  })

  it('o detalhe lista os talões que estão com o agente', async () => {
    const casos = preparar()
    renderizarEm('/agentes/ag1', casos)
    expect(await screen.findByRole('heading', { name: 'Maria das Dores' })).toBeInTheDocument()
    const lista = await screen.findByRole('list', { name: 'Talões vinculados' })
    expect(within(lista).getByText('0457')).toBeInTheDocument()
    expect(casos.gestao.taloes.listar).toHaveBeenCalledWith(
      { agenteAtualId: 'ag1', situacao: 'COM_AGENTE' },
      expect.anything(),
    )
  })

  it('agente com um talão, com vários e sem nenhum: a quantidade real de cada um', async () => {
    localStorage.setItem('missoes:modo-lista:agentes', 'lista')
    const casos = preparar()
    vi.mocked(casos.gestao.agentes.listar).mockResolvedValue(
      pagina([
        { ...maria, id: 'a1', nome: 'Ana Um', quantidadeTaloesComAgente: 1 },
        { ...maria, id: 'a8', nome: 'Bia Oito', quantidadeTaloesComAgente: 8 },
        { ...maria, id: 'a0', nome: 'Caio Zero', quantidadeTaloesComAgente: 0 },
      ]),
    )
    renderizarEm('/agentes', casos)
    const lista = await screen.findByRole('list', { name: 'Lista de agentes' })
    const [um, oito, zero] = within(lista).getAllByRole('listitem') as HTMLElement[]
    expect(within(um!).getByRole('link', { name: '1 talão vinculado a Ana Um' })).toHaveTextContent(
      '1 talão',
    )
    expect(
      within(oito!).getByRole('link', { name: '8 talões vinculados a Bia Oito' }),
    ).toHaveAttribute('href', '/taloes?agenteAtualId=a8')
    expect(within(zero!).getByText('Nenhum talão')).toBeInTheDocument()
    expect(within(zero!).queryByRole('link', { name: /vinculad/ })).toBeNull()
  })

  it('a ficha mostra todos os talões do agente, de todas as páginas, com valor, situação e entrega', async () => {
    const casos = preparar()
    const talaoNumero = (n: number): Talao => ({
      ...talao,
      id: `t${n}`,
      numero: String(n).padStart(4, '0'),
      valorFace: n % 2 ? 10 : 20,
      entregueEm: new Date(2026, 10, n),
    })
    vi.mocked(casos.gestao.taloes.listar).mockImplementation(async (_f, p) =>
      p.pagina === 0
        ? {
            itens: Array.from({ length: 20 }, (_, i) => talaoNumero(i + 1)),
            numero: 0,
            tamanho: 20,
            totalItens: 23,
            totalPaginas: 2,
          }
        : {
            itens: [21, 22, 23].map(talaoNumero),
            numero: 1,
            tamanho: 20,
            totalItens: 23,
            totalPaginas: 2,
          },
    )
    renderizarEm('/agentes/ag1', casos)
    const lista = await screen.findByRole('list', { name: 'Talões vinculados' })
    expect(within(lista).getAllByRole('listitem')).toHaveLength(23)
    expect(within(lista).getByText('0023')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Talões vinculados/ })).toHaveTextContent('23')
    const primeiro = within(lista).getAllByRole('link')[0] as HTMLElement
    expect(primeiro).toHaveTextContent('R$ 10,00')
    expect(primeiro).toHaveTextContent('01/11/2026')
    expect(primeiro).toHaveAttribute('href', '/taloes/t1')
  })

  it('a ficha de um agente sem talões explica que eles aparecem ali', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.taloes.listar).mockResolvedValue(pagina([]))
    renderizarEm('/agentes/ag1', casos)
    expect(await screen.findByText('Nenhum talão com o agente.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Talões vinculados' })).toBeNull()
  })

  it('o detalhe do agente leva às prestações de contas dele', async () => {
    const casos = preparar()
    renderizarEm(`/agentes/${maria.id}`, casos)
    expect(await screen.findByRole('link', { name: /Ver prestações de contas/ })).toHaveAttribute(
      'href',
      `/contribuicoes?agenteId=${maria.id}`,
    )
  })
})
