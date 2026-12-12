import { useQueryClient } from '@tanstack/react-query'
import { Building2, MapPinned, X } from 'lucide-react'
import { useRef, useState } from 'react'

import type { CadastroApoio, TipoCadastroApoio } from '@/domain/entidades/gestao'
import { Combobox } from '@/presentation/componentes/ui/combobox'
import { cn } from '@/presentation/lib/cn'
import { useAtrasado } from '@/presentation/lib/use-atrasado'

import {
  chavesGestao,
  MINIMO_PESQUISA_APOIO,
  useCadastroApoio,
  useSugestoesApoio,
} from './consultas-gestao'

const TEXTOS_APOIO = {
  congregacoes: {
    rotulo: 'Congregação',
    placeholder: 'Pesquisar congregação',
    vazio: 'Nenhuma congregação com esse nome.',
    icone: Building2,
  },
  areas: {
    rotulo: 'Área',
    placeholder: 'Pesquisar área',
    vazio: 'Nenhuma área com esse nome.',
    icone: MapPinned,
  },
} as const

/**
 * Filtro do painel por área ou congregação, com autocompletar: nada é carregado ao abrir a página. A
 * consulta só sai depois de {@link MINIMO_PESQUISA_APOIO} letras e de uma pausa na digitação, e traz no máximo
 * algumas sugestões. Escolher uma sugestão aplica o filtro na hora (sem botão); o escolhido fica no campo,
 * com o nome inteiro, e um "x" o remove. Tocar no nome volta a pesquisar.
 */
export function PesquisaApoio({
  tipo,
  valorId,
  aoEscolher,
  rotuloVisivel = false,
  compacto = false,
  className,
}: {
  tipo: TipoCadastroApoio
  /** Id em vigor (da URL); vazio = sem filtro. */
  valorId?: string
  aoEscolher: (id: string) => void
  /** Rótulo visível acima do campo (painéis de filtro de lista); no painel do Início ele fica oculto. */
  rotuloVisivel?: boolean
  /**
   * Em formulários de filtro lado a lado (relatórios): o escolhido tem a altura de um campo e o nome numa linha
   * só (inteiro na dica), para os campos vizinhos não ficarem desalinhados.
   */
  compacto?: boolean
  className?: string
}) {
  const textos = TEXTOS_APOIO[tipo]
  const cliente = useQueryClient()
  const campo = useRef<HTMLInputElement>(null)
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState('')
  const termo = useAtrasado(texto.trim())
  const sugestoes = useSugestoesApoio(tipo, termo)
  const escolhido = useCadastroApoio(tipo, valorId)

  const curto = texto.trim().length < MINIMO_PESQUISA_APOIO
  // Ainda digitando (antes da pausa) ou esperando a API: "Procurando…".
  const procurando = !curto && (texto.trim() !== termo || sugestoes.isFetching)
  const itens = !curto && texto.trim() === termo ? (sugestoes.data?.itens ?? []) : []
  const vazio = !texto.trim()
    ? undefined
    : curto
      ? `Digite pelo menos ${MINIMO_PESQUISA_APOIO} letras para pesquisar.`
      : procurando
        ? undefined
        : sugestoes.isError
          ? 'Não foi possível pesquisar agora. Verifique a conexão e tente de novo.'
          : textos.vazio

  function escolher(item: CadastroApoio) {
    // O nome já está em mãos: o campo mostra o escolhido sem pedir à API de novo.
    cliente.setQueryData([...chavesGestao.apoio(tipo), 'detalhe', item.id], item)
    setTexto('')
    setEditando(false)
    aoEscolher(item.id)
  }

  function voltarAPesquisar() {
    setEditando(true)
    // Espera o campo aparecer no lugar do escolhido.
    requestAnimationFrame(() => campo.current?.focus())
  }

  if (valorId && !editando) {
    const Icone = textos.icone
    const nome = escolhido.data?.nome
    return (
      <div className={cn('flex flex-col gap-1.5', className)}>
        {rotuloVisivel && (
          <span aria-hidden className="text-sm font-medium text-texto-forte">
            {textos.rotulo}
          </span>
        )}
        <div
          className={cn(
            'flex items-stretch rounded-md border border-acao/50 bg-acao-suave',
            compacto ? 'h-11 lg:h-9' : 'min-h-11 lg:min-h-9',
          )}
          title={compacto ? nome : undefined}
        >
          <button
            type="button"
            onClick={voltarAPesquisar}
            aria-label={`${textos.rotulo}: ${nome ?? 'carregando'}. Trocar ${textos.rotulo.toLowerCase()}`}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-l-md py-1.5 pr-2 pl-3 text-left text-sm"
          >
            <Icone className="size-4 shrink-0 text-acao" aria-hidden />
            <span className={cn('min-w-0 leading-snug', compacto && 'truncate')}>
              {!rotuloVisivel && <span className="text-suave">{textos.rotulo}: </span>}
              {escolhido.isError ? (
                <span className="font-semibold text-texto-forte">não encontrada</span>
              ) : nome ? (
                <span className={cn('font-semibold text-tinta', !compacto && 'break-words')}>
                  {nome}
                </span>
              ) : (
                <span className="text-suave">carregando…</span>
              )}
            </span>
          </button>
          <button
            type="button"
            aria-label={`Remover filtro de ${textos.rotulo.toLowerCase()}`}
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
    <Combobox<CadastroApoio>
      ref={campo}
      rotulo={textos.rotulo}
      rotuloOculto={!rotuloVisivel}
      placeholder={textos.placeholder}
      valor={texto}
      aoDigitar={setTexto}
      itens={itens}
      chaveDoItem={(item) => item.id}
      mostrarItem={(item) => (
        <span className="text-sm leading-snug break-words text-texto-forte">
          {item.nome}
          {!item.ativo && <span className="ml-1.5 text-xs text-suave">(inativa)</span>}
        </span>
      )}
      aoEscolher={escolher}
      carregando={procurando}
      vazio={vazio}
      rotuloLista={`Sugestões de ${textos.rotulo.toLowerCase()}`}
      // Saiu sem escolher: com um filtro em vigor, o campo volta a mostrar o escolhido.
      aoSair={() => {
        if (valorId) {
          setEditando(false)
          setTexto('')
        }
      }}
      fim={
        texto ? (
          <button
            type="button"
            aria-label="Limpar pesquisa"
            onClick={() => {
              setTexto('')
              campo.current?.focus()
            }}
            className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-aco transition-colors hover:bg-gelo hover:text-tinta focus-visible:ring-2 focus-visible:ring-acao/40 focus-visible:outline-none lg:size-7"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null
      }
      className={className}
    />
  )
}

/** Nome de uma área ou congregação pelo id (pílulas de filtro): busca só aquele registro. */
export function NomeApoio({ tipo, id }: { tipo: TipoCadastroApoio; id: string }) {
  const consulta = useCadastroApoio(tipo, id)
  if (consulta.isError) return <>não encontrada</>
  return <>{consulta.data?.nome ?? '…'}</>
}
