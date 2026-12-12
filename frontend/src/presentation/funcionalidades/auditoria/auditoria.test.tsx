import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { DetalheAuditoria, ResumoAuditoria } from '@/domain/entidades/auditoria'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const resumo: ResumoAuditoria = {
  id: 'a1',
  dataHora: new Date(2026, 11, 9, 13, 5),
  usuarioLogin: 'coordenadora',
  operacao: 'USUARIO_INATIVADO',
  entidade: 'USUARIO',
  registroId: 'u9',
  resultado: 'SUCESSO',
  temDetalhes: true,
  alteracao: true,
}

const detalhe: DetalheAuditoria = {
  ...resumo,
  antes: { status: 'ATIVO', nome: 'João', perfil: 'AGENTE' },
  depois: { status: 'INATIVO', nome: 'João', perfil: 'AGENTE' },
}

function preparar(itens: ResumoAuditoria[] = [resumo], totalLimitado = false) {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('ADMIN'))
  vi.mocked(casos.auditoria.listar.executar).mockResolvedValue({
    itens,
    numero: 0,
    tamanho: 20,
    totalItens: totalLimitado ? 10_000 : itens.length,
    totalPaginas: totalLimitado ? 500 : 1,
    totalLimitado,
  })
  vi.mocked(casos.auditoria.detalhar.executar).mockResolvedValue(detalhe)
  return casos
}

describe('Histórico de operações', () => {
  it('lista compacta: operação, usuário, quando e resultado, mais recentes primeiro', async () => {
    const casos = preparar()
    renderizarEm('/auditoria', casos)
    const lista = await screen.findByRole('list', { name: 'Operações' })
    const [item] = within(lista).getAllByRole('listitem')
    expect(within(item!).getByText('Usuário inativado')).toBeInTheDocument()
    expect(within(item!).getAllByText(/coordenadora/).length).toBeGreaterThan(0)
    expect(within(item!).getByText('Sucesso')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Histórico de operações' })).toBeInTheDocument()
    expect(screen.getByText('1 registro')).toBeInTheDocument()
    expect(casos.auditoria.listar.executar).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ pagina: 0, ordenarPor: 'dataHora', direcao: 'desc' }),
    )
  })

  it('busca o detalhe só ao abrir, com os campos alterados primeiro', async () => {
    const casos = preparar()
    renderizarEm('/auditoria', casos)
    const botao = await screen.findByRole('button', { name: /^Ver o que mudou/ })
    expect(casos.auditoria.detalhar.executar).not.toHaveBeenCalled()
    await userEvent.click(botao)
    expect(casos.auditoria.detalhar.executar).toHaveBeenCalledWith('a1')
    const painel = await screen.findByRole('dialog', { name: 'Usuário inativado' })
    const mudou = await within(painel).findByRole('region', { name: 'O que mudou' })
    expect(within(mudou).getByRole('rowheader', { name: 'Situação' })).toBeInTheDocument()
    // Os códigos gravados aparecem pelos rótulos do sistema.
    expect(within(mudou).getByText('Ativo')).toBeInTheDocument()
    expect(within(mudou).getByText('Inativo')).toBeInTheDocument()
    expect(within(mudou).queryByText('INATIVO')).toBeNull()
    // Os que não mudaram ficam recolhidos.
    expect(within(mudou).queryByRole('rowheader', { name: 'Nome' })).toBeNull()
    await userEvent.click(
      within(mudou).getByRole('button', { name: 'Mostrar os 2 campos que não mudaram' }),
    )
    expect(within(mudou).getByRole('rowheader', { name: 'Nome' })).toBeInTheDocument()
    // O registro aparece pelo nome; códigos internos não aparecem.
    expect(within(painel).getByText('João', { selector: 'p' })).toBeInTheDocument()
    expect(within(painel).queryByText('u9')).toBeNull()
    expect(within(painel).queryByText(/técnic/i)).toBeNull()
  })

  it('cadastro: a lista oferece "Detalhes" e o painel mostra os dados registrados, com o nome do registro', async () => {
    const casos = preparar([
      { ...resumo, operacao: 'AREA_CRIADA', entidade: 'AREA', alteracao: false },
    ])
    vi.mocked(casos.auditoria.detalhar.executar).mockResolvedValue({
      ...detalhe,
      operacao: 'AREA_CRIADA',
      entidade: 'AREA',
      antes: undefined,
      depois: { nome: 'Agreste' },
    })
    renderizarEm('/auditoria', casos)
    expect(screen.queryByRole('button', { name: /^Ver o que mudou/ })).toBeNull()
    await userEvent.click(await screen.findByRole('button', { name: /^Ver detalhes/ }))
    const painel = await screen.findByRole('dialog', { name: 'Área cadastrada' })
    expect(
      await within(painel).findByRole('region', { name: 'Dados registrados' }),
    ).toBeInTheDocument()
    expect(within(painel).queryByRole('region', { name: 'O que mudou' })).toBeNull()
    expect(within(painel).getByText(/Agreste/, { selector: 'p' })).toBeInTheDocument()
  })

  it('relatório gerado: a logomarca, qual relatório, os parâmetros, o que trazia e abrir de novo', async () => {
    const casos = preparar([
      { ...resumo, operacao: 'RELATORIO_GERADO', entidade: 'RELATORIO', alteracao: false },
    ])
    vi.mocked(casos.auditoria.detalhar.executar).mockResolvedValue({
      ...detalhe,
      operacao: 'RELATORIO_GERADO',
      entidade: 'RELATORIO',
      antes: undefined,
      depois: {
        tipo: 'por-congregacao',
        formato: 'xlsx',
        filtros: 'Período: 01/11/2026 a 30/11/2026 · Área: Agreste',
        linhas: 12,
        valor: 1530.5,
      },
    })
    renderizarEm('/auditoria', casos)
    await userEvent.click(await screen.findByRole('button', { name: /^Ver detalhes/ }))
    const painel = await screen.findByRole('dialog', { name: 'Relatório gerado' })
    expect(await within(painel).findByText('Relatório por congregação')).toBeInTheDocument()
    expect(within(painel).getByText('Secretaria de Missões')).toBeInTheDocument()
    const parametros = within(painel).getByRole('region', { name: 'Parâmetros usados' })
    expect(parametros).toHaveTextContent('Planilha Excel')
    expect(parametros).toHaveTextContent(/Período\s*01\/11\/2026 a 30\/11\/2026/)
    expect(parametros).toHaveTextContent(/Área\s*Agreste/)
    const trazia = within(painel).getByRole('region', { name: 'O que o relatório trazia' })
    expect(trazia).toHaveTextContent('12')
    expect(trazia).toHaveTextContent(/R\$\s*1\.530,50/)
    expect(within(painel).getByRole('link', { name: /Abrir este relatório/ })).toHaveAttribute(
      'href',
      '/relatorios?tipo=por-congregacao&desde=2026-11-01&ate=2026-11-30',
    )
  })

  it('operação com muitos campos alterados mostra todos', async () => {
    const casos = preparar()
    const antes = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`campo${i}`, i]))
    const depois = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`campo${i}`, i + 1]))
    vi.mocked(casos.auditoria.detalhar.executar).mockResolvedValue({ ...detalhe, antes, depois })
    renderizarEm('/auditoria', casos)
    await userEvent.click(await screen.findByRole('button', { name: /^Ver o que mudou/ }))
    const mudou = await screen.findByRole('region', { name: 'O que mudou' })
    expect(within(mudou).getByText('(30 campos)')).toBeInTheDocument()
    expect(within(mudou).getAllByRole('rowheader')).toHaveLength(30)
  })

  it('avisa quando há mais de 10.000 operações e pede um filtro', async () => {
    renderizarEm('/auditoria', preparar([resumo], true))
    expect(await screen.findByText('mais de 10.000 registros')).toBeInTheDocument()
    expect(screen.getByText(/Filtre para ver as anteriores/)).toBeInTheDocument()
  })

  it('combina usuário, operação, resultado e período vindos da URL', async () => {
    const casos = preparar()
    const { roteador } = renderizarEm(
      '/auditoria?usuarioLogin=coord&operacao=LOGIN&resultado=FALHA&desde=2026-12-01&ate=2026-12-10',
      casos,
    )
    await waitFor(() =>
      expect(casos.auditoria.listar.executar).toHaveBeenCalledWith(
        {
          usuarioLogin: 'coord',
          operacao: 'LOGIN',
          resultado: 'FALHA',
          desde: '2026-12-01',
          ate: '2026-12-10',
        },
        expect.anything(),
      ),
    )
    expect(roteador.state.location.search).toContain('resultado=FALHA')
  })

  it('o período fica recolhido em "Mais filtros" até ser pedido', async () => {
    renderizarEm('/auditoria', preparar())
    const consulta = await screen.findByRole('region', { name: 'Consultar histórico' })
    expect(within(consulta).getByRole('combobox', { name: 'Operação' })).toBeInTheDocument()
    expect(within(consulta).getByRole('combobox', { name: 'Resultado' })).toBeInTheDocument()
    const mais = within(consulta).getByRole('button', { name: /Mais filtros/ })
    expect(mais).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(mais)
    expect(mais).toHaveAttribute('aria-expanded', 'true')
    expect(within(consulta).getByLabelText('De')).toBeVisible()
  })

  it('mostra o erro com "Tentar de novo" quando a consulta falha', async () => {
    const casos = preparar()
    vi.mocked(casos.auditoria.listar.executar).mockRejectedValue(new Error('banco fora do ar'))
    renderizarEm('/auditoria', casos)
    expect(await screen.findByRole('button', { name: /Tentar de novo/ })).toBeInTheDocument()
  })
})
