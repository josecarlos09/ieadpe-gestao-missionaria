import type { Arquivo } from '@/application/portas/arquivo'
import type {
  EnvioEmail,
  Importacao,
  LinhaImportacao,
  PedidoEnvioEmail,
  SituacaoLinha,
  TipoImportacao,
} from '@/domain/entidades/integracoes'
import type { Pagina, Paginacao } from '@/domain/paginacao'

export interface RepositorioEmails {
  habilitado(): Promise<boolean>
  enviar(pedido: PedidoEnvioEmail): Promise<EnvioEmail>
  reenviar(id: string): Promise<EnvioEmail>
  listar(situacao: EnvioEmail['situacao'] | undefined, paginacao: Paginacao): Promise<Pagina<EnvioEmail>>
}

export interface RepositorioImportacoes {
  enviar(tipo: TipoImportacao, arquivo: File): Promise<Importacao>
  previa(id: string, mapeamento: Record<string, string>): Promise<Importacao>
  confirmar(id: string, confirmarRepeticao: boolean): Promise<Importacao>
  descartar(id: string): Promise<Importacao>
  buscar(id: string): Promise<Importacao>
  listar(paginacao: Paginacao): Promise<Pagina<Importacao>>
  linhas(id: string, situacao: SituacaoLinha | undefined, paginacao: Paginacao): Promise<Pagina<LinhaImportacao>>
  modelo(tipo: TipoImportacao): Promise<Arquivo>
}

export interface RepositorioRecuperacaoSenha {
  disponivel(): Promise<boolean>
  solicitar(identificador: string): Promise<void>
  redefinir(token: string, novaSenha: string): Promise<void>
}
