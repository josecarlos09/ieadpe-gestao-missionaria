import { ChevronRight } from 'lucide-react'
import { Link, Navigate } from 'react-router'

import { podeExecutar } from '@/domain/permissoes'
import { NOME_MARCA } from '@/presentation/componentes/layout/marca'
import { ITENS_MENU } from '@/presentation/componentes/layout/itens-menu'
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

/** Início dos perfis administrativos: saudação, painel de indicadores e atalhos. */
export function PaginaInicio() {
  const sessao = useSessao()
  if (!sessao) return null
  const { nome, perfil } = sessao.usuario
  const primeiroNome = nome.split(' ')[0] ?? nome
  const atalhos = ITENS_MENU.filter(
    (item) => item.caminho !== '/' && (!item.acao || podeExecutar(perfil, item.acao)),
  )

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

      <section aria-labelledby="titulo-atalhos">
        <h2
          id="titulo-atalhos"
          className="mb-2 font-titulo text-sm font-semibold text-texto-forte"
        >
          Acesso rápido
        </h2>
        {/* Uma grade de links num só painel: as divisórias são as bordas de cada célula. */}
        <div className="overflow-hidden rounded-xl border border-borda bg-superficie">
        <ul className="-mr-px -mb-px grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 [&>li]:border-r [&>li]:border-b [&>li]:border-borda">
          {atalhos.map(({ caminho, rotulo, descricao, icone: Icone }) => (
            <li key={caminho}>
              <Link
                viewTransition
                to={caminho}
                className="group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-gelo focus-visible:outline-2 focus-visible:-outline-offset-2"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-gelo text-tinta">
                  <Icone className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-texto-forte">{rotulo}</span>
                  <span className="block truncate text-rotulo text-suave">{descricao}</span>
                </span>
                <ChevronRight
                  className="size-4 text-aco transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
        </div>
      </section>
    </div>
  )
}
