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
  { id: 't1', numero: '0457', valorFace: 10, situacao: 'COM_AGENTE', agenteAtual: maria, criadoEm: new Date(), versao: 1 },
  { id: 't2', numero: '0900', valorFace: 50, situacao: 'COM_AGENTE', agenteAtual: maria, criadoEm: new Date(), versao: 1 },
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
  estornada: false,
}

function pagina<T>(itens: T[]) {
  return { itens, numero: 0, tamanho: 20, totalItens: itens.length, totalPaginas: 1 }
}

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('FINANCEIRO'))
  vi.mocked(casos.gestao.apoio.todos).mockResolvedValue([])
  vi.mocked(casos.gestao.agentes.listar).mockResolvedValue(pagina([maria]))
  vi.mocked(casos.gestao.taloes.listar).mockResolvedValue(pagina(taloes))
  vi.mocked(casos.financeiro.prestacoes.listar).mockResolvedValue(pagina([prestacao]))
  vi.mocked(casos.financeiro.prestacoes.total).mockResolvedValue({ quantidade: 1, folhas: 3, valor: 30 })
  vi.mocked(casos.financeiro.prestacoes.registrar).mockResolvedValue([prestacao])
  vi.mocked(casos.financeiro.prestacoes.estornar).mockResolvedValue({ ...prestacao, estornada: true })
  return casos
}

async function escolherMaria() {
  await userEvent.type(await screen.findByRole('combobox', { name: /Agente/ }), 'mar')
  await userEvent.click(await screen.findByRole('option', { name: /Maria das Dores/ }))
}

describe('Contribuições', () => {
  it('registrar mostra o total para conferência e confirma antes de gravar', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes/nova', casos)
    await escolherMaria()
    await userEvent.type(await screen.findByRole('textbox', { name: 'Folhas vendidas do talão 0457' }), '3')
    await userEvent.type(screen.getByRole('textbox', { name: 'Folhas vendidas do talão 0900' }), '2')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Talão 0900 acabou' }))
    expect(screen.getAllByText(/R\$\s*130,00/).length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: 'Registrar prestação' }))
    const confirmacao = await screen.findByRole('dialog', { name: /Confirmar o recebimento de R\$\s*130,00\?/ })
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
    expect(await screen.findByText('Informe as folhas vendidas de ao menos um talão.')).toBeInTheDocument()
    expect(casos.financeiro.prestacoes.registrar).not.toHaveBeenCalled()
  })

  it('estorno exige motivo', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Estornar prestação do talão 0457' }))
    const folha = await screen.findByRole('dialog', { name: 'Estornar prestação de contas' })
    await userEvent.click(within(folha).getByRole('button', { name: 'Estornar' }))
    expect(await within(folha).findByText('Informe o motivo do estorno.')).toBeInTheDocument()
    expect(casos.financeiro.prestacoes.estornar).not.toHaveBeenCalled()
    await userEvent.type(within(folha).getByRole('textbox', { name: /Motivo do estorno/ }), 'folhas erradas')
    await userEvent.click(within(folha).getByRole('button', { name: 'Estornar' }))
    await waitFor(() => expect(casos.financeiro.prestacoes.estornar).toHaveBeenCalledWith('p1', 'folhas erradas'))
  })

  it('o atalho Hoje filtra o dia de hoje na API', async () => {
    const casos = preparar()
    renderizarEm('/contribuicoes', casos)
    await screen.findByRole('button', { name: 'Estornar prestação do talão 0457' })
    await userEvent.click(screen.getByRole('button', { name: /^Hoje/ }))
    const hoje = new Date()
    await waitFor(() => {
      const ultimo = vi.mocked(casos.financeiro.prestacoes.listar).mock.calls.at(-1)?.[0]
      expect(ultimo?.desde?.toDateString()).toBe(hoje.toDateString())
      expect(ultimo?.ate?.toDateString()).toBe(hoje.toDateString())
    })
    expect(vi.mocked(casos.financeiro.prestacoes.total).mock.calls.at(-1)?.[0].desde?.toDateString()).toBe(
      hoje.toDateString(),
    )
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
    expect(await screen.findByRole('textbox', { name: 'Folhas vendidas do talão 1024' })).toBeInTheDocument()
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
})
