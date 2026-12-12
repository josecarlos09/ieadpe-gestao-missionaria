import type {
  FiltrosAuditoria,
  RepositorioAuditoria,
} from '@/application/portas/repositorio-auditoria'
import type { DetalheAuditoria, PaginaAuditoria } from '@/domain/entidades/auditoria'
import type { Paginacao } from '@/domain/paginacao'

import type { ClienteHttp } from '../http/cliente-http'
import type { AuditoriaDetalheDto, PaginaAuditoriaDto } from './dtos'
import { lerDetalheAuditoria, lerResumoAuditoria } from './mapeadores/auditoria'
import { escreverPaginacao, lerPagina } from './mapeadores/paginacao'

export class RepositorioAuditoriaApi implements RepositorioAuditoria {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async listar(
    filtros: FiltrosAuditoria,
    paginacao: Paginacao<'dataHora'>,
  ): Promise<PaginaAuditoria> {
    const dto = await this.http.requisitar<PaginaAuditoriaDto>('/auditoria', {
      parametros: { ...filtros, ...escreverPaginacao(paginacao, { dataHora: 'dataHora' }) },
    })
    return { ...lerPagina(dto, lerResumoAuditoria), totalLimitado: dto.totalLimitado }
  }

  async detalhar(id: string): Promise<DetalheAuditoria> {
    const dto = await this.http.requisitar<AuditoriaDetalheDto>(
      `/auditoria/${encodeURIComponent(id)}`,
    )
    return lerDetalheAuditoria(dto)
  }
}
