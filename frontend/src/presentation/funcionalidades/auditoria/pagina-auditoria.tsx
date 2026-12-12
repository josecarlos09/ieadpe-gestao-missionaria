import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronRight, ScrollText } from 'lucide-react'
import { useMemo, useState } from 'react'

import type { FiltrosAuditoria } from '@/application/portas/repositorio-auditoria'
import type { ResumoAuditoria } from '@/domain/entidades/auditoria'
import { OPERACOES_AUDITORIA, RESULTADOS_AUDITORIA } from '@/domain/entidades/enumeracoes'
import { type Paginacao, TAMANHO_PAGINA_MAXIMO } from '@/domain/paginacao'
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import {
  CabecalhoLista,
  SecaoConsulta,
  SecaoListagem,
} from '@/presentation/componentes/lista/secoes-lista'
import {
  ROTULO_OPERACAO_AUDITORIA,
  ROTULO_RESULTADO_AUDITORIA,
} from '@/presentation/componentes/rotulos-status'
import { SeloResultado } from '@/presentation/componentes/selos-status'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { EstadoVazio, type EstadoVazioProps } from '@/presentation/componentes/ui/estado-vazio'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { cn } from '@/presentation/lib/cn'
import {
  type DefinicaoFiltro,
  opcaoDoFiltro,
  textoDoFiltro,
  useFiltrosNaUrl,
  type ValoresFiltro,
} from '@/presentation/lib/filtros-url'
import { formatarDataHora, formatarQuantidade, ouTraco } from '@/presentation/lib/formatadores'

import { FolhaDetalheAuditoria } from './folha-detalhe-auditoria'
import { rotuloEntidade } from './rotulos-auditoria'

const SEM_REGISTROS: ResumoAuditoria[] = []
const PAGINACAO_INICIAL: Paginacao<'dataHora'> = {
  pagina: 0,
  tamanho: TAMANHO_PAGINA_MAXIMO,
  ordenarPor: 'dataHora',
  direcao: 'desc',
}

/**
 * Usuário, operação e resultado ficam à vista; o período (datas) abre em "Mais filtros" e vale ao tocar em
 * "Aplicar filtros". Tudo mora na URL: voltar do navegador e trocar de página mantêm a consulta.
 */
const FILTROS: DefinicaoFiltro[] = [
  {
    chave: 'usuarioLogin',
    rotulo: 'Usuário',
    tipo: 'texto',
    principal: true,
    placeholder: 'Login de quem fez (começo do login)',
  },
  {
    chave: 'operacao',
    rotulo: 'Operação',
    tipo: 'opcoes',
    opcoes: OPERACOES_AUDITORIA.map((valor) => ({
      valor,
      rotulo: ROTULO_OPERACAO_AUDITORIA[valor],
    })),
  },
  {
    chave: 'resultado',
    rotulo: 'Resultado',
    tipo: 'opcoes',
    opcoes: RESULTADOS_AUDITORIA.map((valor) => ({
      valor,
      rotulo: ROTULO_RESULTADO_AUDITORIA[valor],
    })),
  },
  { chave: 'desde', rotulo: 'De', tipo: 'data' },
  { chave: 'ate', rotulo: 'Até', tipo: 'data' },
]

function paraFiltros(valores: ValoresFiltro): FiltrosAuditoria {
  const filtros: FiltrosAuditoria = {
    usuarioLogin: textoDoFiltro(valores.usuarioLogin),
    operacao: opcaoDoFiltro(valores.operacao, OPERACOES_AUDITORIA),
    resultado: opcaoDoFiltro(valores.resultado, RESULTADOS_AUDITORIA),
    desde: textoDoFiltro(valores.desde),
    ate: textoDoFiltro(valores.ate),
  }
  return Object.fromEntries(
    Object.entries(filtros).filter(([, v]) => v !== undefined),
  ) as FiltrosAuditoria
}

/**
 * Histórico de operações: quem fez o quê, quando e com qual resultado. Somente leitura. A lista traz só o
 * resumo (uma linha por operação, mais recentes primeiro, paginada no banco); o que mudou é buscado só ao abrir
 * o detalhe de uma linha.
 */
export function PaginaAuditoria() {
  const { listar } = useCasosDeUso().auditoria
  const filtrosUrl = useFiltrosNaUrl(FILTROS)
  const filtros = useMemo(() => paraFiltros(filtrosUrl.valores), [filtrosUrl.valores])
  const { paginacao, irParaPagina, mudarTamanho } = usePaginacao(PAGINACAO_INICIAL, filtros)
  const consulta = useQuery({
    queryKey: ['auditoria', filtros, paginacao] as const,
    queryFn: () => listar.executar(filtros, paginacao),
    placeholderData: keepPreviousData,
  })
  const [aberto, setAberto] = useState<ResumoAuditoria>()
  const registros = consulta.data?.itens ?? SEM_REGISTROS
  const filtrando = Object.keys(filtros).length > 0

  const vazio: EstadoVazioProps = filtrando
    ? {
        motivo: 'filtro',
        titulo: 'Nenhuma operação com esses filtros.',
        descricao: 'Confira o login ou o período, ou tire algum filtro.',
        acao: { rotulo: 'Limpar filtros', aoClicar: filtrosUrl.limpar },
      }
    : {
        icone: ScrollText,
        titulo: 'Nenhuma operação registrada ainda.',
      }

  return (
    <>
      <CabecalhoLista titulo="Histórico de operações" />

      <SecaoConsulta titulo="Consultar histórico">
        <PainelFiltros
          buscando={consulta.isFetching}
          rotulo="Filtrar o histórico"
          definicoes={FILTROS}
          filtros={filtrosUrl}
        />
      </SecaoConsulta>

      <SecaoListagem
        titulo={filtrando ? 'Resultado da consulta' : 'Operações'}
        total={consulta.data?.totalItens}
        totalLimitado={consulta.data?.totalLimitado}
        acessorio={
          consulta.data?.totalLimitado && (
            <p className="text-sm text-suave">
              Mostrando as {formatarQuantidade(consulta.data.totalItens)} mais recentes. Filtre para
              ver as anteriores.
            </p>
          )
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
          <ListaOperacoes
            registros={registros}
            carregando={consulta.isFetching}
            vazio={vazio}
            aoAbrir={setAberto}
          />
        )}
      </SecaoListagem>

      {aberto && <FolhaDetalheAuditoria resumo={aberto} aoFechar={() => setAberto(undefined)} />}
    </>
  )
}

const GRADE_LISTA =
  'lg:grid lg:grid-cols-[10.5rem_minmax(0,1.6fr)_minmax(0,1fr)_7rem_9.5rem] lg:items-center lg:gap-5'

/**
 * Uma linha por operação, sem divisórias nem caixas: o espaço e o realce ao passar o mouse separam os registros.
 * No computador, colunas alinhadas (quando, operação e registro afetado, quem, resultado, detalhes); no celular, a
 * operação e o resultado em cima, quando e quem embaixo.
 */
function ListaOperacoes({
  registros,
  carregando,
  vazio,
  aoAbrir,
}: {
  registros: ResumoAuditoria[]
  carregando: boolean
  vazio: EstadoVazioProps
  aoAbrir: (registro: ResumoAuditoria) => void
}) {
  if (registros.length === 0) {
    if (carregando) return <EsqueletoLinhas />
    return <EstadoVazio {...vazio} embutido className="py-12" />
  }
  return (
    <div>
      <div
        aria-hidden
        className={cn(
          'hidden bg-chao px-5 py-2.5 text-xs font-medium tracking-wide text-suave',
          GRADE_LISTA,
        )}
      >
        <span>Data e hora</span>
        <span>Operação</span>
        <span>Usuário</span>
        <span>Resultado</span>
        <span />
      </div>
      <ol
        aria-label="Operações"
        aria-busy={carregando}
        className={cn('transition-opacity', carregando && 'opacity-55')}
      >
        {registros.map((registro) => (
          <li
            key={registro.id}
            // A linha toda abre o detalhe (o botão continua sendo o alvo do teclado e do leitor de tela).
            onClick={() => aoAbrir(registro)}
            className={cn(
              'group grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 border-b border-borda/50 px-4 py-2.5 transition-colors duration-150 last:border-b-0 hover:bg-gelo/80 lg:px-5',
              GRADE_LISTA,
            )}
          >
            <time
              dateTime={registro.dataHora.toISOString()}
              className="text-sm text-suave numeros max-lg:col-start-1 max-lg:row-start-2"
            >
              {formatarDataHora(registro.dataHora)}
              <span className="lg:hidden"> · {ouTraco(registro.usuarioLogin)}</span>
            </time>
            <p className="min-w-0 max-lg:col-start-1 max-lg:row-start-1">
              <span className="text-sm font-semibold break-words text-texto-forte">
                {ROTULO_OPERACAO_AUDITORIA[registro.operacao]}
              </span>
              <span className="block truncate text-xs text-suave max-lg:hidden">
                {rotuloEntidade(registro.entidade)}
              </span>
            </p>
            <span className="min-w-0 truncate text-sm text-texto max-lg:hidden">
              {ouTraco(registro.usuarioLogin)}
            </span>
            <span className="max-lg:col-start-2 max-lg:row-start-1 max-lg:justify-self-end">
              <SeloResultado resultado={registro.resultado} />
            </span>
            <span className="max-lg:col-start-2 max-lg:row-start-2 max-lg:justify-self-end lg:justify-self-end">
              <button
                type="button"
                onClick={(evento) => {
                  evento.stopPropagation()
                  aoAbrir(registro)
                }}
                aria-label={`${registro.alteracao ? 'Ver o que mudou' : 'Ver detalhes'}: ${ROTULO_OPERACAO_AUDITORIA[registro.operacao]}, ${formatarDataHora(registro.dataHora)}`}
                className={cn(
                  'inline-flex min-h-9 cursor-pointer items-center gap-0.5 rounded-md pr-1 pl-2 text-sm focus-visible:ring-2 focus-visible:ring-acao/40 focus-visible:outline-none',
                  registro.alteracao
                    ? 'font-semibold text-tinta'
                    : 'font-medium text-suave group-hover:text-tinta',
                )}
              >
                {registro.alteracao ? 'Ver o que mudou' : 'Detalhes'}
                <ChevronRight
                  className="size-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </button>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Enquanto a primeira página chega: linhas na altura e nas colunas da lista, não cartões. */
function EsqueletoLinhas() {
  return (
    <div role="status" aria-label="Carregando operações">
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className={cn(
            'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-b border-borda/50 px-4 py-3 last:border-b-0 lg:px-5',
            GRADE_LISTA,
          )}
        >
          <span className="h-3.5 w-28 animate-pulse rounded bg-gelo max-lg:row-start-2" />
          <span className="h-3.5 w-40 animate-pulse rounded bg-gelo max-lg:row-start-1" />
          <span className="h-3.5 w-20 animate-pulse rounded bg-gelo max-lg:hidden" />
          <span className="h-5 w-16 animate-pulse rounded-full bg-gelo max-lg:row-start-1" />
          <span className="h-3.5 w-16 animate-pulse justify-self-end rounded bg-gelo max-lg:hidden" />
        </div>
      ))}
    </div>
  )
}
