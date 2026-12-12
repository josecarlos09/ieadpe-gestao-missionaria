import type { ReactNode } from 'react'

import { Botao } from '../ui/botao'
import { PilulaFiltro } from '../ui/pilula-filtro'

export interface FiltroAtivo {
  chave: string
  /** O filtro como se lê, com o valor em `<strong>`: Situação: <strong>Ativa</strong>. */
  conteudo: ReactNode
  remover: () => void
}

/**
 * Os filtros em uso, logo acima da lista: cada pílula tira o seu; com mais de um, "Limpar
 * filtros" tira todos (a busca pelo nome também). Sem filtro, não ocupa espaço.
 */
export function FiltrosAtivos({
  filtros,
  aoLimpar,
  comLimpar = true,
}: {
  filtros: FiltroAtivo[]
  aoLimpar: () => void
  /** Sem o "Limpar filtros" aqui quando a tela já tem o seu (ex.: botão "Limpar" junto dos filtros). */
  comLimpar?: boolean
}) {
  if (filtros.length === 0) return null
  return (
    <div
      role="group"
      aria-label="Filtros em uso"
      className="mb-4 flex flex-wrap items-center gap-2"
    >
      {filtros.map((filtro) => (
        <PilulaFiltro key={filtro.chave} aoRemover={filtro.remover}>
          {filtro.conteudo}
        </PilulaFiltro>
      ))}
      {comLimpar && filtros.length > 1 && (
        <Botao variante="fantasma" tamanho="pequeno" onClick={aoLimpar}>
          Limpar filtros
        </Botao>
      )}
    </div>
  )
}
