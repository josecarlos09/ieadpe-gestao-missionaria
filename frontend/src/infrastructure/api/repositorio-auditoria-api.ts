import type {
  FiltrosAuditoria,
  RepositorioAuditoria,
} from '@/application/portas/repositorio-auditoria'
import type { RegistroAuditoria } from '@/domain/entidades/auditoria'
import type { Pagina, Paginacao } from '@/domain/paginacao'

import type { ClienteHttp } from '../http/cliente-http'
import type { AuditoriaDto, PaginaDto } from './dtos'
import { lerAuditoria } from './mapeadores/auditoria'
import { escreverPaginacao, lerPagina } from './mapeadores/paginacao'

export class RepositorioAuditoriaApi implements RepositorioAuditoria {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async listar(
    filtros: FiltrosAuditoria,
    paginacao: Paginacao<'dataHora'>,
  ): Promise<Pagina<RegistroAuditoria>> {
    const dto = await this.http.requisitar<PaginaDto<AuditoriaDto>>('/auditoria', {
      parametros: { ...filtros, ...escreverPaginacao(paginacao, { dataHora: 'dataHora' }) },
    })
    return lerPagina(dto, lerAuditoria)
  }
}
