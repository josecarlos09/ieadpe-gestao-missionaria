import { describe, expect, it } from 'vitest'

import type { ErroValidacao } from '@/application/erros'
import { repositorioAuditoriaFalso } from '@/testes/falsos'

import { ListarAuditoria } from './listar-auditoria'

const pagina = { pagina: 0, tamanho: 20, ordenarPor: 'dataHora' as const, direcao: 'desc' as const }

describe('ListarAuditoria', () => {
  it('envia somente os filtros preenchidos', async () => {
    const repositorio = repositorioAuditoriaFalso()
    await new ListarAuditoria(repositorio).executar(
      { usuarioLogin: ' ', operacao: 'LOGIN', desde: '2026-12-01' },
      pagina,
    )
    expect(repositorio.listar).toHaveBeenCalledWith(
      { operacao: 'LOGIN', desde: '2026-12-01' },
      pagina,
    )
  })

  it('recusa período invertido sem chamar a API', async () => {
    const repositorio = repositorioAuditoriaFalso()
    const erro = await new ListarAuditoria(repositorio)
      .executar({ desde: '2026-12-10', ate: '2026-12-01' }, pagina)
      .catch((e: unknown) => e)
    expect((erro as ErroValidacao).campos.ate).toBe('A data final não pode ser anterior à inicial.')
    expect(repositorio.listar).not.toHaveBeenCalled()
  })

  it('recusa período maior que 366 dias', async () => {
    const repositorio = repositorioAuditoriaFalso()
    const erro = await new ListarAuditoria(repositorio)
      .executar({ desde: '2024-01-01', ate: '2026-01-01' }, pagina)
      .catch((e: unknown) => e)
    expect((erro as ErroValidacao).campos.ate).toBe('O período pode ter no máximo 366 dias.')
  })
})
