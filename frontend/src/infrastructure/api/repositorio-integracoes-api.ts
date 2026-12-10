import type { Arquivo } from '@/application/portas/arquivo'
import type {
  RepositorioEmails,
  RepositorioImportacoes,
  RepositorioRecuperacaoSenha,
} from '@/application/portas/repositorio-integracoes'
import type {
  EnvioEmail,
  Importacao,
  LinhaImportacao,
  PedidoEnvioEmail,
  SituacaoLinha,
  TipoImportacao,
} from '@/domain/entidades/integracoes'
import type { Paginacao } from '@/domain/paginacao'

import type { ClienteHttp } from '../http/cliente-http'
import type { DataHoraApi, PaginaDto } from './dtos'
import { escreverData, lerDataHora } from './mapeadores/datas'
import { lerPagina } from './mapeadores/paginacao'

interface EnvioEmailDto extends Omit<EnvioEmail, 'criadoEm' | 'enviadoEm'> {
  criadoEm: DataHoraApi
  enviadoEm?: DataHoraApi | null
}

function lerEnvio(dto: EnvioEmailDto): EnvioEmail {
  return {
    ...dto,
    mensagem: dto.mensagem ?? undefined,
    erro: dto.erro ?? undefined,
    enviadoPor: dto.enviadoPor ?? undefined,
    reenvioDeId: dto.reenvioDeId ?? undefined,
    criadoEm: lerDataHora(dto.criadoEm),
    enviadoEm: dto.enviadoEm ? lerDataHora(dto.enviadoEm) : undefined,
  }
}

function pagina(paginacao: Paginacao) {
  return { page: paginacao.pagina, size: paginacao.tamanho }
}

/**
 * Envio de e-mail (o servidor tenta de novo antes de desistir) e importação de planilhas (até 5 MB e
 * 5.000 linhas) podem passar dos 20 s padrão: desistir antes faria a pessoa repetir o que o servidor
 * ainda está gravando.
 */
const TEMPO_PEDIDO_LONGO_MS = 120_000

export class RepositorioEmailsApi implements RepositorioEmails {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async habilitado() {
    const r = await this.http.requisitar<{ habilitado: boolean }>('/emails/configuracao')
    return r.habilitado
  }

  async enviar(pedido: PedidoEnvioEmail) {
    const dto = await this.http.requisitar<EnvioEmailDto>('/emails', {
      metodo: 'POST',
      tempoLimiteMs: TEMPO_PEDIDO_LONGO_MS,
      corpo: { ...pedido, desde: escreverData(pedido.desde), ate: escreverData(pedido.ate) },
    })
    return lerEnvio(dto)
  }

  async reenviar(id: string) {
    return lerEnvio(
      await this.http.requisitar<EnvioEmailDto>(`/emails/${id}/reenvio`, {
        metodo: 'POST',
        tempoLimiteMs: TEMPO_PEDIDO_LONGO_MS,
      }),
    )
  }

  async listar(situacao: EnvioEmail['situacao'] | undefined, paginacao: Paginacao) {
    const dto = await this.http.requisitar<PaginaDto<EnvioEmailDto>>('/emails', {
      parametros: { situacao, ...pagina(paginacao) },
    })
    return lerPagina(dto, lerEnvio)
  }
}

interface ImportacaoDto extends Omit<Importacao, 'criadoEm' | 'concluidoEm'> {
  criadoEm: DataHoraApi
  concluidoEm?: DataHoraApi | null
}

function lerImportacao(dto: ImportacaoDto): Importacao {
  return {
    ...dto,
    mapeamento: dto.mapeamento ?? {},
    enviadoPor: dto.enviadoPor ?? undefined,
    criadoEm: lerDataHora(dto.criadoEm),
    concluidoEm: dto.concluidoEm ? lerDataHora(dto.concluidoEm) : undefined,
  }
}

export class RepositorioImportacoesApi implements RepositorioImportacoes {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async enviar(tipo: TipoImportacao, arquivo: File) {
    const corpo = new FormData()
    corpo.append('tipo', tipo)
    corpo.append('arquivo', arquivo, arquivo.name)
    return lerImportacao(
      await this.http.requisitar<ImportacaoDto>('/importacoes', {
        metodo: 'POST',
        corpo,
        tempoLimiteMs: TEMPO_PEDIDO_LONGO_MS,
      }),
    )
  }

  async previa(id: string, mapeamento: Record<string, string>) {
    return lerImportacao(
      await this.http.requisitar<ImportacaoDto>(`/importacoes/${id}/previa`, {
        metodo: 'POST',
        tempoLimiteMs: TEMPO_PEDIDO_LONGO_MS,
        corpo: { mapeamento },
      }),
    )
  }

  async confirmar(id: string, confirmarRepeticao: boolean) {
    return lerImportacao(
      await this.http.requisitar<ImportacaoDto>(`/importacoes/${id}/confirmacao`, {
        metodo: 'POST',
        tempoLimiteMs: TEMPO_PEDIDO_LONGO_MS,
        corpo: { confirmarRepeticao },
      }),
    )
  }

  async descartar(id: string) {
    return lerImportacao(
      await this.http.requisitar<ImportacaoDto>(`/importacoes/${id}/descarte`, { metodo: 'POST' }),
    )
  }

  async buscar(id: string) {
    return lerImportacao(await this.http.requisitar<ImportacaoDto>(`/importacoes/${id}`))
  }

  async listar(paginacao: Paginacao) {
    const dto = await this.http.requisitar<PaginaDto<ImportacaoDto>>('/importacoes', {
      parametros: pagina(paginacao),
    })
    return lerPagina(dto, lerImportacao)
  }

  async linhas(id: string, situacao: SituacaoLinha | undefined, paginacao: Paginacao) {
    const dto = await this.http.requisitar<PaginaDto<LinhaImportacao>>(
      `/importacoes/${id}/linhas`,
      {
        parametros: { situacao, ...pagina(paginacao) },
      },
    )
    return lerPagina(dto, (l) => l)
  }

  modelo(tipo: TipoImportacao): Promise<Arquivo> {
    return this.http.baixarArquivo(`/importacoes/modelo/${tipo}`)
  }
}

export class RepositorioRecuperacaoSenhaApi implements RepositorioRecuperacaoSenha {
  private readonly http: ClienteHttp

  constructor(http: ClienteHttp) {
    this.http = http
  }

  async disponivel() {
    try {
      const r = await this.http.requisitar<{ habilitado: boolean }>(
        '/autenticacao/recuperacao/disponivel',
      )
      return r.habilitado
    } catch {
      return false
    }
  }

  async solicitar(identificador: string) {
    await this.http.requisitar<void>('/autenticacao/recuperacao', {
      metodo: 'POST',
      corpo: { identificador },
    })
  }

  async redefinir(token: string, novaSenha: string) {
    await this.http.requisitar<void>('/autenticacao/recuperacao/redefinir', {
      metodo: 'POST',
      corpo: { token, novaSenha },
    })
  }
}
