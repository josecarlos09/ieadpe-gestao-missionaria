import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Painel, Prestacao } from '@/domain/entidades/financeiro'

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
    return {
      mes: `${mes.getFullYear()}-${String(i + 1).padStart(2, '0')}`,
      valor: i * 100,
      folhas: i,
    }
  }),
  porArea: [{ id: 'ar1', nome: 'Agreste Central', valor: 1250, folhas: 85 }],
  porCongregacao: [{ id: 'cg1', nome: 'Templo Central', valor: 1250, folhas: 85 }],
  desempenhoAgentes: [{ id: 'ag1', nome: 'Maria das Dores', valor: 1250, folhas: 85 }],
  situacaoTaloes: [
    { situacao: 'COM_AGENTE', quantidade: 12 },
    { situacao: 'DISPONIVEL', quantidade: 30 },
  ],
  ultimasPrestacoes: [],
  vendasPorValor: [
    { valorFace: 2, folhas: 40, valor: 80 },
    { valorFace: 10, folhas: 25, valor: 250 },
    { valorFace: 20, folhas: 15, valor: 300 },
    { valorFace: 50, folhas: 5, valor: 250 },
    { valorFace: 100, folhas: 0, valor: 0 },
  ],
}

const prestacao: Prestacao = {
  id: 'pr1',
  talao: { id: 'ta1', numero: '13951', valorFace: 10 },
  agente: { id: 'ag1', nome: 'Maria das Dores' },
  congregacao: { id: 'cg2', nome: 'Congregação Vila Kennedy' },
  area: { id: 'ar1', nome: 'Agreste Central' },
  dataPrestacao: new Date(2026, 11, 10),
  quantidadeFolhas: 3,
  valorUnitario: 10,
  valorTotal: 30,
  finalizaTalao: false,
  origem: 'MANUAL',
  registradoEm: new Date(2026, 11, 10, 9),
}

function prepararPainel() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
  vi.mocked(casos.financeiro.painel.carregar).mockResolvedValue(painel)
  vi.mocked(casos.gestao.apoio.sugerir).mockImplementation(async (tipo, texto) => {
    const itens = (tipo === 'areas' ? AREAS : CONGREGACOES).filter((i) =>
      i.nome.toLowerCase().includes(texto.toLowerCase()),
    )
    return { itens, numero: 0, tamanho: 8, totalItens: itens.length, totalPaginas: 1 }
  })
  vi.mocked(casos.gestao.apoio.buscar).mockImplementation(async (_tipo, id) => {
    const item = [...AREAS, ...CONGREGACOES].find((i) => i.id === id)
    if (!item) throw new Error('não encontrada')
    return item
  })
  return casos
}

const AREAS = [{ id: 'ar1', nome: 'Agreste Central', ativo: true, versao: 0 }]
const CONGREGACOES = [
  {
    id: 'cg1',
    nome: 'Templo Central da Assembleia de Deus em Caruaru — Bairro Maurício de Nassau',
    ativo: true,
    versao: 0,
  },
  { id: 'cg2', nome: 'Congregação Vila Kennedy', ativo: true, versao: 0 },
]

/** Digita na pesquisa e escolhe a sugestão (sem botão de pesquisar). */
async function escolherSugestao(campo: string, texto: string, sugestao: RegExp | string) {
  await userEvent.type(await screen.findByRole('combobox', { name: campo }), texto)
  await userEvent.click(await screen.findByRole('option', { name: sugestao }))
}

describe('Início', () => {
  it('abre direto nos filtros e indicadores, sem saudação nem atalhos', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('PASTOR', 'José Pereira'))
    vi.mocked(casos.financeiro.painel.carregar).mockResolvedValue(painel)
    renderizarEm('/', casos)
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { name: 'Indicadores do departamento' }),
    ).toBeInTheDocument()
    // Saudação retirada a pedido (11/12/2026).
    expect(screen.queryByText(/Paz do Senhor/)).toBeNull()
    expect(screen.queryByText(/Secretaria de Missões · IEADPE/)).toBeNull()
    // O Início é só de indicadores (pedido de 10/12/2026): a navegação fica no menu.
    expect(screen.queryByRole('region', { name: 'Acesso rápido' })).toBeNull()
    expect(screen.queryByText('Acesso rápido')).toBeNull()
  })

  it('mostra os indicadores do período vindos da API', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    const indicadores = await screen.findByRole('region', { name: 'Indicadores do departamento' })
    expect(
      (await within(indicadores).findByText('Arrecadado no período')).nextSibling,
    ).toHaveTextContent(/R\$\s*1\.250,00/)
    // Logo depois dos cartões: o recebido no dia e no mês, como antes.
    expect(within(indicadores).getByText('Recebido hoje').nextSibling).toHaveTextContent(
      /R\$\s*100,00/,
    )
    expect(within(indicadores).getByText('No mês').nextSibling).toHaveTextContent(/R\$\s*1\.250,00/)
    const cartoes = within(indicadores).getByRole('list', { name: 'Indicadores principais' })
    const mapa = within(indicadores).getByText(/Mapa missionário/)
    const titulo = within(indicadores).getByRole('heading', { name: 'Indicadores do departamento' })
    // Ordem: filtros (título), cartões e, logo depois, o mapa.
    expect(titulo.compareDocumentPosition(cartoes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(cartoes.compareDocumentPosition(mapa) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(indicadores).queryByText('No estoque')).toBeNull()
    expect(within(indicadores).queryByText(/Caruaru · sede/)).toBeNull()
    const ranking = within(indicadores).getByRole('table', { name: 'Agentes que mais arrecadaram' })
    expect(within(ranking).getByText('Maria das Dores')).toBeInTheDocument()
  })

  it('não carrega áreas nem congregações ao abrir o painel', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    await screen.findByRole('list', { name: 'Indicadores principais' })
    expect(casos.gestao.apoio.todos).not.toHaveBeenCalled()
    expect(casos.gestao.apoio.sugerir).not.toHaveBeenCalled()
    expect(casos.gestao.apoio.buscar).not.toHaveBeenCalled()
    expect(screen.queryByText(/estorn/i)).toBeNull()
  })

  it('escolher a área pela pesquisa recarrega o painel com o filtro, sem botão', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    await escolherSugestao('Área', 'agre', 'Agreste Central')
    await waitFor(() =>
      expect(casos.financeiro.painel.carregar).toHaveBeenLastCalledWith({ areaId: 'ar1' }),
    )
    expect(casos.gestao.apoio.sugerir).toHaveBeenCalledWith('areas', 'agre', 8, expect.anything())
    expect(screen.queryByRole('button', { name: /^(Pesquisar|Consultar|Aplicar)$/ })).toBeNull()
  })

  it('só pesquisa a partir de 2 letras e espera a pausa na digitação', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    const campo = await screen.findByRole('combobox', { name: 'Congregação' })
    await userEvent.type(campo, 'v')
    expect(
      (await screen.findAllByText('Digite pelo menos 2 letras para pesquisar.')).length,
    ).toBeGreaterThan(0)
    expect(casos.gestao.apoio.sugerir).not.toHaveBeenCalled()
    await userEvent.type(campo, 'ila')
    await screen.findByRole('option', { name: 'Congregação Vila Kennedy' })
    // Uma consulta só, com o texto completo: nada de uma por tecla.
    expect(casos.gestao.apoio.sugerir).toHaveBeenCalledTimes(1)
    expect(casos.gestao.apoio.sugerir).toHaveBeenCalledWith(
      'congregacoes',
      'vila',
      8,
      expect.anything(),
    )
  })

  it('avisa quando nada bate e quando a pesquisa falha', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    const campo = await screen.findByRole('combobox', { name: 'Congregação' })
    await userEvent.type(campo, 'zzz')
    expect(
      (await screen.findAllByText('Nenhuma congregação com esse nome.')).length,
    ).toBeGreaterThan(0)
    vi.mocked(casos.gestao.apoio.sugerir).mockRejectedValueOnce(new Error('rede'))
    await userEvent.clear(campo)
    await userEvent.type(campo, 'kk')
    expect((await screen.findAllByText(/Não foi possível pesquisar agora/)).length).toBeGreaterThan(
      0,
    )
  })

  it('congregação e área se somam ao período; remover a congregação mantém o resto', async () => {
    const casos = prepararPainel()
    renderizarEm('/?desde=2026-11-05&ate=2026-11-25', casos)
    await escolherSugestao('Congregação', 'templo', /Templo Central/)
    await waitFor(() =>
      expect(casos.financeiro.painel.carregar).toHaveBeenLastCalledWith({
        desde: new Date(2026, 10, 5),
        ate: new Date(2026, 10, 25),
        congregacaoId: 'cg1',
      }),
    )
    // O nome aparece inteiro no campo, sem consultar a API de novo.
    expect(
      screen.getByText(
        'Templo Central da Assembleia de Deus em Caruaru — Bairro Maurício de Nassau',
      ),
    ).toBeInTheDocument()
    expect(casos.gestao.apoio.buscar).not.toHaveBeenCalled()

    await escolherSugestao('Área', 'agreste', 'Agreste Central')
    await waitFor(() =>
      expect(casos.financeiro.painel.carregar).toHaveBeenLastCalledWith({
        desde: new Date(2026, 10, 5),
        ate: new Date(2026, 10, 25),
        congregacaoId: 'cg1',
        areaId: 'ar1',
      }),
    )

    await userEvent.click(screen.getByRole('button', { name: 'Remover filtro de congregação' }))
    await waitFor(() =>
      expect(casos.financeiro.painel.carregar).toHaveBeenLastCalledWith({
        desde: new Date(2026, 10, 5),
        ate: new Date(2026, 10, 25),
        areaId: 'ar1',
      }),
    )
    expect(screen.getByRole('combobox', { name: 'Congregação' })).toHaveValue('')
  })

  it('filtro vindo na URL mostra o nome da área buscando só ela pelo id', async () => {
    const casos = prepararPainel()
    renderizarEm('/?areaId=ar1', casos)
    expect(
      await screen.findByText('Agreste Central', { selector: 'span.font-semibold' }),
    ).toBeInTheDocument()
    expect(casos.gestao.apoio.buscar).toHaveBeenCalledWith('areas', 'ar1')
    expect(casos.gestao.apoio.todos).not.toHaveBeenCalled()
  })

  it('os cinco cartões ficam no topo, nesta ordem, com os números da API', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    const cartoes = await screen.findByRole('list', { name: 'Indicadores principais' })
    expect(
      within(cartoes)
        .getAllByRole('term')
        .map((t) => t.textContent),
    ).toEqual([
      'Agentes ativos',
      'Talões de R$ 2 vendidos',
      'Talões de R$ 10 vendidos',
      'Talões de R$ 20 vendidos',
      'Talões de R$ 50 vendidos',
    ])
    const valores = within(cartoes)
      .getAllByRole('definition')
      .map((d) => d.textContent)
    expect(valores[0]).toMatch(/^15/)
    expect(valores[1]).toMatch(/^40folhas · R\$\s*80,00/)
    expect(valores[4]).toMatch(/^5folhas · R\$\s*250,00/)
    // Os filtros (com o título) ficam acima dos cartões.
    const titulo = screen.getByRole('heading', { name: 'Indicadores do departamento' })
    expect(titulo.compareDocumentPosition(cartoes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('o cartão Agentes ativos leva à lista de agentes ativos, com a congregação do filtro', async () => {
    const casos = prepararPainel()
    const { roteador } = renderizarEm('/?congregacaoId=cg2', casos)
    await userEvent.click(await screen.findByRole('link', { name: /Agentes ativos: 15/ }))
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/agentes'))
    expect(roteador.state.location.search).toBe('?situacao=ATIVO&congregacaoId=cg2')
  })

  it('mantém "Onde a arrecadação aconteceu" com área, congregações e agentes', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    await screen.findByRole('list', { name: 'Indicadores principais' })
    expect(screen.getByText('Onde a arrecadação aconteceu')).toBeInTheDocument()
    expect(
      screen.getByText('Áreas, congregações e agentes no período escolhido.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Por área' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Congregações que mais arrecadaram' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Agentes que mais arrecadaram' }),
    ).toBeInTheDocument()
  })

  it('classificações vazias mostram as mensagens do período', async () => {
    const casos = prepararPainel()
    vi.mocked(casos.financeiro.painel.carregar).mockResolvedValue({
      ...painel,
      porArea: [],
      porCongregacao: [],
      desempenhoAgentes: [],
    })
    renderizarEm('/', casos)
    expect(
      await screen.findByText('Nenhuma congregação com prestação no período.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Nenhum agente com prestação no período.')).toBeInTheDocument()
    expect(screen.getByText('Nenhuma área com prestação no período.')).toBeInTheDocument()
  })

  it('cada prestação leva às prestações da agente, na congregação, com a prestação destacada', async () => {
    const casos = prepararPainel()
    vi.mocked(casos.financeiro.painel.carregar).mockResolvedValue({
      ...painel,
      ultimasPrestacoes: [prestacao],
    })
    renderizarEm('/', casos)
    const lista = await screen.findByRole('list', { name: 'Últimas prestações de contas' })
    const link = within(lista).getByRole('link', { name: /Prestação de Maria das Dores/ })
    expect(link).toHaveAttribute(
      'href',
      '/contribuicoes?agenteId=ag1&congregacaoId=cg2&destaque=pr1',
    )
    expect(within(link).getByText('Congregação Vila Kennedy')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ver todas/ })).toHaveAttribute(
      'href',
      '/contribuicoes',
    )
  })

  it('"Limpar filtros" tira período, congregação e área de uma vez', async () => {
    const casos = prepararPainel()
    renderizarEm('/?desde=2026-11-05&ate=2026-11-25&congregacaoId=cg1&areaId=ar1', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Limpar filtros' }))
    await waitFor(() => expect(casos.financeiro.painel.carregar).toHaveBeenLastCalledWith({}))
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull()
  })

  it('período personalizado: aplica as duas datas junto com a área e mostra o intervalo ativo numa linha', async () => {
    const casos = prepararPainel()
    renderizarEm('/?areaId=ar1', casos)
    await userEvent.click(await screen.findByRole('button', { name: /Período personalizado/ }))
    const dialogo = screen.getByRole('dialog', { name: 'Período personalizado' })
    await userEvent.type(within(dialogo).getByLabelText('Data inicial'), '2026-11-05')
    await userEvent.type(within(dialogo).getByLabelText('Data final'), '2026-11-25')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Aplicar período' }))
    await waitFor(() =>
      expect(casos.financeiro.painel.carregar).toHaveBeenLastCalledWith({
        desde: new Date(2026, 10, 5),
        ate: new Date(2026, 10, 25),
        areaId: 'ar1',
      }),
    )
    expect(screen.queryByRole('dialog', { name: 'Período personalizado' })).toBeNull()
    const botao = screen.getByRole('button', {
      name: /Período personalizado: 05\/11\/2026 a 25\/11\/2026/,
    })
    // Texto curto no botão (o ano aparece uma vez só), para caber na mesma linha dos atalhos.
    expect(botao).toHaveTextContent('05/11 a 25/11/2026')
    // Nenhum atalho fica marcado num período avulso.
    for (const atalho of within(
      screen.getByRole('group', { name: 'Período do painel' }),
    ).getAllByRole('button'))
      expect(atalho).toHaveAttribute('aria-pressed', 'false')
  })

  it('período personalizado recusa data inicial depois da final, sem consultar a API', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    await userEvent.click(await screen.findByRole('button', { name: /Período personalizado/ }))
    const dialogo = screen.getByRole('dialog', { name: 'Período personalizado' })
    await userEvent.type(within(dialogo).getByLabelText('Data inicial'), '2026-11-25')
    await userEvent.type(within(dialogo).getByLabelText('Data final'), '2026-11-05')
    const chamadas = vi.mocked(casos.financeiro.painel.carregar).mock.calls.length
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Aplicar período' }))
    expect(within(dialogo).getByRole('alert')).toHaveTextContent(
      'A data inicial não pode ser posterior à data final.',
    )
    expect(casos.financeiro.painel.carregar).toHaveBeenCalledTimes(chamadas)
  })

  it('limpar o período volta ao mês atual e mantém a congregação', async () => {
    const casos = prepararPainel()
    renderizarEm('/?desde=2026-11-05&ate=2026-11-25&congregacaoId=cg1', casos)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Limpar período personalizado' }),
    )
    await waitFor(() =>
      expect(casos.financeiro.painel.carregar).toHaveBeenLastCalledWith({ congregacaoId: 'cg1' }),
    )
    expect(
      within(screen.getByRole('group', { name: 'Período do painel' })).getByRole('button', {
        name: 'Este mês',
      }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  it('os atalhos de período continuam funcionando', async () => {
    const casos = prepararPainel()
    renderizarEm('/', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Mês passado' }))
    await waitFor(() => {
      const ultimo = vi.mocked(casos.financeiro.painel.carregar).mock.lastCall?.[0]
      expect(ultimo?.desde?.getDate()).toBe(1)
      expect(ultimo?.ate && ultimo.desde && ultimo.ate > ultimo.desde).toBe(true)
    })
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
