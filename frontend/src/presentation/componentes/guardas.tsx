import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'

import { ShieldOff } from 'lucide-react'

import type { Acao } from '@/domain/permissoes'
import { usePode, useSessao } from '@/presentation/contexto/sessao'
import { MensagemPagina } from '@/presentation/paginas/paginas-apoio'

/** Rotas que exigem login. Sem sessão, manda para /login e volta para cá depois. */
export function RequerSessao() {
  const sessao = useSessao()
  const local = useLocation()
  if (!sessao) {
    return <Navigate to="/login" replace state={{ de: local.pathname + local.search }} />
  }
  return <Outlet />
}

/** Rotas restritas a alguns perfis. */
export function RequerPermissao({ acao, children }: { acao: Acao; children: ReactNode }) {
  if (!usePode(acao)) {
    return (
      <MensagemPagina icone={ShieldOff} titulo="Acesso negado">
        Seu perfil não tem permissão para acessar esta área. Se precisar dela, fale com a
        coordenação.
      </MensagemPagina>
    )
  }
  return children
}

/** Mostra o conteúdo só se o perfil puder executar a ação (botões, links). */
export function Pode({ acao, children }: { acao: Acao; children: ReactNode }) {
  return usePode(acao) ? children : null
}
