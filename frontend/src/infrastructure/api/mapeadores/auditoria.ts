import type { RegistroAuditoria } from '@/domain/entidades/auditoria'

import type { AuditoriaDto } from '../dtos'

function lerEstado(json: string | undefined): Record<string, unknown> | undefined {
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

export function lerAuditoria(dto: AuditoriaDto): RegistroAuditoria {
  return {
    id: dto.id,
    dataHora: new Date(dto.dataHora),
    usuarioLogin: dto.usuarioLogin ?? undefined,
    operacao: dto.operacao,
    entidade: dto.entidade,
    registroId: dto.registroId ?? undefined,
    antes: lerEstado(dto.antes),
    depois: lerEstado(dto.depois),
    resultado: dto.resultado,
    ip: dto.ip ?? undefined,
  }
}
