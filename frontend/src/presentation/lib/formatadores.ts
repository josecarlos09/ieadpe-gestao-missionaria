import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatarMoeda(valor: number): string {
  return MOEDA.format(valor)
}

export function formatarData(data: Date): string {
  return format(data, 'dd/MM/yyyy', { locale: ptBR })
}

export function formatarDataHora(data: Date): string {
  return format(data, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
}

/** Mostra "—" no lugar de campos opcionais vazios. */
export function ouTraco(valor: string | undefined | null): string {
  return valor?.trim() ? valor : '—'
}

/** Número inteiro com separador de milhar: 15.787. */
export function formatarQuantidade(valor: number): string {
  return valor.toLocaleString('pt-BR')
}
