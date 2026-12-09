import { format, isValid, parse } from 'date-fns'

/** Valor para um <input type="date">: "2026-11-18" (data local, sem fuso). */
export function paraDataDigitada(data: Date): string {
  return format(data, 'yyyy-MM-dd')
}

/** Lê o valor de um <input type="date">. Devolve null quando está vazio ou incompleto. */
export function lerDataDigitada(texto: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null
  const data = parse(texto, 'yyyy-MM-dd', new Date())
  return isValid(data) ? data : null
}
