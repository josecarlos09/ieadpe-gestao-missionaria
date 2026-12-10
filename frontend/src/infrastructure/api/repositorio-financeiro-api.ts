import type { Arquivo } from '@/application/portas/arquivo'
import type {
  FiltrosPainel,
  FiltrosPrestacoes,
  RepositorioMeFinanceiro,
  RepositorioPainel,
  RepositorioPrestacoes,
  RepositorioRelatorios,
} from '@/application/portas/repositorio-financeiro'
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
  ValorAgrupado,
} from '@/domain/entidades/financeiro'
import type { Paginacao } from '@/domain/paginacao'

import type { ClienteHttp, ParametrosConsulta } from '../http/cliente-http'
import type { DataApi, DataHoraApi, PaginaDto } from './dtos'
import { escreverData, lerData, lerDataHora } from './mapeadores/datas'
import { escreverPaginacao, lerPagina } from './mapeadores/paginacao'

interface Ref {
  id: string
  nome: string
}

export interface PrestacaoDto {
  id: string
  talao: { id: string; numero: string; valorFace: number }
  agente: Ref
  congregacao: Ref
  area: Ref
  dataPrestacao: DataApi
  quantidadeFolhas: number
  valorUnitario: number
  valorTotal: number
  finalizaTalao: boolean
  origem: 'MANUAL' | 'IMPORTACAO'
  observacoes?: string | null
  registradoPor?: string | null
  registradoEm: DataHoraApi
  estornada: boolean
  estornadaEm?: DataHoraApi | null
  estornadaPor?: string | null
  motivoEstorno?: string | null
}

export function lerPrestacao(dto: PrestacaoDto): Prestacao {
  return {
    id: dto.id,
    talao: { ...dto.talao, valorFace: Number(dto.talao.valorFace) },
    agente: dto.agente,
    congregacao: dto.congregacao,
    area: dto.area,
    dataPrestacao: lerData(dto.dataPrestacao),
    quantidadeFolhas: dto.quantidadeFolhas,
    valorUnitario: Number(dto.valorUnitario),
    valorTotal: Number(dto.valorTotal),
    finalizaTalao: dto.finalizaTalao,
    origem: dto.origem,
    observacoes: dto.observacoes ?? undefined,
    registradoPor: dto.registradoPor ?? undefined,
    registradoEm: lerDataHora(dto.registradoEm),
    estornada: dto.estornada,
    estornadaEm: dto.estornadaEm ? lerDataHora(dto.estornadaEm) : undefined,
    estornadaPor: dto.estornadaPor ?? undefined,
    motivoEstorno: dto.motivoEstorno ?? undefined,
  }
}

/** Datas viram AAAA-MM-DD; o resto vai como está. */
function parametros(filtros: object): ParametrosConsulta {
  return Object.fromEntries(
    Object.entries(filtros).map(([chave, valor]) => [chave, valor instanceof Date ? escreverData(valor) : valor]),
  ) as ParametrosConsulta
}

const ORDEM = { dataPrestacao: 'dataPrestacao' } as const

export class RepositorioPrestacoesApi implements RepositorioPrestacoes {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async listar(filtros: FiltrosPrestacoes, paginacao: Paginacao<'dataPrestacao'>) {
    const dto = await this.http.requisitar<PaginaDto<PrestacaoDto>>('/prestacoes', {
      parametros: { ...parametros(filtros), ...escreverPaginacao(paginacao, ORDEM) },
    })
    return lerPagina(dto, lerPrestacao)
  }

  async total(filtros: FiltrosPrestacoes): Promise<TotalPrestacoes> {
    const dto = await this.http.requisitar<TotalPrestacoes>('/prestacoes/total', { parametros: parametros(filtros) })
    return { quantidade: dto.quantidade, folhas: dto.folhas, valor: Number(dto.valor) }
  }

  async registrar(nova: NovaPrestacao) {
    const dtos = await this.http.requisitar<PrestacaoDto[]>('/prestacoes', {
      metodo: 'POST',
      corpo: {
        agenteId: nova.agenteId,
        dataPrestacao: nova.dataPrestacao ? escreverData(nova.dataPrestacao) : undefined,
        itens: nova.itens,
      },
    })
    return dtos.map(lerPrestacao)
  }

  async estornar(id: string, motivo: string) {
    return lerPrestacao(
      await this.http.requisitar<PrestacaoDto>(`/prestacoes/${encodeURIComponent(id)}/estorno`, {
        metodo: 'POST',
        corpo: { motivo },
      }),
    )
  }
}

interface PainelDto extends Omit<Painel, 'desde' | 'ate' | 'ultimasPrestacoes'> {
  desde: DataApi
  ate: DataApi
  ultimasPrestacoes: PrestacaoDto[]
}

const numerosDe = (lista: ValorAgrupado[]) =>
  lista.map((item) => ({ ...item, valor: Number(item.valor), folhas: Number(item.folhas) }))

export class RepositorioPainelApi implements RepositorioPainel {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async carregar(filtros: FiltrosPainel): Promise<Painel> {
    const dto = await this.http.requisitar<PainelDto>('/painel', { parametros: parametros(filtros) })
    const indicadores = Object.fromEntries(
      Object.entries(dto.indicadores).map(([chave, valor]) => [chave, Number(valor)]),
    ) as Painel['indicadores']
    return {
      ...dto,
      desde: lerData(dto.desde),
      ate: lerData(dto.ate),
      indicadores,
      evolucaoMensal: dto.evolucaoMensal.map((m) => ({ ...m, valor: Number(m.valor), folhas: Number(m.folhas) })),
      porArea: numerosDe(dto.porArea),
      porCongregacao: numerosDe(dto.porCongregacao),
      desempenhoAgentes: numerosDe(dto.desempenhoAgentes),
      ultimasPrestacoes: dto.ultimasPrestacoes.map(lerPrestacao),
    }
  }
}

interface RelatorioDto extends Omit<Relatorio, 'geradoEm'> {
  geradoEm: DataHoraApi
}

export class RepositorioRelatoriosApi implements RepositorioRelatorios {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async gerar(tipo: TipoRelatorio, filtros: FiltrosRelatorio): Promise<Relatorio> {
    const dto = await this.http.requisitar<RelatorioDto>(`/relatorios/${tipo}`, { parametros: parametros(filtros) })
    return { ...dto, geradoEm: lerDataHora(dto.geradoEm) }
  }

  arquivo(tipo: TipoRelatorio, filtros: FiltrosRelatorio, formato: 'pdf' | 'xlsx'): Promise<Arquivo> {
    return this.http.baixarArquivo(`/relatorios/${tipo}/arquivo`, { ...parametros(filtros), formato })
  }
}

export class RepositorioMeFinanceiroApi implements RepositorioMeFinanceiro {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async minhasPrestacoes(paginacao: Paginacao<'dataPrestacao'>, desde?: Date, ate?: Date) {
    const dto = await this.http.requisitar<PaginaDto<PrestacaoDto>>('/me/prestacoes', {
      parametros: { ...parametros({ desde, ate }), ...escreverPaginacao(paginacao, ORDEM) },
    })
    return lerPagina(dto, lerPrestacao)
  }

  async meuResumo(): Promise<MeuResumo> {
    const dto = await this.http.requisitar<MeuResumo>('/me/resumo')
    return Object.fromEntries(Object.entries(dto).map(([k, v]) => [k, Number(v)])) as unknown as MeuResumo
  }

  async minhasEntregas(): Promise<MinhaEntrega[]> {
    const dtos = await this.http.requisitar<
      {
        id: string
        talao: { id: string; numero: string; valorFace: number }
        inicio: DataHoraApi
        fim?: DataHoraApi | null
        motivoFim?: MinhaEntrega['motivoFim'] | null
      }[]
    >('/me/entregas')
    return dtos.map((d) => ({
      id: d.id,
      talao: { ...d.talao, valorFace: Number(d.talao.valorFace) },
      inicio: lerDataHora(d.inicio),
      fim: d.fim ? lerDataHora(d.fim) : undefined,
      motivoFim: d.motivoFim ?? undefined,
    }))
  }
}
