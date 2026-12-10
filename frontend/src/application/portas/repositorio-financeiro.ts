import type { Arquivo } from '@/application/portas/arquivo'
import type {
  FiltrosRelatorio,
  MeuResumo,
  MinhaEntrega,
  NovaPrestacao,
  Painel,
  Prestacao,
  Relatorio,
  TipoRelatorio,
  TotalPrestacoes,
} from '@/domain/entidades/financeiro'
import type { Pagina, Paginacao } from '@/domain/paginacao'

export interface FiltrosPrestacoes {
  agenteId?: string
  talaoId?: string
  areaId?: string
  congregacaoId?: string
  desde?: Date
  ate?: Date
  estornada?: boolean
}

export interface RepositorioPrestacoes {
  listar(filtros: FiltrosPrestacoes, paginacao: Paginacao<'dataPrestacao'>): Promise<Pagina<Prestacao>>
  total(filtros: FiltrosPrestacoes): Promise<TotalPrestacoes>
  registrar(nova: NovaPrestacao): Promise<Prestacao[]>
  estornar(id: string, motivo: string): Promise<Prestacao>
}

export interface FiltrosPainel {
  desde?: Date
  ate?: Date
  areaId?: string
  congregacaoId?: string
}

export interface RepositorioPainel {
  carregar(filtros: FiltrosPainel): Promise<Painel>
}

export interface RepositorioRelatorios {
  gerar(tipo: TipoRelatorio, filtros: FiltrosRelatorio): Promise<Relatorio>
  arquivo(tipo: TipoRelatorio, filtros: FiltrosRelatorio, formato: 'pdf' | 'xlsx'): Promise<Arquivo>
}

export interface RepositorioMeFinanceiro {
  minhasPrestacoes(paginacao: Paginacao<'dataPrestacao'>, desde?: Date, ate?: Date): Promise<Pagina<Prestacao>>
  meuResumo(): Promise<MeuResumo>
  minhasEntregas(): Promise<MinhaEntrega[]>
}
