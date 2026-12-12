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
  CadastroApoio,
  DadosAgente,
  DadosCadastroApoio,
  DadosTalao,
  SituacaoAgente,
  SituacaoTalao,
  TipoCadastroApoio,
} from '@/domain/entidades/gestao'
import type { Paginacao } from '@/domain/paginacao'

import { dentroDosLimites, semCamposVazios } from '../comum'

/**
 * Casos de uso da gestão operacional, um objeto por módulo (áreas e congregações, agentes, talões e a área do
 * agente). Aqui ficam as regras do lado do app (filtro vazio não vai para a API, página dentro dos limites,
 * texto aparado); quem autoriza e valida de verdade é a API.
 */
export class GerenciarCadastrosApoio {
  private readonly repositorio: RepositorioCadastrosApoio

  constructor(repositorio: RepositorioCadastrosApoio) {
    this.repositorio = repositorio
  }

  listar(tipo: TipoCadastroApoio, filtros: FiltrosCadastroApoio, paginacao: Paginacao<'nome'>) {
    return this.repositorio.listar(tipo, semCamposVazios(filtros), dentroDosLimites(paginacao))
  }

  /**
   * Sugestões para a pesquisa com autocompletar: só as primeiras `limite` áreas ou congregações cujo nome
   * contém o texto (a API ignora maiúsculas e acentos). Nunca traz a lista inteira.
   */
  sugerir(tipo: TipoCadastroApoio, texto: string, limite: number, sinal?: AbortSignal) {
    return this.repositorio.listar(
      tipo,
      { nome: texto.trim().replace(/\s+/g, ' ') },
      { pagina: 0, tamanho: limite, ordenarPor: 'nome', direcao: 'asc' },
      sinal,
    )
  }

  /** Uma área ou congregação pelo id (ex.: o nome do filtro que veio na URL). */
  buscar(tipo: TipoCadastroApoio, id: string) {
    return this.repositorio.buscar(tipo, id)
  }

  /**
   * Todas as áreas ou congregações (página a página, a API devolve no máximo 20 por vez), em ordem de nome.
   * Para os filtros e o cadastro do agente; `soAtivas` esconde as inativadas.
   */
  async todos(tipo: TipoCadastroApoio, soAtivas = false): Promise<CadastroApoio[]> {
    const itens: CadastroApoio[] = []
    for (let pagina = 0; pagina < 50; pagina++) {
      const resultado = await this.repositorio.listar(tipo, soAtivas ? { ativo: true } : {}, {
        pagina,
        tamanho: 20,
        ordenarPor: 'nome',
        direcao: 'asc',
      })
      itens.push(...resultado.itens)
      if (pagina + 1 >= resultado.totalPaginas) break
    }
    return itens
  }

  /** Nome aparado; numa congregação vai junto a área (a de uma área nunca leva). */
  salvar(
    tipo: TipoCadastroApoio,
    dados: DadosCadastroApoio,
    edicao?: { id: string; versao: number },
  ) {
    const limpo: DadosCadastroApoio = {
      nome: dados.nome.trim().replace(/\s+/g, ' '),
      ...(tipo === 'congregacoes' ? { areaId: dados.areaId } : {}),
    }
    return edicao
      ? this.repositorio.atualizar(tipo, edicao.id, limpo, edicao.versao)
      : this.repositorio.criar(tipo, limpo)
  }

  alterarAtivo(tipo: TipoCadastroApoio, id: string, ativo: boolean) {
    return this.repositorio.alterarAtivo(tipo, id, ativo)
  }

  excluir(tipo: TipoCadastroApoio, id: string) {
    return this.repositorio.excluir(tipo, id)
  }
}

export class GerenciarAgentes {
  private readonly repositorio: RepositorioAgentes

  constructor(repositorio: RepositorioAgentes) {
    this.repositorio = repositorio
  }

  listar(filtros: FiltrosAgentes, paginacao: Paginacao<CampoOrdenacaoAgente>) {
    return this.repositorio.listar(semCamposVazios(filtros), dentroDosLimites(paginacao))
  }

  buscar(id: string) {
    return this.repositorio.buscar(id)
  }

  salvar(dados: DadosAgente, edicao?: { id: string; versao: number }) {
    return edicao
      ? this.repositorio.atualizar(edicao.id, { ...dados, acesso: undefined }, edicao.versao)
      : this.repositorio.cadastrar(dados)
  }

  alterarSituacao(id: string, situacao: SituacaoAgente) {
    return this.repositorio.alterarSituacao(id, situacao)
  }

  criarAcesso(id: string, acesso: AcessoAgente) {
    return this.repositorio.criarAcesso(id, { login: acesso.login.trim(), senha: acesso.senha })
  }

  excluir(id: string) {
    return this.repositorio.excluir(id)
  }
}

export class GerenciarTaloes {
  private readonly repositorio: RepositorioTaloes

  constructor(repositorio: RepositorioTaloes) {
    this.repositorio = repositorio
  }

  listar(filtros: FiltrosTaloes, paginacao: Paginacao<CampoOrdenacaoTalao>) {
    return this.repositorio.listar(semCamposVazios(filtros), dentroDosLimites(paginacao))
  }

  buscar(id: string) {
    return this.repositorio.buscar(id)
  }

  salvar(dados: DadosTalao, edicao?: { id: string; versao: number }) {
    const limpo = { ...dados, numero: dados.numero.trim().toUpperCase() }
    return edicao
      ? this.repositorio.atualizar(edicao.id, limpo, edicao.versao)
      : this.repositorio.cadastrar(limpo)
  }

  /**
   * Cadastro em lote: vários números do mesmo valor ("101, 102, 105-108"). Cada número é gravado
   * separadamente; o resultado diz quais entraram e quais falharam (e por quê), sem parar no primeiro erro.
   */
  async cadastrarEmLote(numeros: string[], dados: Omit<DadosTalao, 'numero'>) {
    const criados: string[] = []
    const falhas: { numero: string; erro: unknown }[] = []
    for (const numero of numeros) {
      try {
        await this.repositorio.cadastrar({ ...dados, numero })
        criados.push(numero)
      } catch (erro) {
        falhas.push({ numero, erro })
      }
    }
    return { criados, falhas }
  }

  alterarAtivo(id: string, ativo: boolean) {
    return this.repositorio.alterarAtivo(id, ativo)
  }

  entregar(id: string, agenteId: string, transferir = false) {
    return this.repositorio.associar(id, agenteId, transferir)
  }

  encerrar(id: string, motivo: 'DEVOLUCAO' | 'FINALIZACAO') {
    return this.repositorio.encerrar(id, motivo)
  }

  historico(id: string) {
    return this.repositorio.historico(id)
  }

  excluir(id: string) {
    return this.repositorio.excluir(id)
  }

  extrato(id: string) {
    return this.repositorio.extrato(id)
  }
}

export class AreaDoAgente {
  private readonly repositorio: RepositorioMe

  constructor(repositorio: RepositorioMe) {
    this.repositorio = repositorio
  }

  meuCadastro() {
    return this.repositorio.meuCadastro()
  }

  meusTaloes(situacao: SituacaoTalao | undefined, paginacao: Paginacao<'numero'>) {
    return this.repositorio.meusTaloes(situacao, dentroDosLimites(paginacao))
  }

  meuTalao(id: string) {
    return this.repositorio.meuTalao(id)
  }

  minhasAssociacoes(id: string) {
    return this.repositorio.minhasAssociacoes(id)
  }

  meuExtrato(id: string) {
    return this.repositorio.meuExtrato(id)
  }
}

/**
 * "101, 102, 105-108" → ["101", "102", "105", "106", "107", "108"]. Faixas só com números e no máximo 200 talões
 * por vez (evita um "1-100000" digitado por engano). Lança Error com a mensagem para o campo.
 */
export function expandirNumeros(texto: string): string[] {
  const numeros: string[] = []
  for (const parte of texto
    .split(/[,;\s]+/)
    .map((p) => p.trim())
    .filter(Boolean)) {
    const faixa = /^(\d+)-(\d+)$/.exec(parte)
    if (faixa) {
      const [inicio, fim] = [Number(faixa[1]), Number(faixa[2])]
      if (fim < inicio) throw new Error(`A faixa ${parte} está invertida.`)
      if (fim - inicio >= 200) throw new Error('No máximo 200 talões por vez.')
      const largura = faixa[1]!.length
      for (let n = inicio; n <= fim; n++) numeros.push(String(n).padStart(largura, '0'))
    } else if (/^[0-9A-Za-z-]{1,20}$/.test(parte)) {
      numeros.push(parte.toUpperCase())
    } else {
      throw new Error(`"${parte}" não é um número de talão válido.`)
    }
  }
  const unicos = [...new Set(numeros)]
  if (unicos.length === 0) throw new Error('Informe ao menos um número.')
  if (unicos.length > 200) throw new Error('No máximo 200 talões por vez.')
  return unicos
}
