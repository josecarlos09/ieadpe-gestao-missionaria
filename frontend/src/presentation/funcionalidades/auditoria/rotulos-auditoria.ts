import {
  ROTULO_MOTIVO_FIM,
  ROTULO_PERFIL,
  ROTULO_SITUACAO_AGENTE,
  ROTULO_SITUACAO_TALAO,
  ROTULO_STATUS_USUARIO,
} from '@/presentation/componentes/rotulos-status'
import { formatarMoeda } from '@/presentation/lib/formatadores'

/** Como o histórico mostra tipos de registro, nomes de campo e valores gravados. */

const ENTIDADES: Record<string, string> = {
  USUARIO: 'Usuário',
  AGENTE: 'Agente',
  TALAO: 'Talão',
  PRESTACAO_CONTAS: 'Prestação de contas',
  AREA: 'Área',
  CONGREGACAO: 'Congregação',
  IMPORTACAO: 'Importação',
  EMAIL: 'E-mail',
  RELATORIO: 'Relatório',
  CONFIGURACAO: 'Configuração',
}

/** Nome legível do tipo de registro afetado (ex.: PRESTACAO_CONTAS → "Prestação de contas"). */
export function rotuloEntidade(entidade: string): string {
  if (ENTIDADES[entidade]) return ENTIDADES[entidade]
  const texto = entidade.toLowerCase().replaceAll('_', ' ')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** Nomes de campo com acento ou que não saem bem só separando as palavras. */
const CAMPOS: Record<string, string> = {
  situacao: 'Situação',
  numero: 'Número',
  valorFace: 'Valor da folha',
  valorRecebido: 'Valor recebido',
  quantidadeFolhas: 'Quantidade de folhas',
  folhasPagas: 'Folhas pagas',
  observacoes: 'Observações',
  congregacao: 'Congregação',
  area: 'Área',
  telefone: 'Telefone',
  email: 'E-mail',
  cpf: 'CPF',
  perfil: 'Perfil',
  status: 'Situação',
  talao: 'Talão',
  dataPrestacao: 'Data da prestação',
  dataEntrega: 'Data de entrega',
  motivoFim: 'Motivo do encerramento',
}

/** quantidadeFolhas → "Quantidade de folhas"; um campo desconhecido vira "Campo desconhecido". */
export function rotuloCampo(campo: string): string {
  if (CAMPOS[campo]) return CAMPOS[campo]
  const texto = campo
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ')
    .toLowerCase()
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/
const CAMPO_DINHEIRO = /^valor/i

type Rotulos = Record<string, string>
const como = (mapa: object) => mapa as Rotulos

/** Qual tabela de rótulos traduz o código gravado num campo (a situação depende do tipo de registro). */
function rotulosDoCampo(
  campo: string | undefined,
  entidade: string | undefined,
): Rotulos | undefined {
  if (campo === 'situacao') {
    if (entidade === 'TALAO') return como(ROTULO_SITUACAO_TALAO)
    if (entidade === 'AGENTE') return como(ROTULO_SITUACAO_AGENTE)
  }
  // FINANCEIRO saiu do sistema em 11/12/2026, mas continua gravado nos registros antigos do histórico.
  if (campo === 'perfil')
    return { ...como(ROTULO_PERFIL), FINANCEIRO: 'Financeiro (perfil extinto)' }
  if (campo === 'status') return como(ROTULO_STATUS_USUARIO)
  if (campo === 'motivoFim') return como(ROTULO_MOTIVO_FIM)
  return undefined
}

/**
 * Valor gravado como uma pessoa o leria: datas no formato brasileiro, dinheiro em reais e códigos (DISPONIVEL,
 * COM_AGENTE, COORDENACAO…) pelos mesmos rótulos usados no resto do sistema.
 */
export function valorLegivel(
  valor: unknown,
  contexto: { campo?: string; entidade?: string } = {},
): string {
  if (valor === null || valor === undefined || valor === '') return '—'
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não'
  if (typeof valor === 'number') {
    return contexto.campo && CAMPO_DINHEIRO.test(contexto.campo)
      ? formatarMoeda(valor)
      : String(valor)
  }
  if (typeof valor === 'string') {
    const rotulo = rotulosDoCampo(contexto.campo, contexto.entidade)?.[valor]
    if (rotulo) return rotulo
    const data = DATA_ISO.exec(valor)
    return data ? `${data[3]}/${data[2]}/${data[1]}` : valor
  }
  return JSON.stringify(valor)
}

/**
 * Como identificar o registro afetado para uma pessoa (e não pelo código): o nome, o número do talão ou o login
 * que o próprio retrato gravado traz. Sem nada disso, undefined (a tela mostra o código curto).
 */
export function nomeDoRegistro(estado: Record<string, unknown> | undefined): string | undefined {
  if (!estado) return undefined
  const texto = (valor: unknown) =>
    typeof valor === 'string' || typeof valor === 'number' ? String(valor).trim() : ''
  if (texto(estado.nome)) return texto(estado.nome)
  if (texto(estado.numero)) return `Talão nº ${texto(estado.numero)}`
  if (texto(estado.talao)) return `Talão nº ${texto(estado.talao)}`
  if (texto(estado.login)) return texto(estado.login)
  if (texto(estado.titulo)) return texto(estado.titulo)
  return undefined
}
