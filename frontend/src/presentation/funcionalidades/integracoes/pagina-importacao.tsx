import { useQueryClient } from '@tanstack/react-query'
import { Check, Download, FileSpreadsheet } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import {
  type Importacao,
  ROTULO_TIPO_IMPORTACAO,
  type SituacaoLinha,
  TIPOS_IMPORTACAO,
  type TipoImportacao,
} from '@/domain/entidades/integracoes'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { AtalhosLista } from '@/presentation/componentes/lista/atalhos-lista'
import { Paginador } from '@/presentation/componentes/tabela/paginador'
import { usePaginacao } from '@/presentation/componentes/tabela/use-paginacao'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Botao } from '@/presentation/componentes/ui/botao'
import { MarcaObrigatorio, Selecao } from '@/presentation/componentes/ui/campos'
import { Selo } from '@/presentation/componentes/ui/selo'
import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { baixarArquivo } from '@/presentation/lib/abrir-arquivo'
import { avisarErro, mensagemDoErro } from '@/presentation/lib/erros'
import { cn } from '@/presentation/lib/cn'
import { formatarDataHora, formatarQuantidade } from '@/presentation/lib/formatadores'

import {
  chavesIntegracoes,
  useEnviarPlanilha,
  useImportacao,
  useLinhasImportacao,
  useRecarregarDepoisDeImportar,
} from './consultas-integracoes'

const ETAPAS = ['Seleção do arquivo', 'Análise das colunas', 'Prévia e inconsistências', 'Confirmação', 'Resultado'] as const

const DESCRICAO_TIPO: Record<TipoImportacao, string> = {
  AGENTES: 'Nome, congregação e área de cada agente; CPF, telefone e e-mail se houver.',
  TALOES: 'Número e valor de face de cada talão; o agente, se já estiver com alguém.',
  PRESTACOES: 'Prestações de contas antigas: data, talão, agente, folhas vendidas e total.',
}

const SITUACAO_LINHA: Record<SituacaoLinha, { rotulo: string; tom: 'sucesso' | 'atencao' | 'perigo' | 'acao' }> = {
  VALIDA: { rotulo: 'Válida', tom: 'sucesso' },
  DUPLICADA: { rotulo: 'Duplicada', tom: 'atencao' },
  ERRO: { rotulo: 'Com erro', tom: 'perigo' },
  IMPORTADA: { rotulo: 'Importada', tom: 'acao' },
}

/** Importação em etapas. Sem id: escolher e enviar a planilha. Com id: retoma de onde parou. */
export function PaginaImportacao() {
  const { id } = useParams()
  const consulta = useImportacao(id)
  const [ajustando, setAjustando] = useState(false)
  const importacao = consulta.data

  let etapa = 0
  if (importacao) {
    if (importacao.situacao === 'ENVIADA' || ajustando) etapa = 1
    else if (importacao.situacao === 'VALIDADA') etapa = 2
    else etapa = 4
  }

  return (
    <>
      <CabecalhoPagina
        titulo={importacao ? `Importação · ${importacao.arquivoNome}` : 'Nova importação'}
        descricao={
          importacao
            ? `${ROTULO_TIPO_IMPORTACAO[importacao.tipo]} · enviada em ${formatarDataHora(importacao.criadoEm)}${importacao.enviadoPor ? ` por ${importacao.enviadoPor}` : ''}`
            : 'Nada é gravado antes da sua confirmação: primeiro o sistema confere cada linha.'
        }
      />
      <Etapas atual={etapa} />
      {id && consulta.isError ? (
        <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : id && !importacao ? (
        <div className="h-48 rounded-xl esqueleto" aria-busy />
      ) : !importacao ? (
        <EtapaSelecao />
      ) : etapa === 1 ? (
        <EtapaColunas importacao={importacao} aoTerminar={() => setAjustando(false)} />
      ) : etapa === 2 ? (
        <EtapaPrevia importacao={importacao} aoAjustar={() => setAjustando(true)} />
      ) : (
        <EtapaResultado importacao={importacao} />
      )}
    </>
  )
}

function Etapas({ atual }: { atual: number }) {
  return (
    <ol aria-label="Etapas da importação" className="mb-5 flex [scrollbar-width:none] gap-1 overflow-x-auto">
      {ETAPAS.map((rotulo, i) => {
        // Prévia e confirmação acontecem na mesma tela: as duas ficam marcadas juntas.
        const ativa = i === atual || (atual === 2 && i === 3)
        const feita = i < atual
        return (
          <li
            key={rotulo}
            aria-current={ativa ? 'step' : undefined}
            className={cn(
              'flex min-w-36 flex-1 flex-col gap-1.5 border-t-2 pt-2 text-rotulo',
              ativa ? 'border-tinta font-semibold text-tinta' : feita ? 'border-tinta/40 text-texto' : 'border-borda text-aco',
            )}
          >
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="numeros">{i + 1}.</span> {rotulo}
              {feita && <Check className="size-3.5" aria-label="concluída" />}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Painel({ titulo, descricao, children, rodape }: { titulo: string; descricao?: string; children: React.ReactNode; rodape?: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-borda bg-superficie">
      <header className="border-b border-borda px-4 py-3.5">
        <h2 className="font-titulo text-base font-semibold text-texto-forte">{titulo}</h2>
        {descricao && <p className="text-sm text-suave">{descricao}</p>}
      </header>
      <div className="p-4">{children}</div>
      {rodape && <footer className="flex flex-wrap justify-end gap-2 border-t border-borda bg-gelo/50 px-4 py-3">{rodape}</footer>}
    </section>
  )
}

function EtapaSelecao() {
  const [tipo, setTipo] = useState<TipoImportacao>('AGENTES')
  const [arquivo, setArquivo] = useState<File>()
  const [erro, setErro] = useState<string>()
  const envio = useEnviarPlanilha()
  const { importacoes } = useCasosDeUso().integracoes
  const navegar = useNavigate()
  const cliente = useQueryClient()

  function enviar(evento: React.FormEvent) {
    evento.preventDefault()
    setErro(undefined)
    if (!arquivo) {
      setErro('Escolha a planilha (.xlsx).')
      return
    }
    envio.mutate(
      { tipo, arquivo },
      {
        onSuccess: (nova) => {
          cliente.setQueryData([...chavesIntegracoes.importacoes, nova.id], nova)
          navegar(`/importacoes/${nova.id}`, { replace: true })
        },
        onError: (e) => setErro(mensagemDoErro(e)),
      },
    )
  }

  return (
    <form onSubmit={enviar} noValidate>
      <Painel
        titulo="O que você vai importar?"
        descricao="Use o modelo: a primeira linha traz os nomes das colunas e a aba Instruções explica cada uma."
        rodape={
          <Botao type="submit" disabled={envio.isPending} aria-busy={envio.isPending}>
            <FileSpreadsheet aria-hidden /> {envio.isPending ? 'Enviando…' : 'Enviar e analisar'}
          </Botao>
        }
      >
        <fieldset>
          <legend className="sr-only">Tipo de importação</legend>
          <div className="divide-y divide-borda rounded-md border border-borda">
            {TIPOS_IMPORTACAO.map((t) => (
              <div key={t} className={cn('flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center', tipo === t && 'bg-acao-suave/60')}>
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                  <input
                    type="radio"
                    name="tipo-importacao"
                    value={t}
                    checked={tipo === t}
                    onChange={() => setTipo(t)}
                    className="mt-1 size-4 accent-[var(--tinta)]"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-texto-forte">{ROTULO_TIPO_IMPORTACAO[t]}</span>
                    <span className="block text-rotulo text-suave">{DESCRICAO_TIPO[t]}</span>
                  </span>
                </label>
                <Botao
                  variante="fantasma"
                  tamanho="pequeno"
                  onClick={() => void baixarArquivo(() => importacoes.modelo(t)).catch(avisarErro)}
                  aria-label={`Baixar modelo de ${ROTULO_TIPO_IMPORTACAO[t].toLowerCase()}`}
                >
                  <Download aria-hidden /> Modelo
                </Botao>
              </div>
            ))}
          </div>
        </fieldset>
        <div className="mt-4 flex flex-col gap-1.5">
          <label htmlFor="arquivo-planilha" className="text-sm font-medium text-texto-forte">
            Planilha (.xlsx)
          </label>
          <input
            id="arquivo-planilha"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => setArquivo(e.target.files?.[0])}
            className="block w-full rounded-md border border-borda-campo/70 bg-superficie text-sm text-texto file:mr-3 file:h-9 file:cursor-pointer file:border-0 file:border-r file:border-borda file:bg-gelo file:px-3 file:text-sm file:font-semibold file:text-texto-forte"
          />
          <p className="text-rotulo text-suave">Até 5 MB e 5.000 linhas. Só a primeira aba é lida.</p>
        </div>
        {erro && (
          <p role="alert" className="mt-3 rounded-md bg-perigo-fundo px-3 py-2.5 text-sm text-perigo">
            {erro}
          </p>
        )}
      </Painel>
    </form>
  )
}

function EtapaColunas({ importacao, aoTerminar }: { importacao: Importacao; aoTerminar: () => void }) {
  const [mapeamento, setMapeamento] = useState<Record<string, string>>(importacao.mapeamento)
  const [erro, setErro] = useState<string>()
  const [analisando, setAnalisando] = useState(false)
  const { importacoes } = useCasosDeUso().integracoes
  const cliente = useQueryClient()
  const faltando = importacao.campos.filter((c) => c.obrigatorio && !mapeamento[c.chave])

  async function analisar() {
    setErro(undefined)
    if (faltando.length > 0) {
      setErro(`Escolha a coluna de: ${faltando.map((c) => c.rotulo).join(', ')}.`)
      return
    }
    setAnalisando(true)
    try {
      const validada = await importacoes.previa(importacao.id, mapeamento)
      cliente.setQueryData([...chavesIntegracoes.importacoes, importacao.id], validada)
      void cliente.invalidateQueries({ queryKey: [...chavesIntegracoes.importacoes, importacao.id, 'linhas'] })
      aoTerminar()
    } catch (e) {
      setErro(mensagemDoErro(e))
    } finally {
      setAnalisando(false)
    }
  }

  return (
    <Painel
      titulo="Qual coluna da planilha corresponde a cada campo?"
      descricao={`${formatarQuantidade(importacao.linhasTotal)} linhas encontradas. As colunas com nome parecido já vêm escolhidas; confira.`}
      rodape={
        <>
          <BotaoDescartar importacao={importacao} />
          <Botao onClick={() => void analisar()} disabled={analisando} aria-busy={analisando}>
            {analisando ? 'Conferindo linhas…' : 'Ver prévia'}
          </Botao>
        </>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Colunas da planilha</caption>
          <thead className="text-xs font-semibold tracking-wide text-suave uppercase">
            <tr className="border-b border-borda">
              <th scope="col" className="py-2 pr-4">Campo do sistema</th>
              <th scope="col" className="py-2 pr-4">Coluna da planilha</th>
              <th scope="col" className="py-2 max-md:hidden">Exemplo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {importacao.campos.map((campo) => (
              <tr key={campo.chave}>
                <th scope="row" className="py-2 pr-4 align-middle font-medium whitespace-nowrap text-texto-forte">
                  <label htmlFor={`coluna-${campo.chave}`}>{campo.rotulo}</label>
                  {campo.obrigatorio && <MarcaObrigatorio />}
                </th>
                <td className="py-2 pr-4">
                  <Selecao
                    id={`coluna-${campo.chave}`}
                    aria-required={campo.obrigatorio || undefined}
                    aria-invalid={Boolean(erro) && campo.obrigatorio && !mapeamento[campo.chave]}
                    value={mapeamento[campo.chave] ?? ''}
                    onChange={(e) => setMapeamento({ ...mapeamento, [campo.chave]: e.target.value })}
                    className="min-w-52"
                  >
                    <option value="">{campo.obrigatorio ? 'Escolha a coluna' : 'Não importar'}</option>
                    {importacao.colunas.map((coluna) => (
                      <option key={coluna} value={coluna}>
                        {coluna}
                      </option>
                    ))}
                  </Selecao>
                </td>
                <td className="py-2 text-suave max-md:hidden">{campo.exemplo || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {erro && (
        <p role="alert" className="mt-3 rounded-md bg-perigo-fundo px-3 py-2.5 text-sm text-perigo">
          {erro}
        </p>
      )}
    </Painel>
  )
}

function BotaoDescartar({ importacao }: { importacao: Importacao }) {
  const { importacoes } = useCasosDeUso().integracoes
  const cliente = useQueryClient()
  const [descartando, setDescartando] = useState(false)
  async function descartar() {
    setDescartando(true)
    try {
      const resultado = await importacoes.descartar(importacao.id)
      cliente.setQueryData([...chavesIntegracoes.importacoes, importacao.id], resultado)
      void cliente.invalidateQueries({ queryKey: [...chavesIntegracoes.importacoes, 'lista'] })
      toast.success('Importação descartada. Nada foi gravado.')
    } catch (e) {
      avisarErro(e)
    } finally {
      setDescartando(false)
    }
  }
  return (
    <Botao variante="fantasma" onClick={() => void descartar()} disabled={descartando} className="mr-auto">
      Descartar
    </Botao>
  )
}

const FILTROS_LINHA = [
  { valor: '', rotulo: 'Todas' },
  { valor: 'VALIDA', rotulo: 'Válidas' },
  { valor: 'DUPLICADA', rotulo: 'Duplicadas' },
  { valor: 'ERRO', rotulo: 'Com erro' },
] as const

function Resumo({ importacao }: { importacao: Importacao }) {
  const itens = [
    ['Linhas na planilha', importacao.linhasTotal, 'text-texto-forte'],
    ['Válidas', importacao.linhasValidas, 'text-sucesso'],
    ['Duplicadas', importacao.linhasDuplicadas, 'text-atencao'],
    ['Com erro', importacao.linhasErro, 'text-perigo'],
  ] as const
  return (
    <dl className="mb-4 grid grid-cols-2 overflow-hidden rounded-md border border-borda sm:grid-cols-4 [&>div]:border-borda max-sm:[&>div:nth-child(n+3)]:border-t sm:[&>div+div]:border-l max-sm:[&>div:nth-child(even)]:border-l">
      {itens.map(([rotulo, valor, cor]) => (
        <div key={rotulo} className="px-3.5 py-2.5">
          <dt className="text-xs text-suave">{rotulo}</dt>
          <dd className={cn('text-xl font-semibold numeros', cor)}>{formatarQuantidade(valor)}</dd>
        </div>
      ))}
    </dl>
  )
}

function TabelaLinhas({ importacao }: { importacao: Importacao }) {
  const [situacao, setSituacao] = useState<'' | SituacaoLinha>('')
  const { paginacao, irParaPagina, mudarTamanho } = usePaginacao({ pagina: 0, tamanho: 10 }, situacao)
  const consulta = useLinhasImportacao(importacao.id, situacao || undefined, paginacao)
  const campos = importacao.campos.filter((c) => importacao.mapeamento[c.chave])
  return (
    <>
      <AtalhosLista
        rotulo="Mostrar linhas"
        atalhos={FILTROS_LINHA}
        valor={situacao}
        aoEscolher={(v) => setSituacao(v as typeof situacao)}
        className="mb-3"
      />
      {consulta.isError ? (
        <AvisoErro erro={consulta.error} aoTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : !consulta.data ? (
        <div className="h-32 rounded-md esqueleto" aria-busy />
      ) : (
        <>
          <div className={cn('overflow-x-auto rounded-md border border-borda', consulta.isFetching && 'opacity-60')}>
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Linhas da planilha</caption>
              <thead className="bg-gelo text-xs font-semibold tracking-wide text-suave uppercase">
                <tr>
                  <th scope="col" className="px-3 py-2 text-right">Linha</th>
                  {campos.map((c) => (
                    <th key={c.chave} scope="col" className="px-3 py-2 whitespace-nowrap">
                      {c.rotulo}
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2">Situação</th>
                  <th scope="col" className="px-3 py-2">Observações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borda">
                {consulta.data.itens.length === 0 ? (
                  <tr>
                    <td colSpan={campos.length + 3} className="px-3 py-6 text-center text-suave">
                      Nenhuma linha nessa situação.
                    </td>
                  </tr>
                ) : (
                  consulta.data.itens.map((linha) => (
                    <tr key={linha.numeroLinha} className="align-top">
                      <td className="px-3 py-2 text-right text-suave numeros">{linha.numeroLinha}</td>
                      {campos.map((c) => (
                        <td key={c.chave} className="max-w-56 truncate px-3 py-2 text-texto" title={linha.dados[c.chave]}>
                          {linha.dados[c.chave] || <span className="text-aco">—</span>}
                        </td>
                      ))}
                      <td className="px-3 py-2">
                        <Selo tom={SITUACAO_LINHA[linha.situacao].tom}>{SITUACAO_LINHA[linha.situacao].rotulo}</Selo>
                      </td>
                      <td className="min-w-56 px-3 py-2">
                        {linha.mensagens.length > 0 ? (
                          <ul className="flex flex-col gap-0.5 text-rotulo text-texto">
                            {linha.mensagens.map((m) => (
                              <li key={m}>{m}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-aco">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <Paginador pagina={consulta.data} aoMudarPagina={irParaPagina} aoMudarTamanho={mudarTamanho} />
          </div>
        </>
      )}
    </>
  )
}

function EtapaPrevia({ importacao, aoAjustar }: { importacao: Importacao; aoAjustar: () => void }) {
  const { importacoes } = useCasosDeUso().integracoes
  const cliente = useQueryClient()
  const recarregar = useRecarregarDepoisDeImportar()
  const [repetir, setRepetir] = useState(false)
  const [importando, setImportando] = useState(false)
  const [erro, setErro] = useState<string>()
  const validas = importacao.linhasValidas

  async function confirmar() {
    setErro(undefined)
    setImportando(true)
    try {
      const concluida = await importacoes.confirmar(importacao.id, importacao.jaImportado && repetir)
      cliente.setQueryData([...chavesIntegracoes.importacoes, importacao.id], concluida)
      recarregar()
    } catch (e) {
      setErro(mensagemDoErro(e))
    } finally {
      setImportando(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Painel
        titulo="Prévia: o que a conferência encontrou"
        descricao="Só as linhas válidas entram. Duplicadas e com erro ficam de fora; corrija a planilha e envie de novo se precisar."
      >
        <Resumo importacao={importacao} />
        <TabelaLinhas importacao={importacao} />
      </Painel>
      <Painel
        titulo="Confirmação"
        rodape={
          <>
            <BotaoDescartar importacao={importacao} />
            <Botao variante="contorno" onClick={aoAjustar}>
              Ajustar colunas
            </Botao>
            <Botao
              onClick={() => void confirmar()}
              disabled={validas === 0 || importando || (importacao.jaImportado && !repetir)}
              aria-busy={importando}
            >
              {importando ? 'Importando…' : `Importar ${formatarQuantidade(validas)} ${validas === 1 ? 'linha' : 'linhas'}`}
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto">
          {validas === 0
            ? 'Nenhuma linha válida: não há o que importar. Corrija a planilha e envie de novo.'
            : `Ao confirmar, ${formatarQuantidade(validas)} ${validas === 1 ? 'registro será gravado' : 'registros serão gravados'} e a operação fica no histórico de operações.`}
        </p>
        {importacao.jaImportado && (
          <div className="mt-3 rounded-md border border-atencao/30 bg-atencao-fundo px-3.5 py-3 text-sm text-atencao">
            <p className="font-semibold">Esta mesma planilha já foi importada antes.</p>
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-texto-forte">
              <input
                type="checkbox"
                checked={repetir}
                onChange={(e) => setRepetir(e.target.checked)}
                className="size-4 accent-[var(--tinta)]"
              />
              Importar mesmo assim
            </label>
          </div>
        )}
        {erro && (
          <p role="alert" className="mt-3 rounded-md bg-perigo-fundo px-3 py-2.5 text-sm text-perigo">
            {erro}
          </p>
        )}
      </Painel>
    </div>
  )
}

const DESTINO: Record<TipoImportacao, { caminho: string; rotulo: string }> = {
  AGENTES: { caminho: '/agentes', rotulo: 'Ver agentes' },
  TALOES: { caminho: '/taloes', rotulo: 'Ver talões' },
  PRESTACOES: { caminho: '/contribuicoes', rotulo: 'Ver contribuições' },
}

function EtapaResultado({ importacao }: { importacao: Importacao }) {
  const concluida = importacao.situacao === 'CONCLUIDA'
  const fora = importacao.linhasDuplicadas + importacao.linhasErro
  return (
    <Painel
      titulo={concluida ? 'Importação concluída' : 'Importação descartada'}
      descricao={
        concluida && importacao.concluidoEm ? `Concluída em ${formatarDataHora(importacao.concluidoEm)}.` : undefined
      }
      rodape={
        <>
          <Botao variante="contorno" comoFilho>
            <Link to="/importacoes">Voltar às importações</Link>
          </Botao>
          {concluida && (
            <Botao comoFilho>
              <Link to={DESTINO[importacao.tipo].caminho}>{DESTINO[importacao.tipo].rotulo}</Link>
            </Botao>
          )}
        </>
      }
    >
      {concluida ? (
        <>
          <p role="status" className="text-sm text-texto">
            <strong className="text-texto-forte numeros">
              {formatarQuantidade(importacao.linhasImportadas)}{' '}
              {importacao.linhasImportadas === 1 ? 'linha importada' : 'linhas importadas'}
            </strong>
            {fora > 0 && <> · {formatarQuantidade(fora)} ficaram de fora (duplicadas ou com erro)</>}.
          </p>
          <div className="mt-4">
            <TabelaLinhas importacao={importacao} />
          </div>
        </>
      ) : (
        <p className="text-sm text-texto">Nada desta planilha foi gravado.</p>
      )}
    </Painel>
  )
}
