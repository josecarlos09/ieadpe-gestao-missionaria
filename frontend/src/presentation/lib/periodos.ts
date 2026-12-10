import { paraDataDigitada } from './data-digitada'

/** Recortes de período mais usados, como texto de <input type="date"> (o formato da URL). */
export type AtalhoPeriodo = 'hoje' | 'mes' | 'mes-anterior' | 'ano' | ''

export function periodoDoAtalho(atalho: AtalhoPeriodo, hoje = new Date()): { desde: string; ate: string } {
  const dia = (d: Date) => paraDataDigitada(d)
  switch (atalho) {
    case 'hoje':
      return { desde: dia(hoje), ate: dia(hoje) }
    case 'mes':
      return { desde: dia(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), ate: dia(hoje) }
    case 'mes-anterior':
      return {
        desde: dia(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)),
        ate: dia(new Date(hoje.getFullYear(), hoje.getMonth(), 0)),
      }
    case 'ano':
      return { desde: dia(new Date(hoje.getFullYear(), 0, 1)), ate: dia(hoje) }
    default:
      return { desde: '', ate: '' }
  }
}

/** Qual atalho corresponde ao período escrito (ou undefined, se for um período avulso). */
export function atalhoDoPeriodo(desde: string, ate: string, hoje = new Date()): AtalhoPeriodo | undefined {
  for (const atalho of ['', 'hoje', 'mes', 'mes-anterior', 'ano'] as const) {
    const p = periodoDoAtalho(atalho, hoje)
    if (p.desde === desde && p.ate === ate) return atalho
  }
  return undefined
}
