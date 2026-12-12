import { BookOpen, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'

import type { CampoOrdenacaoTalao, FiltrosTaloes } from '@/application/portas/repositorio-gestao'
import { SITUACOES_TALAO, type Talao, VALORES_FACE } from '@/domain/entidades/gestao'
import { type Paginacao, TAMANHO_PAGINA_PADRAO } from '@/domain/paginacao'
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import { AlternarModoLista } from '@/presentation/componentes/lista/modo-lista'
import {
  CabecalhoLista,
  SecaoConsulta,
  SecaoListagem,
} from '@/presentation/componentes/lista/secoes-lista'
import { useModoLista } from '@/presentation/componentes/lista/use-modo-lista'
import { ROTULO_SITUACAO_TALAO } from '@/presentation/componentes/rotulos-status'
import { SeloTalao } from '@/presentation/componentes/selos-status'
import type { FiltroAtivo } from '@/presentation/componentes/tabela/filtros-ativos'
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
import { formatarData, formatarMoeda } from '@/presentation/lib/formatadores'

import { useAgente, useListaTaloes } from '../gestao/consultas-gestao'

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

/**
 * O estoque de talões, no mesmo padrão de Agentes: título com "Novos talões", a consulta numa seção própria
 * e a listagem (Lista ou Tabela) em outra. Vindo do agente, o filtro por ele aparece como pílula.
 */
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
  const agenteId = filtros.agenteAtualId
  const agente = useAgente(agenteId)

  const extras: FiltroAtivo[] = agenteId
    ? [
        {
          chave: 'agenteAtualId',
          conteudo: (
            <>
              Com o agente:{' '}
              <strong>{agente.data?.nome ?? (agente.isError ? 'não encontrado' : '…')}</strong>
            </>
          ),
          remover: () => filtrosUrl.remover('agenteAtualId'),
        },
      ]
    : []

  const vazio: EstadoVazioProps = filtrando
    ? {
        motivo: 'filtro',
        titulo: 'Nenhum talão encontrado.',
        descricao: 'Confira o número ou tire algum filtro.',
        acao: { rotulo: 'Limpar filtros', aoClicar: filtrosUrl.limpar },
      }
    : {
        icone: BookOpen,
        titulo: 'Nenhum talão cadastrado ainda.',
        descricao: 'Cadastre os talões impressos pelo número; dá para lançar vários de uma vez.',
        acao: { rotulo: 'Cadastrar talões', icone: Plus, para: '/taloes/novo' },
      }

  return (
    <>
      <CabecalhoLista
        titulo="Talões"
        acao={
          <Botao comoFilho className="px-4 max-md:h-11 md:h-10">
            <Link viewTransition to="/taloes/novo">
              <Plus aria-hidden /> Novos talões
            </Link>
          </Botao>
        }
      />

      <SecaoConsulta titulo="Consultar talões">
        <PainelFiltros
          buscando={consulta.isFetching}
          rotulo="Buscar talões"
          definicoes={FILTROS}
          filtros={filtrosUrl}
          extras={extras}
          comBotoes
          aoPesquisar={() => void consulta.refetch()}
          // Número mais largo, Valor e Situação em seguida e os botões no fim, numa linha só.
          grade="lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
        />
      </SecaoConsulta>

      <SecaoListagem
        titulo={filtrando ? 'Resultado da consulta' : 'Talões cadastrados'}
        total={consulta.data?.totalItens}
        acessorio={<AlternarModoLista modo={modo} aoEscolher={escolherModo} className="lg:mt-0" />}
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
            <ListaTaloes
              taloes={taloes}
              carregando={consulta.isFetching}
              vazio={vazio}
              soNoCelular={modo === 'tabela'}
            />
            {modo === 'tabela' && (
              <TabelaDados
                leve
                className="rounded-none border-0 shadow-none max-lg:hidden"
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
          </>
        )}
      </SecaoListagem>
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

const GRADE_LISTA =
  'lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1.6fr)_minmax(0,0.9fr)_8rem] lg:items-center lg:gap-5'

/**
 * Modo Lista (e o celular, sempre): uma linha por talão, sem divisórias — o espaço e o realce ao passar o
 * mouse separam os registros. No computador, colunas alinhadas: número, valor da folha, com quem está,
 * quando foi entregue e a situação; no celular, o número e a situação em cima e o resto embaixo.
 */
function ListaTaloes({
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
        <span>Número</span>
        <span>Valor da folha</span>
        <span>Com quem está</span>
        <span>Entregue em</span>
        <span>Situação</span>
      </div>
      <ul
        aria-label="Lista de talões"
        aria-busy={carregando}
        className={cn('animar-aparecer transition-opacity', carregando && 'opacity-55')}
      >
        {taloes.map((talao) => (
          <li key={talao.id}>
            <Link
              viewTransition
              to={`/taloes/${talao.id}`}
              className={cn(
                'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 transition-colors duration-150 hover:bg-gelo/80 focus-visible:bg-gelo focus-visible:outline-none lg:px-5',
                GRADE_LISTA,
              )}
            >
              <NumeroTalao
                numero={talao.numero}
                className="text-base max-lg:col-start-1 max-lg:row-start-1"
              />
              <span className="text-sm font-semibold text-tinta numeros max-lg:col-start-1 max-lg:row-start-2">
                {formatarMoeda(talao.valorFace)}
                <span className="font-normal text-suave lg:hidden"> por folha</span>
              </span>
              <span className="min-w-0 text-sm break-words text-texto max-lg:col-span-2 max-lg:row-start-3">
                {talao.agenteAtual ? (
                  <>
                    <span className="text-suave lg:hidden">Com </span>
                    {talao.agenteAtual.nome}
                  </>
                ) : (
                  <span className="text-suave">Com ninguém</span>
                )}
              </span>
              <span className="text-sm text-suave numeros max-lg:col-start-2 max-lg:row-start-2 max-lg:text-right">
                {talao.entregueEm ? (
                  <>
                    <span className="lg:hidden">Entregue em </span>
                    {formatarData(talao.entregueEm)}
                  </>
                ) : (
                  <span className="max-lg:hidden">—</span>
                )}
              </span>
              <span className="max-lg:col-start-2 max-lg:row-start-1 max-lg:justify-self-end">
                <SeloTalao situacao={talao.situacao} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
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
    cell: ({ getValue }) => (
      <span className="font-semibold text-tinta numeros">{formatarMoeda(getValue())}</span>
    ),
  }),
  colunas.accessor((t) => t.agenteAtual?.nome ?? '', {
    id: 'agente',
    header: 'Com quem está',
    cell: ({ getValue }) => getValue() || <span className="text-suave">—</span>,
  }),
  colunas.accessor((t) => t.entregueEm, {
    id: 'entregueEm',
    header: 'Entregue em',
    cell: ({ getValue }) => {
      const data = getValue()
      return data ? (
        <span className="text-suave numeros">{formatarData(data)}</span>
      ) : (
        <span className="text-suave">—</span>
      )
    },
  }),
  colunas.accessor('situacao', {
    header: 'Situação',
    cell: ({ getValue }) => <SeloTalao situacao={getValue()} />,
  }),
])
