import type { Arquivo } from '@/application/portas/arquivo'
import type {
  Agente,
  Associacao,
  CadastroApoio,
  DadosAgente,
  DadosCadastroApoio,
  DadosTalao,
  MeuTalao,
  SituacaoAgente,
  SituacaoTalao,
  Talao,
  TipoCadastroApoio,
  AcessoAgente,
} from '@/domain/entidades/gestao'
import type { Pagina, Paginacao } from '@/domain/paginacao'

export interface FiltrosCadastroApoio {
  nome?: string
  ativo?: boolean
  /** Só congregações: as de uma área. */
  areaId?: string
}

export interface RepositorioCadastrosApoio {
  listar(
    tipo: TipoCadastroApoio,
    filtros: FiltrosCadastroApoio,
    paginacao: Paginacao<'nome'>,
    /** Cancela o pedido (ex.: a pesquisa mudou antes da resposta chegar). */
    sinal?: AbortSignal,
  ): Promise<Pagina<CadastroApoio>>
  buscar(tipo: TipoCadastroApoio, id: string): Promise<CadastroApoio>
  criar(tipo: TipoCadastroApoio, dados: DadosCadastroApoio): Promise<CadastroApoio>
  atualizar(
    tipo: TipoCadastroApoio,
    id: string,
    dados: DadosCadastroApoio,
    versao: number,
  ): Promise<CadastroApoio>
  alterarAtivo(tipo: TipoCadastroApoio, id: string, ativo: boolean): Promise<CadastroApoio>
  /** Exclui de vez; a API recusa (409) se agentes, prestações ou congregações usam o registro. */
  excluir(tipo: TipoCadastroApoio, id: string): Promise<void>
}

export interface FiltrosAgentes {
  nome?: string
  areaId?: string
  congregacaoId?: string
  situacao?: SituacaoAgente
  comTalao?: boolean
}

export type CampoOrdenacaoAgente = 'nome' | 'dataCadastro'

export interface RepositorioAgentes {
  listar(
    filtros: FiltrosAgentes,
    paginacao: Paginacao<CampoOrdenacaoAgente>,
  ): Promise<Pagina<Agente>>
  buscar(id: string): Promise<Agente>
  cadastrar(dados: DadosAgente): Promise<Agente>
  atualizar(id: string, dados: DadosAgente, versao: number): Promise<Agente>
  alterarSituacao(id: string, situacao: SituacaoAgente): Promise<Agente>
  criarAcesso(id: string, acesso: AcessoAgente): Promise<Agente>
  excluir(id: string): Promise<void>
}

export interface FiltrosTaloes {
  numero?: string
  valorFace?: number
  situacao?: SituacaoTalao
  agenteAtualId?: string
}

export type CampoOrdenacaoTalao = 'numero' | 'valorFace' | 'criadoEm'

export interface RepositorioTaloes {
  listar(filtros: FiltrosTaloes, paginacao: Paginacao<CampoOrdenacaoTalao>): Promise<Pagina<Talao>>
  buscar(id: string): Promise<Talao>
  cadastrar(dados: DadosTalao): Promise<Talao>
  atualizar(id: string, dados: DadosTalao, versao: number): Promise<Talao>
  alterarAtivo(id: string, ativo: boolean): Promise<Talao>
  associar(id: string, agenteId: string, transferir: boolean): Promise<Talao>
  encerrar(id: string, motivo: 'DEVOLUCAO' | 'FINALIZACAO'): Promise<Talao>
  historico(id: string): Promise<Associacao[]>
  excluir(id: string): Promise<void>
  extrato(id: string): Promise<Arquivo>
}

export interface RepositorioMe {
  meuCadastro(): Promise<Agente>
  meusTaloes(
    situacao: SituacaoTalao | undefined,
    paginacao: Paginacao<'numero'>,
  ): Promise<Pagina<MeuTalao>>
  meuTalao(id: string): Promise<MeuTalao>
  minhasAssociacoes(id: string): Promise<Associacao[]>
  meuExtrato(id: string): Promise<Arquivo>
}
