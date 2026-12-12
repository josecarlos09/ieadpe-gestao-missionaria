import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { describe, expect, it, vi } from 'vitest'

import { ErroConflito, ErroValidacao } from '@/application/erros'
import type { CadastroApoio } from '@/domain/entidades/gestao'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const agreste: CadastroApoio = {
  id: 'a1',
  nome: 'Agreste Central',
  ativo: true,
  versao: 0,
  totalCongregacoes: 2,
}
const sertao: CadastroApoio = {
  id: 'a2',
  nome: 'Sertão',
  ativo: false,
  versao: 3,
  totalCongregacoes: 0,
}
const vilaNova: CadastroApoio = {
  id: 'c1',
  nome: 'Vila Nova',
  ativo: true,
  versao: 1,
  area: { id: 'a1', nome: 'Agreste Central', ativo: true },
}
const antiga: CadastroApoio = { id: 'c2', nome: 'Congregação Antiga', ativo: true, versao: 0 }

function pagina(itens: CadastroApoio[]) {
  return { itens, numero: 0, tamanho: 20, totalItens: itens.length, totalPaginas: 1 }
}

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('COORDENACAO'))
  vi.mocked(casos.gestao.apoio.listar).mockImplementation(async (tipo) =>
    pagina(tipo === 'areas' ? [agreste, sertao] : [vilaNova, antiga]),
  )
  vi.mocked(casos.gestao.apoio.todos).mockResolvedValue([agreste])
  return casos
}

describe('Áreas e Congregações', () => {
  it('o menu leva à tela nova, e o endereço antigo de Configurações também', async () => {
    const casos = preparar()
    renderizarEm('/configuracoes', casos)
    expect(await screen.findByRole('heading', { name: 'Áreas e Congregações' })).toBeInTheDocument()
    const [menu] = screen.getAllByRole('navigation', { name: 'Menu principal' })
    if (!menu) throw new Error('menu ausente')
    expect(within(menu).getByRole('link', { name: /Áreas e Congregações/ })).toBeInTheDocument()
    expect(within(menu).queryByRole('link', { name: /Configurações/ })).toBeNull()
  })

  it('lista as áreas com quantas congregações têm e a situação; a contagem leva às congregações da área', async () => {
    const casos = preparar()
    renderizarEm('/areas-congregacoes/areas', casos)
    expect(await screen.findByRole('link', { name: /Nova área/ })).toHaveAttribute(
      'href',
      '/areas-congregacoes/areas/nova',
    )
    const tabela = await screen.findByRole('table')
    expect(within(tabela).getByRole('link', { name: '2 congregações' })).toHaveAttribute(
      'href',
      '/areas-congregacoes/congregacoes?areaId=a1',
    )
    expect(within(tabela).getByText('Nenhuma congregação')).toBeInTheDocument()
    expect(within(tabela).getByText('Inativa')).toBeInTheDocument()
  })

  it('congregações mostram a área de cada uma (e "Sem área" nas antigas) e filtram pelo nome', async () => {
    const casos = preparar()
    renderizarEm('/areas-congregacoes/congregacoes', casos)
    const tabela = await screen.findByRole('table')
    const linha = (await screen.findAllByText('Vila Nova'))
      .map((el) => el.closest('tr'))
      .find(Boolean)
    if (!linha) throw new Error('linha ausente')
    expect(within(linha).getByText('Agreste Central')).toBeInTheDocument()
    expect(within(tabela).getByText('Sem área')).toBeInTheDocument()

    const consulta = screen.getByRole('region', { name: 'Consultar congregações' })
    await userEvent.type(within(consulta).getByRole('searchbox', { name: /Nome/ }), 'vila')
    await userEvent.click(within(consulta).getByRole('button', { name: 'Pesquisar' }))
    await waitFor(() =>
      expect(casos.gestao.apoio.listar).toHaveBeenLastCalledWith(
        'congregacoes',
        { nome: 'vila' },
        expect.objectContaining({ pagina: 0 }),
      ),
    )
  })

  it('a aba troca entre áreas e congregações', async () => {
    const casos = preparar()
    renderizarEm('/areas-congregacoes/areas', casos)
    await userEvent.click(await screen.findByRole('tab', { name: 'Congregações' }))
    expect(
      await screen.findByRole('region', { name: 'Consultar congregações' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Nova congregação/ })).toBeInTheDocument()
  })

  it('o cadastro não tem o painel "Como funciona" e traz a arte IDE abaixo do formulário', async () => {
    renderizarEm('/areas-congregacoes/congregacoes/nova', preparar())
    expect(await screen.findByRole('textbox', { name: /Nome/ })).toBeInTheDocument()
    expect(screen.queryByText('Como funciona')).not.toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: /IDE: por todo mundo e pregai o evangelho/ }),
    ).toHaveAttribute('src', '/marca/ide-azul.png')
  })

  it('cadastra uma congregação com a área escolhida', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.apoio.salvar).mockResolvedValue(vilaNova)
    renderizarEm('/areas-congregacoes/congregacoes/nova', casos)
    await userEvent.type(await screen.findByRole('textbox', { name: /Nome/ }), 'Vila Nova')
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    // Sem área, não envia: a congregação precisa de uma área.
    expect(await screen.findByText('Escolha a área.')).toBeInTheDocument()
    expect(casos.gestao.apoio.salvar).not.toHaveBeenCalled()

    await userEvent.selectOptions(screen.getByRole('combobox', { name: /Área/ }), 'a1')
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    await waitFor(() =>
      expect(casos.gestao.apoio.salvar).toHaveBeenCalledWith(
        'congregacoes',
        { nome: 'Vila Nova', areaId: 'a1' },
        undefined,
      ),
    )
  })

  it('nome repetido mostra o erro da API junto do campo', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.apoio.salvar).mockRejectedValue(
      new ErroValidacao('Já existe', { nome: 'Já existe uma área com o nome "Agreste Central".' }),
    )
    renderizarEm('/areas-congregacoes/areas/nova', casos)
    await userEvent.type(await screen.findByRole('textbox', { name: /Nome/ }), 'agreste central')
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(
      (await screen.findAllByText('Já existe uma área com o nome "Agreste Central".')).length,
    ).toBeGreaterThan(0)
  })

  it('edita a área de uma congregação com a versão atual', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.apoio.buscar).mockResolvedValue(vilaNova)
    vi.mocked(casos.gestao.apoio.todos).mockResolvedValue([
      agreste,
      { id: 'a3', nome: 'Litoral', ativo: true, versao: 0 },
    ])
    vi.mocked(casos.gestao.apoio.salvar).mockResolvedValue(vilaNova)
    renderizarEm('/areas-congregacoes/congregacoes/c1/editar', casos)
    const nome = await screen.findByRole('textbox', { name: /Nome/ })
    expect(nome).toHaveValue('Vila Nova')
    await waitFor(() => expect(screen.getByRole('combobox', { name: /Área/ })).toHaveValue('a1'))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /Área/ }), 'a3')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() =>
      expect(casos.gestao.apoio.salvar).toHaveBeenCalledWith(
        'congregacoes',
        { nome: 'Vila Nova', areaId: 'a3' },
        { id: 'c1', versao: 1 },
      ),
    )
  })

  it('excluir pede confirmação e, em uso, mostra o motivo que a API deu', async () => {
    const erro = vi.spyOn(toast, 'error')
    const casos = preparar()
    vi.mocked(casos.gestao.apoio.excluir).mockRejectedValue(
      new ErroConflito(
        'A área "Agreste Central" não pode ser excluída porque está em uso (2 congregações). Inative-a para tirá-la das opções de cadastro.',
      ),
    )
    renderizarEm('/areas-congregacoes/areas', casos)
    await screen.findByRole('table')
    await userEvent.click(
      await within(await screen.findByRole('table')).findByRole('button', {
        name: /Mais ações: Agreste Central/,
      }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: /Excluir/ }))
    const dialogo = await screen.findByRole('dialog')
    expect(within(dialogo).getByText('Excluir a área “Agreste Central”?')).toBeInTheDocument()
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Excluir' }))
    await waitFor(() => expect(casos.gestao.apoio.excluir).toHaveBeenCalledWith('areas', 'a1'))
    // O motivo da API (em uso por quem, e a sugestão de inativar) aparece no aviso de erro.
    await waitFor(() =>
      expect(erro).toHaveBeenCalledWith(
        expect.stringMatching(/está em uso \(2 congregações\)/),
        expect.anything(),
      ),
    )
  })

  it('inativar pede confirmação', async () => {
    const casos = preparar()
    vi.mocked(casos.gestao.apoio.alterarAtivo).mockResolvedValue({ ...agreste, ativo: false })
    renderizarEm('/areas-congregacoes/areas', casos)
    await screen.findByRole('table')
    await userEvent.click(
      await within(await screen.findByRole('table')).findByRole('button', {
        name: /Mais ações: Agreste Central/,
      }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: /Inativar/ }))
    const dialogo = await screen.findByRole('dialog')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Inativar' }))
    await waitFor(() =>
      expect(casos.gestao.apoio.alterarAtivo).toHaveBeenCalledWith('areas', 'a1', false),
    )
  })

  it('agente não abre a tela', async () => {
    const { casos } = criarCasosDeUsoFalsos(sessaoDe('AGENTE'))
    renderizarEm('/areas-congregacoes/areas', casos)
    expect(await screen.findByRole('heading', { name: 'Acesso negado' })).toBeInTheDocument()
    expect(casos.gestao.apoio.listar).not.toHaveBeenCalled()
  })
})
