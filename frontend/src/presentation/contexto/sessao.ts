import { useCallback, useSyncExternalStore } from 'react'

import type { Sessao } from '@/application/portas/armazenamento-sessao'
import type { Acao } from '@/domain/permissoes'
import { podeExecutar } from '@/domain/permissoes'

import { useCasosDeUso } from './casos-de-uso'

/** Sessão atual; o componente renderiza de novo no login, no logout e quando o token expira. */
export function useSessao(): Sessao | null {
  const { sessao } = useCasosDeUso().autenticacao
  const observar = useCallback((avisar: () => void) => sessao.observar(avisar), [sessao])
  const ler = useCallback(() => sessao.atual(), [sessao])
  return useSyncExternalStore(observar, ler)
}

/** O usuário logado pode executar a ação? (Só para a interface: quem decide é a API.) */
export function usePode(acao: Acao): boolean {
  const sessao = useSessao()
  return sessao ? podeExecutar(sessao.usuario.perfil, acao) : false
}
