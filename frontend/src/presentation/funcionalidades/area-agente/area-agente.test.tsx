import { cleanup, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ErroNaoEncontrado } from '@/application/erros'
import type { MinhaEntrega, Prestacao } from '@/domain/entidades/financeiro'
import type { Agente, MeuTalao } from '@/domain/entidades/gestao'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const eu: Agente = {
  id: 'ag1',
  nome: 'João Batista',
  congregacao: { id: 'cg1', nome: 'Templo Central' },
  area: { id: 'ar1', nome: 'Agreste Central' },
  situacao: 'ATIVO',
  dataCadastro: new Date(2026, 0, 10),
  usuarioLogin: 'joao',
  quantidadeTaloesComAgente: 2,
  versao: 0,
}

const meus: MeuTalao[] = [
  { id: 't1', numero: '0457', valorFace: 10, situacao: 'COM_AGENTE', comigo: true },
  { id: 't2', numero: '0458', valorFace: 10, situacao: 'COM_AGENTE', comigo: true },
  { id: 't3', numero: '0900', valorFace: 50, situacao: 'COM_AGENTE', comigo: true },
]

const minhas: Prestacao[] = [
  {
    id: 'p1',
    talao: { id: 't1', numero: '0457', valorFace: 10 },
    agente: { id: 'ag1', nome: 'João Batista' },
    congregacao: { id: 'cg1', nome: 'Templo Central' },
    area: { id: 'ar1', nome: 'Agreste Central' },
    dataPrestacao: new Date(2026, 11, 5),
    quantidadeFolhas: 12,
    valorUnitario: 10,
    valorTotal: 120,
    finalizaTalao: false,
    origem: 'MANUAL',
    registradoEm: new Date(2026, 11, 5, 10, 0),
    estornada: false,
  },
  {
    id: 'p2',
    talao: { id: 't3', numero: '0900', valorFace: 50 },
    agente: { id: 'ag1', nome: 'João Batista' },
    congregacao: { id: 'cg1', nome: 'Templo Central' },
    area: { id: 'ar1', nome: 'Agreste Central' },
    dataPrestacao: new Date(2026, 11, 6),
    quantidadeFolhas: 2,
    valorUnitario: 50,
    valorTotal: 100,
    finalizaTalao: false,
    origem: 'MANUAL',
    registradoEm: new Date(2026, 11, 6, 10, 0),
    estornada: true,
    motivoEstorno: 'lançado em dobro',
  },
]

const entregas: MinhaEntrega[] = [
  { id: 's1', talao: { id: 't1', numero: '0457', valorFace: 10 }, inicio: new Date(2026, 10, 3, 9, 0) },
  {
    id: 's0',
    talao: { id: 't9', numero: '0100', valorFace: 2 },
    inicio: new Date(2026, 9, 1, 9, 0),
    fim: new Date(2026, 10, 2, 9, 0),
    motivoFim: 'FINALIZACAO',
  },
]

function pagina<T>(itens: T[]) {
  return { itens, numero: 0, tamanho: 20, totalItens: itens.length, totalPaginas: 1 }
}

beforeEach(() => localStorage.clear())

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('AGENTE', 'João Batista'))
  vi.mocked(casos.gestao.me.meuCadastro).mockResolvedValue(eu)
  vi.mocked(casos.gestao.me.meusTaloes).mockResolvedValue(pagina(meus))
  vi.mocked(casos.financeiro.meu.meuResumo).mockResolvedValue({
    taloesComigo: 3,
    folhasMes: 12,
    valorMes: 220,
    folhasAno: 40,
    valorAno: 900,
    valorTotal: 1500,
  })
  vi.mocked(casos.financeiro.meu.minhasPrestacoes).mockResolvedValue(pagina(minhas))
  vi.mocked(casos.financeiro.meu.minhasEntregas).mockResolvedValue(entregas)
  return casos
}

describe('Área do agente', () => {
  it('o agente vê só os menus dele', async () => {
    renderizarEm('/meu-painel', preparar())
    const [menu] = await screen.findAllByRole('navigation', { name: 'Menu principal' })
    if (!menu) throw new Error('menu ausente')
    for (const item of [/Meu painel/, /Meu cadastro/, /Meus talões/])
      expect(within(menu).getByRole('link', { name: item })).toBeInTheDocument()
    for (const item of [/Agentes/, /^Talões/, /Usuários/, /Configurações/])
      expect(within(menu).queryByRole('link', { name: item })).not.toBeInTheDocument()
  })

  it('o início do agente leva ao painel', async () => {
    const { roteador } = renderizarEm('/', preparar())
    expect(await screen.findByRole('heading', { name: /Olá, João/ })).toBeInTheDocument()
    expect(roteador.state.location.pathname).toBe('/meu-painel')
  })

  it('o painel lista os talões que estão com o agente, somados por valor', async () => {
    const casos = preparar()
    renderizarEm('/meu-painel', casos)
    const lista = await screen.findByRole('list', { name: 'Talões com você' })
    expect(within(lista).getAllByRole('listitem')).toHaveLength(3)
    const resumo = screen.getByRole('list', { name: 'Talões por valor' })
    expect(resumo).toHaveTextContent(/2\s*talões de R\$\s*10,00/)
    expect(resumo).toHaveTextContent(/1\s*talão de R\$\s*50,00/)
    expect(casos.gestao.me.meusTaloes).toHaveBeenCalledWith('COM_AGENTE', expect.anything())
  })

  it('sem cadastro de agente mostra a orientação', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.me.meuCadastro).mockRejectedValue(
      new ErroNaoEncontrado(
        'Seu cadastro de agente ainda não foi concluído. Procure a coordenação.',
      ),
    )
    renderizarEm('/meus-dados', casos)
    expect(
      await screen.findByText(/cadastro de agente ainda não foi concluído/),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Alterar minha senha/ })).toBeInTheDocument()
  })

  it('o cadastro mostra congregação e área, sem campos para editar', async () => {
    renderizarEm('/meus-dados', preparar())
    expect(await screen.findByText('Templo Central')).toBeInTheDocument()
    expect(screen.getByText('Agreste Central')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('talão de outra pessoa aparece como não encontrado', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.me.meuTalao).mockRejectedValue(
      new ErroNaoEncontrado('Talão não encontrado.'),
    )
    vi.mocked(casos.gestao.me.minhasAssociacoes).mockRejectedValue(
      new ErroNaoEncontrado('Talão não encontrado.'),
    )
    renderizarEm('/meu-talao/xyz', casos)
    expect(await screen.findByText('Talão não encontrado.')).toBeInTheDocument()
  })
})

describe('Área do agente: permissões', () => {
  it('administrativo não acessa a área do agente', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('ADMIN'))
    renderizarEm('/meu-painel', casos)
    expect(await screen.findByRole('heading', { name: 'Acesso negado' })).toBeInTheDocument()
  })

  it('agente não acessa agentes, talões nem usuários', async () => {
    for (const caminho of ['/agentes', '/taloes', '/usuarios']) {
      const { casos } = criarCasosDeUsoFalsos(sessaoDe('AGENTE'))
      renderizarEm(caminho, casos)
      expect(await screen.findByRole('heading', { name: 'Acesso negado' })).toBeInTheDocument()
      cleanup()
    }
  })

  it('minhas contribuições mostra os totais e cada lançamento, inclusive o estornado', async () => {
    renderizarEm('/minhas-contribuicoes', preparar())
    const blocos = await screen.findByLabelText('Seus totais')
    expect(await within(blocos).findByText(/R\$\s*220,00/)).toBeInTheDocument()
    expect(within(blocos).getByText(/R\$\s*900,00/)).toBeInTheDocument()
    const lista = await screen.findByRole('list', { name: 'Minhas prestações de contas' })
    expect(within(lista).getAllByRole('listitem')).toHaveLength(2)
    expect(within(lista).getByText('Estornada')).toBeInTheDocument()
    expect(lista).toHaveTextContent('lançado em dobro')
  })

  it('meu histórico junta entregas e prestações em ordem do mais recente', async () => {
    renderizarEm('/meu-historico', preparar())
    const dezembro = await screen.findByRole('region', { name: /dezembro de 2026/i })
    const itens = within(dezembro).getAllByRole('listitem')
    expect(itens[0]).toHaveTextContent(/Prestou contas de R\$\s*100,00/)
    expect(itens[0]).toHaveTextContent('Estornada: lançado em dobro')
    expect(itens[1]).toHaveTextContent(/Prestou contas de R\$\s*120,00/)
    const novembro = screen.getByRole('region', { name: /novembro de 2026/i })
    expect(novembro).toHaveTextContent('Recebeu o talão nº 0457')
    expect(novembro).toHaveTextContent('Talão finalizado nº 0100')
  })

  it('meu histórico traz todas as páginas de prestações', async () => {
    const casos = preparar()
    const antiga: Prestacao = {
      ...minhas[0]!,
      id: 'p-velha',
      talao: { id: 't7', numero: '0777', valorFace: 10 },
      registradoEm: new Date(2026, 5, 2, 10, 0),
      dataPrestacao: new Date(2026, 5, 2),
    }
    vi.mocked(casos.financeiro.meu.minhasPrestacoes).mockImplementation(async (p) =>
      p.pagina === 0
        ? { itens: minhas, numero: 0, tamanho: 20, totalItens: 3, totalPaginas: 2 }
        : { itens: [antiga], numero: 1, tamanho: 20, totalItens: 3, totalPaginas: 2 },
    )
    renderizarEm('/meu-historico', casos)
    const junho = await screen.findByRole('region', { name: /junho de 2026/i })
    expect(junho).toHaveTextContent('talão nº 0777')
  })
})
