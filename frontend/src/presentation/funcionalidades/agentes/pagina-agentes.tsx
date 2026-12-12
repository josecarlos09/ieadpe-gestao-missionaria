import { BookOpen, ChevronRight, Eye, HandCoins, Pencil, Plus, UsersRound } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { Link } from 'react-router'

import type { CampoOrdenacaoAgente, FiltrosAgentes } from '@/application/portas/repositorio-gestao'
import { type Agente, SITUACOES_AGENTE } from '@/domain/entidades/gestao'
import { type Paginacao, TAMANHO_PAGINA_PADRAO } from '@/domain/paginacao'
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import { AlternarModoLista } from '@/presentation/componentes/lista/modo-lista'
import {
  CabecalhoLista,
  SecaoConsulta,
  SecaoListagem,
} from '@/presentation/componentes/lista/secoes-lista'
import { useModoLista } from '@/presentation/componentes/lista/use-modo-lista'
import { ROTULO_SITUACAO_AGENTE } from '@/presentation/componentes/rotulos-status'
import { SeloAgente } from '@/presentation/componentes/selos-status'
import { type AcaoDaLinha, MenuAcoes } from '@/presentation/componentes/tabela/menu-acoes'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { criarColunas } from '@/presentation/componentes/tabela/recursos-tabela'
import { TabelaDados } from '@/presentation/componentes/tabela/tabela-dados'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { EsqueletoCartoes } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio, type EstadoVazioProps } from '@/presentation/componentes/ui/estado-vazio'
import { usePode } from '@/presentation/contexto/sessao'
import { cn } from '@/presentation/lib/cn'
import {
  type DefinicaoFiltro,
  opcaoDoFiltro,
  textoDoFiltro,
  useFiltrosNaUrl,
  type ValoresFiltro,
} from '@/presentation/lib/filtros-url'
import { formatarData, formatarQuantidade } from '@/presentation/lib/formatadores'
import { iniciaisDe } from '@/presentation/lib/iniciais'

import { useListaAgentes } from '../gestao/consultas-gestao'
import { filtroApoio } from '../gestao/filtro-apoio'

const SEM_AGENTES: Agente[] = []
const PAGINACAO_INICIAL: Paginacao<CampoOrdenacaoAgente> = {
  pagina: 0,
  tamanho: TAMANHO_PAGINA_PADRAO,
  ordenarPor: 'nome',
  direcao: 'asc',
}
const ORDENAVEIS = { nome: 'nome', dataCadastro: 'dataCadastro' } as const

/** Filtros da tela, todos na URL (o voltar do navegador e um link copiado mantêm a busca). */
const DEFINICOES: DefinicaoFiltro[] = [
  {
    chave: 'nome',
    rotulo: 'Nome',
    tipo: 'texto',
    principal: true,
    placeholder: 'Pesquisar agente pelo nome',
  },
  // Pesquisa sob demanda (autocompletar): a tela não carrega todas as congregações e áreas.
  filtroApoio('congregacoes', 'congregacaoId'),
  filtroApoio('areas', 'areaId'),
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
]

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

/** O que cada agente permite fazer além de abrir a ficha, conforme as permissões de quem está logado. */
function useAcoesDoAgente() {
  const podeEditar = usePode('agentes:gerenciar')
  const podeVerPrestacoes = usePode('prestacoes:gerenciar')
  const podeVerTaloes = usePode('taloes:gerenciar')
  const acoes = useCallback(
    (agente: Agente): AcaoDaLinha[] => [
      { rotulo: 'Ver ficha', icone: Eye, para: `/agentes/${agente.id}` },
      ...(podeEditar
        ? [{ rotulo: 'Editar cadastro', icone: Pencil, para: `/agentes/${agente.id}/editar` }]
        : []),
      {
        rotulo: 'Talões vinculados',
        icone: BookOpen,
        para: destinoDosTaloes(agente, podeVerTaloes),
      },
      ...(podeVerPrestacoes
        ? [
            {
              rotulo: 'Prestações de contas',
              icone: HandCoins,
              para: `/contribuicoes?agenteId=${encodeURIComponent(agente.id)}`,
            },
          ]
        : []),
    ],
    [podeEditar, podeVerPrestacoes, podeVerTaloes],
  )
  return { acoes, podeVerTaloes }
}

/**
 * Onde ver os talões de um agente: a tela de Talões já filtrada por ele (para quem a acessa) ou, senão,
 * a seção "Talões vinculados" da ficha. As duas mostram todos os talões, não só o primeiro.
 */
function destinoDosTaloes(agente: Agente, podeVerTaloes: boolean) {
  return podeVerTaloes
    ? `/taloes?agenteAtualId=${encodeURIComponent(agente.id)}`
    : `/agentes/${agente.id}#taloes-vinculados`
}

/**
 * Agentes missionários. A tela é um título com a ação de cadastrar e, abaixo, um quadro só: a pesquisa no
 * topo, uma linha com a contagem e o modo de ver, os agentes e a paginação no rodapé. Sem caixas dentro
 * de caixas. Cada agente é uma linha: quem é, de onde é (congregação e área), quantos talões estão com ele
 * — um agente pode ter vários, e o número leva a todos — e a situação.
 */
export function PaginaAgentes() {
  const filtrosUrl = useFiltrosNaUrl(DEFINICOES)
  const filtros = useMemo(() => paraFiltros(filtrosUrl.valores), [filtrosUrl.valores])
  const { paginacao, irParaPagina, mudarTamanho, ordenar } = usePaginacao(
    PAGINACAO_INICIAL,
    filtros,
  )
  const consulta = useListaAgentes(filtros, paginacao)
  const [modo, escolherModo] = useModoLista('agentes')
  const agentes = consulta.data?.itens ?? SEM_AGENTES
  const total = consulta.data?.totalItens
  const filtrando = Object.keys(filtros).length > 0
  const podeCadastrar = usePode('agentes:gerenciar')
  const { acoes: acoesDoAgente, podeVerTaloes } = useAcoesDoAgente()
  const colunas = useMemo(
    () => colunasAgentes(acoesDoAgente, podeVerTaloes),
    [acoesDoAgente, podeVerTaloes],
  )

  const vazio: EstadoVazioProps = filtrando
    ? {
        motivo: 'filtro',
        titulo: 'Nenhum agente encontrado.',
        descricao: 'Confira a grafia do nome ou tire algum filtro.',
        acao: { rotulo: 'Limpar filtros', aoClicar: filtrosUrl.limpar },
      }
    : {
        icone: UsersRound,
        titulo: 'Nenhum agente cadastrado ainda.',
        descricao:
          'Cadastre as áreas e congregações em Áreas e Congregações e, depois, o primeiro agente.',
        acao: podeCadastrar
          ? { rotulo: 'Cadastrar agente', icone: Plus, para: '/agentes/novo' }
          : undefined,
      }

  return (
    <>
      <CabecalhoLista
        titulo="Agentes missionários"
        acao={
          podeCadastrar && (
            <Botao comoFilho className="px-4 max-md:h-11 md:h-10">
              <Link viewTransition to="/agentes/novo">
                <Plus aria-hidden /> Novo agente
              </Link>
            </Botao>
          )
        }
      />

      <SecaoConsulta titulo="Consultar agentes">
        <PainelFiltros
          buscando={consulta.isFetching}
          rotulo="Buscar agentes"
          definicoes={DEFINICOES}
          filtros={filtrosUrl}
          comBotoes
          aoPesquisar={() => void consulta.refetch()}
          // Nome mais largo, congregação e área em seguida, Situação e Talão mais estreitos e os botões
          // no fim, tudo numa linha no computador; no notebook, 3 em cima e 3 embaixo.
          grade="lg:grid-cols-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.15fr)_minmax(0,1.15fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_auto]"
        />
      </SecaoConsulta>

      <SecaoListagem
        titulo={filtrando ? 'Resultado da consulta' : 'Agentes cadastrados'}
        total={total}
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
            <ListaAgentes
              agentes={agentes}
              carregando={consulta.isFetching}
              vazio={vazio}
              soNoCelular={modo === 'tabela'}
              acoesDoAgente={acoesDoAgente}
              podeVerTaloes={podeVerTaloes}
            />
            {modo === 'tabela' && (
              <TabelaDados
                leve
                className="rounded-none border-0 shadow-none max-lg:hidden"
                colunas={colunas}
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
          </>
        )}
      </SecaoListagem>
    </>
  )
}

/**
 * As iniciais em texto, num quadradinho neutro: ajudam o olho a separar as linhas sem virar um avatar
 * (o sistema não guarda fotografia dos agentes).
 */
function Monograma({ nome, inativo }: { nome: string; inativo: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-md bg-chao text-[0.6875rem] font-semibold tracking-wide text-suave',
        inativo && 'opacity-60',
      )}
    >
      {iniciaisDe(nome)}
    </span>
  )
}

/**
 * Quantos talões estão com o agente — um agente pode ter vários. O número leva a todos eles; nenhum fica
 * discreto, sem link. Talões, não folhas nem valores.
 */
function TaloesVinculados({ agente, podeVerTaloes }: { agente: Agente; podeVerTaloes: boolean }) {
  const quantidade = agente.quantidadeTaloesComAgente
  if (quantidade === 0) return <span className="text-sm text-suave">Nenhum talão</span>
  return (
    <Link
      viewTransition
      to={destinoDosTaloes(agente, podeVerTaloes)}
      aria-label={`${quantidade} ${quantidade === 1 ? 'talão vinculado' : 'talões vinculados'} a ${agente.nome}`}
      className="relative z-10 -mx-1.5 inline-flex items-baseline gap-1 rounded-md px-1.5 py-0.5 text-sm text-texto transition-colors hover:bg-acao-suave hover:text-tinta focus-visible:ring-2 focus-visible:ring-acao/40 focus-visible:outline-none"
    >
      <span className="text-base font-semibold text-texto-forte numeros">
        {formatarQuantidade(quantidade)}
      </span>
      {quantidade === 1 ? ' talão' : ' talões'}
    </Link>
  )
}

const GRADE_LISTA =
  'lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1.05fr)_minmax(0,0.95fr)_7.5rem_6.5rem_2.5rem] lg:items-center lg:gap-5'

/**
 * Modo Lista (e o celular, sempre): uma linha por agente. No computador as informações ficam em colunas
 * alinhadas; no celular, o nome e a situação em cima, o vínculo e os talões embaixo. A linha inteira abre a
 * ficha; o número de talões e o "⋯" ficam por cima, com destino próprio.
 */
function ListaAgentes({
  agentes,
  carregando,
  vazio,
  soNoCelular,
  acoesDoAgente,
  podeVerTaloes,
}: {
  agentes: Agente[]
  carregando: boolean
  vazio: EstadoVazioProps
  soNoCelular: boolean
  acoesDoAgente: (agente: Agente) => AcaoDaLinha[]
  podeVerTaloes: boolean
}) {
  const visibilidade = soNoCelular ? 'lg:hidden' : undefined
  if (agentes.length === 0) {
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
        <span className="pl-11">Agente</span>
        <span>Congregação</span>
        <span>Área</span>
        <span>Talões vinculados</span>
        <span>Situação</span>
        <span />
      </div>
      <ul
        aria-label="Lista de agentes"
        aria-busy={carregando}
        className={cn('animar-aparecer transition-opacity', carregando && 'opacity-55')}
      >
        {agentes.map((agente) => {
          const inativo = agente.situacao === 'INATIVO'
          return (
            <li
              key={agente.id}
              className="group relative transition-colors duration-150 hover:bg-gelo/80"
            >
              <div className={cn('flex flex-col gap-2 px-4 py-3.5 lg:px-5', GRADE_LISTA)}>
                <div className="flex min-w-0 items-center gap-3">
                  <Monograma nome={agente.nome} inativo={inativo} />
                  <div className="min-w-0 flex-1">
                    <Link
                      viewTransition
                      to={`/agentes/${agente.id}`}
                      className={cn(
                        'leading-snug font-semibold break-words outline-none after:absolute after:inset-0 after:content-[""] focus-visible:after:ring-2 focus-visible:after:ring-acao/40 focus-visible:after:ring-inset',
                        inativo ? 'text-suave' : 'text-texto-forte',
                      )}
                    >
                      {agente.nome}
                    </Link>
                    <p className="text-xs text-suave numeros">
                      Desde {formatarData(agente.dataCadastro)}
                    </p>
                  </div>
                  <span className="lg:hidden">
                    <SeloAgente situacao={agente.situacao} />
                  </span>
                </div>

                {/* Congregação e área em colunas próprias no computador; no celular, uma embaixo da outra. */}
                <p className="min-w-0 text-sm break-words text-texto max-lg:pl-11">
                  <span className="sr-only">Congregação: </span>
                  {agente.congregacao.nome}
                </p>
                <p className="min-w-0 text-sm break-words text-suave max-lg:-mt-2 max-lg:pl-11">
                  <span className="sr-only">Área: </span>
                  {agente.area.nome}
                </p>

                <div className="max-lg:pl-11">
                  <TaloesVinculados agente={agente} podeVerTaloes={podeVerTaloes} />
                </div>

                <div className="max-lg:hidden">
                  <SeloAgente situacao={agente.situacao} />
                </div>

                {/* Um "⋯" só: no celular, no canto de baixo da linha; no computador, na última coluna. */}
                <div className="z-10 flex justify-end max-lg:absolute max-lg:right-2 max-lg:bottom-2 lg:relative">
                  <MenuAcoes nome={agente.nome} acoes={acoesDoAgente(agente)} />
                </div>
              </div>
              <ChevronRight
                aria-hidden
                className="pointer-events-none absolute top-1/2 right-1 size-3.5 -translate-y-1/2 text-acao opacity-0 transition-opacity group-hover:opacity-100 max-lg:hidden"
              />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const coluna = criarColunas<Agente>()
function colunasAgentes(acoesDoAgente: (agente: Agente) => AcaoDaLinha[], podeVerTaloes: boolean) {
  return coluna.columns([
    coluna.accessor('nome', {
      header: 'Agente',
      cell: ({ row, getValue }) => (
        <span className="flex items-center gap-3">
          <Monograma nome={getValue()} inativo={row.original.situacao === 'INATIVO'} />
          <span className="min-w-0">
            <Link
              viewTransition
              to={`/agentes/${row.original.id}`}
              className="block font-semibold text-texto-forte hover:underline"
            >
              {getValue()}
            </Link>
            <span className="block text-xs text-suave numeros">
              Desde {formatarData(row.original.dataCadastro)}
            </span>
          </span>
        </span>
      ),
    }),
    coluna.accessor((agente) => agente.congregacao.nome, {
      id: 'congregacao',
      header: 'Congregação',
      cell: ({ getValue }) => <span className="text-texto">{getValue()}</span>,
    }),
    coluna.accessor((agente) => agente.area.nome, {
      id: 'area',
      header: 'Área',
      cell: ({ getValue }) => <span className="text-suave">{getValue()}</span>,
    }),
    coluna.accessor('quantidadeTaloesComAgente', {
      header: 'Talões vinculados',
      cell: ({ row }) => <TaloesVinculados agente={row.original} podeVerTaloes={podeVerTaloes} />,
    }),
    coluna.accessor('situacao', {
      header: 'Situação',
      cell: ({ getValue }) => <SeloAgente situacao={getValue()} />,
    }),
    coluna.display({
      id: 'acoes',
      header: () => <span className="sr-only">Ações</span>,
      cell: ({ row }) => <MenuAcoes nome={row.original.nome} acoes={acoesDoAgente(row.original)} />,
    }),
  ])
}
