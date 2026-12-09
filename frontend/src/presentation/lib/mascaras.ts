import { soDigitos } from '@/domain/documentos'

/** 000.000.000-00, preenchida enquanto a pessoa digita. */
export function mascararCpf(texto: string): string {
  const d = soDigitos(texto).slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

/** (00) 00000-0000 no celular, (00) 0000-0000 no fixo, preenchida enquanto a pessoa digita. */
export function mascararTelefone(texto: string): string {
  const d = soDigitos(texto).slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  const ddd = `(${d.slice(0, 2)}) `
  const resto = d.slice(2)
  if (resto.length <= 4) return ddd + resto
  const meio = resto.length === 9 ? 5 : 4
  return `${ddd}${resto.slice(0, meio)}-${resto.slice(meio)}`
}

/**
 * Para mostrar o que veio da API: com pontuação se estiver completo; senão, como foi gravado
 * (cadastros antigos podem ter outro formato).
 */
export function formatarCpf(texto: string | undefined): string | undefined {
  if (!texto) return texto
  return soDigitos(texto).length === 11 ? mascararCpf(texto) : texto
}

export function formatarTelefone(texto: string | undefined): string | undefined {
  if (!texto) return texto
  const quantos = soDigitos(texto).length
  return quantos === 10 || quantos === 11 ? mascararTelefone(texto) : texto
}
