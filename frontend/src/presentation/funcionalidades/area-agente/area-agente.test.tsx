import { cleanup, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ErroNaoEncontrado } from '@/application/erros'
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

function pagina<T>(itens: T[]) {
  return { itens, numero: 0, tamanho: 20, totalItens: itens.length, totalPaginas: 1 }
}

beforeEach(() => localStorage.clear())

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('AGENTE', 'João Batista'))
  vi.mocked(casos.gestao.me.meuCadastro).mockResolvedValue(eu)
  vi.mocked(casos.gestao.me.meusTaloes).mockResolvedValue(pagina(meus))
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
})
