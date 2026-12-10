import { Navigate } from 'react-router'

import { podeExecutar } from '@/domain/permissoes'
import { NOME_MARCA } from '@/presentation/componentes/layout/marca'
import { ROTULO_PERFIL } from '@/presentation/componentes/rotulos-status'
import { useSessao } from '@/presentation/contexto/sessao'
import { PainelIndicadores } from '@/presentation/funcionalidades/painel/painel-indicadores'
import { saudacaoDoHorario } from '@/presentation/lib/saudacao'

/** A raiz do sistema: o Início dos administrativos; o agente vai direto para Meus dados. */
export function InicioPorPerfil() {
  const sessao = useSessao()
  if (sessao && !podeExecutar(sessao.usuario.perfil, 'painel:ver')) {
    return <Navigate to="/meu-painel" replace />
  }
  return <PaginaInicio />
}

/** Início dos perfis administrativos: saudação e painel de indicadores (a navegação fica no menu). */
export function PaginaInicio() {
  const sessao = useSessao()
  if (!sessao) return null
  const { nome, perfil } = sessao.usuario
  const primeiroNome = nome.split(' ')[0] ?? nome

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-0.5 border-b border-borda pb-4">
        <h1 className="font-titulo text-titulo font-semibold tracking-titulo text-texto-forte">
          {saudacaoDoHorario()}, {primeiroNome}
        </h1>
        <p className="text-sm text-suave">
          {ROTULO_PERFIL[perfil]} · {NOME_MARCA}
        </p>
      </header>

      <PainelIndicadores />
    </div>
  )
}
