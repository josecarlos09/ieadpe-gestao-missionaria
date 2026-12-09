import { useRef } from 'react'

/**
 * Chave de envio (cabeçalho Idempotency-Key, BD-05) para venda e pagamento.
 *
 * Na rua, com 4G instável, a venda pode chegar à API e a resposta se perder: a tela mostra erro e
 * a pessoa toca de novo. Com a mesma chave, a API devolve o que já gravou em vez de gravar outra
 * venda ou somar o pagamento duas vezes.
 *
 * A chave junta um código desta tela (trocado depois de cada envio que deu certo) com um resumo do
 * conteúdo: repetir o mesmo envio reusa a chave; mudar o valor ou a cesta é um envio novo.
 */
export function useChaveEnvio() {
  const codigo = useRef<string | null>(null)
  return {
    para(conteudo: unknown): string {
      codigo.current ??= codigoAleatorio()
      return `${codigo.current}.${resumo(JSON.stringify(conteudo) ?? '')}`
    },
    /** Depois de um envio que deu certo: o próximo, mesmo igual, é outra venda ou pagamento. */
    renovar(): void {
      codigo.current = null
    },
  }
}

/**
 * 32 caracteres hexadecimais. Usa getRandomValues, e não randomUUID, porque este só existe em
 * conexão segura (https) e o sistema também é aberto pelo endereço da rede local.
 */
export function codigoAleatorio(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Resumo curto e estável de um texto (FNV-1a de 32 bits, em base 36). */
export function resumo(texto: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}
