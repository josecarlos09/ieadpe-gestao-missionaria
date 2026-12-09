import { Botao } from './botao'

interface SugestoesProps {
  opcoes: readonly string[]
  aoEscolher: (opcao: string) => void
  /** A opção que já está no campo fica marcada. */
  atual?: string
  rotulo?: string
}

/**
 * Pílulas abaixo de um campo de texto com os valores mais comuns: tocar preenche o campo.
 * Para quem tem pouca prática, tocar vence digitar; o campo continua livre para outro valor.
 */
export function Sugestoes({ opcoes, aoEscolher, atual, rotulo = 'Sugestões' }: SugestoesProps) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={rotulo}>
      {opcoes.map((opcao) => {
        const escolhida = atual?.trim().toLowerCase() === opcao.toLowerCase()
        return (
          <Botao
            key={opcao}
            variante={escolhida ? 'secundario' : 'contorno'}
            tamanho="pequeno"
            aria-pressed={escolhida}
            className="rounded-full"
            onClick={() => aoEscolher(opcao)}
          >
            {opcao}
          </Botao>
        )
      })}
    </div>
  )
}
