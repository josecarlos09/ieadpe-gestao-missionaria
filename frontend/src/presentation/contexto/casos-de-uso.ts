import { createContext, useContext } from 'react'

import type {
  AreaDoAgente,
  GerenciarAgentes,
  GerenciarCadastrosApoio,
  GerenciarTaloes,
} from '@/application/casos-de-uso/gestao/gestao'
import type {
  ConsultarPainel,
  GerarRelatorios,
  GerenciarPrestacoes,
  MeuFinanceiro,
} from '@/application/casos-de-uso/gestao/financeiro'
import type {
  EnviarRelatoriosPorEmail,
  ImportarPlanilhas,
  RecuperarSenha,
} from '@/application/casos-de-uso/integracoes/integracoes'
import type { ListarAuditoria } from '@/application/casos-de-uso/auditoria/listar-auditoria'
import type { AcompanharSessao } from '@/application/casos-de-uso/autenticacao/acompanhar-sessao'
import type { AlterarSenha } from '@/application/casos-de-uso/autenticacao/alterar-senha'
import type { Entrar } from '@/application/casos-de-uso/autenticacao/entrar'
import type { Sair } from '@/application/casos-de-uso/autenticacao/sair'
import type { BuscarUsuario } from '@/application/casos-de-uso/usuarios/buscar-usuario'
import type {
  AlterarStatusUsuario,
  RedefinirSenhaUsuario,
} from '@/application/casos-de-uso/usuarios/gerenciar-acesso'
import type { ListarUsuarios } from '@/application/casos-de-uso/usuarios/listar-usuarios'
import type { SalvarUsuario } from '@/application/casos-de-uso/usuarios/salvar-usuario'

/** Casos de uso disponíveis para as telas (montados em main/container.ts; substituídos por falsos nos testes). */
export interface CasosDeUso {
  autenticacao: {
    entrar: Pick<Entrar, 'executar'>
    sair: Pick<Sair, 'executar'>
    sessao: Pick<AcompanharSessao, 'atual' | 'observar'>
    alterarSenha: Pick<AlterarSenha, 'executar'>
  }
  usuarios: {
    listar: Pick<ListarUsuarios, 'executar'>
    buscar: Pick<BuscarUsuario, 'executar'>
    salvar: Pick<SalvarUsuario, 'executar'>
    alterarStatus: Pick<AlterarStatusUsuario, 'executar'>
    redefinirSenha: Pick<RedefinirSenhaUsuario, 'executar'>
  }
  auditoria: {
    listar: Pick<ListarAuditoria, 'executar'>
  }
  gestao: {
    apoio: Pick<GerenciarCadastrosApoio, 'listar' | 'todos' | 'salvar' | 'alterarAtivo'>
    agentes: Pick<
      GerenciarAgentes,
      'listar' | 'buscar' | 'salvar' | 'alterarSituacao' | 'criarAcesso' | 'excluir'
    >
    taloes: Pick<
      GerenciarTaloes,
      | 'listar'
      | 'buscar'
      | 'salvar'
      | 'cadastrarEmLote'
      | 'alterarAtivo'
      | 'entregar'
      | 'encerrar'
      | 'historico'
      | 'excluir'
      | 'extrato'
    >
    me: Pick<
      AreaDoAgente,
      'meuCadastro' | 'meusTaloes' | 'meuTalao' | 'minhasAssociacoes' | 'meuExtrato'
    >
  }
  financeiro: {
    prestacoes: Pick<GerenciarPrestacoes, 'listar' | 'total' | 'registrar' | 'estornar'>
    painel: Pick<ConsultarPainel, 'carregar'>
    relatorios: Pick<GerarRelatorios, 'gerar' | 'arquivo'>
    meu: Pick<MeuFinanceiro, 'minhasPrestacoes' | 'meuResumo' | 'minhasEntregas'>
  }
  integracoes: {
    emails: Pick<EnviarRelatoriosPorEmail, 'habilitado' | 'enviar' | 'reenviar' | 'listar'>
    importacoes: Pick<
      ImportarPlanilhas,
      'enviar' | 'previa' | 'confirmar' | 'descartar' | 'buscar' | 'listar' | 'linhas' | 'modelo'
    >
    recuperacao: Pick<RecuperarSenha, 'disponivel' | 'solicitar' | 'redefinir'>
  }
}

export const ContextoCasosDeUso = createContext<CasosDeUso | null>(null)

export function useCasosDeUso(): CasosDeUso {
  const casos = useContext(ContextoCasosDeUso)
  if (!casos) {
    throw new Error('useCasosDeUso precisa estar dentro de <ContextoCasosDeUso value={...}>.')
  }
  return casos
}
