import { format, parseISO } from 'date-fns'

import type { DataApi, DataHoraApi } from '../dtos'

/**
 * A API trabalha com data e hora LOCAIS, sem fuso.
 * Nunca use Date.toISOString() para enviar: ele converte para UTC e acrescenta "Z".
 * parseISO trata "2026-11-17" como meia-noite local (new Date("2026-11-17") seria UTC).
 */
export function lerDataHora(valor: DataHoraApi): Date {
  return parseISO(valor)
}

export function lerData(valor: DataApi): Date {
  return parseISO(valor)
}

export function escreverDataHora(data: Date): DataHoraApi {
  return format(data, "yyyy-MM-dd'T'HH:mm:ss")
}

export function escreverData(data: Date): DataApi {
  return format(data, 'yyyy-MM-dd')
}
