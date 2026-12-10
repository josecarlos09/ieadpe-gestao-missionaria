import { BookOpen, ChevronRight, FileDown } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'

import { ErroNaoEncontrado } from '@/application/erros'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { ROTULO_MOTIVO_FIM } from '@/presentation/componentes/rotulos-status'
import { SeloTalao } from '@/presentation/componentes/selos-status'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { Cartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
import { EsqueletoCartoes, EsqueletoFormulario } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio } from '@/presentation/componentes/ui/estado-vazio'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { abrirArquivoEmAba } from '@/presentation/lib/abrir-arquivo'
import { cn } from '@/presentation/lib/cn'
import { avisarErro } from '@/presentation/lib/erros'
import { formatarDataHora, formatarMoeda } from '@/presentation/lib/formatadores'

import { useMeusTaloes, useMeuTalao, useMinhasAssociacoes } from '../gestao/consultas-gestao'

/** Todos os talões que já passaram pelo agente. Depois de transferido, ele não vê com quem o talão está. */
export function PaginaMeusTaloes() {
  const [pagina, setPagina] = useState(0)
  const consulta = useMeusTaloes(undefined, pagina)
  const itens = consulta.data?.itens ?? []
  return (
    <>
      <CabecalhoPagina
        titulo="Meus talões"
        tituloVisivelNoCelular
        descricao="Os talões que estão ou já estiveram com você."
      />
      {consulta.isError ? (
        <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} />
      ) : itens.length === 0 ? (
        consulta.isFetching ? (
          <EsqueletoCartoes />
        ) : (
          <EstadoVazio icone={BookOpen} titulo="Nenhum talão passou por você ainda." />
        )
      ) : (
        <ul className="overflow-hidden rounded-xl border border-borda bg-superficie shadow-cartao divide-y divide-borda" aria-label="Meus talões">
          {itens.map((t) => (
            <li key={t.id}>
              <Link
                viewTransition
                to={`/meu-talao/${t.id}`}
                className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-gelo/60 hover:border-borda-forte"
              >
                <span>
                  <span className="block text-lg font-semibold text-texto-forte numeros">
                    Nº {t.numero}
                  </span>
                  <span className="text-sm text-suave">{formatarMoeda(t.valorFace)} por folha</span>
                </span>
                <span className="flex items-center gap-2">
                  {t.comigo ? (
                    <SeloTalao situacao={t.situacao} />
                  ) : (
                    <span className="rounded-sm bg-gelo px-1.5 py-0.5 text-xs font-semibold text-suave">
                      Passou adiante
                    </span>
                  )}
                  <ChevronRight aria-hidden className="size-4 text-aco" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {consulta.data && consulta.data.totalPaginas > 1 && (
        <Paginador
          pagina={consulta.data}
          aoMudarPagina={setPagina}
          aoMudarTamanho={() => setPagina(0)}
        />
      )}
    </>
  )
}

/** Um talão do agente: situação, os períodos em que esteve com ele e o extrato em PDF. */
export function PaginaMeuTalao() {
  const { id } = useParams()
  const talao = useMeuTalao(id)
  const periodos = useMinhasAssociacoes(id)
  const { me } = useCasosDeUso().gestao
  const [baixando, setBaixando] = useState(false)

  if (talao.isError)
    return talao.error instanceof ErroNaoEncontrado ? (
      <EstadoVazio
        icone={BookOpen}
        titulo={talao.error.message}
        acao={{ rotulo: 'Ver meus talões', para: '/meu-talao' }}
      />
    ) : (
      <AvisoErro erro={talao.error} aoTentarDeNovo={() => void talao.refetch()} />
    )
  if (!talao.data) return <EsqueletoFormulario campos={2} />
  const t = talao.data

  async function baixar() {
    setBaixando(true)
    try {
      await abrirArquivoEmAba(() => me.meuExtrato(t.id))
    } catch (erro) {
      avisarErro(erro)
    } finally {
      setBaixando(false)
    }
  }

  return (
    <>
      <CabecalhoPagina
        titulo={`Talão ${t.numero}`}
        tituloVisivelNoCelular
        descricao={`${formatarMoeda(t.valorFace)} por folha`}
        acoes={
          <Botao
            variante="contorno"
            onClick={() => void baixar()}
            disabled={baixando}
            aria-busy={baixando}
          >
            <FileDown aria-hidden /> Extrato em PDF
          </Botao>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
        <Cartao className="relative grid gap-2 overflow-hidden">
          <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-acao" />
          <p className="pl-2 text-xs font-semibold tracking-wide text-suave uppercase">Talão</p>
          <p className="pl-2 font-titulo text-3xl font-semibold text-texto-forte numeros">
            {t.numero}
          </p>
          <div className="pl-2">
            {t.comigo ? (
              <SeloTalao situacao={t.situacao} />
            ) : (
              <p className="text-sm text-suave">Este talão não está mais com você.</p>
            )}
          </div>
        </Cartao>
        <Cartao className="grid gap-3">
          <TituloCartao>Quando esteve com você</TituloCartao>
          {periodos.isError ? (
            <AvisoErro erro={periodos.error} />
          ) : (
            <ol aria-label="Períodos com você" className="grid gap-2">
              {(periodos.data ?? []).map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gelo px-4 py-3"
                >
                  <span className="text-sm numeros">
                    {formatarDataHora(p.inicio)}
                    {p.fim ? ` → ${formatarDataHora(p.fim)}` : ' → hoje'}
                  </span>
                  <span
                    className={cn(
                      'rounded-sm px-1.5 py-0.5 text-xs font-semibold',
                      p.fim ? 'bg-superficie text-suave' : 'bg-acao-suave text-acao',
                    )}
                  >
                    {p.fim
                      ? p.motivoFim
                        ? ROTULO_MOTIVO_FIM[p.motivoFim]
                        : 'Encerrado'
                      : 'Com você'}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Cartao>
      </div>
    </>
  )
}
