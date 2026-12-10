import { MENSAGEM_REGRA_SENHA } from '@/application/casos-de-uso/autenticacao/alterar-senha'
import { dentroDosLimites } from '@/application/casos-de-uso/comum'
import { senhaForte } from '@/domain/entidades/usuario'
import { problemaDoPeriodo } from '@/application/casos-de-uso/gestao/financeiro'
import type {
  RepositorioEmails,
  RepositorioImportacoes,
  RepositorioRecuperacaoSenha,
} from '@/application/portas/repositorio-integracoes'
import type {
  EnvioEmail,
  PedidoEnvioEmail,
  SituacaoLinha,
  TipoImportacao,
} from '@/domain/entidades/integracoes'
import type { Paginacao } from '@/domain/paginacao'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Relatórios por e-mail: o mesmo período e filtros da tela, mais destinatário, assunto e mensagem. */
export class EnviarRelatoriosPorEmail {
  private readonly repositorio: RepositorioEmails

  constructor(repositorio: RepositorioEmails) {
    this.repositorio = repositorio
  }

  habilitado() {
    return this.repositorio.habilitado()
  }

  enviar(pedido: PedidoEnvioEmail) {
    const problema = problemaDoPeriodo(pedido.desde, pedido.ate)
    if (problema) throw new Error(problema)
    const destinatario = pedido.destinatario.trim()
    if (!EMAIL.test(destinatario)) throw new Error('Informe um e-mail válido para o destinatário.')
    return this.repositorio.enviar({
      ...pedido,
      destinatario,
      assunto: pedido.assunto?.trim() || undefined,
      mensagem: pedido.mensagem?.trim() || undefined,
    })
  }

  reenviar(id: string) {
    return this.repositorio.reenviar(id)
  }

  listar(situacao: EnvioEmail['situacao'] | undefined, paginacao: Paginacao) {
    return this.repositorio.listar(situacao, dentroDosLimites(paginacao))
  }
}

export const TAMANHO_MAXIMO_PLANILHA = 5 * 1024 * 1024

/** Importação de planilhas em etapas: envio, mapeamento e prévia, confirmação. */
export class ImportarPlanilhas {
  private readonly repositorio: RepositorioImportacoes

  constructor(repositorio: RepositorioImportacoes) {
    this.repositorio = repositorio
  }

  enviar(tipo: TipoImportacao, arquivo: File) {
    if (!arquivo.name.toLowerCase().endsWith('.xlsx')) {
      throw new Error('Envie uma planilha do Excel (.xlsx).')
    }
    if (arquivo.size > TAMANHO_MAXIMO_PLANILHA) {
      throw new Error('A planilha tem mais de 5 MB. Divida em arquivos menores.')
    }
    return this.repositorio.enviar(tipo, arquivo)
  }

  previa(id: string, mapeamento: Record<string, string>) {
    const preenchido = Object.fromEntries(Object.entries(mapeamento).filter(([, coluna]) => coluna))
    return this.repositorio.previa(id, preenchido)
  }

  confirmar(id: string, confirmarRepeticao = false) {
    return this.repositorio.confirmar(id, confirmarRepeticao)
  }

  descartar(id: string) {
    return this.repositorio.descartar(id)
  }

  buscar(id: string) {
    return this.repositorio.buscar(id)
  }

  listar(paginacao: Paginacao) {
    return this.repositorio.listar(dentroDosLimites(paginacao))
  }

  linhas(id: string, situacao: SituacaoLinha | undefined, paginacao: Paginacao) {
    return this.repositorio.linhas(id, situacao, dentroDosLimites(paginacao))
  }

  modelo(tipo: TipoImportacao) {
    return this.repositorio.modelo(tipo)
  }
}

/** Recuperação de senha pelo e-mail cadastrado. */
export class RecuperarSenha {
  private readonly repositorio: RepositorioRecuperacaoSenha

  constructor(repositorio: RepositorioRecuperacaoSenha) {
    this.repositorio = repositorio
  }

  disponivel() {
    return this.repositorio.disponivel()
  }

  solicitar(identificador: string) {
    const valor = identificador.trim()
    if (!valor) throw new Error('Informe o seu usuário ou e-mail.')
    return this.repositorio.solicitar(valor)
  }

  redefinir(token: string, novaSenha: string, confirmacao: string) {
    if (!token) throw new Error('Link de redefinição incompleto. Abra de novo o link do e-mail.')
    if (!senhaForte(novaSenha)) throw new Error(MENSAGEM_REGRA_SENHA)
    if (novaSenha !== confirmacao) throw new Error('A confirmação não é igual à nova senha.')
    return this.repositorio.redefinir(token, novaSenha)
  }
}
