/**
 * Links para falar com o cliente pelo celular: ligar (tel:) e WhatsApp (wa.me). Aceitam o número
 * como vier do cadastro, com ou sem máscara; sem um celular brasileiro válido, devolvem undefined
 * e a tela não mostra o botão.
 */

/** Só os dígitos, com o 55 do Brasil na frente (10 ou 11 dígitos com DDD). */
export function numeroWhatsApp(telefone: string | undefined): string {
  const digitos = telefone?.replace(/\D/g, '') ?? ''
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`
  if (digitos.startsWith('55') && (digitos.length === 12 || digitos.length === 13)) return digitos
  return ''
}

export function linkLigar(telefone: string | undefined): string | undefined {
  const digitos = telefone?.replace(/\D/g, '') ?? ''
  return digitos.length >= 8 ? `tel:${digitos}` : undefined
}

export function linkWhatsApp(telefone: string | undefined, texto?: string): string | undefined {
  const numero = numeroWhatsApp(telefone)
  if (!numero) return undefined
  return `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
}
