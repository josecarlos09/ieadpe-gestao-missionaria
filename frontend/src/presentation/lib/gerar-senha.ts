/** Palavras curtas, sem acento, fáceis de ditar por telefone ou mandar no zap. */
const PALAVRAS = [
  'Semente',
  'Colheita',
  'Caminho',
  'Horizonte',
  'Ponte',
  'Farol',
  'Jardim',
  'Oliveira',
  'Aurora',
  'Celeiro',
  'Videira',
  'Estrela',
] as const

const SIMBOLOS = ['@', '#', '-', '!', '*'] as const

function sortear(limite: number): number {
  const numero = new Uint32Array(1)
  crypto.getRandomValues(numero)
  return (numero[0] ?? 0) % limite
}

/**
 * Senha legível que já cumpre a regra da API: palavra (maiúscula e minúsculas), símbolo
 * e cinco números (no mínimo 10 caracteres, regra de 06/12/2026). Ex.: "Feira#48215".
 */
export function gerarSenha(): string {
  const palavra = PALAVRAS[sortear(PALAVRAS.length)] ?? 'Semente'
  const simbolo = SIMBOLOS[sortear(SIMBOLOS.length)] ?? '#'
  const numeros = String(sortear(100_000)).padStart(5, '0')
  return `${palavra}${simbolo}${numeros}`
}
