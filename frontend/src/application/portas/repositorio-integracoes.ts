export interface RepositorioRecuperacaoSenha {
  disponivel(): Promise<boolean>
  solicitar(identificador: string): Promise<void>
  redefinir(token: string, novaSenha: string): Promise<void>
}
