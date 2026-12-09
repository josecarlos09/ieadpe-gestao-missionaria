/**
 * Converte o que a pessoa digitou num campo de dinheiro para número.
 * Aceita o jeito brasileiro ("1.234,56", "50,5", "R$ 80") e também o ponto decimal ("80.5").
 * Devolve null quando o texto não é um valor.
 */
export function lerValorDigitado(texto: string): number | null {
  const limpo = texto.replace(/R\$|\s/g, '')
  if (limpo === '') return null

  let normalizado: string
  if (limpo.includes(',')) {
    // Vírgula é decimal; pontos são separadores de milhar.
    normalizado = limpo.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) {
    // "1.234" ou "1.234.567": pontos de milhar, sem centavos.
    normalizado = limpo.replace(/\./g, '')
  } else {
    normalizado = limpo
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return null
  return Math.round(Number(normalizado) * 100) / 100
}

/**
 * Limites da API para dinheiro (@Digits): o preço da cesta tem até 8 dígitos antes da vírgula;
 * valores de venda, pagamento e contas, até 10. Conferidos no campo, antes de enviar.
 */
export const LIMITE_PRECO_CESTA = 100_000_000
export const LIMITE_VALOR = 10_000_000_000

export function dentroDoLimite(texto: string, limite: number): boolean {
  return (lerValorDigitado(texto) ?? 0) < limite
}

export const MENSAGEM_LIMITE_PRECO_CESTA = 'Use um preço até R$ 99.999.999,99.'
export const MENSAGEM_LIMITE_VALOR = 'Use um valor até R$ 9.999.999.999,99.'

/** Valor para preencher um campo de dinheiro: "379,80" (sem "R$", sem milhar). */
export function paraValorDigitado(valor: number): string {
  return valor.toFixed(2).replace('.', ',')
}
