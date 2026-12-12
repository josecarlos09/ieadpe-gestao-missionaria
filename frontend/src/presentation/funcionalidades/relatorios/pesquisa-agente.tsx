import { useQueryClient } from '@tanstack/react-query'
import { UserRound, X } from 'lucide-react'
import { useRef, useState } from 'react'

import type { Agente } from '@/domain/entidades/gestao'
import { Combobox } from '@/presentation/componentes/ui/combobox'
import { useAtrasado } from '@/presentation/lib/use-atrasado'

import { chavesGestao, useAgente, useSugestoesAgentes } from '../gestao/consultas-gestao'

const MINIMO = 2

/**
 * Filtro por agente com autocompletar, no mesmo jeito da pesquisa de área e congregação: o escolhido fica no
 * campo, com a altura de um campo e o nome numa linha (inteiro na dica), e um "x" para tirar. Inclui agentes
 * inativos: eles têm prestações antigas.
 */
export function PesquisaAgente({
  valorId,
  aoEscolher,
}: {
  valorId?: string
  aoEscolher: (id: string) => void
}) {
  const cliente = useQueryClient()
  const campo = useRef<HTMLInputElement>(null)
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState('')
  const termo = useAtrasado(texto.trim())
  const curto = termo.length < MINIMO
  const sugestoes = useSugestoesAgentes(termo)
  const escolhido = useAgente(valorId)
  const procurando = !curto && (texto.trim() !== termo || sugestoes.isFetching)
  const itens = !curto && texto.trim() === termo ? (sugestoes.data?.itens ?? []) : []
  const vazio = !texto.trim()
    ? undefined
    : texto.trim().length < MINIMO
      ? `Digite pelo menos ${MINIMO} letras para pesquisar.`
      : procurando
        ? undefined
        : 'Nenhum agente com esse nome.'

  function escolher(agente: Agente) {
    cliente.setQueryData([...chavesGestao.agentes, 'detalhe', agente.id], agente)
    setTexto('')
    setEditando(false)
    aoEscolher(agente.id)
  }

  if (valorId && !editando) {
    const nome = escolhido.data?.nome
    return (
      <div className="flex flex-col gap-1.5">
        <span aria-hidden className="text-sm font-medium text-texto-forte">
          Agente
        </span>
        <div
          className="flex h-11 items-stretch rounded-md border border-acao/50 bg-acao-suave lg:h-9"
          title={nome}
        >
          <button
            type="button"
            onClick={() => {
              setEditando(true)
              requestAnimationFrame(() => campo.current?.focus())
            }}
            aria-label={`Agente: ${nome ?? 'carregando'}. Trocar agente`}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-l-md py-1.5 pr-2 pl-3 text-left text-sm"
          >
            <UserRound className="size-4 shrink-0 text-acao" aria-hidden />
            <span className="min-w-0 truncate leading-snug font-semibold text-tinta">
              {escolhido.isError ? 'não encontrado' : (nome ?? 'carregando…')}
            </span>
          </button>
          <button
            type="button"
            aria-label="Remover filtro de agente"
            onClick={() => aoEscolher('')}
            className="grid w-9 shrink-0 cursor-pointer place-items-center rounded-r-md border-l border-acao/20 text-aco transition-colors hover:bg-white/60 hover:text-tinta focus-visible:ring-2 focus-visible:ring-acao/40 focus-visible:outline-none"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    )
  }

  return (
    <Combobox<Agente>
      ref={campo}
      rotulo="Agente"
      placeholder="Pesquisar agente"
      valor={texto}
      aoDigitar={setTexto}
      itens={itens}
      chaveDoItem={(a) => a.id}
      mostrarItem={(a) => (
        <span className="flex flex-col text-sm leading-snug">
          <span className="font-medium text-texto-forte">{a.nome}</span>
          <span className="text-suave">{a.congregacao.nome}</span>
        </span>
      )}
      aoEscolher={escolher}
      carregando={procurando}
      vazio={vazio}
      rotuloLista="Sugestões de agente"
      aoSair={() => {
        if (valorId) {
          setEditando(false)
          setTexto('')
        }
      }}
    />
  )
}
