import { ChevronRight, MapPinned, Pencil, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'

import type { FiltrosCadastroApoio } from '@/application/portas/repositorio-gestao'
import type { CadastroApoio, TipoCadastroApoio } from '@/domain/entidades/gestao'
import { type Paginacao, TAMANHO_PAGINA_PADRAO } from '@/domain/paginacao'
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import { AlternarModoLista } from '@/presentation/componentes/lista/modo-lista'
import {
  CabecalhoLista,
  SecaoConsulta,
  SecaoListagem,
} from '@/presentation/componentes/lista/secoes-lista'
import { useModoLista } from '@/presentation/componentes/lista/use-modo-lista'
import { SeloAtivo } from '@/presentation/componentes/selos-status'
import { type AcaoDaLinha, MenuAcoes } from '@/presentation/componentes/tabela/menu-acoes'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { criarColunas } from '@/presentation/componentes/tabela/recursos-tabela'
import { TabelaDados } from '@/presentation/componentes/tabela/tabela-dados'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { Abas, PainelAbas } from '@/presentation/componentes/ui/abas'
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

import { useListaCadastroApoio } from '../gestao/consultas-gestao'
import { useAcoesApoio } from './acoes-apoio'
import { filtroApoio } from '../gestao/filtro-apoio'
import { CAMINHO_APOIO, TEXTOS_TELA_APOIO } from './textos-apoio'

const SEM_ITENS: CadastroApoio[] = []
const PAGINACAO_INICIAL: Paginacao<'nome'> = {
  pagina: 0,
  tamanho: TAMANHO_PAGINA_PADRAO,
  ordenarPor: 'nome',
  direcao: 'asc',
}
const ORDENAVEIS = { nome: 'nome' } as const

const SITUACOES = ['true', 'false'] as const
const FILTRO_SITUACAO: DefinicaoFiltro = {
  chave: 'ativo',
  rotulo: 'Situação',
  tipo: 'opcoes',
  opcoes: [
    { valor: 'true', rotulo: 'Ativa' },
    { valor: 'false', rotulo: 'Inativa' },
  ],
}

/** Os filtros de cada lista, todos os que a API aceita (GET /areas e GET /congregacoes). */
const FILTROS: Record<TipoCadastroApoio, DefinicaoFiltro[]> = {
  areas: [
    {
      chave: 'nome',
      rotulo: 'Nome',
      tipo: 'texto',
      principal: true,
      placeholder: 'Buscar pelo nome da área',
    },
    FILTRO_SITUACAO,
  ],
  congregacoes: [
    {
      chave: 'nome',
      rotulo: 'Nome',
      tipo: 'texto',
      principal: true,
      placeholder: 'Buscar pelo nome da congregação',
    },
    filtroApoio('areas', 'areaId'),
    FILTRO_SITUACAO,
  ],
}

function paraFiltros(valores: ValoresFiltro): FiltrosCadastroApoio {
  const situacao = opcaoDoFiltro(valores.ativo, SITUACOES)
  const filtros: FiltrosCadastroApoio = {
    nome: textoDoFiltro(valores.nome),
    areaId: textoDoFiltro(valores.areaId),
    ativo: situacao === undefined ? undefined : situacao === 'true',
  }
  return Object.fromEntries(
    Object.entries(filtros).filter(([, v]) => v !== undefined),
  ) as FiltrosCadastroApoio
}

/**
 * Áreas e congregações, no mesmo padrão de Usuários: título com o botão de cadastro, a consulta numa seção própria
 * e a listagem (Lista ou Tabela) em outra. As duas abas são rotas (/areas-congregacoes/areas e /congregacoes):
 * cada uma guarda os próprios filtros na URL. Toda congregação pertence a uma área; a área mostra quantas tem.
 */
export function PaginaAreasCongregacoes({ tipo }: { tipo: TipoCadastroApoio }) {
  const navegar = useNavigate()
  const textos = TEXTOS_TELA_APOIO[tipo]
  const podeCadastrar = usePode('cadastros:gerenciar')

  return (
    <>
      <CabecalhoLista
        titulo="Áreas e Congregações"
        acao={
          podeCadastrar && (
            <Botao comoFilho className="px-4 max-md:h-11 md:h-10">
              <Link viewTransition to={`${CAMINHO_APOIO[tipo]}/nova`}>
                <Plus aria-hidden /> {textos.novo}
              </Link>
            </Botao>
          )
        }
      />
      <Abas
        modo="abas"
        id="areas-congregacoes"
        rotulo="Áreas e Congregações"
        valor={tipo}
        aoMudar={(proximo) => navegar(CAMINHO_APOIO[proximo], { viewTransition: true })}
        opcoes={[
          { valor: 'areas', rotulo: 'Áreas' },
          { valor: 'congregacoes', rotulo: 'Congregações' },
        ]}
        className="mb-4"
      />
      <PainelAbas id="areas-congregacoes" valor={tipo}>
        <ListagemApoio key={tipo} tipo={tipo} podeCadastrar={podeCadastrar} />
      </PainelAbas>
    </>
  )
}

function ListagemApoio({
  tipo,
  podeCadastrar,
}: {
  tipo: TipoCadastroApoio
  podeCadastrar: boolean
}) {
  const textos = TEXTOS_TELA_APOIO[tipo]
  const filtrosUrl = useFiltrosNaUrl(FILTROS[tipo])
  const filtros = useMemo(() => paraFiltros(filtrosUrl.valores), [filtrosUrl.valores])
  const { paginacao, irParaPagina, mudarTamanho, ordenar } = usePaginacao(
    PAGINACAO_INICIAL,
    filtros,
  )
  const consulta = useListaCadastroApoio(tipo, filtros, paginacao)
  const [modo, escolherModo] = useModoLista(`apoio-${tipo}`)
  const acoes = useAcoesApoio(tipo)
  const colunas = useColunasApoio(tipo, acoes)
  const itens = consulta.data?.itens ?? SEM_ITENS
  const filtrando = Object.keys(filtros).length > 0

  const vazio: EstadoVazioProps = filtrando
    ? {
        motivo: 'filtro',
        titulo: textos.nenhumEncontrado,
        descricao: 'Confira o nome, ou tire algum filtro.',
        acao: { rotulo: 'Limpar filtros', aoClicar: filtrosUrl.limpar },
      }
    : {
        icone: MapPinned,
        titulo: textos.nenhumCadastrado,
        acao: podeCadastrar
          ? { rotulo: textos.cadastrarPrimeiro, icone: Plus, para: `${CAMINHO_APOIO[tipo]}/nova` }
          : undefined,
      }

  return (
    <>
      <SecaoConsulta titulo={textos.consultar}>
        <PainelFiltros
          buscando={consulta.isFetching}
          rotulo={textos.consultar}
          definicoes={FILTROS[tipo]}
          filtros={filtrosUrl}
          comBotoes
          aoPesquisar={() => void consulta.refetch()}
          grade={
            tipo === 'areas'
              ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]'
              : 'lg:grid-cols-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_auto]'
          }
        />
      </SecaoConsulta>

      <SecaoListagem
        titulo={filtrando ? 'Resultado da consulta' : textos.cadastradas}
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
            <ListaApoio
              tipo={tipo}
              itens={itens}
              carregando={consulta.isFetching}
              vazio={vazio}
              acoes={acoes}
              soNoCelular={modo === 'tabela'}
            />
            {modo === 'tabela' && (
              <TabelaDados
                leve
                className="rounded-none border-0 shadow-none max-lg:hidden"
                colunas={colunas}
                dados={itens}
                idDaLinha={(item) => item.id}
                linkDaLinha={(item) => `${CAMINHO_APOIO[tipo]}/${item.id}/editar`}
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

const GRADE_LISTA =
  'lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_7rem_6.5rem] lg:items-center lg:gap-5'

/** A segunda coluna: a área de cada congregação, ou quantas congregações cada área tem (leva à lista delas). */
function Vinculo({ tipo, item }: { tipo: TipoCadastroApoio; item: CadastroApoio }) {
  if (tipo === 'congregacoes') {
    return item.area ? (
      <span className={item.area.ativo ? 'text-texto' : 'text-suave'}>
        {item.area.nome}
        {!item.area.ativo && ' (inativa)'}
      </span>
    ) : (
      <span className="font-medium text-atencao">Sem área</span>
    )
  }
  const total = item.totalCongregacoes ?? 0
  if (total === 0) return <span className="text-suave">Nenhuma congregação</span>
  return (
    <Link
      viewTransition
      to={`${CAMINHO_APOIO.congregacoes}?areaId=${encodeURIComponent(item.id)}`}
      className="relative z-10 text-tinta hover:underline"
    >
      {total} {total === 1 ? 'congregação' : 'congregações'}
    </Link>
  )
}

/**
 * Modo Lista (e o celular, sempre): uma linha por registro, sem divisórias. No computador, colunas alinhadas: nome,
 * área (ou congregações), situação e as ações; no celular, o nome e a situação em cima, o vínculo embaixo. A linha
 * inteira abre a edição; Editar e o "⋯" ficam por cima.
 */
function ListaApoio({
  tipo,
  itens,
  carregando,
  vazio,
  acoes,
  soNoCelular,
}: {
  tipo: TipoCadastroApoio
  itens: CadastroApoio[]
  carregando: boolean
  vazio: EstadoVazioProps
  acoes: (item: CadastroApoio) => AcaoDaLinha[]
  soNoCelular: boolean
}) {
  const textos = TEXTOS_TELA_APOIO[tipo]
  const visibilidade = soNoCelular ? 'lg:hidden' : undefined
  if (itens.length === 0) {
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
        <span>Nome</span>
        <span>{textos.colunaVinculo}</span>
        <span>Situação</span>
        <span />
      </div>
      <ul
        aria-label={textos.rotuloLista}
        aria-busy={carregando}
        className={cn('animar-aparecer transition-opacity', carregando && 'opacity-55')}
      >
        {itens.map((item) => {
          const editar = `${CAMINHO_APOIO[tipo]}/${item.id}/editar`
          return (
            <li
              key={item.id}
              className="group relative transition-colors duration-150 hover:bg-gelo/80"
            >
              <div
                className={cn(
                  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 lg:px-5',
                  GRADE_LISTA,
                )}
              >
                <p className="min-w-0 max-lg:col-start-1 max-lg:row-start-1">
                  <Link
                    viewTransition
                    to={editar}
                    className={cn(
                      'leading-snug font-semibold break-words outline-none after:absolute after:inset-0 after:content-[""] focus-visible:after:ring-2 focus-visible:after:ring-acao/40 focus-visible:after:ring-inset',
                      item.ativo ? 'text-texto-forte' : 'text-suave',
                    )}
                  >
                    {item.nome}
                  </Link>
                </p>
                <span className="min-w-0 text-sm break-words max-lg:col-start-1 max-lg:row-start-2">
                  <span className="sr-only">{textos.colunaVinculo}: </span>
                  <Vinculo tipo={tipo} item={item} />
                </span>
                <span className="max-lg:col-start-2 max-lg:row-start-1 max-lg:justify-self-end">
                  <SeloAtivo ativo={item.ativo} />
                </span>
                <div className="relative z-10 flex items-center justify-end gap-1 max-lg:col-start-2 max-lg:row-start-2">
                  <Botao comoFilho variante="fantasma" tamanho="pequeno">
                    <Link viewTransition to={editar}>
                      <Pencil aria-hidden /> Editar
                      <span className="sr-only"> {item.nome}</span>
                    </Link>
                  </Botao>
                  <MenuAcoes nome={item.nome} acoes={acoes(item)} />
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

const colunasApoio = criarColunas<CadastroApoio>()

function useColunasApoio(tipo: TipoCadastroApoio, acoes: (item: CadastroApoio) => AcaoDaLinha[]) {
  return useMemo(
    () =>
      colunasApoio.columns([
        colunasApoio.accessor('nome', {
          header: 'Nome',
          cell: ({ row, getValue }) => (
            <Link
              viewTransition
              to={`${CAMINHO_APOIO[tipo]}/${row.original.id}/editar`}
              className={cn(
                'font-semibold hover:underline',
                row.original.ativo ? 'text-texto-forte' : 'text-suave',
              )}
            >
              {getValue()}
            </Link>
          ),
        }),
        colunasApoio.display({
          id: 'vinculo',
          header: TEXTOS_TELA_APOIO[tipo].colunaVinculo,
          cell: ({ row }) => <Vinculo tipo={tipo} item={row.original} />,
        }),
        colunasApoio.accessor('ativo', {
          header: 'Situação',
          cell: ({ getValue }) => <SeloAtivo ativo={getValue()} />,
        }),
        colunasApoio.display({
          id: 'acoes',
          header: () => <span className="sr-only">Ações</span>,
          cell: ({ row }) => (
            <div className="flex items-center justify-end gap-1">
              <Botao comoFilho variante="fantasma" tamanho="pequeno">
                <Link viewTransition to={`${CAMINHO_APOIO[tipo]}/${row.original.id}/editar`}>
                  <Pencil aria-hidden /> Editar
                  <span className="sr-only"> {row.original.nome}</span>
                </Link>
              </Botao>
              <MenuAcoes nome={row.original.nome} acoes={acoes(row.original)} />
            </div>
          ),
        }),
      ]),
    [tipo, acoes],
  )
}
