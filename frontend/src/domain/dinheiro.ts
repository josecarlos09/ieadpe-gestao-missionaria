/**
 * Soma valores em reais sem erro de ponto flutuante: cada parcela vira centavos inteiros antes
 * de somar (0,1 + 0,2 dá 0,3). Usada pelos totais do painel e dos relatórios.
 */
export function somarEmCentavos(valores: readonly number[]): number {
  return valores.reduce((total, valor) => total + Math.round(valor * 100), 0) / 100
}
