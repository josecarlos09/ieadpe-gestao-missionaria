import { useQuery } from '@tanstack/react-query'
import { ChevronDown, FileSearch, FileSpreadsheet, FileText } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'

import type { DetalheAuditoria, ResumoAuditoria } from '@/domain/entidades/auditoria'
import { TIPOS_RELATORIO, type TipoRelatorio } from '@/domain/entidades/financeiro'
import { INSTITUICAO, MarcaMissoes, NOME_MARCA } from '@/presentation/componentes/layout/marca'
import { ROTULO_OPERACAO_AUDITORIA } from '@/presentation/componentes/rotulos-status'
import { SeloResultado } from '@/presentation/componentes/selos-status'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Folha } from '@/presentation/componentes/ui/folha'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { cn } from '@/presentation/lib/cn'
import {
  formatarDataHora,
  formatarMoeda,
  formatarQuantidade,
  ouTraco,
} from '@/presentation/lib/formatadores'

import { DEFINICOES_RELATORIOS } from '../relatorios/definicoes-relatorios'

import { nomeDoRegistro, rotuloCampo, rotuloEntidade, valorLegivel } from './rotulos-auditoria'

/**
 * O detalhe de uma operação, num painel por cima da lista. Os dados vêm da API só quando o painel abre e ficam
 * guardados enquanto a tela está aberta: um registro do histórico nunca muda.
 *
 * Só o que a secretaria precisa para entender o que aconteceu: qual registro (pelo nome), quem, quando, com que
 * resultado e o que mudou. Códigos internos não aparecem.
 */
export function FolhaDetalheAuditoria({
  resumo,
  aoFechar,
}: {
  resumo: ResumoAuditoria
  aoFechar: () => void
}) {
  const { detalhar } = useCasosDeUso().auditoria
  const consulta = useQuery({
    queryKey: ['auditoria', 'detalhe', resumo.id] as const,
    queryFn: () => detalhar.executar(resumo.id),
    staleTime: Infinity,
  })
  const detalhe = consulta.data
  const relatorio =
    resumo.operacao === 'RELATORIO_GERADO' ? lerRelatorio(detalhe?.depois) : undefined
  const nome = relatorio?.titulo ?? nomeDoRegistro(detalhe?.depois ?? detalhe?.antes)

  return (
    <Folha
      aberta
      aoFechar={aoFechar}
      titulo={ROTULO_OPERACAO_AUDITORIA[resumo.operacao]}
      className="lg:max-w-xl"
    >
      {/* O corpo da folha tem px-3; com px-2 aqui o conteúdo alinha com o título (px-5). */}
      <div className="grid gap-6 px-2 pt-3 pb-2">
        {/* Identificação institucional, discreta: o registro é da Secretaria de Missões da IEADPE. */}
        <div className="flex items-center gap-3 border-b border-borda pb-3">
          <MarcaMissoes tamanho="pequena" decorativa className="h-10" />
          <p className="text-xs leading-tight text-suave">
            <span className="block font-semibold text-tinta">{NOME_MARCA}</span>
            {INSTITUICAO} · Histórico de operações
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold tracking-wider text-acao uppercase">
            {rotuloEntidade(resumo.entidade)}
          </p>
          {detalhe || consulta.isError ? (
            <p className="mt-1 font-titulo text-xl leading-snug font-semibold break-words text-texto-forte">
              {nome ?? rotuloEntidade(resumo.entidade)}
            </p>
          ) : (
            <span className="mt-1.5 block h-6 w-56 animate-pulse rounded bg-gelo" />
          )}

          <dl className="mt-4 grid grid-cols-1 gap-3 border-y border-borda py-3 text-sm sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_auto] sm:gap-0 sm:divide-x sm:divide-borda">
            <Meta rotulo="Feito por">
              <span className="font-semibold">{ouTraco(resumo.usuarioLogin)}</span>
            </Meta>
            <Meta rotulo="Data e hora">
              <time dateTime={resumo.dataHora.toISOString()} className="numeros">
                {formatarDataHora(resumo.dataHora)}
              </time>
            </Meta>
            <Meta rotulo="Resultado">
              <SeloResultado resultado={resumo.resultado} />
            </Meta>
          </dl>
        </div>

        {consulta.isError ? (
          <AvisoErro
            erro={consulta.error}
            aoTentarDeNovo={() => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        ) : relatorio ? (
          <DadosRelatorio relatorio={relatorio} />
        ) : detalhe ? (
          <Dados detalhe={detalhe} />
        ) : (
          <div role="status" aria-label="Carregando os detalhes" className="grid gap-2">
            <span className="h-4 w-32 animate-pulse rounded bg-gelo" />
            <span className="h-24 animate-pulse rounded-lg bg-gelo" />
          </div>
        )}
      </div>
    </Folha>
  )
}

function Meta({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0 sm:px-3 sm:first:pl-0 sm:last:pr-0">
      <dt className="text-xs text-suave">{rotulo}</dt>
      <dd className="mt-1 truncate text-texto-forte">{children}</dd>
    </div>
  )
}

/** O que a auditoria guarda de um relatório gerado: tipo, formato, filtros (em texto), linhas e valor total. */
interface RelatorioAuditado {
  tipo?: TipoRelatorio
  titulo: string
  formato?: 'pdf' | 'xlsx'
  parametros: { rotulo: string; valor: string }[]
  linhas?: number
  valor?: number
  /** Período em ISO, para gerar de novo. */
  desde?: string
  ate?: string
}

/** "Por área" → "por área"; "Geral de Caruaru" → "geral de Caruaru". */
function minusculaInicial(texto: string): string {
  return texto.charAt(0).toLowerCase() + texto.slice(1)
}

function lerRelatorio(estado: Record<string, unknown> | undefined): RelatorioAuditado | undefined {
  if (!estado) return undefined
  const tipo = (TIPOS_RELATORIO as readonly string[]).includes(String(estado.tipo))
    ? (estado.tipo as TipoRelatorio)
    : undefined
  const formato = estado.formato === 'pdf' || estado.formato === 'xlsx' ? estado.formato : undefined
  // "Período: 01/12/2026 a 11/12/2026 · Área: Agreste" → pares rótulo e valor.
  const parametros = String(estado.filtros ?? '')
    .split(' · ')
    .map((parte) => {
      const i = parte.indexOf(':')
      return i < 0
        ? { rotulo: 'Filtro', valor: parte.trim() }
        : { rotulo: parte.slice(0, i).trim(), valor: parte.slice(i + 1).trim() }
    })
    .filter((p) => p.valor)
  const periodo = parametros
    .find((p) => p.rotulo === 'Período')
    ?.valor.match(/(\d{2})\/(\d{2})\/(\d{4}) a (\d{2})\/(\d{2})\/(\d{4})/)
  const numero = (v: unknown) => (typeof v === 'number' ? v : v == null ? undefined : Number(v))
  return {
    tipo,
    titulo: tipo
      ? `Relatório ${minusculaInicial(DEFINICOES_RELATORIOS[tipo].titulo)}`
      : 'Relatório',
    formato,
    parametros,
    linhas: numero(estado.linhas),
    valor: numero(estado.valor),
    desde: periodo ? `${periodo[3]}-${periodo[2]}-${periodo[1]}` : undefined,
    ate: periodo ? `${periodo[6]}-${periodo[5]}-${periodo[4]}` : undefined,
  }
}

/**
 * Relatório gerado: qual relatório e em que formato, com que parâmetros, o que ele trazia e, como ação, gerar
 * de novo com o mesmo período.
 */
function DadosRelatorio({ relatorio }: { relatorio: RelatorioAuditado }) {
  const { tipo, formato, parametros, linhas, valor, desde, ate } = relatorio
  const IconeFormato = formato === 'xlsx' ? FileSpreadsheet : FileText
  const outrosFiltros = parametros.some((p) => p.rotulo !== 'Período')
  return (
    <div className="grid gap-6">
      <Secao titulo="Parâmetros usados">
        <dl className="grid gap-y-2 text-sm">
          <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3">
            <dt className="text-suave">Formato</dt>
            <dd className="flex items-center gap-1.5 font-medium text-texto-forte">
              <IconeFormato className="size-4 text-acao" aria-hidden />
              {formato === 'xlsx' ? 'Planilha Excel' : formato === 'pdf' ? 'PDF' : '—'}
            </dd>
          </div>
          {parametros.length === 0 ? (
            <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3">
              <dt className="text-suave">Filtros</dt>
              <dd className="text-texto-forte">—</dd>
            </div>
          ) : (
            parametros.map((p) => (
              <div key={p.rotulo} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3">
                <dt className="text-suave">{p.rotulo}</dt>
                <dd className="font-medium break-words text-texto-forte numeros">{p.valor}</dd>
              </div>
            ))
          )}
        </dl>
      </Secao>

      <Secao titulo="O que o relatório trazia">
        <dl className="grid grid-cols-2 divide-x divide-borda rounded-lg border border-borda">
          <div className="px-4 py-3">
            <dt className="text-xs text-suave">Linhas</dt>
            <dd className="text-destaque font-semibold text-texto-forte numeros">
              {linhas === undefined ? '—' : formatarQuantidade(linhas)}
            </dd>
          </div>
          <div className="px-4 py-3">
            <dt className="text-xs text-suave">Total arrecadado</dt>
            <dd className="text-destaque font-semibold text-tinta numeros">
              {valor === undefined || Number.isNaN(valor) ? '—' : formatarMoeda(valor)}
            </dd>
          </div>
        </dl>
      </Secao>

      {tipo && desde && ate && (
        <div className="flex flex-col gap-2 border-t border-borda pt-4">
          <Link
            to={`/relatorios?tipo=${tipo}&desde=${desde}&ate=${ate}`}
            viewTransition
            className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-md bg-acao px-4 text-sm font-semibold text-white transition-colors hover:bg-acao-forte lg:h-9"
          >
            <FileSearch className="size-4" aria-hidden /> Abrir este relatório
          </Link>
          <p className="text-xs text-suave">
            Abre o mesmo relatório e período com os números de hoje
            {outrosFiltros
              ? '; área, congregação, agente e talão precisam ser escolhidos de novo'
              : ''}
            .
          </p>
        </div>
      )}
    </div>
  )
}

/**
 * O título da seção diz o que a operação guardou e combina com o botão da lista: "O que mudou" só quando há
 * antes e depois; num cadastro (ou relatório, entrada) são os dados registrados; numa exclusão, o que existia.
 */
function Dados({ detalhe }: { detalhe: DetalheAuditoria }) {
  const [verIguais, setVerIguais] = useState(false)
  const { antes, depois, entidade } = detalhe
  const legivel = (valor: unknown, campo: string) => valorLegivel(valor, { campo, entidade })

  if (!antes && !depois) {
    return <p className="text-sm text-suave">Esta operação não guarda dados de registro.</p>
  }
  if (!antes || !depois) {
    const estado = (antes ?? depois) as Record<string, unknown>
    return (
      <Secao titulo={antes ? 'Dados antes da exclusão' : 'Dados registrados'}>
        <Tabela colunas={['Campo', 'Valor']}>
          {Object.keys(estado).map((campo) => (
            <Linha key={campo} rotulo={rotuloCampo(campo)}>
              <td className="py-2.5 pr-3 text-texto-forte">{legivel(estado[campo], campo)}</td>
            </Linha>
          ))}
        </Tabela>
      </Secao>
    )
  }

  const campos = [...new Set([...Object.keys(antes), ...Object.keys(depois)])]
  const linhas = campos.map((campo) => ({
    campo,
    anterior: legivel(antes[campo], campo),
    novo: legivel(depois[campo], campo),
  }))
  const mudaram = linhas.filter((l) => l.anterior !== l.novo)
  const iguais = linhas.filter((l) => l.anterior === l.novo)
  return (
    <Secao
      titulo="O que mudou"
      contagem={`${mudaram.length} ${mudaram.length === 1 ? 'campo' : 'campos'}`}
    >
      {mudaram.length === 0 ? (
        <p className="text-sm text-suave">Nenhum campo mudou de valor.</p>
      ) : (
        <Tabela colunas={['Campo', 'Antes', 'Depois']}>
          {mudaram.map(({ campo, anterior, novo }) => (
            <Linha key={campo} rotulo={rotuloCampo(campo)}>
              <td className="py-2.5 pr-3 text-suave">{anterior}</td>
              <td className="py-2.5 pr-3 font-semibold text-texto-forte">{novo}</td>
            </Linha>
          ))}
        </Tabela>
      )}
      {iguais.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            aria-expanded={verIguais}
            onClick={() => setVerIguais((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md py-1 text-sm font-medium text-tinta hover:underline"
          >
            <ChevronDown
              className={cn('size-4 transition-transform', verIguais && 'rotate-180')}
              aria-hidden
            />
            {verIguais
              ? 'Esconder os campos que não mudaram'
              : `Mostrar os ${iguais.length} campos que não mudaram`}
          </button>
          {verIguais && (
            <Tabela colunas={['Campo', 'Valor']} className="mt-2">
              {iguais.map(({ campo, novo }) => (
                <Linha key={campo} rotulo={rotuloCampo(campo)}>
                  <td className="py-2.5 pr-3 text-suave">{novo}</td>
                </Linha>
              ))}
            </Tabela>
          )}
        </div>
      )}
    </Secao>
  )
}

function Secao({
  titulo,
  contagem,
  children,
}: {
  titulo: string
  contagem?: string
  children: ReactNode
}) {
  return (
    <section aria-label={titulo}>
      <h3 className="mb-2 text-sm font-semibold text-texto-forte">
        {titulo}
        {contagem && <span className="ml-1.5 font-normal text-suave">({contagem})</span>}
      </h3>
      {children}
    </section>
  )
}

/** Tabela leve: cabeçalho discreto e só uma linha fina entre os campos, sem caixas nem bordas nas células. */
function Tabela({
  colunas,
  className,
  children,
}: {
  colunas: string[]
  className?: string
  children: ReactNode
}) {
  return (
    <table className={cn('w-full table-fixed border-collapse text-left text-sm', className)}>
      <colgroup>
        <col className={colunas.length === 3 ? 'w-[34%]' : 'w-[40%]'} />
      </colgroup>
      <thead>
        <tr className="border-b border-borda text-xs text-suave">
          {colunas.map((coluna) => (
            <th key={coluna} scope="col" className="pr-3 pb-1.5 font-medium">
              {coluna}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="[&>tr]:border-b [&>tr]:border-borda/50 [&>tr:last-child]:border-b-0">
        {children}
      </tbody>
    </table>
  )
}

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <tr className="align-top break-words">
      <th scope="row" className="py-2.5 pr-3 font-normal text-suave">
        {rotulo}
      </th>
      {children}
    </tr>
  )
}
