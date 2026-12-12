import type { TipoCadastroApoio } from '@/domain/entidades/gestao'
import type { DefinicaoFiltro } from '@/presentation/lib/filtros-url'

import { NomeApoio, PesquisaApoio } from './pesquisa-apoio'

const ROTULOS = { areas: { rotulo: 'Área' }, congregacoes: { rotulo: 'Congregação' } } as const

/**
 * Definição de filtro de lista (PainelFiltros) para área ou congregação com autocompletar: o campo pesquisa sob
 * demanda e a pílula mostra o nome do escolhido, sem carregar a lista inteira.
 */
export function filtroApoio(tipo: TipoCadastroApoio, chave: string): DefinicaoFiltro {
  return {
    chave,
    rotulo: ROTULOS[tipo].rotulo,
    tipo: 'personalizado',
    campo: (valor, aoMudar) => (
      <PesquisaApoio tipo={tipo} valorId={valor || undefined} aoEscolher={aoMudar} rotuloVisivel />
    ),
    textoDaPilula: (valor) => <NomeApoio tipo={tipo} id={valor} />,
  }
}
