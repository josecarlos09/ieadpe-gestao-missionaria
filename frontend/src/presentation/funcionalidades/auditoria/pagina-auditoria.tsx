import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronDown, ScrollText } from 'lucide-react'
import { useMemo, useState } from 'react'

import type { FiltrosAuditoria } from '@/application/portas/repositorio-auditoria'
import type { RegistroAuditoria } from '@/domain/entidades/auditoria'
import { OPERACOES_AUDITORIA } from '@/domain/entidades/enumeracoes'
import { type Paginacao, TAMANHO_PAGINA_MAXIMO } from '@/domain/paginacao'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { PainelFiltros } from '@/presentation/componentes/filtros/painel-filtros'
import { ROTULO_OPERACAO_AUDITORIA } from '@/presentation/componentes/rotulos-status'
import { SeloResultado } from '@/presentation/componentes/selos-status'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { EsqueletoCartoes } from '@/presentation/componentes/ui/esqueleto'
import { EstadoVazio } from '@/presentation/componentes/ui/estado-vazio'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { cn } from '@/presentation/lib/cn'
import {
  type DefinicaoFiltro,
  opcaoDoFiltro,
  textoDoFiltro,
  useFiltrosNaUrl,
  type ValoresFiltro,
} from '@/presentation/lib/filtros-url'
import { formatarDataHora, ouTraco } from '@/presentation/lib/formatadores'

const PAGINACAO_INICIAL: Paginacao<'dataHora'> = {
  pagina: 0,
  tamanho: TAMANHO_PAGINA_MAXIMO,
  ordenarPor: 'dataHora',
  direcao: 'desc',
}

const FILTROS: DefinicaoFiltro[] = [
  {
    chave: 'usuarioLogin',
    rotulo: 'Usuário',
    tipo: 'texto',
    principal: true,
    placeholder: 'Quem fez (login)',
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
  { chave: 'desde', rotulo: 'De', tipo: 'data' },
  { chave: 'ate', rotulo: 'Até', tipo: 'data' },
]

function paraFiltros(valores: ValoresFiltro): FiltrosAuditoria {
  const filtros: FiltrosAuditoria = {
    usuarioLogin: textoDoFiltro(valores.usuarioLogin),
    operacao: opcaoDoFiltro(valores.operacao, OPERACOES_AUDITORIA),
    desde: textoDoFiltro(valores.desde),
    ate: textoDoFiltro(valores.ate),
  }
  return Object.fromEntries(
    Object.entries(filtros).filter(([, v]) => v !== undefined),
  ) as FiltrosAuditoria
}

/** Trilha de auditoria: quem fez o quê, quando e com qual resultado. Somente leitura. */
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
  const registros = consulta.data?.itens ?? []
  const filtrando = Object.keys(filtros).length > 0

  return (
    <>
      <CabecalhoPagina
        titulo="Histórico de operações"
        descricao="Tudo o que foi feito no sistema, por quem e quando. Os registros não podem ser alterados."
      />
      <PainelFiltros rotulo="Filtrar o histórico" definicoes={FILTROS} filtros={filtrosUrl} />

      {consulta.isError ? (
        <AvisoErro
          erro={consulta.error}
          aoTentarDeNovo={() => void consulta.refetch()}
          tentando={consulta.isFetching}
        />
      ) : registros.length === 0 ? (
        consulta.isFetching ? (
          <EsqueletoCartoes />
        ) : (
          <EstadoVazio
            icone={ScrollText}
            motivo={filtrando ? 'filtro' : undefined}
            titulo={
              filtrando
                ? 'Nenhuma operação com esses filtros.'
                : 'Nenhuma operação registrada ainda.'
            }
            acao={
              filtrando ? { rotulo: 'Limpar os filtros', aoClicar: filtrosUrl.limpar } : undefined
            }
          />
        )
      ) : (
        <>
          <ol
            className={cn(
              // Um registro por linha, num painel só: é um livro de registros, não uma pilha de cartões.
              'divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-superficie shadow-cartao transition-opacity',
              consulta.isFetching && 'opacity-55',
            )}
            aria-busy={consulta.isFetching}
          >
            {registros.map((registro) => (
              <ItemAuditoria key={registro.id} registro={registro} />
            ))}
          </ol>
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

function ItemAuditoria({ registro }: { registro: RegistroAuditoria }) {
  const [aberto, setAberto] = useState(false)
  const temEstado = Boolean(registro.antes ?? registro.depois)
  const idDetalhe = `auditoria-${registro.id}`
  return (
    <li className="px-5 py-3.5 transition-colors hover:bg-gelo/50">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-texto-forte">
            {ROTULO_OPERACAO_AUDITORIA[registro.operacao]}
          </p>
          <p className="mt-0.5 text-sm text-suave">
            <time dateTime={registro.dataHora.toISOString()} className="numeros">
              {formatarDataHora(registro.dataHora)}
            </time>
            {' · '}
            <span>{ouTraco(registro.usuarioLogin)}</span>
            {registro.ip && <span className="max-sm:hidden"> · IP {registro.ip}</span>}
          </p>
        </div>
        <SeloResultado resultado={registro.resultado} />
      </div>
      {temEstado && (
        <>
          <button
            type="button"
            aria-expanded={aberto}
            aria-controls={idDetalhe}
            onClick={() => setAberto((a) => !a)}
            className="mt-2.5 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-1 text-sm font-semibold text-tinta hover:underline"
          >
            <ChevronDown
              className={cn('size-4 transition-transform', aberto && 'rotate-180')}
              aria-hidden
            />
            Ver o que mudou
          </button>
          {aberto && (
            <TabelaMudancas id={idDetalhe} antes={registro.antes} depois={registro.depois} />
          )}
        </>
      )}
    </li>
  )
}

function valorLegivel(valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '—'
  return typeof valor === 'object' ? JSON.stringify(valor) : String(valor)
}

function TabelaMudancas({
  id,
  antes = {},
  depois = {},
}: {
  id: string
  antes?: Record<string, unknown>
  depois?: Record<string, unknown>
}) {
  const campos = [...new Set([...Object.keys(antes), ...Object.keys(depois)])]
  return (
    <div id={id} className="mt-2 overflow-x-auto rounded-lg border border-borda">
      <table className="w-full text-left text-sm">
        <thead className="bg-gelo text-suave">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Campo
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Antes
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Depois
            </th>
          </tr>
        </thead>
        <tbody>
          {campos.map((campo) => {
            const mudou = valorLegivel(antes[campo]) !== valorLegivel(depois[campo])
            return (
              <tr key={campo} className={cn('border-t border-borda', mudou && 'bg-acao-suave/60')}>
                <th scope="row" className="px-3 py-2 font-medium text-texto-forte">
                  {campo}
                </th>
                <td className="px-3 py-2 break-all">{valorLegivel(antes[campo])}</td>
                <td className="px-3 py-2 break-all">{valorLegivel(depois[campo])}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
