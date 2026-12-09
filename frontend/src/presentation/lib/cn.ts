import { type ClassValue, clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * A escala de texto com nome (global.css › @theme). Sem isto o tailwind-merge acha que
 * `text-corpo` é uma cor e apaga a cor de verdade da mesma lista (ex.: o `text-white` do
 * botão principal), ou o contrário.
 */
const juntar = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        { text: ['mini', 'rotulo', 'corpo', 'destaque', 'titulo', 'titulo-grande', 'vitrine'] },
      ],
    },
  },
})

/** Junta classes do Tailwind resolvendo conflitos (a última vence). */
export function cn(...classes: ClassValue[]): string {
  return juntar(clsx(classes))
}
