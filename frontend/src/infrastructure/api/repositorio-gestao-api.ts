import type { Arquivo } from '@/application/portas/arquivo'
import type {
  CampoOrdenacaoAgente,
  CampoOrdenacaoTalao,
  FiltrosAgentes,
  FiltrosCadastroApoio,
  FiltrosTaloes,
  RepositorioAgentes,
  RepositorioCadastrosApoio,
  RepositorioMe,
  RepositorioTaloes,
} from '@/application/portas/repositorio-gestao'
import type {
  AcessoAgente,
  Agente,
  Associacao,
  CadastroApoio,
  DadosCadastroApoio,
  DadosAgente,
  DadosTalao,
  MeuTalao,
  MotivoFim,
  SituacaoAgente,
  SituacaoTalao,
  Talao,
  TipoCadastroApoio,
} from '@/domain/entidades/gestao'
import type { Pagina, Paginacao } from '@/domain/paginacao'

import type { ClienteHttp } from '../http/cliente-http'
import type { DataApi, DataHoraApi, PaginaDto } from './dtos'
import { soDigitos } from '@/domain/documentos'

import { escreverData, lerData, lerDataHora } from './mapeadores/datas'
import { escreverPaginacao, lerPagina } from './mapeadores/paginacao'

interface ReferenciaDto {
  id: string
  nome: string
}

export interface CadastroApoioDto {
  id: string
  nome: string
  ativo: boolean
  versao: number
  area?: { id: string; nome: string; ativo: boolean } | null
  totalCongregacoes?: number | null
}

export interface AgenteDto {
  id: string
  nome: string
  cpf?: string | null
  telefone?: string | null
  email?: string | null
  congregacao: ReferenciaDto
  area: ReferenciaDto
  situacao: SituacaoAgente
  dataCadastro: DataApi
  observacoes?: string | null
  usuarioLogin?: string | null
  quantidadeTaloesComAgente: number
  versao: number
}

export interface TalaoDto {
  id: string
  numero: string
  valorFace: number
  situacao: SituacaoTalao
  agenteAtual?: ReferenciaDto | null
  observacoes?: string | null
  criadoEm: DataHoraApi
  versao: number
  entregueEm?: DataHoraApi | null
}

export interface AssociacaoDto {
  id: string
  agente: ReferenciaDto
  inicio: DataHoraApi
  fim?: DataHoraApi | null
  motivoFim?: MotivoFim | null
  responsavel?: string | null
}

export interface MeuTalaoDto {
  id: string
  numero: string
  valorFace: number
  situacao: SituacaoTalao
  comigo: boolean
}

const opcional = (valor: string | null | undefined) => valor ?? undefined
const textoOuNada = (valor: string | undefined) => (valor?.trim() ? valor.trim() : undefined)

export function lerCadastroApoio(dto: CadastroApoioDto): CadastroApoio {
  return {
    id: dto.id,
    nome: dto.nome,
    ativo: dto.ativo,
    versao: dto.versao,
    area: dto.area ?? undefined,
    totalCongregacoes: dto.totalCongregacoes ?? undefined,
  }
}

export function lerAgente(dto: AgenteDto): Agente {
  return {
    id: dto.id,
    nome: dto.nome,
    cpf: opcional(dto.cpf),
    telefone: opcional(dto.telefone),
    email: opcional(dto.email),
    congregacao: dto.congregacao,
    area: dto.area,
    situacao: dto.situacao,
    dataCadastro: lerData(dto.dataCadastro),
    observacoes: opcional(dto.observacoes),
    usuarioLogin: opcional(dto.usuarioLogin),
    quantidadeTaloesComAgente: dto.quantidadeTaloesComAgente,
    versao: dto.versao,
  }
}

export function lerTalao(dto: TalaoDto): Talao {
  return {
    id: dto.id,
    numero: dto.numero,
    valorFace: Number(dto.valorFace),
    situacao: dto.situacao,
    agenteAtual: dto.agenteAtual ?? undefined,
    observacoes: opcional(dto.observacoes),
    criadoEm: lerDataHora(dto.criadoEm),
    versao: dto.versao,
    entregueEm: dto.entregueEm ? lerDataHora(dto.entregueEm) : undefined,
  }
}

export function lerAssociacao(dto: AssociacaoDto): Associacao {
  return {
    id: dto.id,
    agente: dto.agente,
    inicio: lerDataHora(dto.inicio),
    fim: dto.fim ? lerDataHora(dto.fim) : undefined,
    motivoFim: dto.motivoFim ?? undefined,
    responsavel: opcional(dto.responsavel),
  }
}

export function lerMeuTalao(dto: MeuTalaoDto): MeuTalao {
  return { ...dto, valorFace: Number(dto.valorFace) }
}

function escreverAgente(dados: DadosAgente) {
  return {
    nome: dados.nome.trim(),
    cpf: soDigitos(dados.cpf) || undefined,
    telefone: soDigitos(dados.telefone) || undefined,
    email: textoOuNada(dados.email),
    congregacaoId: dados.congregacaoId,
    areaId: dados.areaId,
    dataCadastro: dados.dataCadastro ? escreverData(dados.dataCadastro) : undefined,
    observacoes: textoOuNada(dados.observacoes),
    acesso: dados.acesso
      ? { login: dados.acesso.login.trim(), senha: dados.acesso.senha }
      : undefined,
  }
}

function escreverTalao(dados: DadosTalao) {
  return {
    numero: dados.numero.trim(),
    valorFace: dados.valorFace,
    observacoes: textoOuNada(dados.observacoes),
  }
}

const versao = (v: number) => ({ 'If-Match': `"${v}"` })
const id = (valor: string) => encodeURIComponent(valor)

export class RepositorioCadastrosApoioApi implements RepositorioCadastrosApoio {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async listar(
    tipo: TipoCadastroApoio,
    filtros: FiltrosCadastroApoio,
    paginacao: Paginacao<'nome'>,
    sinal?: AbortSignal,
  ): Promise<Pagina<CadastroApoio>> {
    const dto = await this.http.requisitar<PaginaDto<CadastroApoioDto>>(`/${tipo}`, {
      parametros: { ...filtros, ...escreverPaginacao(paginacao, { nome: 'nome' }) },
      sinal,
    })
    return lerPagina(dto, lerCadastroApoio)
  }

  async buscar(tipo: TipoCadastroApoio, chave: string): Promise<CadastroApoio> {
    return lerCadastroApoio(await this.http.requisitar<CadastroApoioDto>(`/${tipo}/${id(chave)}`))
  }

  async criar(tipo: TipoCadastroApoio, dados: DadosCadastroApoio): Promise<CadastroApoio> {
    return lerCadastroApoio(
      await this.http.requisitar<CadastroApoioDto>(`/${tipo}`, { metodo: 'POST', corpo: dados }),
    )
  }

  async atualizar(tipo: TipoCadastroApoio, chave: string, dados: DadosCadastroApoio, v: number) {
    return lerCadastroApoio(
      await this.http.requisitar<CadastroApoioDto>(`/${tipo}/${id(chave)}`, {
        metodo: 'PUT',
        corpo: dados,
        cabecalhos: versao(v),
      }),
    )
  }

  async excluir(tipo: TipoCadastroApoio, chave: string): Promise<void> {
    await this.http.requisitar<void>(`/${tipo}/${id(chave)}`, { metodo: 'DELETE' })
  }

  async alterarAtivo(tipo: TipoCadastroApoio, chave: string, ativo: boolean) {
    return lerCadastroApoio(
      await this.http.requisitar<CadastroApoioDto>(`/${tipo}/${id(chave)}/ativo`, {
        metodo: 'PATCH',
        corpo: { ativo },
      }),
    )
  }
}

const ORDEM_AGENTES: Record<CampoOrdenacaoAgente, string> = {
  nome: 'nome',
  dataCadastro: 'dataCadastro',
}

export class RepositorioAgentesApi implements RepositorioAgentes {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async listar(filtros: FiltrosAgentes, paginacao: Paginacao<CampoOrdenacaoAgente>) {
    const dto = await this.http.requisitar<PaginaDto<AgenteDto>>('/agentes', {
      parametros: { ...filtros, ...escreverPaginacao(paginacao, ORDEM_AGENTES) },
    })
    return lerPagina(dto, lerAgente)
  }

  async buscar(chave: string) {
    return lerAgente(await this.http.requisitar<AgenteDto>(`/agentes/${id(chave)}`))
  }

  async cadastrar(dados: DadosAgente) {
    return lerAgente(
      await this.http.requisitar<AgenteDto>('/agentes', {
        metodo: 'POST',
        corpo: escreverAgente(dados),
      }),
    )
  }

  async atualizar(chave: string, dados: DadosAgente, v: number) {
    return lerAgente(
      await this.http.requisitar<AgenteDto>(`/agentes/${id(chave)}`, {
        metodo: 'PUT',
        corpo: escreverAgente({ ...dados, acesso: undefined }),
        cabecalhos: versao(v),
      }),
    )
  }

  async alterarSituacao(chave: string, situacao: SituacaoAgente) {
    return lerAgente(
      await this.http.requisitar<AgenteDto>(`/agentes/${id(chave)}/situacao`, {
        metodo: 'PATCH',
        corpo: { situacao },
      }),
    )
  }

  async criarAcesso(chave: string, acesso: AcessoAgente) {
    return lerAgente(
      await this.http.requisitar<AgenteDto>(`/agentes/${id(chave)}/acesso`, {
        metodo: 'POST',
        corpo: acesso,
      }),
    )
  }

  async excluir(chave: string) {
    await this.http.requisitar<void>(`/agentes/${id(chave)}`, { metodo: 'DELETE' })
  }
}

const ORDEM_TALOES: Record<CampoOrdenacaoTalao, string> = {
  numero: 'numero',
  valorFace: 'valorFace',
  criadoEm: 'criadoEm',
}

export class RepositorioTaloesApi implements RepositorioTaloes {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async listar(filtros: FiltrosTaloes, paginacao: Paginacao<CampoOrdenacaoTalao>) {
    const dto = await this.http.requisitar<PaginaDto<TalaoDto>>('/taloes', {
      parametros: { ...filtros, ...escreverPaginacao(paginacao, ORDEM_TALOES) },
    })
    return lerPagina(dto, lerTalao)
  }

  async buscar(chave: string) {
    return lerTalao(await this.http.requisitar<TalaoDto>(`/taloes/${id(chave)}`))
  }

  async cadastrar(dados: DadosTalao) {
    return lerTalao(
      await this.http.requisitar<TalaoDto>('/taloes', {
        metodo: 'POST',
        corpo: escreverTalao(dados),
      }),
    )
  }

  async atualizar(chave: string, dados: DadosTalao, v: number) {
    return lerTalao(
      await this.http.requisitar<TalaoDto>(`/taloes/${id(chave)}`, {
        metodo: 'PUT',
        corpo: escreverTalao(dados),
        cabecalhos: versao(v),
      }),
    )
  }

  async alterarAtivo(chave: string, ativo: boolean) {
    return lerTalao(
      await this.http.requisitar<TalaoDto>(`/taloes/${id(chave)}/ativo`, {
        metodo: 'PATCH',
        corpo: { ativo },
      }),
    )
  }

  async associar(chave: string, agenteId: string, transferir: boolean) {
    return lerTalao(
      await this.http.requisitar<TalaoDto>(`/taloes/${id(chave)}/associacao`, {
        metodo: 'POST',
        corpo: { agenteId, transferir },
      }),
    )
  }

  async encerrar(chave: string, motivo: 'DEVOLUCAO' | 'FINALIZACAO') {
    return lerTalao(
      await this.http.requisitar<TalaoDto>(`/taloes/${id(chave)}/associacao/encerrar`, {
        metodo: 'POST',
        corpo: { motivo },
      }),
    )
  }

  async historico(chave: string): Promise<Associacao[]> {
    return (await this.http.requisitar<AssociacaoDto[]>(`/taloes/${id(chave)}/associacoes`)).map(
      lerAssociacao,
    )
  }

  async excluir(chave: string) {
    await this.http.requisitar<void>(`/taloes/${id(chave)}`, { metodo: 'DELETE' })
  }

  extrato(chave: string): Promise<Arquivo> {
    return this.http.baixarArquivo(`/taloes/${id(chave)}/extrato.pdf`)
  }
}

export class RepositorioMeApi implements RepositorioMe {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async meuCadastro() {
    return lerAgente(await this.http.requisitar<AgenteDto>('/me/agente'))
  }

  async meusTaloes(situacao: SituacaoTalao | undefined, paginacao: Paginacao<'numero'>) {
    const dto = await this.http.requisitar<PaginaDto<MeuTalaoDto>>('/me/taloes', {
      parametros: { situacao, ...escreverPaginacao(paginacao, { numero: 'numero' }) },
    })
    return lerPagina(dto, lerMeuTalao)
  }

  async meuTalao(chave: string) {
    return lerMeuTalao(await this.http.requisitar<MeuTalaoDto>(`/me/taloes/${id(chave)}`))
  }

  async minhasAssociacoes(chave: string) {
    return (await this.http.requisitar<AssociacaoDto[]>(`/me/taloes/${id(chave)}/associacoes`)).map(
      lerAssociacao,
    )
  }

  meuExtrato(chave: string): Promise<Arquivo> {
    return this.http.baixarArquivo(`/me/taloes/${id(chave)}/extrato.pdf`)
  }
}
