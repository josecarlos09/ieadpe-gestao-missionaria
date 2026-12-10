import {
  House,
  type LucideIcon,
  ScrollText,
  Settings,
  UserCog,
  UserRound,
  UsersRound,
} from 'lucide-react'

import type { PerfilUsuario } from '@/domain/entidades/enumeracoes'
import type { Acao } from '@/domain/permissoes'

export type GrupoMenu = 'Departamento' | 'Administração'

export interface ItemMenu {
  rotulo: string
  rotuloCurto: string
  descricao: string
  caminho: string
  icone: LucideIcon
  grupo: GrupoMenu
  /** Sem ação: aparece para todos. */
  acao?: Acao
}

/**
 * Áreas do sistema. Itens das próximas fases (agentes, talões, prestações, relatórios, importação) entram aqui
 * quando existirem: o menu nunca mostra uma área que ainda não funciona.
 */
export const ITENS_MENU: readonly ItemMenu[] = [
  {
    rotulo: 'Início',
    rotuloCurto: 'Início',
    descricao: 'Resumo do departamento',
    caminho: '/',
    icone: House,
    grupo: 'Departamento',
    acao: 'painel:ver',
  },
  {
    rotulo: 'Meus dados',
    rotuloCurto: 'Meus dados',
    descricao: 'Seus dados, talões e prestações de contas',
    caminho: '/meus-dados',
    icone: UserRound,
    grupo: 'Departamento',
    acao: 'meus-dados:ver',
  },
  {
    rotulo: 'Agentes missionários',
    rotuloCurto: 'Agentes',
    descricao: 'Cadastro dos agentes, congregação e área',
    caminho: '/agentes',
    icone: UsersRound,
    grupo: 'Departamento',
    acao: 'agentes:gerenciar',
  },
  {
    rotulo: 'Usuários',
    rotuloCurto: 'Usuários',
    descricao: 'Quem acessa o sistema e com qual perfil',
    caminho: '/usuarios',
    icone: UserCog,
    grupo: 'Administração',
    acao: 'usuarios:gerenciar',
  },
  {
    rotulo: 'Histórico de operações',
    rotuloCurto: 'Histórico',
    descricao: 'Quem fez o quê e quando (auditoria)',
    caminho: '/auditoria',
    icone: ScrollText,
    grupo: 'Administração',
    acao: 'auditoria:ver',
  },
  {
    rotulo: 'Configurações',
    rotuloCurto: 'Configurações',
    descricao: 'Áreas e congregações do departamento',
    caminho: '/configuracoes',
    icone: Settings,
    grupo: 'Administração',
    acao: 'cadastros:gerenciar',
  },
]

/** Atalhos da barra inferior no celular, por perfil (o restante fica no Menu). */
export const BARRA_INFERIOR: Readonly<Record<PerfilUsuario, readonly string[]>> = {
  ADMIN: ['/', '/agentes', '/usuarios', '/auditoria'],
  PASTOR: ['/', '/agentes', '/usuarios', '/auditoria'],
  COORDENACAO: ['/', '/agentes', '/usuarios', '/auditoria'],
  FINANCEIRO: ['/', '/agentes', '/usuarios', '/auditoria'],
  AGENTE: ['/meus-dados'],
}
