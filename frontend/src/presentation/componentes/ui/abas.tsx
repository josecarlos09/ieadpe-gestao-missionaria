import { type KeyboardEvent, type ReactNode, useRef } from 'react'

import { cn } from '@/presentation/lib/cn'

export interface OpcaoAba<Valor extends string> {
  valor: Valor
  rotulo: ReactNode
}

interface AbasProps<Valor extends string> {
  opcoes: readonly OpcaoAba<Valor>[]
  valor: Valor
  aoMudar: (valor: Valor) => void
  /** Nome do grupo para o leitor de tela ("Visões", "Atalhos de período"). */
  rotulo: string
  /**
   * Qual padrão de acessibilidade usar, conforme o que a escolha faz na tela:
   * - "abas": troca o conteúdo de um painel logo abaixo (use PainelAbas com o mesmo `id`).
   *   Vira tablist/tab com aria-selected; o grupo é uma parada só do Tab, e ←/→, Home e End
   *   andam e já escolhem.
   * - "alternar" (padrão): uma opção que vale para várias partes da tela, sem painel próprio
   *   (ex.: o período dos relatórios). Vira um grupo de botões com aria-pressed, cada um com
   *   a sua parada do Tab, como qualquer botão.
   */
  modo?: 'abas' | 'alternar'
  /** Base dos ids das abas e do painel, no modo "abas" (o mesmo passado ao PainelAbas). */
  id?: string
  className?: string
}

const idDaAba = (id: string, valor: string) => `${id}-aba-${valor}`
const idDoPainel = (id: string) => `${id}-painel`

/**
 * Seletor segmentado: opções exclusivas lado a lado num trilho gelo; a escolhida é uma pílula
 * branca com texto azul. 44px de altura no celular (40px no computador). Se não couber, o
 * trilho rola de lado sozinho, sem empurrar a página.
 */
export function Abas<Valor extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
  modo = 'alternar',
  id,
  className,
}: AbasProps<Valor>) {
  const botoes = useRef<(HTMLButtonElement | null)[]>([])
  const ehAbas = modo === 'abas'

  function andar(evento: KeyboardEvent<HTMLDivElement>) {
    if (!ehAbas) return
    const atual = opcoes.findIndex((opcao) => opcao.valor === valor)
    const total = opcoes.length
    // As setas dão a volta: depois da última vem a primeira.
    const destinos: Record<string, number> = {
      ArrowRight: (atual + 1) % total,
      ArrowLeft: (atual - 1 + total) % total,
      Home: 0,
      End: total - 1,
    }
    const proximo = destinos[evento.key]
    const opcao = proximo === undefined ? undefined : opcoes[proximo]
    if (proximo === undefined || !opcao) return
    evento.preventDefault()
    aoMudar(opcao.valor)
    botoes.current[proximo]?.focus()
  }

  return (
    <div
      role={ehAbas ? 'tablist' : 'group'}
      aria-label={rotulo}
      onKeyDown={andar}
      className={cn(
        // A folga de 4px do trilho guarda o contorno de foco, que a rolagem lateral cortaria.
        'flex max-w-full [scrollbar-width:none] gap-1 overflow-x-auto rounded-xl bg-gelo p-1 ring-1 ring-borda/70 ring-inset lg:w-fit',
        className,
      )}
    >
      {opcoes.map((opcao, indice) => {
        const ativa = opcao.valor === valor
        return (
          <button
            key={opcao.valor}
            ref={(elemento) => {
              botoes.current[indice] = elemento
            }}
            type="button"
            onClick={() => aoMudar(opcao.valor)}
            {...(ehAbas
              ? {
                  role: 'tab',
                  id: id && idDaAba(id, opcao.valor),
                  'aria-selected': ativa,
                  'aria-controls': id && idDoPainel(id),
                  // Uma parada do Tab para o grupo inteiro; as setas andam entre as abas.
                  tabIndex: ativa ? 0 : -1,
                }
              : { 'aria-pressed': ativa })}
            className={cn(
              // Controle segmentado: a aba ativa vira um cartão branco com sombra leve.
              'inline-flex h-10 shrink-0 grow basis-auto cursor-pointer items-center justify-center rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 ease-saida lg:h-9 lg:grow-0 lg:px-4',
              ativa
                ? 'bg-superficie text-texto-forte shadow-[0_1px_3px_rgb(10_26_64/0.1)]'
                : 'text-suave hover:bg-superficie/60 hover:text-texto-forte',
            )}
          >
            {opcao.rotulo}
          </button>
        )
      })}
    </div>
  )
}

/** O conteúdo que as abas trocam, ligado à aba escolhida (modo "abas"). */
export function PainelAbas({
  id,
  valor,
  className,
  children,
}: {
  id: string
  valor: string
  className?: string
  children: ReactNode
}) {
  return (
    <div
      role="tabpanel"
      id={idDoPainel(id)}
      aria-labelledby={idDaAba(id, valor)}
      className={className}
    >
      {children}
    </div>
  )
}
