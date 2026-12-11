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
      expect(casos.gestao.agentes.listar).toHaveBeenLastCalledWith({}, expect.objectContaining({ pagina: 0 })),
    )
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
    const lista = await screen.findByRole('list', { name: 'Talões com o agente' })
    expect(within(lista).getByText('0457')).toBeInTheDocument()
    expect(casos.gestao.taloes.listar).toHaveBeenCalledWith(
      { agenteAtualId: 'ag1', situacao: 'COM_AGENTE' },
      expect.anything(),
    )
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
