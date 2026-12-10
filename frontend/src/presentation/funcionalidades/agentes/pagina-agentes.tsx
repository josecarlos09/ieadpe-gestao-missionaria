import { BookOpen, Plus, UsersRound } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'

import type { CampoOrdenacaoAgente, FiltrosAgentes } from '@/application/portas/repositorio-gestao'
import { type Agente, SITUACOES_AGENTE } from '@/domain/entidades/gestao'
import { type Paginacao, TAMANHO_PAGINA_PADRAO } from '@/domain/paginacao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import { AlternarModoLista } from '@/presentation/componentes/lista/modo-lista'
import { useModoLista } from '@/presentation/componentes/lista/use-modo-lista'
import { ROTULO_SITUACAO_AGENTE } from '@/presentation/componentes/rotulos-status'
import { SeloAgente } from '@/presentation/componentes/selos-status'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { criarColunas } from '@/presentation/componentes/tabela/recursos-tabela'
import { TabelaDados } from '@/presentation/componentes/tabela/tabela-dados'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { EsqueletoCartoes } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio, type EstadoVazioProps } from '@/presentation/componentes/ui/estado-vazio'
import { Iniciais } from '@/presentation/componentes/ui/iniciais'
import { usePode } from '@/presentation/contexto/sessao'
import { cn } from '@/presentation/lib/cn'
import {
  type DefinicaoFiltro,
  opcaoDoFiltro,
  textoDoFiltro,
  useFiltrosNaUrl,
  type ValoresFiltro,
} from '@/presentation/lib/filtros-url'
import { formatarQuantidade } from '@/presentation/lib/formatadores'

import { useListaAgentes, useTodosApoio } from '../gestao/consultas-gestao'

const SEM_AGENTES: Agente[] = []
const PAGINACAO_INICIAL: Paginacao<CampoOrdenacaoAgente> = {
  pagina: 0,
  tamanho: TAMANHO_PAGINA_PADRAO,
  ordenarPor: 'nome',
  direcao: 'asc',
}
const ORDENAVEIS = { nome: 'nome', dataCadastro: 'dataCadastro' } as const

function paraFiltros(valores: ValoresFiltro): FiltrosAgentes {
  const comTalao =
    valores.comTalao === 'sim' ? true : valores.comTalao === 'nao' ? false : undefined
  const filtros: FiltrosAgentes = {
    nome: textoDoFiltro(valores.nome),
    areaId: textoDoFiltro(valores.areaId),
    congregacaoId: textoDoFiltro(valores.congregacaoId),
    situacao: opcaoDoFiltro(valores.situacao, SITUACOES_AGENTE),
    comTalao,
  }
  return Object.fromEntries(
    Object.entries(filtros).filter(([, v]) => v !== undefined),
  ) as FiltrosAgentes
}

/** Os agentes missionários do departamento: quem são, de onde e quantos talões têm em mãos. */
export function PaginaAgentes() {
  const areas = useTodosApoio('areas')
  const congregacoes = useTodosApoio('congregacoes')
  const definicoes = useMemo<DefinicaoFiltro[]>(
    () => [
      {
        chave: 'nome',
        rotulo: 'Nome',
        tipo: 'texto',
        principal: true,
        placeholder: 'Buscar agente pelo nome',
      },
      {
        chave: 'congregacaoId',
        rotulo: 'Congregação',
        tipo: 'opcoes',
        opcoes: (congregacoes.data ?? []).map((c) => ({ valor: c.id, rotulo: c.nome })),
      },
      {
        chave: 'areaId',
        rotulo: 'Área',
        tipo: 'opcoes',
        opcoes: (areas.data ?? []).map((a) => ({ valor: a.id, rotulo: a.nome })),
      },
      {
        chave: 'situacao',
        rotulo: 'Situação',
        tipo: 'opcoes',
        opcoes: SITUACOES_AGENTE.map((valor) => ({ valor, rotulo: ROTULO_SITUACAO_AGENTE[valor] })),
      },
      {
        chave: 'comTalao',
        rotulo: 'Talão',
        tipo: 'opcoes',
        opcoes: [
          { valor: 'sim', rotulo: 'Com talão em mãos' },
          { valor: 'nao', rotulo: 'Sem talão' },
        ],
      },
    ],
    [areas.data, congregacoes.data],
  )
  const filtrosUrl = useFiltrosNaUrl(definicoes)
  const filtros = useMemo(() => paraFiltros(filtrosUrl.valores), [filtrosUrl.valores])
  const { paginacao, irParaPagina, mudarTamanho, ordenar } = usePaginacao(
    PAGINACAO_INICIAL,
    filtros,
  )
  const consulta = useListaAgentes(filtros, paginacao)
  const [modo, escolherModo] = useModoLista('agentes')
  const agentes = consulta.data?.itens ?? SEM_AGENTES
  const filtrando = Object.keys(filtros).length > 0
  const podeCadastrar = usePode('agentes:gerenciar')

  const vazio: EstadoVazioProps = filtrando
    ? {
        motivo: 'filtro',
        titulo: 'Nenhum agente com esses filtros.',
        descricao: 'Confira o nome ou limpe a busca.',
        acao: { rotulo: 'Limpar a busca', aoClicar: filtrosUrl.limpar },
      }
    : {
        icone: UsersRound,
        titulo: 'Nenhum agente cadastrado ainda.',
        descricao: 'Cadastre áreas e congregações em Configurações e depois o primeiro agente.',
        acao: podeCadastrar
          ? { rotulo: 'Cadastrar agente', icone: Plus, para: '/agentes/novo' }
          : undefined,
      }

  return (
    <>
      <CabecalhoPagina
        titulo="Agentes missionários"
        descricao="Quem leva os talões às congregações, com a área e os talões de cada um."
        acoes={
          <Botao comoFilho tamanho="grande" className="lg:h-10 lg:text-corpo">
            <Link viewTransition to="/agentes/novo">
              <Plus aria-hidden /> Novo agente
            </Link>
          </Botao>
        }
      />
      <PainelFiltros
        rotulo="Buscar agentes"
        definicoes={definicoes}
        filtros={filtrosUrl}
        acessorio={<AlternarModoLista modo={modo} aoEscolher={escolherModo} />}
      />
      {consulta.isError ? (
        <AvisoErro
          erro={consulta.error}
          aoTentarDeNovo={() => void consulta.refetch()}
          tentando={consulta.isFetching}
        />
      ) : (
        <>
          <CartoesAgentes
            agentes={agentes}
            carregando={consulta.isFetching}
            vazio={vazio}
            soNoCelular={modo === 'tabela'}
          />
          {modo === 'tabela' && (
            <TabelaDados
              className="max-lg:hidden"
              colunas={COLUNAS}
              dados={agentes}
              idDaLinha={(agente) => agente.id}
              linkDaLinha={(agente) => `/agentes/${agente.id}`}
              ordenacao={{
                colunas: ORDENAVEIS,
                campo: paginacao.ordenarPor,
                direcao: paginacao.direcao,
                aoOrdenar: (campo) => ordenar(campo),
              }}
              carregando={consulta.isFetching}
              vazio={<EstadoVazio {...vazio} embutido />}
            />
          )}
          {consulta.data && (
            <Paginador
              pagina={consulta.data}
              aoMudarPagina={irParaPagina}
              aoMudarTamanho={mudarTamanho}
            />
          )}
        </>
      )}
    </>
  )
}

function TaloesEmMaos({ quantidade }: { quantidade: number }) {
  if (quantidade === 0) return <span className="text-sm text-suave">Nenhum</span>
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold text-texto-forte numeros">
      <BookOpen aria-hidden className="size-4 text-acao" />
      {formatarQuantidade(quantidade)}
      <span className="sr-only"> {quantidade === 1 ? 'talão' : 'talões'}</span>
    </span>
  )
}

function CartoesAgentes({
  agentes,
  carregando,
  vazio,
  soNoCelular,
}: {
  agentes: Agente[]
  carregando: boolean
  vazio: EstadoVazioProps
  soNoCelular: boolean
}) {
  const visibilidade = soNoCelular ? 'lg:hidden' : undefined
  if (agentes.length === 0) {
    if (carregando) return <EsqueletoCartoes className={visibilidade} />
    return <EstadoVazio {...vazio} className={visibilidade} />
  }
  return (
    <ul
      className={cn(
        'animar-aparecer transition-opacity overflow-hidden rounded-xl border border-borda bg-superficie shadow-cartao divide-y divide-borda',
        carregando && 'opacity-55',
        visibilidade,
      )}
      aria-busy={carregando}
    >
      {agentes.map((agente) => (
        <li key={agente.id}>
          <Link
            viewTransition
            to={`/agentes/${agente.id}`}
            className="flex h-full items-start gap-3 px-4 py-3.5 transition-colors hover:bg-gelo/60 hover:border-borda-forte focus-visible:ring-2 focus-visible:ring-acao/40 focus-visible:outline-none"
          >
            <Iniciais nome={agente.nome} apagado={agente.situacao === 'INATIVO'} />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="leading-snug font-semibold break-words text-texto-forte">
                  {agente.nome}
                </p>
                <SeloAgente situacao={agente.situacao} />
              </div>
              <p className="mt-0.5 text-sm text-suave">
                {agente.congregacao.nome} · {agente.area.nome}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-suave">
                Talões em mãos: <TaloesEmMaos quantidade={agente.quantidadeTaloesComAgente} />
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}

const colunas = criarColunas<Agente>()
const COLUNAS = colunas.columns([
  colunas.accessor('nome', {
    header: 'Nome',
    cell: ({ row, getValue }) => (
      <span className="flex items-center gap-3">
        <Iniciais
          nome={getValue()}
          apagado={row.original.situacao === 'INATIVO'}
          className="size-8 text-xs"
        />
        <Link
          viewTransition
          to={`/agentes/${row.original.id}`}
          className="text-corpo font-semibold text-texto-forte hover:underline"
        >
          {getValue()}
        </Link>
      </span>
    ),
  }),
  colunas.accessor((agente) => agente.congregacao.nome, {
    id: 'congregacao',
    header: 'Congregação',
  }),
  colunas.accessor((agente) => agente.area.nome, {
    id: 'area',
    header: 'Área',
    cell: ({ getValue }) => <span className="text-suave">{getValue()}</span>,
  }),
  colunas.accessor('quantidadeTaloesComAgente', {
    header: 'Talões em mãos',
    cell: ({ getValue }) => <TaloesEmMaos quantidade={getValue()} />,
  }),
  colunas.accessor('situacao', {
    header: 'Situação',
    cell: ({ getValue }) => <SeloAgente situacao={getValue()} />,
  }),
])
