import { LoaderCircle, Search } from 'lucide-react'
import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'

import { cn } from '@/presentation/lib/cn'

import { CampoTexto, Rotulo, MarcaObrigatorio } from './campos'

/** Mais que isso não ajuda quem procura: é melhor digitar mais uma letra. */
const MAXIMO_ITENS = 8

export interface ComboboxProps<T> {
  /** Rótulo visível acima do campo. */
  rotulo: string
  /** O rótulo fica só para o leitor de tela (barras de filtro compactas, com placeholder que diz o que é). */
  rotuloOculto?: boolean
  /** Campo que a API exige: "obrigatório" ao lado do rótulo e aria-required. */
  obrigatorio?: boolean
  /** O texto digitado (controlado por quem usa, que decide quando buscar). */
  valor: string
  aoDigitar: (texto: string) => void
  /** O que bate com a busca. Só os 8 primeiros aparecem. */
  itens: readonly T[]
  chaveDoItem: (item: T) => string
  /** Como cada item aparece na lista. O texto dele vira o nome da opção no leitor de tela. */
  mostrarItem: (item: T) => ReactNode
  aoEscolher: (item: T) => void
  /** Item que aparece, mas não pode ser escolhido (ex.: cliente bloqueado). */
  itemDesabilitado?: (item: T) => boolean
  /** Buscando: sem itens, a lista diz "Procurando…"; com itens, eles ficam apagados. */
  carregando?: boolean
  /** Frase da lista quando nada bate (ex.: "Nenhum cliente com esse nome."). */
  vazio?: string
  /** Mensagem de erro do campo (validação do formulário), embaixo do campo. */
  erro?: string
  /**
   * Uma ação junto da lista (ex.: "Cadastrar cliente novo"). Fica sempre à vista: logo abaixo
   * do campo e, com a lista aberta (que cobre o que está embaixo), no fim dela. Só uma das duas
   * fica acessível de cada vez.
   */
  acao?: ReactNode
  /** Nome da lista para o leitor de tela; por padrão, o rótulo. */
  rotuloLista?: string
  placeholder?: string
  className?: string
  /** Ref do campo de texto (ex.: para devolver o foco a ele). */
  ref?: Ref<HTMLInputElement>
  /** Algo no fim do campo, por dentro (ex.: o botão de limpar a pesquisa). */
  fim?: ReactNode
  /** Ao tirar o foco do conjunto (campo e lista). */
  aoSair?: () => void
}

/**
 * Busca com lista suspensa sobreposta: a lista abre por cima do que vem embaixo, sem empurrar
 * o formulário. Segue o padrão de combobox da WAI-ARIA: o foco fica no campo e as setas andam
 * pelas opções (aria-activedescendant); Enter escolhe, Esc fecha, tocar numa opção escolhe.
 * No celular a lista tem a largura do campo e cada opção tem pelo menos 56px de altura.
 */
export function Combobox<T>({
  rotulo,
  rotuloOculto = false,
  obrigatorio = false,
  valor,
  aoDigitar,
  itens,
  chaveDoItem,
  mostrarItem,
  aoEscolher,
  itemDesabilitado,
  carregando = false,
  vazio,
  erro,
  acao,
  rotuloLista,
  placeholder,
  className,
  ref,
  fim,
  aoSair,
}: ComboboxProps<T>) {
  const id = useId()
  const idLista = `${id}-lista`
  const idMensagem = `${id}-mensagem`
  const raiz = useRef<HTMLDivElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  const [aberto, setAberto] = useState(false)
  const [ativo, setAtivo] = useState(-1)

  const visiveis = itens.slice(0, MAXIMO_ITENS)
  const temConteudo = visiveis.length > 0 || carregando || Boolean(vazio) || Boolean(acao)
  const mostrando = aberto && temConteudo
  const indiceAtivo = mostrando && ativo < visiveis.length ? ativo : -1
  const idOpcao = (indice: number) => `${id}-opcao-${indice}`

  // A opção ativa pelas setas fica sempre à vista dentro da lista que rola.
  useEffect(() => {
    if (indiceAtivo < 0) return
    lista.current
      ?.querySelector(`[data-indice="${indiceAtivo}"]`)
      ?.scrollIntoView?.({ block: 'nearest' })
  }, [indiceAtivo])

  function fechar() {
    setAberto(false)
    setAtivo(-1)
  }

  function escolher(item: T) {
    if (itemDesabilitado?.(item)) return
    fechar()
    aoEscolher(item)
  }

  function andar(passo: 1 | -1) {
    if (!aberto) setAberto(true)
    const total = visiveis.length
    if (total === 0) return
    if (indiceAtivo < 0) setAtivo(passo === 1 ? 0 : total - 1)
    else setAtivo((indiceAtivo + passo + total) % total)
  }

  function aoTeclar(evento: KeyboardEvent<HTMLInputElement>) {
    switch (evento.key) {
      case 'ArrowDown':
        evento.preventDefault()
        andar(1)
        break
      case 'ArrowUp':
        evento.preventDefault()
        andar(-1)
        break
      case 'Enter':
        if (!mostrando) return
        // Com a lista aberta, Enter é da lista: não envia o formulário em volta.
        evento.preventDefault()
        if (indiceAtivo >= 0) escolher(visiveis[indiceAtivo] as T)
        break
      case 'Escape':
        if (!mostrando) return
        // Fecha só a lista: não apaga a busca nem fecha a folha em volta.
        evento.preventDefault()
        evento.stopPropagation()
        fechar()
        break
    }
  }

  // O foco saiu do conjunto (campo, lista e ação): a lista fecha.
  function aoSairDoFoco(evento: FocusEvent<HTMLDivElement>) {
    if (raiz.current?.contains(evento.relatedTarget as Node | null)) return
    fechar()
    aoSair?.()
  }

  const anuncio = !mostrando
    ? ''
    : carregando
      ? 'Procurando…'
      : visiveis.length === 0
        ? (vazio ?? '')
        : visiveis.length === 1
          ? '1 resultado. Use as setas para escolher.'
          : `${visiveis.length} resultados. Use as setas para escolher.`

  return (
    <div ref={raiz} onBlur={aoSairDoFoco} className={cn('flex flex-col gap-1.5', className)}>
      <span className={cn('flex items-baseline', rotuloOculto && 'sr-only')}>
        <Rotulo htmlFor={id}>{rotulo}</Rotulo>
        {obrigatorio && <MarcaObrigatorio />}
      </span>
      <div className="relative">
        {/* Buscando: a lupa vira um indicador discreto de carregamento, no mesmo lugar. */}
        {carregando ? (
          <LoaderCircle
            className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-acao motion-safe:animate-spin lg:size-4"
            aria-hidden
          />
        ) : (
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-aco lg:size-4"
            aria-hidden
          />
        )}
        <CampoTexto
          ref={ref}
          id={id}
          type="search"
          role="combobox"
          aria-required={obrigatorio || undefined}
          aria-autocomplete="list"
          aria-expanded={mostrando}
          aria-controls={idLista}
          aria-activedescendant={indiceAtivo >= 0 ? idOpcao(indiceAtivo) : undefined}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? idMensagem : undefined}
          autoComplete="off"
          placeholder={placeholder}
          value={valor}
          onChange={(evento) => {
            aoDigitar(evento.target.value)
            setAtivo(-1)
            setAberto(true)
          }}
          onFocus={() => setAberto(true)}
          onClick={() => setAberto(true)}
          onKeyDown={aoTeclar}
          className={cn(
            'pl-10 lg:pl-9 [&::-webkit-search-cancel-button]:hidden',
            fim !== undefined && 'pr-10 lg:pr-9',
          )}
        />
        {fim}

        {/* Tocar na lista não tira o foco do campo: a lista não fecha antes do toque valer. */}
        <div
          hidden={!mostrando}
          onMouseDown={(evento) => evento.preventDefault()}
          className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-lg border border-borda bg-superficie shadow-folha"
        >
          <ul
            ref={lista}
            id={idLista}
            role="listbox"
            aria-label={rotuloLista ?? rotulo}
            aria-busy={carregando}
            hidden={visiveis.length === 0}
            className={cn(
              'max-h-96 overflow-y-auto overscroll-contain p-1.5 transition-opacity',
              carregando && 'opacity-55',
            )}
          >
            {visiveis.map((item, indice) => {
              const desabilitado = itemDesabilitado?.(item) ?? false
              return (
                <li
                  key={chaveDoItem(item)}
                  id={idOpcao(indice)}
                  role="option"
                  data-indice={indice}
                  aria-selected={indice === indiceAtivo}
                  aria-disabled={desabilitado || undefined}
                  onMouseMove={() => {
                    if (indice !== indiceAtivo) setAtivo(indice)
                  }}
                  onClick={() => escolher(item)}
                  className={cn(
                    'flex min-h-14 flex-col items-start justify-center rounded-md px-3 py-2 text-left transition-colors duration-150 lg:min-h-12',
                    desabilitado ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                    indice === indiceAtivo && (desabilitado ? 'bg-gelo' : 'bg-acao-suave'),
                  )}
                >
                  {mostrarItem(item)}
                </li>
              )
            })}
          </ul>
          {visiveis.length === 0 && (carregando || vazio) && (
            <p className="px-3.5 py-3 text-sm text-suave">{carregando ? 'Procurando…' : vazio}</p>
          )}
          {acao && mostrando && (
            <div
              className={cn(
                'flex p-1.5',
                (visiveis.length > 0 || carregando || vazio) && 'border-t border-borda',
              )}
            >
              {acao}
            </div>
          )}
        </div>
      </div>

      {erro && (
        <p id={idMensagem} className="text-sm font-medium text-perigo">
          {erro}
        </p>
      )}
      {/* Com a lista aberta, a ação vai para dentro dela; aqui fica só o lugar guardado (fora
          do leitor de tela e do Tab), para nada embaixo pular quando a lista abre e fecha. */}
      {acao && (
        <div
          className={cn('mt-1 flex', mostrando && 'invisible')}
          aria-hidden={mostrando || undefined}
          inert={mostrando || undefined}
        >
          {acao}
        </div>
      )}

      <p role="status" className="sr-only">
        {anuncio}
      </p>
    </div>
  )
}
