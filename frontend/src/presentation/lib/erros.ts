import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { toast } from 'sonner'

import {
  ErroAplicacao,
  ErroNaoAutenticado,
  ErroValidacao,
  ErroMuitasTentativas,
} from '@/application/erros'

/** Tratamento central de erros da interface: toda tela mostra erros por aqui. */

export function mensagemDoErro(erro: unknown): string {
  if (erro instanceof ErroAplicacao) return erro.message
  return 'Algo deu errado. Tente novamente.'
}

/** O que a pessoa pode fazer para resolver (vem do catálogo de erros da API). */
export function orientacaoDoErro(erro: unknown): string | undefined {
  if (erro instanceof ErroMuitasTentativas && erro.tentarAposMs) {
    const minutos = Math.max(1, Math.ceil(erro.tentarAposMs / 60_000))
    return `Tente novamente em ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`
  }
  if (erro instanceof ErroAplicacao) return erro.orientacao
  return 'Atualize a página e tente de novo.'
}

/** Mensagens por campo que vieram da API (validação), sem repetição. */
export function detalhesDoErro(erro: unknown): string[] {
  if (!(erro instanceof ErroValidacao)) return []
  return [...new Set(Object.values(erro.campos))]
}

/** Aviso flutuante para erros de ações (excluir, mudar status, gerar PDF...). */
export function avisarErro(erro: unknown): void {
  const detalhes = detalhesDoErro(erro)
  const orientacao = orientacaoDoErro(erro)
  toast.error(mensagemDoErro(erro), {
    description: [detalhes.join(' '), orientacao].filter(Boolean).join(' ') || undefined,
    // Sessão expirada: o sistema já leva ao login; o aviso não precisa ficar.
    duration: erro instanceof ErroNaoAutenticado ? 4000 : 7000,
  })
}

/**
 * Leva os erros por campo vindos da API (ErroValidacao.campos) para os campos do formulário.
 * Devolve true se algum campo recebeu erro; assim a tela decide se ainda precisa mostrar um aviso geral.
 */
export function aplicarErrosNoFormulario<T extends FieldValues>(
  erro: unknown,
  definirErro: UseFormSetError<T>,
  camposDoFormulario: readonly Path<T>[],
): boolean {
  if (!(erro instanceof ErroValidacao)) return false
  let aplicou = false
  for (const [campo, mensagem] of Object.entries(erro.campos)) {
    if ((camposDoFormulario as readonly string[]).includes(campo)) {
      definirErro(campo as Path<T>, { type: 'servidor', message: mensagem })
      aplicou = true
    }
  }
  return aplicou
}
