import { type FormEvent, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'

import type { Agente, Talao } from '@/domain/entidades/gestao'
import {
  CartaoResumo,
  LayoutFormulario,
  LinhaResumo,
  LinhasResumo,
  SecaoFormulario,
} from '@/presentation/componentes/layout-formulario'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoTexto, GrupoCampo } from '@/presentation/componentes/ui/campos'
import { Combobox } from '@/presentation/componentes/ui/combobox'
import { Dinheiro } from '@/presentation/componentes/ui/dinheiro'
import { useConfirmar } from '@/presentation/contexto/confirmacao'
import { lerDataDigitada, paraDataDigitada } from '@/presentation/lib/data-digitada'
import { formatarMoeda, formatarQuantidade } from '@/presentation/lib/formatadores'
import { useAtrasado } from '@/presentation/lib/use-atrasado'

import { useAgente, useListaAgentes, useTaloesComAgente } from '../gestao/consultas-gestao'
import { NumeroTalao } from '../taloes/pagina-taloes'
import { useRegistrarPrestacao } from './consultas-financeiro'

interface Linha {
  folhas: string
  acabou: boolean
}

const SEM_TALOES: Talao[] = []
const LIMITE_FOLHAS = 1000

function folhasDe(linha: Linha | undefined): number {
  const n = Number((linha?.folhas ?? '').trim())
  return Number.isInteger(n) && n > 0 ? n : 0
}

/**
 * Prestação de contas: escolhe o agente, aparecem os talões que estão com ele, informa as folhas vendidas de cada
 * um (e se o talão acabou) e confere o total antes de gravar. Vendido = recebido nesta data.
 */
export function PaginaRegistrarPrestacao() {
  const [parametros] = useSearchParams()
  const agenteDaUrl = useAgente(parametros.get('agenteId') ?? undefined)
  const [busca, setBusca] = useState('')
  const [escolhido, setEscolhido] = useState<Agente>()
  const agente = escolhido ?? agenteDaUrl.data
  const nome = useAtrasado(busca.trim())
  const agentes = useListaAgentes(
    { nome: nome || undefined, situacao: 'ATIVO' },
    { pagina: 0, tamanho: 20, ordenarPor: 'nome', direcao: 'asc' },
  )
  const taloes = useTaloesComAgente(agente?.id)
  const [data, setData] = useState(() => paraDataDigitada(new Date()))
  const [linhas, setLinhas] = useState<Record<string, Linha>>({})
  const [erro, setErro] = useState<string>()
  const registrar = useRegistrarPrestacao()
  const confirmar = useConfirmar()
  const navegar = useNavigate()

  const lista = agente ? (taloes.data ?? SEM_TALOES) : SEM_TALOES
  const resumo = useMemo(() => {
    let folhas = 0
    let valor = 0
    let comFolhas = 0
    let finalizados = 0
    for (const t of lista) {
      const n = folhasDe(linhas[t.id])
      folhas += n
      valor += n * t.valorFace
      if (n > 0) comFolhas++
      if (n > 0 && linhas[t.id]?.acabou) finalizados++
    }
    return { folhas, valor, comFolhas, finalizados }
  }, [lista, linhas])

  function mudar(id: string, parte: Partial<Linha>) {
    setLinhas((atual) => ({
      ...atual,
      [id]: { folhas: '', acabou: false, ...atual[id], ...parte },
    }))
    setErro(undefined)
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!agente) {
      setErro('Escolha o agente que está prestando contas.')
      return
    }
    const demais = lista.find((t) => folhasDe(linhas[t.id]) > LIMITE_FOLHAS)
    if (demais) {
      setErro(`No máximo ${LIMITE_FOLHAS} folhas por talão (talão nº ${demais.numero}).`)
      return
    }
    if (resumo.comFolhas === 0) {
      setErro('Informe as folhas vendidas de ao menos um talão.')
      return
    }
    const dia = lerDataDigitada(data)
    if (!dia) {
      setErro('Informe a data da prestação de contas.')
      return
    }
    const ok = await confirmar({
      titulo: `Confirmar o recebimento de ${formatarMoeda(resumo.valor)}?`,
      mensagem:
        `${formatarQuantidade(resumo.folhas)} folhas de ${resumo.comFolhas} ` +
        `${resumo.comFolhas === 1 ? 'talão' : 'talões'}, prestadas por ${agente.nome}.` +
        (resumo.finalizados > 0
          ? ` ${resumo.finalizados === 1 ? 'Um talão será finalizado' : `${resumo.finalizados} talões serão finalizados`}.`
          : ''),
      acao: 'Registrar prestação',
    })
    if (!ok) return
    registrar.mutate(
      {
        agenteId: agente.id,
        dataPrestacao: dia,
        itens: lista
          .filter((t) => folhasDe(linhas[t.id]) > 0)
          .map((t) => ({
            talaoId: t.id,
            quantidadeFolhas: folhasDe(linhas[t.id]),
            finalizaTalao: Boolean(linhas[t.id]?.acabou),
          })),
      },
      {
        onSuccess: () => {
          toast.success(`Prestação de ${agente.nome} registrada: ${formatarMoeda(resumo.valor)}.`)
          navegar('/contribuicoes')
        },
      },
    )
  }

  return (
    <>
      <form onSubmit={(e) => void enviar(e)} noValidate>
        <LayoutFormulario
          titulo="Registrar prestação de contas"
          descricao="O agente devolve as folhas vendidas e o dinheiro; cada talão em uma linha."
          erro={erro ?? (registrar.isError ? registrar.error : undefined)}
          resumo={
            <>
              <CartaoResumo titulo="Conferência">
                <LinhasResumo>
                  <LinhaResumo rotulo="Agente">{agente?.nome ?? '—'}</LinhaResumo>
                  <LinhaResumo rotulo="Folhas vendidas">
                    {formatarQuantidade(resumo.folhas)}
                  </LinhaResumo>
                  <LinhaResumo rotulo="Total a receber">
                    <Dinheiro valor={resumo.valor} className="text-inherit" />
                  </LinhaResumo>
                </LinhasResumo>
              </CartaoResumo>
            </>
          }
          acoes={
            <>
              <Botao type="submit" disabled={registrar.isPending} aria-busy={registrar.isPending}>
                {registrar.isPending ? 'Registrando…' : 'Registrar prestação'}
              </Botao>
              <Botao comoFilho variante="contorno">
                <Link to="/contribuicoes">Cancelar</Link>
              </Botao>
            </>
          }
        >
          <SecaoFormulario
            titulo="Agente e data"
            descricao="Quem prestou contas e quando. Só aparecem agentes ativos."
            className="sm:grid-cols-[minmax(0,1fr)_12rem]"
          >
            <Combobox<Agente>
              rotulo="Agente"
              obrigatorio
              valor={escolhido || !agente ? busca : agente.nome}
              aoDigitar={(texto) => {
                setBusca(texto)
                setEscolhido(undefined)
                setLinhas({})
              }}
              itens={agentes.data?.itens ?? []}
              chaveDoItem={(a) => a.id}
              mostrarItem={(a) => (
                <span className="flex flex-col">
                  <span className="font-medium">{a.nome}</span>
                  <span className="text-sm text-suave">
                    {a.congregacao.nome} · {a.quantidadeTaloesComAgente}{' '}
                    {a.quantidadeTaloesComAgente === 1 ? 'talão' : 'talões'} em mãos
                  </span>
                </span>
              )}
              aoEscolher={(a) => {
                setEscolhido(a)
                setBusca(a.nome)
                setLinhas({})
              }}
              carregando={agentes.isFetching}
              vazio="Nenhum agente ativo com esse nome."
            />
            <GrupoCampo rotulo="Data da prestação" obrigatorio>
              {(a11y) => (
                <CampoTexto
                  {...a11y}
                  type="date"
                  className="numeros"
                  max={paraDataDigitada(new Date())}
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                />
              )}
            </GrupoCampo>
          </SecaoFormulario>

          <SecaoFormulario
            titulo="Talões com o agente"
            descricao="Deixe em branco o talão de que nada voltou. Marque “acabou” quando o talão terminou: ele é finalizado."
            className="gap-y-0"
          >
            {!agente ? (
              <p className="text-corpo text-suave">
                Escolha o agente para ver os talões que estão com ele.
              </p>
            ) : taloes.isPending ? (
              <p className="text-corpo text-suave">Carregando talões…</p>
            ) : lista.length === 0 ? (
              <p className="text-corpo text-suave">{agente.nome} não tem talão em mãos agora.</p>
            ) : (
              <>
                <div
                  aria-hidden
                  className="hidden grid-cols-[1fr_7rem_auto_7rem] gap-x-4 border-b border-borda pb-2 text-xs font-semibold tracking-wide text-suave sm:grid"
                >
                  <span>Talão</span>
                  <span className="text-right">Folhas vendidas</span>
                  <span>Terminou?</span>
                  <span className="text-right">Valor</span>
                </div>
                <ul className="divide-y divide-borda" aria-label="Talões com o agente">
                  {lista.map((t) => {
                    const n = folhasDe(linhas[t.id])
                    return (
                      <li
                        key={t.id}
                        className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[1fr_7rem_auto_7rem]"
                      >
                        <span>
                          <NumeroTalao numero={t.numero} />
                          <span className="block text-sm text-suave">
                            {formatarMoeda(t.valorFace)} por folha
                          </span>
                        </span>
                        <GrupoCampo rotulo={`Folhas vendidas do talão ${t.numero}`} rotuloOculto>
                          {(a11y) => (
                            <CampoTexto
                              {...a11y}
                              inputMode="numeric"
                              placeholder="Folhas"
                              className="text-right numeros"
                              value={linhas[t.id]?.folhas ?? ''}
                              onChange={(e) =>
                                mudar(t.id, {
                                  folhas: e.target.value.replace(/\D/g, '').slice(0, 4),
                                })
                              }
                            />
                          )}
                        </GrupoCampo>
                        <label className="flex items-center gap-2 text-sm text-texto">
                          <input
                            type="checkbox"
                            className="size-4 accent-acao"
                            checked={n > 0 && Boolean(linhas[t.id]?.acabou)}
                            disabled={n === 0}
                            onChange={(e) => mudar(t.id, { acabou: e.target.checked })}
                            aria-label={`Talão ${t.numero} acabou`}
                          />
                          Acabou
                        </label>
                        <span className="text-right text-corpo font-semibold text-texto-forte numeros max-sm:col-span-2">
                          {n > 0 ? formatarMoeda(n * t.valorFace) : '—'}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
            {agente && lista.length > 0 && (
              <p
                className="mt-4 flex items-baseline justify-between border-t border-borda pt-4 text-corpo"
                aria-live="polite"
              >
                <span className="text-suave">
                  Total para conferência · {formatarQuantidade(resumo.folhas)} folhas
                </span>
                <Dinheiro valor={resumo.valor} tamanho="grande" />
              </p>
            )}
          </SecaoFormulario>
        </LayoutFormulario>
      </form>
    </>
  )
}
