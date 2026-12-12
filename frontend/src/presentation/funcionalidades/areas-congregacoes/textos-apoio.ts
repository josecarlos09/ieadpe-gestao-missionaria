import type { TipoCadastroApoio } from '@/domain/entidades/gestao'

/** Onde fica a lista de cada cadastro; o formulário fica em `${caminho}/nova` e `${caminho}/:id/editar`. */
export const CAMINHO_APOIO: Record<TipoCadastroApoio, string> = {
  areas: '/areas-congregacoes/areas',
  congregacoes: '/areas-congregacoes/congregacoes',
}

export const TEXTOS_TELA_APOIO: Record<
  TipoCadastroApoio,
  {
    singular: string
    Singular: string
    novo: string
    editar: string
    consultar: string
    cadastradas: string
    rotuloLista: string
    colunaVinculo: string
    nenhumEncontrado: string
    nenhumCadastrado: string
    cadastrarPrimeiro: string
    aoInativar: string
    aoExcluir: string
  }
> = {
  areas: {
    singular: 'área',
    Singular: 'Área',
    novo: 'Nova área',
    editar: 'Editar área',
    consultar: 'Consultar áreas',
    cadastradas: 'Áreas cadastradas',
    rotuloLista: 'Lista de áreas',
    colunaVinculo: 'Congregações',
    nenhumEncontrado: 'Nenhuma área encontrada.',
    nenhumCadastrado: 'Nenhuma área cadastrada ainda.',
    cadastrarPrimeiro: 'Cadastrar uma área',
    aoInativar:
      'Ela sai das opções de cadastro (de congregações e agentes), mas continua nos agentes e relatórios que já a usam.',
    aoExcluir:
      'Só é possível excluir uma área sem congregações, agentes e prestações. Não dá para desfazer.',
  },
  congregacoes: {
    singular: 'congregação',
    Singular: 'Congregação',
    novo: 'Nova congregação',
    editar: 'Editar congregação',
    consultar: 'Consultar congregações',
    cadastradas: 'Congregações cadastradas',
    rotuloLista: 'Lista de congregações',
    colunaVinculo: 'Área',
    nenhumEncontrado: 'Nenhuma congregação encontrada.',
    nenhumCadastrado: 'Nenhuma congregação cadastrada ainda.',
    cadastrarPrimeiro: 'Cadastrar uma congregação',
    aoInativar:
      'Ela sai das opções do cadastro de agentes, mas continua nos agentes e relatórios que já a usam.',
    aoExcluir:
      'Só é possível excluir uma congregação sem agentes e prestações. Não dá para desfazer.',
  },
}
