import { CalendarRange, X } from 'lucide-react'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'

import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoTexto } from '@/presentation/componentes/ui/campos'
import { cn } from '@/presentation/lib/cn'
import { lerDataDigitada } from '@/presentation/lib/data-digitada'
import { formatarData } from '@/presentation/lib/formatadores'

/**
 * Período personalizado do painel: data inicial e final numa caixa pequena (o calendário é o do próprio
 * navegador, no <input type="date">; o usuário preferiu esta caixa à grade de calendário, 11/12/2026),
 * validadas antes de consultar. É um segmento do mesmo controle dos atalhos (Hoje, Este mês...): quando o
 * período não é um deles, mostra o intervalo (curto, numa linha só) com um "x" para voltar ao mês atual.
 * As datas vão para a URL como "aaaa-mm-dd" (data local, sem fuso) e a API inclui o dia final.
 */
export function SeletorPeriodo({
  desde,
  ate,
  personalizado,
  aoAplicar,
  aoLimpar,
}: {
  /** Período em vigor, como na URL ("2026-11-05"). */
  desde?: string
  ate?: string
  /** O período em vigor não é nenhum dos atalhos. */
  personalizado: boolean
  aoAplicar: (desde: string, ate: string) => void
  aoLimpar: () => void
}) {
  const id = useId()
  const [aberto, setAberto] = useState(false)
  const [inicio, setInicio] = useState('')
  const [fim, setFim] = useState('')
  const [erro, setErro] = useState('')
  const caixa = useRef<HTMLDivElement>(null)
  const primeiro = useRef<HTMLInputElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  const completo =
    personalizado && desde && ate
      ? `${formatarIntervalo(desde)} a ${formatarIntervalo(ate)}`
      : undefined
  const curto = personalizado && desde && ate ? intervaloCurto(desde, ate) : undefined

  function abrir() {
    setInicio(personalizado ? (desde ?? '') : '')
    setFim(personalizado ? (ate ?? '') : '')
    setErro('')
    setAberto(true)
  }

  function fechar(devolverFoco = true) {
    setAberto(false)
    if (devolverFoco) botao.current?.focus()
  }

  useEffect(() => {
    if (!aberto) return
    primeiro.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar()
    }
    const clique = (e: PointerEvent) => {
      const alvo = e.target as Node
      if (!caixa.current?.contains(alvo) && !botao.current?.contains(alvo)) fechar(false)
    }
    document.addEventListener('keydown', tecla)
    document.addEventListener('pointerdown', clique)
    return () => {
      document.removeEventListener('keydown', tecla)
      document.removeEventListener('pointerdown', clique)
    }
  }, [aberto])

  function aplicar(evento: FormEvent) {
    evento.preventDefault()
    const d = lerDataDigitada(inicio)
    const a = lerDataDigitada(fim)
    if (!d || !a) return setErro('Informe a data inicial e a data final.')
    if (d > a) return setErro('A data inicial não pode ser posterior à data final.')
    aoAplicar(inicio, fim)
    fechar()
  }

  return (
    <div className="relative flex shrink-0">
      {/* Segmento do mesmo controle dos atalhos: mesma altura, mesmo canto e o mesmo azul-claro quando vale.
          O "x" fica dentro do segmento, para nada parecer solto. */}
      <div
        className={cn(
          'flex items-stretch rounded-[0.25rem] transition-colors duration-150',
          personalizado && 'bg-acao-suave',
        )}
      >
        <button
          ref={botao}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={aberto}
          aria-controls={aberto ? `${id}-caixa` : undefined}
          aria-label={completo ? `Período personalizado: ${completo}` : 'Período personalizado'}
          title={completo}
          onClick={() => (aberto ? fechar() : abrir())}
          className={cn(
            'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[0.25rem] px-3 text-sm whitespace-nowrap transition-[background-color,color] duration-150 select-none lg:min-h-8',
            personalizado
              ? 'pr-1 font-semibold text-tinta'
              : 'font-medium text-suave hover:bg-gelo hover:text-texto-forte',
            aberto && !personalizado && 'bg-gelo text-texto-forte',
          )}
        >
          <CalendarRange
            className={cn('size-4 shrink-0', personalizado ? 'text-acao' : 'text-aco')}
            aria-hidden
          />
          <span className="numeros">{curto ?? 'Personalizar'}</span>
        </button>
        {personalizado && (
          <button
            type="button"
            aria-label="Limpar período personalizado"
            onClick={aoLimpar}
            className="my-1 mr-1 grid w-6 cursor-pointer place-items-center rounded-[0.25rem] text-aco transition-colors hover:bg-white/70 hover:text-tinta"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </div>

      {aberto && (
        <div
          ref={caixa}
          id={`${id}-caixa`}
          role="dialog"
          aria-label="Período personalizado"
          className="absolute top-full right-0 z-30 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-borda bg-superficie p-4 shadow-elevado"
        >
          <form noValidate onSubmit={aplicar} className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-texto-forte">Escolha o período</p>
            <div className="grid grid-cols-2 gap-3">
              <label
                className="flex min-w-0 flex-col gap-1.5 text-rotulo font-medium text-suave"
                htmlFor={`${id}-inicio`}
              >
                Data inicial
                <CampoTexto
                  ref={primeiro}
                  id={`${id}-inicio`}
                  type="date"
                  value={inicio}
                  max={fim || undefined}
                  onChange={(e) => {
                    setInicio(e.target.value)
                    setErro('')
                  }}
                  aria-invalid={erro ? true : undefined}
                  className="px-2.5 numeros lg:px-2.5"
                />
              </label>
              <label
                className="flex min-w-0 flex-col gap-1.5 text-rotulo font-medium text-suave"
                htmlFor={`${id}-fim`}
              >
                Data final
                <CampoTexto
                  id={`${id}-fim`}
                  type="date"
                  value={fim}
                  min={inicio || undefined}
                  onChange={(e) => {
                    setFim(e.target.value)
                    setErro('')
                  }}
                  aria-invalid={erro ? true : undefined}
                  className="px-2.5 numeros lg:px-2.5"
                />
              </label>
            </div>
            {erro ? (
              <p role="alert" className="text-sm font-medium text-perigo">
                {erro}
              </p>
            ) : (
              <p className="text-rotulo text-suave">O dia final entra na conta.</p>
            )}
            <div className="flex justify-end gap-2 border-t border-borda pt-3">
              <Botao type="button" variante="contorno" tamanho="pequeno" onClick={() => fechar()}>
                Cancelar
              </Botao>
              <Botao type="submit" tamanho="pequeno">
                Aplicar período
              </Botao>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

function formatarIntervalo(texto: string): string {
  const data = lerDataDigitada(texto)
  return data ? formatarData(data) : texto
}

/** "09/12 a 11/12/2026" quando o ano é o mesmo; senão as duas datas inteiras. Cabe numa linha. */
function intervaloCurto(desde: string, ate: string): string {
  const d = lerDataDigitada(desde)
  const a = lerDataDigitada(ate)
  if (!d || !a) return `${desde} a ${ate}`
  if (d.getTime() === a.getTime()) return formatarData(d)
  if (d.getFullYear() === a.getFullYear())
    return `${formatarData(d).slice(0, 5)} a ${formatarData(a)}`
  return `${formatarData(d)} a ${formatarData(a)}`
}
