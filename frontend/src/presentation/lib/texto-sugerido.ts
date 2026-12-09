/**
 * Categoria e forma de pagamento são texto livre na API, e o filtro dela compara o texto exato:
 * "Aluguel" e "aluguel " viram duas categorias. Antes de gravar, o texto é aparado e, se for
 * uma das sugestões escrita de outro jeito (maiúsculas, acentos, espaços), vira a sugestão.
 */
export function normalizarSugerido(texto: string, sugestoes: readonly string[]): string {
  const limpo = texto.trim().replace(/\s+/g, ' ')
  const chave = comparavel(limpo)
  return sugestoes.find((sugestao) => comparavel(sugestao) === chave) ?? limpo
}

function comparavel(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}
