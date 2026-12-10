import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ErroValidacao } from '@/application/erros'
import type { CadastroApoio } from '@/domain/entidades/gestao'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const agreste: CadastroApoio = { id: 'a1', nome: 'Agreste Central', ativo: true, versao: 0 }
const sertao: CadastroApoio = { id: 'a2', nome: 'Sertão', ativo: false, versao: 3 }

function pagina(itens: CadastroApoio[]) {
  return { itens, numero: 0, tamanho: 20, totalItens: itens.length, totalPaginas: 1 }
}

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
  vi.mocked(casos.gestao.apoio.listar).mockResolvedValue(pagina([agreste, sertao]))
  return casos
}

describe('Configurações: áreas e congregações', () => {
  it('lista as áreas com a situação e busca pelo nome', async () => {
    const casos = preparar()
    renderizarEm('/configuracoes', casos)
    const lista = await screen.findByRole('list', { name: 'Áreas' })
    expect(within(lista).getByText('Agreste Central')).toBeInTheDocument()
    expect(within(lista).getByText('Inativa')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar área' }), 'sertao')
    await waitFor(() =>
      expect(casos.gestao.apoio.listar).toHaveBeenLastCalledWith(
        'areas',
        { nome: 'sertao' },
        expect.objectContaining({ pagina: 0 }),
      ),
    )
  })

  it('troca para congregações pela aba', async () => {
    const casos = preparar()
    renderizarEm('/configuracoes', casos)
    await userEvent.click(await screen.findByRole('tab', { name: 'Congregações' }))
    await waitFor(() =>
      expect(casos.gestao.apoio.listar).toHaveBeenLastCalledWith(
        'congregacoes',
        {},
        expect.anything(),
      ),
    )
  })

  it('cadastra uma área nova', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.apoio.salvar).mockResolvedValue({
      ...agreste,
      id: 'a3',
      nome: 'Litoral',
    })
    renderizarEm('/configuracoes', casos)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nova área' }), 'Litoral')
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    await waitFor(() =>
      expect(casos.gestao.apoio.salvar).toHaveBeenCalledWith('areas', 'Litoral', undefined),
    )
  })

  it('nome repetido mostra o erro junto do campo', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.apoio.salvar).mockRejectedValue(
      new ErroValidacao('Já existe', { nome: 'Já existe uma área com o nome "Agreste Central".' }),
    )
    renderizarEm('/configuracoes', casos)
    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Nova área' }),
      'agreste central',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(
      await screen.findByText('Já existe uma área com o nome "Agreste Central".'),
    ).toBeInTheDocument()
  })

  it('inativar pede confirmação', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.apoio.alterarAtivo).mockResolvedValue({ ...agreste, ativo: false })
    renderizarEm('/configuracoes', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Inativar Agreste Central' }))
    const dialogo = await screen.findByRole('dialog')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Inativar' }))
    await waitFor(() =>
      expect(casos.gestao.apoio.alterarAtivo).toHaveBeenCalledWith('areas', 'a1', false),
    )
  })

  it('agente não abre as configurações', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('AGENTE'))
    renderizarEm('/configuracoes', casos)
    expect(await screen.findByRole('heading', { name: 'Acesso negado' })).toBeInTheDocument()
    expect(casos.gestao.apoio.listar).not.toHaveBeenCalled()
  })
})
