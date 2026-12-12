import { ChevronDown } from 'lucide-react'
import { type ComponentProps, type ReactNode, useId } from 'react'

import { cn } from '@/presentation/lib/cn'
import { mascararCpf, mascararTelefone } from '@/presentation/lib/mascaras'

/** 16px de texto no celular evita o zoom automático do iPhone ao tocar no campo. */
const ESTILO_CAMPO =
  'h-11 w-full rounded-md border border-borda-campo/70 bg-superficie px-3.5 text-base text-texto-forte transition-[border-color,box-shadow] duration-150 placeholder:text-aco hover:border-borda-campo focus:border-acao focus:ring-3 focus:ring-acao/12 focus:outline-none disabled:bg-gelo disabled:opacity-60 aria-invalid:border-perigo aria-invalid:focus:ring-perigo/15 lg:h-9 lg:px-3 lg:text-sm'

export function CampoTexto({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(ESTILO_CAMPO, className)} {...props} />
}

/**
 * CPF e celular com a pontuação aparecendo enquanto se digita. O campo guarda o texto mascarado;
 * quem salva tira a pontuação (o sistema grava só os dígitos).
 */
export function CampoCpf({ onChange, className, ...props }: ComponentProps<'input'>) {
  return (
    <CampoTexto
      inputMode="numeric"
      autoComplete="off"
      placeholder="000.000.000-00"
      maxLength={14}
      data-sensivel
      className={cn('numeros', className)}
      onChange={(evento) => {
        evento.target.value = mascararCpf(evento.target.value)
        onChange?.(evento)
      }}
      {...props}
    />
  )
}

export function CampoTelefone({ onChange, className, ...props }: ComponentProps<'input'>) {
  return (
    <CampoTexto
      type="tel"
      inputMode="tel"
      placeholder="(81) 99999-9999"
      maxLength={15}
      data-sensivel
      className={cn('numeros', className)}
      onChange={(evento) => {
        evento.target.value = mascararTelefone(evento.target.value)
        onChange?.(evento)
      }}
      {...props}
    />
  )
}

/** Seta própria (aço) no lugar da seta do sistema, igual em qualquer celular. */
export function Selecao({ className, ...props }: ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select
        className={cn(ESTILO_CAMPO, 'cursor-pointer appearance-none pr-10', className)}
        {...props}
      />
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4.5 -translate-y-1/2 text-aco"
        aria-hidden
      />
    </div>
  )
}

/** Texto livre de várias linhas (observações). */
export function AreaTexto({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      rows={3}
      className={cn(ESTILO_CAMPO, 'h-auto min-h-24 resize-y py-2 lg:h-auto lg:min-h-20', className)}
      {...props}
    />
  )
}

/** Campo de valor em reais: "R$" fixo à esquerda e teclado numérico com vírgula no celular. */
export function CampoDinheiro({ className, ...props }: ComponentProps<'input'>) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-corpo text-suave lg:left-2.5 lg:text-sm"
      >
        R$
      </span>
      <input
        inputMode="decimal"
        autoComplete="off"
        placeholder="0,00"
        className={cn(ESTILO_CAMPO, 'pl-10 font-medium numeros lg:pl-9.5', className)}
        {...props}
      />
    </div>
  )
}

export function Rotulo({ className, ...props }: ComponentProps<'label'>) {
  return <label className={cn('text-sm font-medium text-texto-forte', className)} {...props} />
}

interface GrupoCampoProps {
  rotulo: string
  erro?: string
  dica?: string
  /**
   * Campo que a API exige: o rótulo ganha "obrigatório" escrito (não só um asterisco) e o campo,
   * aria-required. A palavra fica fora do nome acessível; o leitor de tela já diz "obrigatório".
   */
  obrigatorio?: boolean
  /**
   * O título da seção já diz o que é o campo (ex.: seção "Observações" com um campo só): o
   * rótulo fica só para o leitor de tela, sem repetir o mesmo texto na tela.
   */
  rotuloOculto?: boolean
  className?: string
  /** Recebe o id e os atributos de acessibilidade que o campo deve usar. */
  children: (acessibilidade: {
    id: string
    'aria-invalid': boolean
    'aria-describedby'?: string
    'aria-required'?: boolean
  }) => ReactNode
}

/** Rótulo sempre visível + campo + mensagem, ligados por id e aria-describedby. */
export function GrupoCampo({
  rotulo,
  erro,
  dica,
  obrigatorio = false,
  rotuloOculto = false,
  className,
  children,
}: GrupoCampoProps) {
  const id = useId()
  const idMensagem = `${id}-mensagem`
  const mensagem = erro ?? dica
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {obrigatorio ? (
        <span className="flex items-baseline">
          <Rotulo htmlFor={id}>{rotulo}</Rotulo>
          <MarcaObrigatorio />
        </span>
      ) : (
        <Rotulo htmlFor={id} className={rotuloOculto ? 'sr-only' : undefined}>
          {rotulo}
        </Rotulo>
      )}
      {children({
        id,
        'aria-invalid': Boolean(erro),
        'aria-describedby': mensagem ? idMensagem : undefined,
        'aria-required': obrigatorio || undefined,
      })}
      {mensagem && (
        <p
          id={idMensagem}
          className={cn('text-sm lg:text-rotulo', erro ? 'font-medium text-perigo' : 'text-suave')}
        >
          {mensagem}
        </p>
      )}
    </div>
  )
}

/**
 * A palavra "obrigatório", discreta, ao lado do rótulo e fora dele: o nome do campo continua só o
 * rótulo, e o leitor de tela diz "obrigatório" pelo aria-required.
 */
export function MarcaObrigatorio() {
  return (
    <span aria-hidden className="ml-0.5 font-semibold text-perigo">
      *
    </span>
  )
}
