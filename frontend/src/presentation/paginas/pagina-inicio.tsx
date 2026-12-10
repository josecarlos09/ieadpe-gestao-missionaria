import { ChartNoAxesColumn, ChevronRight } from 'lucide-react'
import { Link, Navigate } from 'react-router'

import { podeExecutar } from '@/domain/permissoes'
import { LEMA } from '@/presentation/componentes/layout/marca'
import { MotivoMeridianos } from '@/presentation/componentes/ui/motivo-meridianos'
import { ITENS_MENU } from '@/presentation/componentes/layout/itens-menu'
import { ROTULO_PERFIL } from '@/presentation/componentes/rotulos-status'
import { Cartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
import { useSessao } from '@/presentation/contexto/sessao'
import { saudacaoDoHorario } from '@/presentation/lib/saudacao'

/** A raiz do sistema: o Início dos administrativos; o agente vai direto para Meus dados. */
export function InicioPorPerfil() {
  const sessao = useSessao()
  if (sessao && !podeExecutar(sessao.usuario.perfil, 'painel:ver')) {
    return <Navigate to="/meus-dados" replace />
  }
  return <PaginaInicio />
}

/**
 * Início dos perfis administrativos. Na Fase 1 ainda não há prestações de contas: em vez de números inventados, um
 * aviso de quando os indicadores aparecem e atalhos para o que já funciona.
 */
export function PaginaInicio() {
  const sessao = useSessao()
  if (!sessao) return null
  const { nome, perfil } = sessao.usuario
  const primeiroNome = nome.split(' ')[0] ?? nome
  const atalhos = ITENS_MENU.filter(
    (item) => item.caminho !== '/' && (!item.acao || podeExecutar(perfil, item.acao)),
  )

  return (
    <div className="flex flex-col gap-6">
      <section className="moldura relative isolate overflow-hidden rounded-2xl bg-tinta px-6 py-7 text-white lg:px-8 lg:py-9">
        <MotivoMeridianos className="absolute -top-24 -right-16 -z-10 size-80 text-white/[0.08] lg:-top-32 lg:right-6 lg:size-[26rem]" />
        <p className="text-sm text-prata">{ROTULO_PERFIL[perfil]}</p>
        <h1 className="mt-1 font-titulo text-titulo font-semibold tracking-titulo lg:text-titulo-grande">
          {saudacaoDoHorario()}, {primeiroNome}
        </h1>
        <p className="mt-3 text-sm text-ceu italic">{LEMA}</p>
      </section>

      <Cartao className="flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-acao-suave text-tinta">
          <ChartNoAxesColumn className="size-5.5" aria-hidden />
        </span>
        <div>
          <TituloCartao>Indicadores do departamento</TituloCartao>
          <p className="mt-1 text-corpo text-suave">
            Os indicadores de arrecadação aparecerão aqui quando as prestações de contas começarem a
            ser registradas.
          </p>
        </div>
      </Cartao>

      <section aria-labelledby="titulo-atalhos">
        <h2
          id="titulo-atalhos"
          className="mb-3 font-titulo text-base font-semibold text-texto-forte"
        >
          Acesso rápido
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {atalhos.map(({ caminho, rotulo, descricao, icone: Icone }) => (
            <li key={caminho}>
              <Link
                viewTransition
                to={caminho}
                className="group flex min-h-20 items-center gap-4 rounded-xl border border-borda/80 bg-superficie p-4 shadow-cartao transition-colors duration-150 hover:border-borda-forte hover:bg-gelo focus-visible:outline-2"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-acao-suave text-tinta">
                  <Icone className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-texto-forte">{rotulo}</span>
                  <span className="block text-sm text-suave">{descricao}</span>
                </span>
                <ChevronRight
                  className="size-4 text-aco transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
