/**
 * Comparação de textos sem diferenciar acentos nem maiúsculas (26/11/2026), a mesma regra da API
 * (f_sem_acento no banco): "jose carlos" encontra "José Carlos Pereira".
 */
export function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** Cada palavra digitada aparece no texto, em qualquer posição, sem acento e sem maiúsculas. */
export function contemPalavras(texto: string, busca: string): boolean {
  const alvo = semAcento(texto)
  return semAcento(busca)
    .split(/\s+/)
    .filter(Boolean)
    .every((palavra) => alvo.includes(palavra))
}
