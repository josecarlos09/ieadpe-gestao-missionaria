import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Toaster } from 'sonner'

/** As cores da casa nos avisos: cartão branco, texto tinta, canto de 12px, Inter. */
const CORES = {
  '--normal-bg': 'var(--superficie)',
  '--normal-border': 'var(--borda)',
  '--normal-text': 'var(--tinta)',
  '--border-radius': '0.75rem',
} as CSSProperties

/**
 * Avisos embaixo, perto do polegar. No celular, sobem acima da barra inferior; o ícone traz a
 * cor do estado (cor + ícone + palavra, nunca só cor) e "Desfazer" é um botão de verdade.
 */
export function Avisos() {
  return (
    <Toaster
      position="bottom-center"
      offset={{ bottom: '1.5rem' }}
      mobileOffset={{ bottom: 'calc(env(safe-area-inset-bottom) + 5rem)' }}
      style={CORES}
      icons={{
        success: <CircleCheck className="size-5 text-sucesso" strokeWidth={2.4} />,
        error: <CircleAlert className="size-5 text-perigo" strokeWidth={2.4} />,
        warning: <TriangleAlert className="size-5 text-atencao" strokeWidth={2.4} />,
        info: <Info className="size-5 text-acao" strokeWidth={2.4} />,
      }}
      toastOptions={{
        classNames: {
          toast:
            '!font-sans !gap-3 !px-4 !py-3.5 !text-corpo !shadow-[0_10px_28px_-8px_rgb(16_24_32/0.28)]',
          title: '!font-semibold',
          actionButton:
            '!h-9 !rounded-md !bg-acao-suave !px-3 !text-sm !font-semibold !text-acao hover:!bg-acao-suave-hover',
        },
      }}
    />
  )
}
