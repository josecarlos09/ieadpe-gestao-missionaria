import type { PerfilUsuario, StatusUsuario } from './enumeracoes'

export interface Usuario {
  id: string
  login: string
  nome: string
  email?: string
  perfil: PerfilUsuario
  status: StatusUsuario
  criadoEm: Date
  atualizadoEm: Date
  /** Versão do registro (ETag/If-Match): impede gravar por cima da alteração de outra pessoa. */
  versao: number
}

export interface UsuarioLogado {
  id: string
  login: string
  nome: string
  perfil: PerfilUsuario
}

export interface DadosUsuario {
  login: string
  nome: string
  email?: string
  perfil: PerfilUsuario
  /** Somente no cadastro. */
  senha?: string
}

export interface ConferenciaSenha {
  tamanho: boolean
  letra: boolean
  numero: boolean
  semEspaco: boolean
}

/** Mesma regra da API: 8 a 72 caracteres, ao menos uma letra e um número, sem espaços. */
export function conferirSenha(senha: string): ConferenciaSenha {
  return {
    tamanho: senha.length >= 8 && senha.length <= 72,
    letra: /\p{L}/u.test(senha),
    numero: /\d/.test(senha),
    semEspaco: !/\s/.test(senha),
  }
}

export function senhaForte(senha: string): boolean {
  return Object.values(conferirSenha(senha)).every(Boolean)
}

const ROTULOS_PERFIL: Readonly<Record<PerfilUsuario, string>> = {
  ADMIN: 'Administrador',
  PASTOR: 'Pastor',
  COORDENACAO: 'Coordenação',
  FINANCEIRO: 'Financeiro',
  AGENTE: 'Agente missionário',
}

export function rotuloPerfil(perfil: PerfilUsuario): string {
  return ROTULOS_PERFIL[perfil]
}
