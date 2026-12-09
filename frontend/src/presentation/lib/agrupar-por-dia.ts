/**
 * Junta os itens de uma lista em grupos por dia, na ordem em que vieram (a lista já vem
 * ordenada pela data). Itens seguidos do mesmo dia ficam no mesmo grupo; o título diz o dia
 * como se fala: "Hoje · quarta, 26 de novembro", "Ontem · terça, 25 de novembro",
 * "sexta, 21 de novembro" (e o ano, quando não é o deste ano).
 */
export interface GrupoDoDia<T> {
  /** Dia no formato AAAA-MM-DD (chave estável para o React). */
  chave: string
  titulo: string
  itens: T[]
}

function chaveDoDia(data: Date): string {
  const dois = (n: number) => String(n).padStart(2, '0')
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`
}

export function tituloDoDia(data: Date, hoje: Date = new Date()): string {
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1)
  const extenso = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(data.getFullYear() !== hoje.getFullYear() && { year: 'numeric' }),
  })
    .format(data)
    .replace('-feira', '')
  if (chaveDoDia(data) === chaveDoDia(hoje)) return `Hoje · ${extenso}`
  if (chaveDoDia(data) === chaveDoDia(ontem)) return `Ontem · ${extenso}`
  return extenso
}

export function agruparPorDia<T>(
  itens: readonly T[],
  dataDe: (item: T) => Date,
  hoje: Date = new Date(),
): GrupoDoDia<T>[] {
  const grupos: GrupoDoDia<T>[] = []
  for (const item of itens) {
    const data = dataDe(item)
    const chave = chaveDoDia(data)
    const ultimo = grupos.at(-1)
    if (ultimo?.chave === chave) ultimo.itens.push(item)
    else grupos.push({ chave, titulo: tituloDoDia(data, hoje), itens: [item] })
  }
  return grupos
}
