import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ErroMuitasTentativas, ErroNaoAutenticado } from '@/application/erros'
import { CHAVE_SESSAO_ENCERRADA } from '@/application/portas/armazenamento-sessao'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

afterEach(() => sessionStorage.clear())

describe('PaginaLogin', () => {
  it('manda quem não está logado para o login', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    const { roteador } = renderizarEm('/usuarios', casos)
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(roteador.state.location.pathname).toBe('/login')
  })

  it('mostra a identidade institucional, o lema e quem cuida dos acessos', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    renderizarEm('/login', casos)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Entrar no sistema' }),
    ).toBeInTheDocument()
    expect(
      screen.getAllByText(
        'Missão se faz com os pés dos que vão, os joelhos dos que oram e as mãos dos que contribuem.',
      ).length,
    ).toBeGreaterThan(0)
    expect(
      screen.getByText(
        'Esqueceu a senha ou ainda não tem acesso? Fale com a coordenação do departamento.',
      ),
    ).toBeInTheDocument()
  })

  it('identifica a igreja e o departamento, sem ornamento decorativo', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    renderizarEm('/login', casos)
    await screen.findByRole('button', { name: 'Entrar' })
    const institucional = screen.getByRole('region', { name: 'Secretaria de Missões' })
    expect(institucional).toHaveTextContent('Assembleia de Deus em Pernambuco')
    expect(institucional).toHaveTextContent('Filial Caruaru')
    // A marca oficial (emblema da Assembleia de Deus em Pernambuco), nunca um ícone genérico.
    expect(
      within(institucional).getByRole('img', { name: 'Assembleia de Deus em Pernambuco' }),
    ).toHaveAttribute('src', '/marca/ieadpe-caruaru.png')
    // Redesenho institucional (10/12/2026): o globo decorativo saiu; fica só a identificação.
    expect(institucional.querySelector('[data-motivo="meridianos"]')).toBeNull()
  })

  it('o olho mostra e esconde a senha digitada', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    renderizarEm('/login', casos)
    const senha = await screen.findByLabelText('Senha')
    expect(senha).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(senha).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Esconder senha' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('campos têm rótulos associados', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    renderizarEm('/login', casos)
    expect(await screen.findByLabelText('Usuário')).toBeInTheDocument()
    expect(screen.getByLabelText('Senha')).toBeInTheDocument()
  })

  it('administrativo entra e vai para o Início', async () => {
    const { casos, definirSessao } = criarCasosDeUsoFalsos()
    vi.mocked(casos.autenticacao.entrar.executar).mockImplementation(async () => {
      const sessao = sessaoDe('COORDENACAO')
      definirSessao(sessao)
      return sessao
    })
    const { roteador } = renderizarEm('/login', casos)
    await userEvent.type(await screen.findByLabelText('Usuário'), 'maria')
    await userEvent.type(screen.getByLabelText('Senha'), 'Senha2026')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/'))
    expect(casos.autenticacao.entrar.executar).toHaveBeenCalledWith({
      login: 'maria',
      senha: 'Senha2026',
    })
  })

  it('agente entra e vai para o Meu painel', async () => {
    const { casos, definirSessao } = criarCasosDeUsoFalsos()
    vi.mocked(casos.autenticacao.entrar.executar).mockImplementation(async () => {
      const sessao = sessaoDe('AGENTE')
      definirSessao(sessao)
      return sessao
    })
    const { roteador } = renderizarEm('/login', casos)
    await userEvent.type(await screen.findByLabelText('Usuário'), 'joao')
    await userEvent.type(screen.getByLabelText('Senha'), 'Senha2026')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/meu-painel'))
  })

  it('volta para a página pedida quando o perfil pode abri-la', async () => {
    const { casos, definirSessao } = criarCasosDeUsoFalsos()
    vi.mocked(casos.autenticacao.entrar.executar).mockImplementation(async () => {
      const sessao = sessaoDe('COORDENACAO')
      definirSessao(sessao)
      return sessao
    })
    vi.mocked(casos.auditoria.listar.executar).mockResolvedValue({
      itens: [],
      numero: 0,
      tamanho: 20,
      totalItens: 0,
      totalPaginas: 0,
      totalLimitado: false,
    })
    const { roteador } = renderizarEm('/auditoria', casos)
    await userEvent.type(await screen.findByLabelText('Usuário'), 'maria')
    await userEvent.type(screen.getByLabelText('Senha'), 'Senha2026')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/auditoria'))
  })

  it('ignora a página pedida quando o perfil não pode abri-la (outro usuário saiu dela)', async () => {
    const { casos, definirSessao } = criarCasosDeUsoFalsos()
    vi.mocked(casos.autenticacao.entrar.executar).mockImplementation(async () => {
      const sessao = sessaoDe('AGENTE')
      definirSessao(sessao)
      return sessao
    })
    const { roteador } = renderizarEm('/usuarios', casos)
    await userEvent.type(await screen.findByLabelText('Usuário'), 'joao')
    await userEvent.type(screen.getByLabelText('Senha'), 'Senha2026')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(roteador.state.location.pathname).toBe('/meu-painel'))
  })

  it('mostra a mensagem da API quando as credenciais são recusadas', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    vi.mocked(casos.autenticacao.entrar.executar).mockRejectedValue(
      new ErroNaoAutenticado('Login ou senha inválidos.'),
    )
    renderizarEm('/login', casos)
    await userEvent.type(await screen.findByLabelText('Usuário'), 'maria')
    await userEvent.type(screen.getByLabelText('Senha'), 'errada')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('Login ou senha inválidos.')).toBeInTheDocument()
  })

  it('informa em quantos minutos tentar de novo após muitas tentativas', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    const erro = new ErroMuitasTentativas('Muitas tentativas de login.')
    erro.tentarAposMs = 15 * 60_000
    vi.mocked(casos.autenticacao.entrar.executar).mockRejectedValue(erro)
    renderizarEm('/login', casos)
    await userEvent.type(await screen.findByLabelText('Usuário'), 'maria')
    await userEvent.type(screen.getByLabelText('Senha'), 'errada')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText(/Tente novamente em 15 minutos\./)).toBeInTheDocument()
  })

  it('avisa quando a sessão anterior terminou (expirou ou foi encerrada)', async () => {
    sessionStorage.setItem(CHAVE_SESSAO_ENCERRADA, '1')
    const { casos } = criarCasosDeUsoFalsos()
    renderizarEm('/login', casos)
    expect(await screen.findByText('Sua sessão terminou. Entre novamente.')).toBeInTheDocument()
  })

  it('valida os campos antes de chamar a API', async () => {
    const { casos } = criarCasosDeUsoFalsos()
    renderizarEm('/login', casos)
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('Informe o usuário.')).toBeInTheDocument()
    expect(casos.autenticacao.entrar.executar).not.toHaveBeenCalled()
  })
})
