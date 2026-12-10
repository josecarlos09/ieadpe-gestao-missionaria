import { HandCoins, Plus, Undo2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'

import type { FiltrosPrestacoes } from '@/application/portas/repositorio-financeiro'
import type { Prestacao } from '@/domain/entidades/financeiro'
import { type Paginacao, TAMANHO_PAGINA_PADRAO } from '@/domain/paginacao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import { AtalhosLista } from '@/presentation/componentes/lista/atalhos-lista'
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
import { cn } from '@/presentation/lib/cn'
import {
  dataDoFiltro,
  type DefinicaoFiltro,
  textoDoFiltro,
  useFiltrosNaUrl,
  type ValoresFiltro,
} from '@/presentation/lib/filtros-url'
import { formatarData, formatarMoeda, formatarQuantidade } from '@/presentation/lib/formatadores'
import { type AtalhoPeriodo, atalhoDoPeriodo, periodoDoAtalho } from '@/presentation/lib/periodos'

import { useTodosApoio } from '../gestao/consultas-gestao'
import { NumeroTalao } from '../taloes/pagina-taloes'
import { useListaPrestacoes, useTotalPrestacoes } from './consultas-financeiro'
import { FolhaEstorno } from './folha-estorno'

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
    estornada: valores.situacao === 'estornadas' ? true : valores.situacao === 'validas' ? false : undefined,
  }
  return Object.fromEntries(
    Object.entries(filtros).filter(([, v]) => v !== undefined),
  ) as FiltrosPrestacoes
}

/** Tudo o que os agentes prestaram de contas: filtro por período, área e congregação, total e estorno. */
export function PaginaContribuicoes() {
  const areas = useTodosApoio('areas')
  const congregacoes = useTodosApoio('congregacoes')
  const definicoes = useMemo<DefinicaoFiltro[]>(
    () => [
      { chave: 'desde', rotulo: 'De', tipo: 'data' },
      { chave: 'ate', rotulo: 'Até', tipo: 'data' },
      {
        chave: 'areaId',
        rotulo: 'Área',
        tipo: 'opcoes',
        opcoes: (areas.data ?? []).map((a) => ({ valor: a.id, rotulo: a.nome })),
      },
      {
        chave: 'congregacaoId',
        rotulo: 'Congregação',
        tipo: 'opcoes',
        opcoes: (congregacoes.data ?? []).map((c) => ({ valor: c.id, rotulo: c.nome })),
      },
      {
        chave: 'situacao',
        rotulo: 'Situação',
        tipo: 'opcoes',
        opcoes: [
          { valor: 'validas', rotulo: 'Só as válidas' },
          { valor: 'estornadas', rotulo: 'Só as estornadas' },
        ],
      },
      { chave: 'agenteId', rotulo: 'Agente', tipo: 'texto', semCampo: true },
      { chave: 'talaoId', rotulo: 'Talão', tipo: 'texto', semCampo: true },
    ],
    [areas.data, congregacoes.data],
  )
  const filtrosUrl = useFiltrosNaUrl(definicoes)
  const filtros = useMemo(() => paraFiltros(filtrosUrl.valores), [filtrosUrl.valores])
  const { paginacao, irParaPagina, mudarTamanho } = usePaginacao(PAGINACAO_INICIAL, filtros)
  const consulta = useListaPrestacoes(filtros, paginacao)
  const total = useTotalPrestacoes(filtros)
  const [estornando, setEstornando] = useState<Prestacao>()
  const prestacoes = consulta.data?.itens ?? SEM_PRESTACOES
  const filtrando = Object.keys(filtros).length > 0
  const atalho = atalhoDoPeriodo(filtrosUrl.valores.desde ?? '', filtrosUrl.valores.ate ?? '') ?? 'avulso'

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
        descricao: 'Quando um agente trouxer as folhas vendidas, registre aqui o que voltou de cada talão.',
        acao: { rotulo: 'Registrar prestação', icone: Plus, para: '/contribuicoes/nova' },
      }

  const colunas = useMemo(() => colunasPrestacoes(setEstornando), [])

  return (
    <>
      <CabecalhoPagina
        titulo="Contribuições"
        descricao="O que cada agente trouxe dos talões: folhas vendidas e valor recebido."
        acoes={
          <Botao comoFilho tamanho="grande" className="lg:h-10 lg:text-corpo">
            <Link viewTransition to="/contribuicoes/nova">
              <Plus aria-hidden /> Registrar prestação
            </Link>
          </Botao>
        }
      />
      <AtalhosLista rotulo="Período" atalhos={ATALHOS} valor={atalho} aoEscolher={escolherPeriodo} />
      <PainelFiltros rotulo="Filtrar contribuições" definicoes={definicoes} filtros={filtrosUrl} />

      <section
        aria-label="Total do filtro"
        className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 rounded-xl border border-borda/80 bg-superficie px-5 py-4 shadow-cartao"
      >
        <div>
          <p className="text-sm text-suave">Recebido {filtrando ? 'no filtro' : 'no total'}</p>
          {total.data ? (
            <Dinheiro valor={total.data.valor} tamanho="grande" />
          ) : (
            <span className="inline-block h-6 w-32 animate-pulse rounded bg-gelo" />
          )}
        </div>
        {total.data && (
          <p className="text-sm text-suave numeros">
            {formatarQuantidade(total.data.folhas)} folhas · {formatarQuantidade(total.data.quantidade)}{' '}
            {total.data.quantidade === 1 ? 'lançamento' : 'lançamentos'}
            <span className="block text-xs">Estornadas não entram na soma.</span>
          </p>
        )}
      </section>

      {consulta.isError ? (
        <AvisoErro
          erro={consulta.error}
          aoTentarDeNovo={() => void consulta.refetch()}
          tentando={consulta.isFetching}
        />
      ) : (
        <>
          <CartoesPrestacoes
            prestacoes={prestacoes}
            carregando={consulta.isFetching}
            vazio={vazio}
            aoEstornar={setEstornando}
          />
          <TabelaDados
            className="max-lg:hidden"
            colunas={colunas}
            dados={prestacoes}
            idDaLinha={(p) => p.id}
            carregando={consulta.isFetching}
            vazio={<EstadoVazio {...vazio} embutido />}
          />
          {consulta.data && (
            <Paginador pagina={consulta.data} aoMudarPagina={irParaPagina} aoMudarTamanho={mudarTamanho} />
          )}
        </>
      )}
      {estornando && (
        <FolhaEstorno prestacao={estornando} aberta aoFechar={() => setEstornando(undefined)} />
      )}
    </>
  )
}

export function SeloPrestacao({ prestacao }: { prestacao: Prestacao }) {
  if (prestacao.estornada) return <Selo tom="perigo">Estornada</Selo>
  if (prestacao.finalizaTalao) return <Selo tom="sucesso">Talão finalizado</Selo>
  return <Selo tom="acao">Recebida</Selo>
}

function CartoesPrestacoes({
  prestacoes,
  carregando,
  vazio,
  aoEstornar,
}: {
  prestacoes: Prestacao[]
  carregando: boolean
  vazio: EstadoVazioProps
  aoEstornar: (p: Prestacao) => void
}) {
  if (prestacoes.length === 0) {
    if (carregando) return <EsqueletoCartoes className="lg:hidden" />
    return <EstadoVazio {...vazio} className="lg:hidden" />
  }
  return (
    <ul className={cn('overflow-hidden rounded-xl border border-borda bg-superficie shadow-cartao divide-y divide-borda lg:hidden', carregando && 'opacity-55')} aria-busy={carregando}>
      {prestacoes.map((p) => (
        <li
          key={p.id}
          className={cn(
            'px-4 py-3.5',
            p.estornada && 'opacity-75',
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold text-texto-forte">{p.agente.nome}</p>
              <p className="text-sm text-suave">
                {formatarData(p.dataPrestacao)} · <NumeroTalao numero={p.talao.numero} />
              </p>
            </div>
            <Dinheiro valor={p.valorTotal} className={cn(p.estornada && 'line-through')} />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-sm text-suave numeros">
              {p.quantidadeFolhas} × {formatarMoeda(p.valorUnitario)}
            </span>
            <SeloPrestacao prestacao={p} />
          </div>
          {p.estornada ? (
            p.motivoEstorno && <p className="mt-2 text-sm text-suave">Motivo: {p.motivoEstorno}</p>
          ) : (
            <Botao variante="fantasma" tamanho="pequeno" className="mt-1 -ml-3" onClick={() => aoEstornar(p)}>
              <Undo2 aria-hidden /> Estornar
            </Botao>
          )}
        </li>
      ))}
    </ul>
  )
}

const col = criarColunas<Prestacao>()
function colunasPrestacoes(aoEstornar: (p: Prestacao) => void) {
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
          <Link viewTransition to={`/agentes/${row.original.agente.id}`} className="font-medium hover:underline">
            {row.original.agente.nome}
          </Link>
          <span className="text-xs text-suave">{row.original.congregacao.nome}</span>
        </span>
      ),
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
      cell: ({ row }) => (
        <Dinheiro
          valor={row.original.valorTotal}
          tamanho="pequeno"
          className={cn(row.original.estornada && 'text-suave line-through')}
        />
      ),
    }),
    col.display({
      id: 'situacao',
      header: 'Situação',
      cell: ({ row }) => <SeloPrestacao prestacao={row.original} />,
    }),
    col.display({
      id: 'acoes',
      header: () => <span className="sr-only">Ações</span>,
      cell: ({ row }) =>
        row.original.estornada ? null : (
          <Botao
            variante="fantasma"
            tamanho="pequeno"
            aria-label={`Estornar prestação do talão ${row.original.talao.numero}`}
            onClick={() => aoEstornar(row.original)}
          >
            <Undo2 aria-hidden /> Estornar
          </Botao>
        ),
    }),
  ])
}
