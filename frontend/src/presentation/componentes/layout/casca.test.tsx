import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PerfilUsuario } from '@/domain/entidades/enumeracoes'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const vazia = { itens: [], numero: 0, tamanho: 10, totalItens: 0, totalPaginas: 0 }

beforeEach(() => localStorage.clear())

function preparar(perfil: PerfilUsuario = 'ADMIN') {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe(perfil, 'Rosa Almeida'))
  vi.mocked(casos.usuarios.listar.executar).mockResolvedValue(vazia)
  vi.mocked(casos.auditoria.listar.executar).mockResolvedValue({ ...vazia, tamanho: 20, totalLimitado: false })
  return casos
}

describe('Casca', () => {
  it('administrativo vê Início, Usuários e Histórico; não vê a área do agente', async () => {
    renderizarEm('/', preparar('COORDENACAO'))
    const [menu] = await screen.findAllByRole('navigation', { name: 'Menu principal' })
    if (!menu) throw new Error('menu ausente')
    expect(within(menu).getByRole('link', { name: /Usuários/ })).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: /Histórico de operações/ })).toBeInTheDocument()
    expect(within(menu).queryByRole('link', { name: /Meu cadastro/ })).not.toBeInTheDocument()
  })

  it('agente vê somente a área dele', async () => {
    renderizarEm('/meus-dados', preparar('AGENTE'))
    const [menu] = await screen.findAllByRole('navigation', { name: 'Menu principal' })
    if (!menu) throw new Error('menu ausente')
    expect(within(menu).getByRole('link', { name: /Meu cadastro/ })).toBeInTheDocument()
    expect(within(menu).queryByRole('link', { name: /Usuários/ })).not.toBeInTheDocument()
    expect(within(menu).queryByRole('link', { name: /Histórico/ })).not.toBeInTheDocument()
  })

  it('a barra lateral recolhe e o aparelho lembra a escolha', async () => {
    renderizarEm('/', preparar())
    await userEvent.click(await screen.findByRole('button', { name: 'Recolher a barra lateral' }))
    expect(screen.getByRole('button', { name: 'Abrir a barra lateral' })).toBeInTheDocument()
    expect(localStorage.getItem('missoes:barra-recolhida')).toBe('1')
  })

  it('o menu com o nome mostra o perfil, a troca de senha e o Sair', async () => {
    const casos = preparar('PASTOR')
    renderizarEm('/', casos)
    await userEvent.click(await screen.findByRole('button', { name: /Rosa Almeida, Pastor/ }))
    expect(screen.getAllByRole('link', { name: /Alterar minha senha/ }).length).toBeGreaterThan(0)
    const [sair] = screen.getAllByRole('button', { name: /Sair do sistema/ })
    await userEvent.click(sair!)
    expect(casos.autenticacao.sair.executar).toHaveBeenCalled()
  })

  it('formulário mostra "Voltar" e esconde a barra inferior', async () => {
    const { roteador } = renderizarEm('/usuarios/novo', preparar())
    const [voltar] = await screen.findAllByRole('button', { name: 'Voltar' })
    expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument()
    await userEvent.click(voltar!)
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/usuarios'))
  })
})

describe('Navegação pelo teclado e leitor de tela', () => {
  it('o primeiro Tab é "Pular para o conteúdo", que leva o foco ao conteúdo', async () => {
    renderizarEm('/usuarios', preparar())
    await screen.findByRole('heading', { level: 1, name: 'Usuários' })
    await userEvent.tab()
    const pular = screen.getByRole('link', { name: 'Pular para o conteúdo' })
    expect(pular).toHaveFocus()
    await userEvent.click(pular)
    expect(document.getElementById('conteudo')).toHaveFocus()
  })

  it('ao trocar de tela, o foco vai para o título da tela nova', async () => {
    const { roteador } = renderizarEm('/usuarios', preparar())
    await screen.findByRole('heading', { level: 1, name: 'Usuários' })
    const [historico] = screen.getAllByRole('link', { name: /^Histórico de operações/ })
    await userEvent.click(historico!)
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/auditoria'))
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 1, name: 'Histórico de operações' }),
      ).toHaveFocus(),
    )
  })
})
