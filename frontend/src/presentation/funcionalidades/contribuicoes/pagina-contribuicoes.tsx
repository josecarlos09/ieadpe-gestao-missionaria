import { HandCoins, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import type { FiltrosPrestacoes } from '@/application/portas/repositorio-financeiro'
import type { Prestacao } from '@/domain/entidades/financeiro'
import { type Paginacao, TAMANHO_PAGINA_PADRAO } from '@/domain/paginacao'
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import type { FiltroAtivo } from '@/presentation/componentes/tabela/filtros-ativos'
import { AtalhosLista } from '@/presentation/componentes/lista/atalhos-lista'
import { AlternarModoLista } from '@/presentation/componentes/lista/modo-lista'
import {
  CabecalhoLista,
  SecaoConsulta,
  SecaoListagem,
} from '@/presentation/componentes/lista/secoes-lista'
import { useModoLista } from '@/presentation/componentes/lista/use-modo-lista'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { criarColunas } from '@/presentation/componentes/tabela/recursos-tabela'
import { TabelaDados } from '@/presentation/componentes/tabela/tabela-dados'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { Dinheiro } from '@/presentation/componentes/ui/dinheiro'
import { EsqueletoCartoes } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio, type EstadoVazioProps } from '@/presentation/componentes/ui/estado-vazio'
import { Selo } from '@/presentation/componentes/ui/selo'
import { useConfirmar } from '@/presentation/contexto/confirmacao'
import { cn } from '@/presentation/lib/cn'
import { avisarErro } from '@/presentation/lib/erros'
import {
  dataDoFiltro,
  type DefinicaoFiltro,
  textoDoFiltro,
  useFiltrosNaUrl,
  type ValoresFiltro,
} from '@/presentation/lib/filtros-url'
import { formatarData, formatarMoeda, formatarQuantidade } from '@/presentation/lib/formatadores'
import { type AtalhoPeriodo, atalhoDoPeriodo, periodoDoAtalho } from '@/presentation/lib/periodos'

import { useAgente, useTalao } from '../gestao/consultas-gestao'
import { filtroApoio } from '../gestao/filtro-apoio'
import { NumeroTalao } from '../taloes/pagina-taloes'
import { useExcluirPrestacao, useListaPrestacoes, useTotalPrestacoes } from './consultas-financeiro'

const SEM_PRESTACOES: Prestacao[] = []
const PAGINACAO_INICIAL: Paginacao<'dataPrestacao'> = {
  pagina: 0,
  tamanho: TAMANHO_PAGINA_PADRAO,
  ordenarPor: 'dataPrestacao',
  direcao: 'desc',
}

const ATALHOS = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: 'mes', rotulo: 'Este mês' },
  { valor: 'mes-anterior', rotulo: 'Mês passado' },
  { valor: '', rotulo: 'Todas' },
] as const

function paraFiltros(valores: ValoresFiltro): FiltrosPrestacoes {
  const filtros: FiltrosPrestacoes = {
    desde: dataDoFiltro(valores.desde),
    ate: dataDoFiltro(valores.ate),
    areaId: textoDoFiltro(valores.areaId),
    congregacaoId: textoDoFiltro(valores.congregacaoId),
    agenteId: textoDoFiltro(valores.agenteId),
    talaoId: textoDoFiltro(valores.talaoId),
  }
  return Object.fromEntries(
    Object.entries(filtros).filter(([, v]) => v !== undefined),
  ) as FiltrosPrestacoes
}

/**
 * Tudo o que os agentes prestaram de contas: filtro por período, área e congregação, e o total. Não existe estorno:
 * uma prestação lançada errada é excluída e lançada de novo.
 */
export function PaginaContribuicoes() {
  const definicoes = useMemo<DefinicaoFiltro[]>(
    () => [
      { chave: 'desde', rotulo: 'De', tipo: 'data' },
      { chave: 'ate', rotulo: 'Até', tipo: 'data' },
      // Pesquisa sob demanda (autocompletar): a tela não carrega todas as congregações e áreas.
      filtroApoio('congregacoes', 'congregacaoId'),
      filtroApoio('areas', 'areaId'),
      { chave: 'agenteId', rotulo: 'Agente', tipo: 'texto', semCampo: true },
      { chave: 'talaoId', rotulo: 'Talão', tipo: 'texto', semCampo: true },
      // Prestação aberta a partir do Início: a linha fica destacada (não filtra nada).
      { chave: 'destaque', rotulo: 'Destaque', tipo: 'texto', semCampo: true },
    ],
    [],
  )
  const filtrosUrl = useFiltrosNaUrl(definicoes)
  const filtros = useMemo(() => paraFiltros(filtrosUrl.valores), [filtrosUrl.valores])
  const { paginacao, irParaPagina, mudarTamanho } = usePaginacao(PAGINACAO_INICIAL, filtros)
  const consulta = useListaPrestacoes(filtros, paginacao)
  const total = useTotalPrestacoes(filtros)
  const [modo, escolherModo] = useModoLista('contribuicoes')
  const prestacoes = consulta.data?.itens ?? SEM_PRESTACOES
  const filtrando = Object.keys(filtros).length > 0
  const { agenteId, talaoId, destaque } = filtrosUrl.valores
  const agente = useAgente(agenteId || undefined)
  const talao = useTalao(talaoId || undefined)
  // Agente e talão chegam por link (ficha do agente, do talão ou do Início): viram pílulas com o nome, para
  // se ver o que está filtrando e tirar com um toque.
  const extras: FiltroAtivo[] = [
    ...(agenteId
      ? [
          {
            chave: 'agenteId',
            conteudo: (
              <>
                Agente:{' '}
                <strong>{agente.data?.nome ?? (agente.isError ? 'não encontrado' : '…')}</strong>
              </>
            ),
            remover: () =>
              filtrosUrl.aplicar({ ...filtrosUrl.valores, agenteId: '', destaque: '' }),
          },
        ]
      : []),
    ...(talaoId
      ? [
          {
            chave: 'talaoId',
            conteudo: (
              <>
                Talão: <strong>{talao.data ? `nº ${talao.data.numero}` : '…'}</strong>
              </>
            ),
            remover: () => filtrosUrl.aplicar({ ...filtrosUrl.valores, talaoId: '', destaque: '' }),
          },
        ]
      : []),
  ]
  const destacada = destaque && prestacoes.some((p) => p.id === destaque) ? destaque : undefined

  // A prestação que originou o acesso aparece na tela assim que a lista chega.
  useEffect(() => {
    if (!destacada) return
    document
      .querySelector(`[data-destacada="true"]:not([hidden])`)
      ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  }, [destacada])

  const atalho =
    atalhoDoPeriodo(filtrosUrl.valores.desde ?? '', filtrosUrl.valores.ate ?? '') ?? 'avulso'

  function escolherPeriodo(valor: string) {
    filtrosUrl.aplicar({ ...filtrosUrl.valores, ...periodoDoAtalho(valor as AtalhoPeriodo) })
  }

  const vazio: EstadoVazioProps = filtrando
    ? {
        motivo: 'filtro',
        titulo: 'Nenhuma prestação de contas com esses filtros.',
        acao: { rotulo: 'Limpar a busca', aoClicar: filtrosUrl.limpar },
      }
    : {
        icone: HandCoins,
        titulo: 'Nenhuma prestação de contas ainda.',
        descricao:
          'Quando um agente trouxer as folhas vendidas, registre aqui o que voltou de cada talão.',
        acao: { rotulo: 'Registrar prestação', icone: Plus, para: '/contribuicoes/nova' },
      }

  const confirmar = useConfirmar()
  const excluir = useExcluirPrestacao()
  async function excluirPrestacao(p: Prestacao) {
    const ok = await confirmar({
      titulo: `Excluir a prestação do talão nº ${p.talao.numero}?`,
      detalhes: [
        { rotulo: 'Talão', valor: `nº ${p.talao.numero}` },
        { rotulo: 'Valor', valor: formatarMoeda(p.valorTotal) },
        { rotulo: 'Agente', valor: p.agente.nome },
        { rotulo: 'Data', valor: formatarData(p.dataPrestacao) },
      ],
      consequencias: [
        'O valor sai dos totais, do Início e dos relatórios.',
        'A exclusão fica registrada no Histórico de operações.',
        ...(p.finalizaTalao ? ['O talão volta a ficar com o agente.'] : []),
        'Se foi um engano de lançamento, registre a prestação de novo do jeito certo.',
      ],
      acao: 'Excluir',
      perigo: true,
    })
    if (!ok) return
    excluir.mutate(p.id, {
      onSuccess: () => toast.success(`Prestação do talão nº ${p.talao.numero} excluída.`),
      onError: avisarErro,
    })
  }
  // As colunas são montadas uma vez: `confirmar` e `excluir.mutate` são estáveis entre renderizações.
  const colunas = useMemo(
    () => colunasPrestacoes((p) => void excluirPrestacao(p)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  return (
    <>
      <CabecalhoLista
        titulo="Contribuições"
        acao={
          <Botao comoFilho className="px-4 max-md:h-11 md:h-10">
            <Link viewTransition to="/contribuicoes/nova">
              <Plus aria-hidden /> Registrar prestação
            </Link>
          </Botao>
        }
      />

      {/* Os atalhos de período ficam fora do quadro, logo acima dele; o quadro guarda só os filtros. */}
      <AtalhosLista
        rotulo="Período"
        atalhos={ATALHOS}
        valor={atalho}
        aoEscolher={escolherPeriodo}
        className="mb-3"
      />
      <SecaoConsulta titulo="Consultar contribuições">
        <PainelFiltros
          buscando={consulta.isFetching}
          rotulo="Filtrar contribuições"
          definicoes={definicoes}
          filtros={filtrosUrl}
          extras={extras}
          comBotoes
          aoPesquisar={() => {
            void consulta.refetch()
            void total.refetch()
          }}
          // De e Até estreitos, congregação e área mais largas e os botões no fim: uma linha só no
          // computador; no notebook, as datas em cima e o resto embaixo.
          grade="lg:grid-cols-2 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_auto]"
        />
      </SecaoConsulta>

      <SecaoListagem
        titulo={filtrando ? 'Resultado da consulta' : 'Prestações de contas'}
        total={consulta.data?.totalItens}
        acessorio={
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 max-sm:w-full">
            <ResumoRecebido total={total.data} filtrando={filtrando} />
            <AlternarModoLista modo={modo} aoEscolher={escolherModo} className="lg:mt-0" />
          </div>
        }
        rodape={
          !consulta.isError &&
          consulta.data &&
          consulta.data.totalItens > 0 && (
            <Paginador
              pagina={consulta.data}
              aoMudarPagina={irParaPagina}
              aoMudarTamanho={mudarTamanho}
            />
          )
        }
      >
        {consulta.isError ? (
          <div className="px-4 pb-4 lg:px-5 lg:pb-5">
            <AvisoErro
              erro={consulta.error}
              aoTentarDeNovo={() => void consulta.refetch()}
              tentando={consulta.isFetching}
            />
          </div>
        ) : (
          <>
            <ListaPrestacoes
              prestacoes={prestacoes}
              carregando={consulta.isFetching}
              vazio={vazio}
              soNoCelular={modo === 'tabela'}
              aoExcluir={(p) => void excluirPrestacao(p)}
              destacada={destacada}
            />
            {modo === 'tabela' && (
              <TabelaDados
                leve
                className="rounded-none border-0 shadow-none max-lg:hidden"
                colunas={colunas}
                dados={prestacoes}
                idDaLinha={(p) => p.id}
                linhaDestacada={(p) => p.id === destacada}
                carregando={consulta.isFetching}
                vazio={<EstadoVazio {...vazio} embutido />}
              />
            )}
          </>
        )}
      </SecaoListagem>
    </>
  )
}

/**
 * O total da consulta, no topo da listagem (à direita do título): quanto foi recebido e em quantas folhas.
 */
function ResumoRecebido({
  total,
  filtrando,
}: {
  total?: { valor: number; folhas: number; quantidade: number }
  filtrando: boolean
}) {
  return (
    <section
      aria-label="Total do filtro"
      className="flex items-baseline gap-x-3 gap-y-0.5 max-sm:w-full max-sm:flex-col sm:text-right"
    >
      <p className="text-sm text-suave">
        Recebido {filtrando ? 'no filtro' : 'no total'}
        {total && <span className="numeros"> · {formatarQuantidade(total.folhas)} folhas</span>}
      </p>
      {total ? (
        <Dinheiro valor={total.valor} />
      ) : (
        <span className="inline-block h-5 w-28 animate-pulse rounded bg-gelo" />
      )}
    </section>
  )
}

export function SeloPrestacao({ prestacao }: { prestacao: Prestacao }) {
  if (prestacao.finalizaTalao) return <Selo tom="sucesso">Talão finalizado</Selo>
  return <Selo tom="acao">Recebida</Selo>
}

const GRADE_LISTA =
  'lg:grid lg:grid-cols-[6rem_7rem_minmax(0,1.4fr)_minmax(0,1fr)_7rem_7.5rem_8.5rem_6.5rem] lg:items-center lg:gap-x-5 lg:gap-y-1'

/**
 * Modo Lista (e o celular, sempre): uma linha por prestação, sem divisórias — o espaço e o realce ao passar
 * o mouse separam os registros. No computador, colunas alinhadas como em Agentes e Talões: data, talão,
 * agente, congregação, folhas, valor, situação e o excluir; no celular, agente e valor em cima, data, talão
 * e congregação embaixo e, no fim, folhas, situação e o excluir.
 */
function ListaPrestacoes({
  prestacoes,
  carregando,
  vazio,
  soNoCelular,
  aoExcluir,
  destacada,
}: {
  prestacoes: Prestacao[]
  carregando: boolean
  vazio: EstadoVazioProps
  soNoCelular: boolean
  aoExcluir: (p: Prestacao) => void
  destacada?: string
}) {
  const visibilidade = soNoCelular ? 'lg:hidden' : undefined
  if (prestacoes.length === 0) {
    if (carregando) return <EsqueletoCartoes className={cn('p-4', visibilidade)} />
    return <EstadoVazio {...vazio} embutido className={cn('py-12', visibilidade)} />
  }
  return (
    <div className={visibilidade}>
      <div
        aria-hidden
        className={cn(
          'hidden bg-chao px-5 py-2.5 text-xs font-medium tracking-wide text-suave',
          GRADE_LISTA,
        )}
      >
        <span>Data</span>
        <span>Talão</span>
        <span>Agente</span>
        <span>Congregação</span>
        <span>Folhas</span>
        <span>Valor</span>
        <span>Situação</span>
        <span />
      </div>
      <ul
        aria-label="Lista de prestações"
        aria-busy={carregando}
        className={cn('animar-aparecer transition-opacity', carregando && 'opacity-55')}
      >
        {prestacoes.map((p) => (
          <li
            key={p.id}
            data-destacada={p.id === destacada || undefined}
            aria-current={p.id === destacada || undefined}
            className={cn(
              'px-4 py-3.5 transition-colors duration-150 hover:bg-gelo/80 lg:px-5',
              GRADE_LISTA,
              p.id === destacada &&
                'bg-acao-suave shadow-[inset_3px_0_0_var(--acao)] hover:bg-acao-suave',
            )}
          >
            {/* Data e talão: colunas próprias no computador; no celular, na linha de baixo do agente. */}
            <span className="text-sm text-suave numeros max-lg:hidden lg:col-start-1 lg:row-start-1">
              {formatarData(p.dataPrestacao)}
            </span>
            <Link
              viewTransition
              to={`/taloes/${p.talao.id}`}
              className="hover:underline max-lg:hidden lg:col-start-2 lg:row-start-1"
            >
              <NumeroTalao numero={p.talao.numero} />
            </Link>

            <div className="flex items-start justify-between gap-3 lg:contents">
              <Link
                viewTransition
                to={`/agentes/${p.agente.id}`}
                className="min-w-0 font-semibold break-words text-texto-forte hover:underline lg:col-start-3 lg:row-start-1"
              >
                {p.agente.nome}
              </Link>
              <Dinheiro valor={p.valorTotal} className="lg:col-start-6 lg:row-start-1" />
            </div>
            <p className="mt-0.5 text-sm text-suave lg:hidden">
              <span className="numeros">{formatarData(p.dataPrestacao)}</span> ·{' '}
              <NumeroTalao numero={p.talao.numero} className="font-medium" /> · {p.congregacao.nome}
            </p>
            <span className="min-w-0 text-sm break-words text-suave max-lg:hidden lg:col-start-4 lg:row-start-1">
              {p.congregacao.nome}
            </span>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 lg:contents">
              <span className="text-sm text-suave numeros lg:col-start-5 lg:row-start-1">
                {p.quantidadeFolhas} × {formatarMoeda(p.valorUnitario)}
              </span>
              <span className="flex items-center gap-1 lg:contents">
                <span className="lg:col-start-7 lg:row-start-1">
                  <SeloPrestacao prestacao={p} />
                </span>
                <Botao
                  variante="fantasma"
                  tamanho="pequeno"
                  className="lg:col-start-8 lg:row-start-1 lg:justify-self-end"
                  onClick={() => aoExcluir(p)}
                >
                  <Trash2 aria-hidden /> Excluir
                </Botao>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

const col = criarColunas<Prestacao>()
function colunasPrestacoes(aoExcluir: (p: Prestacao) => void) {
  return col.columns([
    col.accessor('dataPrestacao', {
      header: 'Data',
      cell: ({ getValue }) => <span className="numeros">{formatarData(getValue())}</span>,
    }),
    col.accessor((p) => p.talao.numero, {
      id: 'talao',
      header: 'Talão',
      cell: ({ row }) => (
        <Link viewTransition to={`/taloes/${row.original.talao.id}`} className="hover:underline">
          <NumeroTalao numero={row.original.talao.numero} />
        </Link>
      ),
    }),
    col.accessor((p) => p.agente.nome, {
      id: 'agente',
      header: 'Agente',
      cell: ({ row }) => (
        <span className="flex flex-col">
          <Link
            viewTransition
            to={`/agentes/${row.original.agente.id}`}
            className="font-medium text-texto-forte hover:underline"
          >
            {row.original.agente.nome}
          </Link>
        </span>
      ),
    }),
    col.accessor((p) => p.congregacao.nome, {
      id: 'congregacao',
      header: 'Congregação',
      cell: ({ getValue }) => <span className="text-suave">{getValue()}</span>,
    }),
    col.accessor('quantidadeFolhas', {
      header: 'Folhas',
      cell: ({ row }) => (
        <span className="numeros">
          {row.original.quantidadeFolhas} × {formatarMoeda(row.original.valorUnitario)}
        </span>
      ),
    }),
    col.accessor('valorTotal', {
      header: 'Valor',
      cell: ({ row }) => <Dinheiro valor={row.original.valorTotal} tamanho="pequeno" />,
    }),
    col.display({
      id: 'situacao',
      header: 'Situação',
      cell: ({ row }) => <SeloPrestacao prestacao={row.original} />,
    }),
    col.display({
      id: 'acoes',
      header: () => <span className="sr-only">Ações</span>,
      cell: ({ row }) => (
        <Botao
          variante="fantasma"
          tamanho="pequeno"
          aria-label={`Excluir prestação do talão ${row.original.talao.numero}`}
          onClick={() => aoExcluir(row.original)}
        >
          <Trash2 aria-hidden /> Excluir
        </Botao>
      ),
    }),
  ])
}
