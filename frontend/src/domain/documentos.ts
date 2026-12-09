/**
 * CPF e telefone: o sistema guarda só os dígitos e mostra com pontuação. Assim o mesmo CPF
 * digitado com ou sem pontos é o mesmo CPF (a API compara o texto guardado).
 */

export function soDigitos(texto: string | undefined | null): string {
  return (texto ?? '').replace(/\D/g, '')
}

/** CPF com 11 dígitos e os dois dígitos verificadores certos. */
export function cpfValido(texto: string): boolean {
  const digitos = soDigitos(texto)
  if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) return false
  const numeros = Array.from(digitos, Number)
  const verificador = (quantos: number) => {
    const soma = numeros
      .slice(0, quantos)
      .reduce((total, digito, i) => total + digito * (quantos + 1 - i), 0)
    const resto = (soma * 10) % 11
    return resto === 10 ? 0 : resto
  }
  return verificador(9) === numeros[9] && verificador(10) === numeros[10]
}

/** Celular ou fixo com DDD: 10 ou 11 dígitos. */
export function telefoneValido(texto: string): boolean {
  const digitos = soDigitos(texto)
  return digitos.length === 10 || digitos.length === 11
}
