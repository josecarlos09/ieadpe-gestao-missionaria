import { FUNDO_MAPA } from '@/presentation/componentes/layout/fundo-mapa'
import { Navigate } from 'react-router'

import { podeExecutar } from '@/domain/permissoes'
import { INSTITUICAO, NOME_MARCA } from '@/presentation/componentes/layout/marca'
import { ROTULO_PERFIL } from '@/presentation/componentes/rotulos-status'
import { useSessao } from '@/presentation/contexto/sessao'
import { PainelIndicadores } from '@/presentation/funcionalidades/painel/painel-indicadores'
import { saudacaoDoHorario } from '@/presentation/lib/saudacao'

const DATA_EXTENSO = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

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
  const hoje = new Date()

  return (
    <div className="flex flex-col gap-6 lg:gap-7">
      {/* Faixa de abertura com o fundo institucional (o mesmo do login), de ponta a ponta da área de
          conteúdo, encostada na barra do topo: saudação, perfil e data, sem enfeites. */}
      <header
        className="moldura -mx-4 -mt-5 border-b border-tinta/40 px-4 pt-7 pb-8 text-white md:-mx-6 md:-mt-6 md:px-6 lg:-mx-8 lg:px-8 lg:pt-9 lg:pb-10"
        style={{ ...FUNDO_MAPA, backgroundPosition: 'center 28%, center', backgroundSize: 'max(100%, 60rem) auto, cover' }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-titulo text-[1.625rem] leading-tight font-semibold tracking-titulo text-white lg:text-[1.875rem]">
              {saudacaoDoHorario()}, {primeiroNome}
            </h1>
            <p className="mt-1.5 text-[0.9375rem] text-white/80">
              {ROTULO_PERFIL[perfil]} · {NOME_MARCA} · {INSTITUICAO}
            </p>
          </div>
          <p className="text-[0.9375rem] text-white/85 first-letter:uppercase">
            <time dateTime={hoje.toISOString().slice(0, 10)}>{DATA_EXTENSO.format(hoje)}</time>
          </p>
        </div>
      </header>

      <PainelIndicadores />
    </div>
  )
}
