import type {
  FiltrosPainel,
  FiltrosPrestacoes,
  RepositorioMeFinanceiro,
  RepositorioPainel,
  RepositorioPrestacoes,
  RepositorioRelatorios,
} from '@/application/portas/repositorio-financeiro'
import type { FiltrosRelatorio, NovaPrestacao, TipoRelatorio } from '@/domain/entidades/financeiro'
import type { Paginacao } from '@/domain/paginacao'

import { dentroDosLimites, semCamposVazios } from '../comum'

/** Limite da API para relatórios. */
export const DIAS_MAXIMOS_RELATORIO = 366

/** Diferença em dias (inclusiva) entre duas datas locais. */
export function diasNoPeriodo(desde: Date, ate: Date): number {
  const um = Date.UTC(desde.getFullYear(), desde.getMonth(), desde.getDate())
  const dois = Date.UTC(ate.getFullYear(), ate.getMonth(), ate.getDate())
  return Math.round((dois - um) / 86_400_000) + 1
}

/** Mensagem para o período, ou undefined se está bom. */
export function problemaDoPeriodo(desde: Date | undefined, ate: Date | undefined): string | undefined {
  if (!desde || !ate) return 'Informe o período.'
  const dias = diasNoPeriodo(desde, ate)
  if (dias < 1) return 'A data final é anterior à inicial.'
  if (dias > DIAS_MAXIMOS_RELATORIO) return 'O período pode ter no máximo 366 dias.'
  return undefined
}

export class GerenciarPrestacoes {
  private readonly repositorio: RepositorioPrestacoes

  constructor(repositorio: RepositorioPrestacoes) {
    this.repositorio = repositorio
  }

  listar(filtros: FiltrosPrestacoes, paginacao: Paginacao<'dataPrestacao'>) {
    return this.repositorio.listar(semCamposVazios(filtros), dentroDosLimites(paginacao))
  }

  total(filtros: FiltrosPrestacoes) {
    return this.repositorio.total(semCamposVazios({ ...filtros, estornada: undefined }))
  }

  /** Só vão os talões com folhas (> 0); se nenhum tiver, nada é enviado. */
  registrar(nova: NovaPrestacao) {
    const itens = nova.itens.filter((item) => item.quantidadeFolhas > 0)
    if (itens.length === 0) throw new Error('Informe as folhas vendidas de ao menos um talão.')
    return this.repositorio.registrar({ ...nova, itens })
  }

  estornar(id: string, motivo: string) {
    const limpo = motivo.trim()
    if (!limpo) throw new Error('Informe o motivo do estorno.')
    return this.repositorio.estornar(id, limpo)
  }
}

export class ConsultarPainel {
  private readonly repositorio: RepositorioPainel

  constructor(repositorio: RepositorioPainel) {
    this.repositorio = repositorio
  }

  carregar(filtros: FiltrosPainel) {
    return this.repositorio.carregar(semCamposVazios(filtros))
  }
}

export class GerarRelatorios {
  private readonly repositorio: RepositorioRelatorios

  constructor(repositorio: RepositorioRelatorios) {
    this.repositorio = repositorio
  }

  gerar(tipo: TipoRelatorio, filtros: FiltrosRelatorio) {
    const problema = problemaDoPeriodo(filtros.desde, filtros.ate)
    if (problema) throw new Error(problema)
    return this.repositorio.gerar(tipo, semCamposVazios(filtros) as FiltrosRelatorio)
  }

  arquivo(tipo: TipoRelatorio, filtros: FiltrosRelatorio, formato: 'pdf' | 'xlsx') {
    const problema = problemaDoPeriodo(filtros.desde, filtros.ate)
    if (problema) throw new Error(problema)
    return this.repositorio.arquivo(tipo, semCamposVazios(filtros) as FiltrosRelatorio, formato)
  }
}

export class MeuFinanceiro {
  private readonly repositorio: RepositorioMeFinanceiro

  constructor(repositorio: RepositorioMeFinanceiro) {
    this.repositorio = repositorio
  }

  minhasPrestacoes(paginacao: Paginacao<'dataPrestacao'>, desde?: Date, ate?: Date) {
    return this.repositorio.minhasPrestacoes(dentroDosLimites(paginacao), desde, ate)
  }

  meuResumo() {
    return this.repositorio.meuResumo()
  }

  minhasEntregas() {
    return this.repositorio.minhasEntregas()
  }
}
