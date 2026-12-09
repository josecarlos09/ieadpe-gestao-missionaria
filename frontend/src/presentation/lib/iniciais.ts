const LIGACOES = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])

/** "Maria Aparecida dos Santos" → "MS"; "gerente" → "G". */
export function iniciaisDe(nome: string): string {
  const partes = nome.split(/\s+/).filter((parte) => parte && !LIGACOES.has(parte.toLowerCase()))
  const primeira = partes[0]?.[0] ?? ''
  const ultima = partes.length > 1 ? (partes.at(-1)?.[0] ?? '') : ''
  return (primeira + ultima).toUpperCase()
}
