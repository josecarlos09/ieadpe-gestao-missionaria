/**
 * Erros que os casos de uso e a interface entendem.
 * A infraestrutura traduz respostas HTTP para estes tipos; a interface nunca olha código HTTP.
 */
export interface DetalhesErro {
  /** O que a pessoa pode fazer para resolver (ex.: "Diminua a quantidade ou registre entrada"). */
  orientacao?: string
  /** Código HTTP de origem, só para registro e testes. */
  status?: number
}

export class ErroAplicacao extends Error {
  readonly orientacao?: string
  readonly status?: number
  /** A API pediu para esperar antes de tentar de novo (cabeçalho Retry-After em 429/503), em ms. */
  tentarAposMs?: number

  constructor(mensagem: string, detalhes: DetalhesErro = {}) {
    super(mensagem)
    this.name = new.target.name
    this.orientacao = detalhes.orientacao
    this.status = detalhes.status
  }
}

/** Campos inválidos. `campos` tem uma mensagem por campo (ex.: { nome: 'O nome é obrigatório.' }). */
export class ErroValidacao extends ErroAplicacao {
  readonly campos: Readonly<Record<string, string>>

  constructor(mensagem: string, campos: Record<string, string> = {}, detalhes: DetalhesErro = {}) {
    super(mensagem, detalhes)
    this.campos = campos
  }
}

/** Regra de negócio recusada pela API (por exemplo, senha atual que não confere). */
export class ErroRegraNegocio extends ErroAplicacao {}

/** Limite de tentativas de login atingido (HTTP 429): esperar {@link ErroAplicacao.tentarAposMs}. */
export class ErroMuitasTentativas extends ErroRegraNegocio {}

/** Sem sessão válida: token ausente, inválido ou expirado, ou login recusado. */
export class ErroNaoAutenticado extends ErroAplicacao {}

/** O perfil do usuário não pode executar a operação. */
export class ErroAcessoNegado extends ErroAplicacao {}

export class ErroNaoEncontrado extends ErroAplicacao {}

/** Conflito: CPF repetido, exclusão com vínculos, alteração simultânea do estoque. */
export class ErroConflito extends ErroAplicacao {}

/** API fora do ar, falha de rede ou erro interno do servidor. */
export class ErroIndisponivel extends ErroAplicacao {}

/**
 * A resposta não chegou a tempo (internet lenta). Não vale repetir sozinho: cada tentativa
 * já esperou bastante, e num salvamento a API pode ter gravado mesmo sem responder.
 */
export class ErroTempoEsgotado extends ErroIndisponivel {}
