import { Navigate } from 'react-router'

import { podeExecutar } from '@/domain/permissoes'
import { useSessao } from '@/presentation/contexto/sessao'
import { PainelIndicadores } from '@/presentation/funcionalidades/painel/painel-indicadores'

/** A raiz do sistema: o Início dos administrativos; o agente vai direto para Meus dados. */
export function InicioPorPerfil() {
  const sessao = useSessao()
  if (sessao && !podeExecutar(sessao.usuario.perfil, 'painel:ver')) {
    return <Navigate to="/meu-painel" replace />
  }
  return <PaginaInicio />
}

/**
 * Início dos perfis administrativos: só o painel de indicadores, sem a saudação (retirada a pedido em
 * 11/12/2026). O título fica para o leitor de tela; um respiro no topo separa os filtros da barra superior.
 */
export function PaginaInicio() {
  const sessao = useSessao()
  if (!sessao) return null
  return (
    <div className="flex flex-col pt-1 lg:pt-2">
      <h1 className="sr-only">Início</h1>
      <PainelIndicadores />
    </div>
  )
}
