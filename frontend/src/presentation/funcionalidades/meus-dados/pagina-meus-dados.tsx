import { KeyRound, ReceiptText } from 'lucide-react'
import { Link } from 'react-router'

import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { ROTULO_PERFIL } from '@/presentation/componentes/rotulos-status'
import { Cartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
import { useSessao } from '@/presentation/contexto/sessao'

/**
 * Área do agente missionário. Mostra somente os dados do próprio usuário (vindos do login, que a API lê do token).
 * Os talões e as prestações de contas entram aqui na Fase 2.
 */
export function PaginaMeusDados() {
  const sessao = useSessao()
  if (!sessao) return null
  const { nome, login, perfil } = sessao.usuario

  return (
    <div className="flex flex-col gap-5">
      <CabecalhoPagina
        titulo="Meus dados"
        descricao="Suas informações no Departamento de Missões."
        tituloVisivelNoCelular
      />
      <Cartao aria-labelledby="titulo-identificacao">
        <TituloCartao id="titulo-identificacao">Identificação</TituloCartao>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-rotulo text-suave">Nome</dt>
            <dd className="mt-0.5 font-semibold text-texto-forte">{nome}</dd>
          </div>
          <div>
            <dt className="text-rotulo text-suave">Usuário</dt>
            <dd className="mt-0.5 font-semibold text-texto-forte">{login}</dd>
          </div>
          <div>
            <dt className="text-rotulo text-suave">Perfil</dt>
            <dd className="mt-0.5 font-semibold text-texto-forte">{ROTULO_PERFIL[perfil]}</dd>
          </div>
        </dl>
        <Link
          viewTransition
          to="/minha-senha"
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-corpo font-semibold text-tinta underline-offset-4 hover:underline"
        >
          <KeyRound className="size-4" aria-hidden /> Alterar minha senha
        </Link>
      </Cartao>
      <Cartao className="flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-acao-suave text-tinta">
          <ReceiptText className="size-5" aria-hidden />
        </span>
        <div>
          <TituloCartao>Talões e prestações de contas</TituloCartao>
          <p className="mt-1 text-corpo text-suave">
            Seus talões e prestações de contas aparecerão aqui.
          </p>
        </div>
      </Cartao>
    </div>
  )
}
