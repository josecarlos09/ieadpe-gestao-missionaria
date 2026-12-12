import { ErroValidacao } from '@/application/erros'
import type {
  FiltrosAuditoria,
  RepositorioAuditoria,
} from '@/application/portas/repositorio-auditoria'
import type { DetalheAuditoria, PaginaAuditoria } from '@/domain/entidades/auditoria'
import type { Paginacao } from '@/domain/paginacao'

import { dentroDosLimites, semCamposVazios } from '../comum'

/** Mesmo limite da API (aplicacao.relatorios.periodo-maximo-dias). */
export const PERIODO_MAXIMO_DIAS = 366

function diasEntre(desde: string, ate: string): number {
  const inicio = Date.parse(`${desde}T00:00:00Z`)
  const fim = Date.parse(`${ate}T00:00:00Z`)
  return Math.round((fim - inicio) / 86_400_000)
}

export class ListarAuditoria {
  private readonly repositorio: RepositorioAuditoria

  constructor(repositorio: RepositorioAuditoria) {
    this.repositorio = repositorio
  }

  executar(filtros: FiltrosAuditoria, paginacao: Paginacao<'dataHora'>): Promise<PaginaAuditoria> {
    const limpos = semCamposVazios(filtros)
    if (limpos.desde && limpos.ate) {
      const dias = diasEntre(limpos.desde, limpos.ate)
      if (dias < 0) {
        return Promise.reject(
          new ErroValidacao('Revise o período.', {
            ate: 'A data final não pode ser anterior à inicial.',
          }),
        )
      }
      if (dias + 1 > PERIODO_MAXIMO_DIAS) {
        return Promise.reject(
          new ErroValidacao('Revise o período.', {
            ate: `O período pode ter no máximo ${PERIODO_MAXIMO_DIAS} dias.`,
          }),
        )
      }
    }
    return this.repositorio.listar(limpos, dentroDosLimites(paginacao))
  }
}

/** O que mudou numa operação: buscado só quando a pessoa abre o detalhe. */
export class DetalharAuditoria {
  private readonly repositorio: RepositorioAuditoria

  constructor(repositorio: RepositorioAuditoria) {
    this.repositorio = repositorio
  }

  executar(id: string): Promise<DetalheAuditoria> {
    return this.repositorio.detalhar(id)
  }
}
