import {
  ErroAcessoNegado,
  type ErroAplicacao,
  ErroConflito,
  ErroIndisponivel,
  ErroNaoAutenticado,
  ErroNaoEncontrado,
  ErroMuitasTentativas,
  ErroRegraNegocio,
  ErroValidacao,
} from '@/application/erros'

/**
 * Formato único de erro da API (ErroRecordResponse, com @JsonInclude NON_NULL):
 * GlobalExceptionHandler, AutenticacaoEntryPointImpl (401) e AccessDeniedHandlerImpl (403).
 */
export interface RespostaErroApi {
  codigoErro: number
  mensagemErro: string
  detalhesErro?: Record<string, string>
}

export function ehRespostaErroApi(corpo: unknown): corpo is RespostaErroApi {
  return (
    typeof corpo === 'object' &&
    corpo !== null &&
    typeof (corpo as RespostaErroApi).codigoErro === 'number' &&
    typeof (corpo as RespostaErroApi).mensagemErro === 'string'
  )
}

/** Quando a API não manda corpo (raro) ou manda algo que não é o formato padrão. */
const PADRAO: Record<number, { mensagem: string; orientacao: string }> = {
  400: {
    mensagem: 'Os dados enviados não são válidos.',
    orientacao: 'Revise as informações e tente de novo.',
  },
  401: {
    mensagem: 'Sua sessão expirou.',
    orientacao: 'Entre novamente com seu usuário e senha.',
  },
  403: {
    mensagem: 'Seu perfil não tem permissão para esta operação.',
    orientacao: 'Se precisar dela, fale com a coordenação do departamento.',
  },
  404: {
    mensagem: 'Registro não encontrado.',
    orientacao: 'Ele pode ter sido excluído. Atualize a lista e tente de novo.',
  },
  405: { mensagem: 'Operação não suportada.', orientacao: 'Avise o suporte técnico.' },
  409: {
    mensagem: 'A operação conflita com o estado atual dos dados.',
    orientacao: 'Atualize a tela e tente de novo.',
  },
  412: {
    mensagem: 'Este registro foi alterado por outra pessoa depois que você abriu a tela.',
    orientacao: 'Recarregue a página para ver a versão atual e refaça a alteração.',
  },
  415: { mensagem: 'Formato de dados não suportado.', orientacao: 'Avise o suporte técnico.' },
  422: {
    mensagem: 'A operação não é permitida pelas regras do sistema.',
    orientacao: 'Confira a situação do registro e tente outro caminho.',
  },
  429: {
    mensagem: 'Muitas tentativas seguidas.',
    orientacao: 'Aguarde alguns minutos antes de tentar de novo.',
  },
  500: {
    mensagem: 'O servidor encontrou um erro.',
    orientacao: 'Tente de novo em instantes. Se continuar, avise o suporte técnico.',
  },
  503: {
    mensagem: 'O sistema está temporariamente indisponível.',
    orientacao: 'Nada foi gravado. Aguarde alguns segundos e tente de novo.',
  },
}

interface MensagemConhecida {
  padrao: RegExp
  mensagem: (achado: RegExpMatchArray) => string
  orientacao: string
}

/**
 * Mensagens reais da API (IllegalArgumentException, IllegalStateException, NotFoundException e
 * handlers do GlobalExceptionHandler), com texto claro e o que fazer para resolver.
 * O padrão é testado depois de tirar o prefixo técnico ("Argumento ilegal: ", "Estado ilegal: ").
 */
const CONHECIDAS: MensagemConhecida[] = [
  {
    padrao: /pelo menos um ADMIN ativo/i,
    mensagem: (a) => a.input ?? 'O sistema precisa de pelo menos um ADMIN ativo.',
    orientacao: 'Cadastre ou reative outro ADMIN antes de fazer esta mudança.',
  },
  {
    padrao: /n[ãa]o pode alterar o pr[óo]prio perfil/i,
    mensagem: (a) => a.input ?? 'Você não pode alterar o próprio perfil ou situação.',
    orientacao: 'Peça a outra pessoa da administração, se for necessário.',
  },
  {
    padrao: /trocar a pr[óo]pria senha, use Minha conta/i,
    mensagem: (a) => a.input ?? 'Para trocar a própria senha, use Minha conta.',
    orientacao: 'Abra o menu com o seu nome e escolha Alterar minha senha.',
  },
  {
    padrao: /j[áa] existe um usu[áa]rio com este login/i,
    mensagem: (a) => a.input ?? 'Já existe um usuário com este login.',
    orientacao: 'Escolha outro login (maiúsculas e minúsculas contam como iguais).',
  },
  {
    padrao: /senha atual n[ãa]o confere/i,
    mensagem: (a) => a.input ?? 'A senha atual não confere.',
    orientacao: 'Digite a senha que você usa hoje para entrar.',
  },
  {
    padrao: /alterado por outra opera[çc][ãa]o/i,
    mensagem: () => 'Outra pessoa alterou este registro depois que você o abriu.',
    orientacao: 'Recarregue os dados e repita a alteração.',
  },
  {
    padrao: /^Viola[çc][ãa]o de integridade/i,
    mensagem: () => 'A operação esbarra em dados já ligados a outros registros.',
    orientacao: 'Confira se algum dado está repetido ou em uso.',
  },
  {
    padrao: /n[ãa]o encontrad[oa]/i,
    mensagem: (a) => paraFrase((a.input ?? '').replace(/^ERRO,\s*/i, '')),
    orientacao: 'Ele pode ter sido alterado por outra pessoa. Atualize a lista.',
  },
  {
    padrao: /^Usu[áa]rio inativo/i,
    mensagem: (a) => a.input ?? 'Usuário inativo.',
    orientacao: 'Procure a coordenação do departamento para reativar o acesso.',
  },
  {
    padrao: /^Login ou senha inv[áa]lidos/i,
    mensagem: (a) => a.input ?? 'Login ou senha inválidos.',
    orientacao: 'Confira o usuário e a senha (na senha, maiúsculas fazem diferença).',
  },
  {
    padrao: /data final .* n[ãa]o pode ser anterior/i,
    mensagem: () => 'A data final não pode ser anterior à inicial.',
    orientacao: 'Ajuste o período.',
  },
  {
    padrao: /per[íi]odo pode ter no m[áa]ximo/i,
    mensagem: (a) => a.input ?? 'Período longo demais.',
    orientacao: 'Escolha um período menor.',
  },
]

/** "ESTOQUE INSUFICIENTE!" → "Estoque insuficiente." (a API usa caixa alta em várias regras). */
export function paraFrase(texto: string): string {
  const limpo = texto.trim()
  const letras = limpo.replace(/[^A-Za-zÀ-ÿ]/g, '')
  const maiusculas = letras.replace(/[^A-ZÀ-Þ]/g, '').length
  if (letras.length === 0 || maiusculas / letras.length < 0.7) return limpo
  const minusculo = limpo.toLocaleLowerCase('pt-BR').replace(/!+$/, '.')
  return minusculo.charAt(0).toLocaleUpperCase('pt-BR') + minusculo.slice(1)
}

/** A API prefixa regras de negócio com "Argumento ilegal: " / "Estado ilegal: ". */
function limparPrefixoTecnico(mensagem: string): string {
  return mensagem.replace(/^(Argumento ilegal|Estado ilegal):\s*/i, '').trim()
}

function interpretar(
  status: number,
  mensagemApi: string | undefined,
): { mensagem: string; orientacao?: string } {
  const padrao = PADRAO[status] ?? (status >= 500 ? PADRAO[500] : undefined)
  if (!mensagemApi) {
    return { mensagem: padrao?.mensagem ?? 'Erro inesperado.', orientacao: padrao?.orientacao }
  }
  const limpa = limparPrefixoTecnico(mensagemApi)
  for (const conhecida of CONHECIDAS) {
    const achado = limpa.match(conhecida.padrao)
    if (achado) {
      return { mensagem: paraFrase(conhecida.mensagem(achado)), orientacao: conhecida.orientacao }
    }
  }
  return { mensagem: paraFrase(limpa), orientacao: padrao?.orientacao }
}

/** Converte uma resposta HTTP de erro no erro de aplicação correspondente. */
export function traduzirErro(status: number, corpo: unknown): ErroAplicacao {
  const erroApi = ehRespostaErroApi(corpo) ? corpo : undefined
  const detalhes = erroApi?.detalhesErro
  const temDetalhes = Boolean(detalhes && Object.keys(detalhes).length > 0)
  // 500: a mensagem da API é genérica de propósito; não expõe detalhes internos.
  const { mensagem, orientacao } = interpretar(
    status,
    status >= 500 ? undefined : erroApi?.mensagemErro,
  )
  const extras = { orientacao, status }

  switch (status) {
    case 400:
    case 415:
      return temDetalhes
        ? new ErroValidacao(mensagem, detalhes, {
            status,
            orientacao: 'Corrija os campos indicados e tente de novo.',
          })
        : new ErroRegraNegocio(mensagem, extras)
    case 401:
      return new ErroNaoAutenticado(mensagem, extras)
    case 403:
      // PermissaoNegadaException pode trazer os campos bloqueados em detalhesErro.
      return new ErroAcessoNegado(mensagem, extras)
    case 404:
      return new ErroNaoEncontrado(mensagem, extras)
    case 409:
      // Dado que já pertence a outro registro (CPF ou celular de outro cliente): o campo vem em detalhesErro,
      // para a tela marcar o campo certo.
      return temDetalhes
        ? new ErroValidacao(mensagem, detalhes, extras)
        : new ErroConflito(mensagem, extras)
    case 412:
      // 412: If-Match com versão desatualizada (alguém gravou antes).
      return new ErroConflito(mensagem, extras)
    case 429:
      // Limite de tentativas de login (LimiteTentativasLogin).
      return new ErroMuitasTentativas(mensagem, extras)
    case 422:
      return temDetalhes
        ? new ErroValidacao(mensagem, detalhes, extras)
        : new ErroRegraNegocio(mensagem, extras)
    default:
      return new ErroIndisponivel(mensagem, extras)
  }
}
