import { cn } from '@/presentation/lib/cn'
import { iniciaisDe } from '@/presentation/lib/iniciais'

/**
 * As iniciais num círculo pêssego: o rosto de uma pessoa na lista (cliente, usuário, quem está
 * logado). Só enfeite: o nome está escrito ao lado.
 */
export function Iniciais({
  nome,
  apagado = false,
  className,
}: {
  nome: string
  /** Cliente bloqueado, usuário inativo: cinza, sem o pêssego. */
  apagado?: boolean
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold',
        apagado ? 'bg-gelo text-suave' : 'bg-acao-suave text-acao',
        className,
      )}
    >
      {iniciaisDe(nome)}
    </span>
  )
}
