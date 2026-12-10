import {
  AreaDoAgente,
  GerenciarAgentes,
  GerenciarCadastrosApoio,
  GerenciarTaloes,
} from '@/application/casos-de-uso/gestao/gestao'
import {
  ConsultarPainel,
  GerarRelatorios,
  GerenciarPrestacoes,
  MeuFinanceiro,
} from '@/application/casos-de-uso/gestao/financeiro'
import {
  EnviarRelatoriosPorEmail,
  ImportarPlanilhas,
  RecuperarSenha,
} from '@/application/casos-de-uso/integracoes/integracoes'
import {
  RepositorioEmailsApi,
  RepositorioImportacoesApi,
  RepositorioRecuperacaoSenhaApi,
} from '@/infrastructure/api/repositorio-integracoes-api'
import { ListarAuditoria } from '@/application/casos-de-uso/auditoria/listar-auditoria'
import { AcompanharSessao } from '@/application/casos-de-uso/autenticacao/acompanhar-sessao'
import { AlterarSenha } from '@/application/casos-de-uso/autenticacao/alterar-senha'
import { Entrar } from '@/application/casos-de-uso/autenticacao/entrar'
import { Sair } from '@/application/casos-de-uso/autenticacao/sair'
import { BuscarUsuario } from '@/application/casos-de-uso/usuarios/buscar-usuario'
import {
  AlterarStatusUsuario,
  RedefinirSenhaUsuario,
} from '@/application/casos-de-uso/usuarios/gerenciar-acesso'
import { ListarUsuarios } from '@/application/casos-de-uso/usuarios/listar-usuarios'
import { SalvarUsuario } from '@/application/casos-de-uso/usuarios/salvar-usuario'
import { RepositorioAuditoriaApi } from '@/infrastructure/api/repositorio-auditoria-api'
import {
  RepositorioAgentesApi,
  RepositorioCadastrosApoioApi,
  RepositorioMeApi,
  RepositorioTaloesApi,
} from '@/infrastructure/api/repositorio-gestao-api'
import {
  RepositorioMeFinanceiroApi,
  RepositorioPainelApi,
  RepositorioPrestacoesApi,
  RepositorioRelatoriosApi,
} from '@/infrastructure/api/repositorio-financeiro-api'
import { RepositorioAutenticacaoApi } from '@/infrastructure/api/repositorio-autenticacao-api'
import { RepositorioUsuariosApi } from '@/infrastructure/api/repositorio-usuarios-api'
import { CHAVE_SESSAO_ENCERRADA } from '@/application/portas/armazenamento-sessao'
import { ArmazenamentoSessaoNavegador } from '@/infrastructure/armazenamento/armazenamento-sessao-navegador'
import { ClienteHttp } from '@/infrastructure/http/cliente-http'
import type { MonitorConexao } from '@/infrastructure/http/monitor-conexao'
import type { CasosDeUso } from '@/presentation/contexto/casos-de-uso'

import type { Configuracao } from './configuracao'

/** Composição da aplicação: liga repositórios HTTP, armazenamento de sessão e casos de uso. */
export function montarCasosDeUso(
  configuracao: Configuracao,
  monitorConexao?: MonitorConexao,
): CasosDeUso {
  const armazenamentoSessao = new ArmazenamentoSessaoNavegador()
  const http = new ClienteHttp({
    urlBase: configuracao.urlApi,
    obterToken: () => armazenamentoSessao.obter()?.token ?? null,
    // Token expirado, sessão encerrada ou usuário inativado: a sessão acaba e as rotas mandam para o login.
    aoPerderSessao: () => {
      if (armazenamentoSessao.obter()) sessionStorage.setItem(CHAVE_SESSAO_ENCERRADA, '1')
      armazenamentoSessao.limpar()
    },
    aoFalharConexao: (tipo) => monitorConexao?.informarFalha(tipo),
    aoResponder: () => monitorConexao?.informarSucesso(),
  })

  const repositorioAutenticacao = new RepositorioAutenticacaoApi(http)
  const repositorioUsuarios = new RepositorioUsuariosApi(http)
  const repositorioAuditoria = new RepositorioAuditoriaApi(http)

  return {
    autenticacao: {
      entrar: new Entrar(repositorioAutenticacao, armazenamentoSessao),
      sair: new Sair(armazenamentoSessao, repositorioAutenticacao),
      sessao: new AcompanharSessao(armazenamentoSessao),
      alterarSenha: new AlterarSenha(repositorioAutenticacao, armazenamentoSessao),
    },
    usuarios: {
      listar: new ListarUsuarios(repositorioUsuarios),
      buscar: new BuscarUsuario(repositorioUsuarios),
      salvar: new SalvarUsuario(repositorioUsuarios),
      alterarStatus: new AlterarStatusUsuario(repositorioUsuarios),
      redefinirSenha: new RedefinirSenhaUsuario(repositorioUsuarios),
    },
    auditoria: {
      listar: new ListarAuditoria(repositorioAuditoria),
    },
    gestao: {
      apoio: new GerenciarCadastrosApoio(new RepositorioCadastrosApoioApi(http)),
      agentes: new GerenciarAgentes(new RepositorioAgentesApi(http)),
      taloes: new GerenciarTaloes(new RepositorioTaloesApi(http)),
      me: new AreaDoAgente(new RepositorioMeApi(http)),
    },
    financeiro: {
      prestacoes: new GerenciarPrestacoes(new RepositorioPrestacoesApi(http)),
      painel: new ConsultarPainel(new RepositorioPainelApi(http)),
      relatorios: new GerarRelatorios(new RepositorioRelatoriosApi(http)),
      meu: new MeuFinanceiro(new RepositorioMeFinanceiroApi(http)),
    },
    integracoes: {
      emails: new EnviarRelatoriosPorEmail(new RepositorioEmailsApi(http)),
      importacoes: new ImportarPlanilhas(new RepositorioImportacoesApi(http)),
      recuperacao: new RecuperarSenha(new RepositorioRecuperacaoSenhaApi(http)),
    },
  }
}
