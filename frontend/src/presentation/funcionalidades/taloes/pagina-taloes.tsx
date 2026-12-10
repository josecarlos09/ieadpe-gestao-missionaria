import { BookOpen, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'

import type { CampoOrdenacaoTalao, FiltrosTaloes } from '@/application/portas/repositorio-gestao'
import { SITUACOES_TALAO, type Talao, VALORES_FACE } from '@/domain/entidades/gestao'
import { type Paginacao, TAMANHO_PAGINA_PADRAO } from '@/domain/paginacao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import { AlternarModoLista } from '@/presentation/componentes/lista/modo-lista'
import { useModoLista } from '@/presentation/componentes/lista/use-modo-lista'
import { ROTULO_SITUACAO_TALAO } from '@/presentation/componentes/rotulos-status'
import { SeloTalao } from '@/presentation/componentes/selos-status'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { criarColunas } from '@/presentation/componentes/tabela/recursos-tabela'
import { TabelaDados } from '@/presentation/componentes/tabela/tabela-dados'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { EsqueletoCartoes } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio, type EstadoVazioProps } from '@/presentation/componentes/ui/estado-vazio'
import { cn } from '@/presentation/lib/cn'
import {
  type DefinicaoFiltro,
  inteiroDoFiltro,
  opcaoDoFiltro,
  textoDoFiltro,
  useFiltrosNaUrl,
  type ValoresFiltro,
} from '@/presentation/lib/filtros-url'
import { formatarMoeda } from '@/presentation/lib/formatadores'

import { useListaTaloes } from '../gestao/consultas-gestao'

const SEM_TALOES: Talao[] = []
const PAGINACAO_INICIAL: Paginacao<CampoOrdenacaoTalao> = {
  pagina: 0,
  tamanho: TAMANHO_PAGINA_PADRAO,
  ordenarPor: 'numero',
  direcao: 'asc',
}
const ORDENAVEIS = { numero: 'numero', valorFace: 'valorFace', criadoEm: 'criadoEm' } as const

const FILTROS: DefinicaoFiltro[] = [
  {
    chave: 'numero',
    rotulo: 'Número',
    tipo: 'texto',
    principal: true,
    placeholder: 'Buscar pelo número do talão',
  },
  {
    chave: 'valorFace',
    rotulo: 'Valor',
    tipo: 'opcoes',
    opcoes: VALORES_FACE.map((valor) => ({ valor: String(valor), rotulo: formatarMoeda(valor) })),
  },
  {
    chave: 'situacao',
    rotulo: 'Situação',
    tipo: 'opcoes',
    opcoes: SITUACOES_TALAO.map((valor) => ({ valor, rotulo: ROTULO_SITUACAO_TALAO[valor] })),
  },
  // Vem do link "ver talões" do agente: sem campo próprio (escolher agente aqui exigiria a lista inteira).
  { chave: 'agenteAtualId', rotulo: 'Agente', tipo: 'texto', semCampo: true },
]

function paraFiltros(valores: ValoresFiltro): FiltrosTaloes {
  const valorFace = inteiroDoFiltro(valores.valorFace)
  const filtros: FiltrosTaloes = {
    numero: textoDoFiltro(valores.numero),
    valorFace: VALORES_FACE.includes(valorFace as never) ? valorFace : undefined,
    situacao: opcaoDoFiltro(valores.situacao, SITUACOES_TALAO),
    agenteAtualId: textoDoFiltro(valores.agenteAtualId),
  }
  return Object.fromEntries(
    Object.entries(filtros).filter(([, v]) => v !== undefined),
  ) as FiltrosTaloes
}

/** O estoque de talões: cada um com o valor da folha, a situação e com quem está. */
export function PaginaTaloes() {
  const filtrosUrl = useFiltrosNaUrl(FILTROS)
  const filtros = useMemo(() => paraFiltros(filtrosUrl.valores), [filtrosUrl.valores])
  const { paginacao, irParaPagina, mudarTamanho, ordenar } = usePaginacao(
    PAGINACAO_INICIAL,
    filtros,
  )
  const consulta = useListaTaloes(filtros, paginacao)
  const [modo, escolherModo] = useModoLista('taloes')
  const taloes = consulta.data?.itens ?? SEM_TALOES
  const filtrando = Object.keys(filtros).length > 0

  const vazio: EstadoVazioProps = filtrando
    ? {
        motivo: 'filtro',
        titulo: 'Nenhum talão com esses filtros.',
        acao: { rotulo: 'Limpar a busca', aoClicar: filtrosUrl.limpar },
      }
    : {
        icone: BookOpen,
        titulo: 'Nenhum talão cadastrado ainda.',
        descricao: 'Cadastre os talões impressos pelo número; dá para lançar vários de uma vez.',
        acao: { rotulo: 'Cadastrar talões', icone: Plus, para: '/taloes/novo' },
      }

  return (
    <>
      <CabecalhoPagina
        titulo="Talões"
        descricao="Estoque, entregas e o caminho de cada talão até voltar."
        acoes={
          <Botao comoFilho tamanho="grande" className="lg:h-10 lg:text-corpo">
            <Link viewTransition to="/taloes/novo">
              <Plus aria-hidden /> Novos talões
            </Link>
          </Botao>
        }
      />
      <PainelFiltros
        rotulo="Buscar talões"
        definicoes={FILTROS}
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
          <CartoesTaloes
            taloes={taloes}
            carregando={consulta.isFetching}
            vazio={vazio}
            soNoCelular={modo === 'tabela'}
          />
          {modo === 'tabela' && (
            <TabelaDados
              className="max-lg:hidden"
              colunas={COLUNAS}
              dados={taloes}
              idDaLinha={(t) => t.id}
              linkDaLinha={(t) => `/taloes/${t.id}`}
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

/** O número em destaque, como impresso na capa do talão. */
export function NumeroTalao({ numero, className }: { numero: string; className?: string }) {
  return (
    <span className={cn('font-semibold text-texto-forte numeros', className)}>
      <span className="mr-0.5 text-suave">Nº</span>
      {numero}
    </span>
  )
}

function CartoesTaloes({
  taloes,
  carregando,
  vazio,
  soNoCelular,
}: {
  taloes: Talao[]
  carregando: boolean
  vazio: EstadoVazioProps
  soNoCelular: boolean
}) {
  const visibilidade = soNoCelular ? 'lg:hidden' : undefined
  if (taloes.length === 0) {
    if (carregando) return <EsqueletoCartoes className={visibilidade} />
    return <EstadoVazio {...vazio} className={visibilidade} />
  }
  return (
    <ul
      className={cn(
        'grid animar-aparecer gap-3 transition-opacity sm:grid-cols-2 xl:grid-cols-3',
        carregando && 'opacity-55',
        visibilidade,
      )}
      aria-busy={carregando}
    >
      {taloes.map((talao) => (
        <li key={talao.id}>
          <Link
            viewTransition
            to={`/taloes/${talao.id}`}
            className="relative flex h-full flex-col gap-2 overflow-hidden rounded-xl border border-borda/80 bg-superficie p-4 pl-5 shadow-cartao transition-colors before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-acao/70 hover:border-borda-forte"
          >
            <span className="flex items-start justify-between gap-2">
              <NumeroTalao numero={talao.numero} className="text-lg" />
              <SeloTalao situacao={talao.situacao} />
            </span>
            <span className="text-sm text-suave">
              {formatarMoeda(talao.valorFace)} por folha
              {talao.agenteAtual && (
                <>
                  {' · com '}
                  <span className="font-medium text-texto-forte">{talao.agenteAtual.nome}</span>
                </>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

const colunas = criarColunas<Talao>()
const COLUNAS = colunas.columns([
  colunas.accessor('numero', {
    header: 'Número',
    cell: ({ row, getValue }) => (
      <Link viewTransition to={`/taloes/${row.original.id}`} className="hover:underline">
        <NumeroTalao numero={getValue()} />
      </Link>
    ),
  }),
  colunas.accessor('valorFace', {
    header: 'Valor da folha',
    cell: ({ getValue }) => <span className="numeros">{formatarMoeda(getValue())}</span>,
  }),
  colunas.accessor((t) => t.agenteAtual?.nome ?? '', {
    id: 'agente',
    header: 'Com quem está',
    cell: ({ getValue }) => getValue() || <span className="text-suave">—</span>,
  }),
  colunas.accessor('situacao', {
    header: 'Situação',
    cell: ({ getValue }) => <SeloTalao situacao={getValue()} />,
  }),
])
