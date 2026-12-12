import type { DetalheAuditoria, ResumoAuditoria } from '@/domain/entidades/auditoria'

import type { AuditoriaDetalheDto, AuditoriaResumoDto } from '../dtos'

function lerEstado(json: string | null | undefined): Record<string, unknown> | undefined {
  if (!json) return undefined
  try {
    const valor: unknown = JSON.parse(json)
    return valor !== null && typeof valor === 'object'
      ? (valor as Record<string, unknown>)
      : undefined
  } catch {
    return undefined
  }
}

export function lerResumoAuditoria(dto: AuditoriaResumoDto): ResumoAuditoria {
  return {
    id: dto.id,
    dataHora: new Date(dto.dataHora),
    usuarioLogin: dto.usuarioLogin ?? undefined,
    operacao: dto.operacao,
    entidade: dto.entidade,
    registroId: dto.registroId ?? undefined,
    resultado: dto.resultado,
    temDetalhes: dto.temDetalhes,
    alteracao: dto.alteracao,
  }
}

export function lerDetalheAuditoria(dto: AuditoriaDetalheDto): DetalheAuditoria {
  return {
    id: dto.id,
    dataHora: new Date(dto.dataHora),
    usuarioLogin: dto.usuarioLogin ?? undefined,
    operacao: dto.operacao,
    entidade: dto.entidade,
    registroId: dto.registroId ?? undefined,
    resultado: dto.resultado,
    antes: lerEstado(dto.antes),
    depois: lerEstado(dto.depois),
  }
}
