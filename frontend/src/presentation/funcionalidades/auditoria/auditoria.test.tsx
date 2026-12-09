import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { RegistroAuditoria } from '@/domain/entidades/auditoria'
import { criarCasosDeUsoFalsos, renderizarEm, sessaoDe } from '@/testes/renderizar'

const registro: RegistroAuditoria = {
  id: 'a1',
  dataHora: new Date(2026, 11, 9, 13, 5),
  usuarioLogin: 'coordenadora',
  operacao: 'USUARIO_INATIVADO',
  entidade: 'USUARIO',
  registroId: 'u9',
  antes: { status: 'ATIVO', nome: 'João' },
  depois: { status: 'INATIVO', nome: 'João' },
  resultado: 'SUCESSO',
  ip: '10.0.0.1',
}

function preparar() {
  const { casos } = criarCasosDeUsoFalsos(sessaoDe('ADMIN'))
  vi.mocked(casos.auditoria.listar.executar).mockResolvedValue({
    itens: [registro],
    numero: 0,
    tamanho: 20,
    totalItens: 1,
    totalPaginas: 1,
  })
  return casos
}

describe('Histórico de operações', () => {
  it('lista as operações com quem fez, o quê e o resultado', async () => {
    const casos = preparar()
    renderizarEm('/auditoria', casos)
    const item = (await screen.findByText('coordenadora')).closest('li') as HTMLElement
    expect(within(item).getByText('Usuário inativado')).toBeInTheDocument()
    expect(within(item).getByText('coordenadora')).toBeInTheDocument()
    expect(within(item).getByText('Sucesso')).toBeInTheDocument()
    expect(casos.auditoria.listar.executar).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ pagina: 0, ordenarPor: 'dataHora', direcao: 'desc' }),
    )
  })

  it('mostra o que mudou (antes e depois) ao abrir o detalhe', async () => {
    renderizarEm('/auditoria', preparar())
    const [detalhe] = await screen.findAllByRole('button', { name: /Ver o que mudou/ })
    await userEvent.click(detalhe!)
    expect(await screen.findByText('status')).toBeInTheDocument()
    expect(screen.getByText('ATIVO')).toBeInTheDocument()
    expect(screen.getByText('INATIVO')).toBeInTheDocument()
  })

  it('filtra pela operação escolhida', async () => {
    const casos = preparar()
    const { roteador } = renderizarEm('/auditoria?operacao=LOGIN', casos)
    await waitFor(() =>
      expect(casos.auditoria.listar.executar).toHaveBeenCalledWith(
        { operacao: 'LOGIN' },
        expect.anything(),
      ),
    )
    expect(roteador.state.location.search).toContain('operacao=LOGIN')
  })
})
