import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ErroConflito, ErroValidacao } from '@/application/erros'
import type { Usuario } from '@/domain/entidades/usuario'
import { usuarioExemplo } from '@/testes/falsos'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const outro: Usuario = usuarioExemplo({
  id: 'u2',
  login: 'joao',
  nome: 'João Batista',
  perfil: 'AGENTE',
  versao: 2,
})
const eu: Usuario = usuarioExemplo({
  id: 'u1',
  login: 'maria',
  nome: 'Maria da Silva',
  perfil: 'COORDENACAO',
})

function pagina(itens: Usuario[]) {
  return { itens, numero: 0, tamanho: 10, totalItens: itens.length, totalPaginas: 1 }
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('missoes:modo-lista:usuarios', 'tabela')
})

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
  vi.mocked(casos.usuarios.listar.executar).mockResolvedValue(pagina([eu, outro]))
  vi.mocked(casos.usuarios.buscar.executar).mockImplementation(async (id) =>
    id === 'u1' ? eu : outro,
  )
  return casos
}

describe('Lista de usuários', () => {
  it('lista com login, perfil e situação, marcando a própria conta', async () => {
    renderizarEm('/usuarios', preparar())
    const tabela = await screen.findByRole('table')
    expect((await within(tabela).findAllByText('João Batista')).length).toBeGreaterThan(0)
    expect(within(tabela).getByText('joao')).toBeInTheDocument()
    expect(within(tabela).getByText('Agente missionário')).toBeInTheDocument()
    expect(within(tabela).getByText('Você')).toBeInTheDocument()
  })

  it('envia os filtros para a API', async () => {
    const casos = preparar()
    renderizarEm('/usuarios?perfil=AGENTE&status=ATIVO', casos)
    await waitFor(() =>
      expect(casos.usuarios.listar.executar).toHaveBeenCalledWith(
        { perfil: 'AGENTE', status: 'ATIVO' },
        expect.objectContaining({ pagina: 0 }),
      ),
    )
  })

  it('não oferece exclusão: só inativação', async () => {
    renderizarEm('/usuarios', preparar())
    await screen.findByRole('table')
    expect(screen.queryByText('Excluir')).not.toBeInTheDocument()
  })
})

describe('Cadastro de usuário', () => {
  it('cria o acesso e mostra login e senha para repassar', async () => {
    const casos = preparar()
    vi.mocked(casos.usuarios.salvar.executar).mockResolvedValue(
      usuarioExemplo({ id: 'u3', login: 'ana', nome: 'Ana' }),
    )
    renderizarEm('/usuarios/novo', casos)
    await userEvent.type(await screen.findByLabelText(/^Login/), 'ana')
    await userEvent.type(screen.getByLabelText(/^Nome completo/), 'Ana Souza')
    await userEvent.type(screen.getByLabelText(/^Senha do primeiro acesso/), 'Inicial123')
    await userEvent.click(screen.getByRole('radio', { name: /Agente missionário/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Criar acesso' }))
    expect(casos.usuarios.salvar.executar).toHaveBeenCalledWith(
      { login: 'ana', nome: 'Ana Souza', email: '', perfil: 'AGENTE', senha: 'Inicial123' },
      undefined,
    )
    expect(await screen.findByText('Acesso criado')).toBeInTheDocument()
    expect(screen.getByText('Inicial123')).toBeInTheDocument()
  })

  it('mostra no campo o login já usado (409 da API)', async () => {
    const casos = preparar()
    vi.mocked(casos.usuarios.salvar.executar).mockRejectedValue(
      new ErroValidacao('Já existe um usuário com este login.', {
        login: 'Já existe um usuário com este login.',
      }),
    )
    renderizarEm('/usuarios/novo', casos)
    await userEvent.type(await screen.findByLabelText(/^Login/), 'joao')
    await userEvent.type(screen.getByLabelText(/^Nome completo/), 'João')
    await userEvent.type(screen.getByLabelText(/^Senha do primeiro acesso/), 'Inicial123')
    await userEvent.click(screen.getByRole('radio', { name: /Pastor/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Criar acesso' }))
    expect(
      (await screen.findAllByText('Já existe um usuário com este login.')).length,
    ).toBeGreaterThan(0)
  })
})

describe('Edição de usuário', () => {
  it('salva com a versão lida (If-Match)', async () => {
    const casos = preparar()
    vi.mocked(casos.usuarios.salvar.executar).mockResolvedValue(outro)
    renderizarEm('/usuarios/u2/editar', casos)
    const nome = await screen.findByLabelText(/^Nome completo/)
    await userEvent.clear(nome)
    await userEvent.type(nome, 'João Batista Lima')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() =>
      expect(casos.usuarios.salvar.executar).toHaveBeenCalledWith(
        expect.objectContaining({ nome: 'João Batista Lima', perfil: 'AGENTE' }),
        { id: 'u2', versao: 2 },
      ),
    )
  })

  it('inativa com confirmação', async () => {
    const casos = preparar()
    vi.mocked(casos.usuarios.alterarStatus.executar).mockResolvedValue({
      ...outro,
      status: 'INATIVO',
    })
    renderizarEm('/usuarios/u2/editar', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Inativar acesso' }))
    const dialogo = await screen.findByRole('dialog')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Inativar' }))
    await waitFor(() =>
      expect(casos.usuarios.alterarStatus.executar).toHaveBeenCalledWith('u2', 'INATIVO'),
    )
  })

  it('mostra a recusa da API ao inativar o último ADMIN', async () => {
    const casos = preparar()
    vi.mocked(casos.usuarios.alterarStatus.executar).mockRejectedValue(
      new ErroConflito('O sistema precisa de pelo menos um ADMIN ativo.'),
    )
    renderizarEm('/usuarios/u2/editar', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Inativar acesso' }))
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Inativar' }),
    )
    expect(
      await screen.findByText('O sistema precisa de pelo menos um ADMIN ativo.'),
    ).toBeInTheDocument()
  })

  it('redefine a senha gerando uma nova e mostrando para repassar', async () => {
    const casos = preparar()
    vi.mocked(casos.usuarios.redefinirSenha.executar).mockResolvedValue(undefined)
    renderizarEm('/usuarios/u2/editar', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Redefinir senha' }))
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Redefinir' }),
    )
    await waitFor(() =>
      expect(casos.usuarios.redefinirSenha.executar).toHaveBeenCalledWith('u2', expect.any(String)),
    )
    const senhaNova = vi.mocked(casos.usuarios.redefinirSenha.executar).mock.calls[0]![1]
    expect(await screen.findByText('Senha redefinida')).toBeInTheDocument()
    expect(screen.getByText(senhaNova)).toBeInTheDocument()
  })

  it('na própria conta, perfil e situação ficam travados', async () => {
    renderizarEm('/usuarios/u1/editar', preparar())
    expect(
      await screen.findByText('Para mudar o seu perfil, peça a outra pessoa da administração.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Inativar acesso' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Redefinir senha' })).not.toBeInTheDocument()
  })
})
