import {
  BookOpen,
  FileChartColumn,
  FileUp,
  HandCoins,
  History,
  House,
  LayoutDashboard,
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
    rotulo: 'Meu painel',
    rotuloCurto: 'Painel',
    descricao: 'O que está com você agora',
    caminho: '/meu-painel',
    icone: LayoutDashboard,
    grupo: 'Departamento',
    acao: 'meus-dados:ver',
  },
  {
    rotulo: 'Meus talões',
    rotuloCurto: 'Talões',
    descricao: 'Os talões que estão ou estiveram com você',
    caminho: '/meu-talao',
    icone: BookOpen,
    grupo: 'Departamento',
    acao: 'meus-dados:ver',
  },
  {
    rotulo: 'Minhas contribuições',
    rotuloCurto: 'Contribuições',
    descricao: 'O que você já entregou à coordenação',
    caminho: '/minhas-contribuicoes',
    icone: HandCoins,
    grupo: 'Departamento',
    acao: 'meus-dados:ver',
  },
  {
    rotulo: 'Meu histórico',
    rotuloCurto: 'Histórico',
    descricao: 'Talões recebidos, devolvidos e prestações',
    caminho: '/meu-historico',
    icone: History,
    grupo: 'Departamento',
    acao: 'meus-dados:ver',
  },
  {
    rotulo: 'Meu cadastro',
    rotuloCurto: 'Cadastro',
    descricao: 'Seus dados, congregação e área',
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
    rotulo: 'Talões',
    rotuloCurto: 'Talões',
    descricao: 'Estoque, entregas e devoluções dos talões',
    caminho: '/taloes',
    icone: BookOpen,
    grupo: 'Departamento',
    acao: 'taloes:gerenciar',
  },
  {
    rotulo: 'Contribuições',
    rotuloCurto: 'Contribuições',
    descricao: 'Prestações de contas: folhas vendidas e valor recebido',
    caminho: '/contribuicoes',
    icone: HandCoins,
    grupo: 'Departamento',
    acao: 'prestacoes:gerenciar',
  },
  {
    rotulo: 'Relatórios',
    rotuloCurto: 'Relatórios',
    descricao: 'Arrecadação por período, agente, área e congregação',
    caminho: '/relatorios',
    icone: FileChartColumn,
    grupo: 'Departamento',
    acao: 'relatorios:gerar',
  },
  {
    rotulo: 'Importação de planilhas',
    rotuloCurto: 'Importação',
    descricao: 'Agentes, talões e prestações a partir do Excel',
    caminho: '/importacoes',
    icone: FileUp,
    grupo: 'Administração',
    acao: 'importacoes:gerenciar',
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
  ADMIN: ['/', '/contribuicoes', '/taloes', '/agentes'],
  PASTOR: ['/', '/contribuicoes', '/taloes', '/agentes'],
  COORDENACAO: ['/', '/contribuicoes', '/taloes', '/agentes'],
  FINANCEIRO: ['/', '/contribuicoes', '/taloes', '/agentes'],
  AGENTE: ['/meu-painel', '/meu-talao', '/minhas-contribuicoes', '/meus-dados'],
}
