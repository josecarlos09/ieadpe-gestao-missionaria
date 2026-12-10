import type { ComponentType, ReactNode } from 'react'
import type { RouteObject } from 'react-router'

import type { Acao } from '@/domain/permissoes'
import { RequerPermissao, RequerSessao } from '@/presentation/componentes/guardas'
import { type DadosRota, LayoutApp } from '@/presentation/componentes/layout/layout-app'
import { InicioPorPerfil } from '@/presentation/paginas/pagina-inicio'
import { PaginaErro, PaginaNaoEncontrada } from '@/presentation/paginas/paginas-apoio'

function restrita(acao: Acao, elemento: ReactNode): ReactNode {
  return <RequerPermissao acao={acao}>{elemento}</RequerPermissao>
}

/** Importa uma tela só quando ela é aberta pela primeira vez (fica em arquivo próprio no build). */
type Carregar = () => Promise<ComponentType>

/**
 * Uma tela da área logada. `handle.titulo` aparece no cabeçalho do celular. A tela vem sob
 * demanda: o primeiro acesso ao app baixa só a casca, o login e o Início; o resto chega quando
 * a pessoa abre a tela (e o navegador guarda para as próximas vezes).
 */
function rota(
  caminho: string,
  titulo: string,
  acao: Acao | undefined,
  carregar: Carregar,
  extra: Omit<DadosRota, 'titulo'> = {},
): RouteObject {
  const dados: DadosRota = { titulo, ...extra }
  return {
    path: caminho,
    handle: dados,
    lazy: async () => {
      const Tela = await carregar()
      return { element: acao ? restrita(acao, <Tela />) : <Tela /> }
    },
  }
}

/** Documentação viva do design system: só existe em desenvolvimento e não entra no build. */
export const rotas: RouteObject[] = [
  {
    path: '/login',
    // Também sob demanda: quem já entrou não baixa o formulário do login (nem o zod).
    lazy: async () => ({
      Component: (await import('@/presentation/funcionalidades/autenticacao/pagina-login'))
        .PaginaLogin,
    }),
    errorElement: <PaginaErro />,
    hydrateFallbackElement: <div className="min-h-dvh bg-chao" />,
  },
  {
    path: '/recuperar-senha',
    lazy: async () => ({
      Component: (await import('@/presentation/funcionalidades/autenticacao/pagina-recuperacao'))
        .PaginaRecuperarSenha,
    }),
    errorElement: <PaginaErro />,
    hydrateFallbackElement: <div className="min-h-dvh bg-chao" />,
  },
  {
    path: '/redefinir-senha',
    lazy: async () => ({
      Component: (await import('@/presentation/funcionalidades/autenticacao/pagina-recuperacao'))
        .PaginaRedefinirSenha,
    }),
    errorElement: <PaginaErro />,
    hydrateFallbackElement: <div className="min-h-dvh bg-chao" />,
  },
  {
    element: <RequerSessao />,
    errorElement: <PaginaErro />,
    hydrateFallbackElement: <div className="min-h-dvh bg-chao" />,
    children: [
      {
        element: <LayoutApp />,
        children: [
          {
            index: true,
            element: <InicioPorPerfil />,
            handle: { titulo: 'Início' } satisfies DadosRota,
          },
          rota('meu-painel', 'Meu painel', 'meus-dados:ver', () =>
            import('@/presentation/funcionalidades/area-agente/pagina-meu-painel').then(
              (m) => m.PaginaMeuPainel,
            ),
          ),
          rota('minhas-contribuicoes', 'Minhas contribuições', 'meus-dados:ver', () =>
            import('@/presentation/funcionalidades/area-agente/pagina-minhas-contribuicoes').then(
              (m) => m.PaginaMinhasContribuicoes,
            ),
          ),
          rota('meu-historico', 'Meu histórico', 'meus-dados:ver', () =>
            import('@/presentation/funcionalidades/area-agente/pagina-meu-historico').then(
              (m) => m.PaginaMeuHistorico,
            ),
          ),
          rota('meu-talao', 'Meus talões', 'meus-dados:ver', () =>
            import('@/presentation/funcionalidades/area-agente/pagina-meus-taloes').then(
              (m) => m.PaginaMeusTaloes,
            ),
          ),
          rota(
            'meu-talao/:id',
            'Meu talão',
            'meus-dados:ver',
            () =>
              import('@/presentation/funcionalidades/area-agente/pagina-meus-taloes').then(
                (m) => m.PaginaMeuTalao,
              ),
            { voltar: '/meu-talao' },
          ),
          rota('meus-dados', 'Meu cadastro', 'meus-dados:ver', () =>
            import('@/presentation/funcionalidades/meus-dados/pagina-meus-dados').then(
              (m) => m.PaginaMeusDados,
            ),
          ),
          rota('usuarios', 'Usuários', 'usuarios:gerenciar', () =>
            import('@/presentation/funcionalidades/usuarios/pagina-usuarios').then(
              (m) => m.PaginaUsuarios,
            ),
          ),
          rota(
            'usuarios/novo',
            'Novo usuário',
            'usuarios:gerenciar',
            () =>
              import('@/presentation/funcionalidades/usuarios/pagina-formulario-usuario').then(
                (m) => m.PaginaFormularioUsuario,
              ),
            { voltar: '/usuarios', tarefa: true },
          ),
          rota(
            'usuarios/:id/editar',
            'Editar usuário',
            'usuarios:gerenciar',
            () =>
              import('@/presentation/funcionalidades/usuarios/pagina-formulario-usuario').then(
                (m) => m.PaginaFormularioUsuario,
              ),
            { voltar: '/usuarios', tarefa: true },
          ),
          rota('agentes', 'Agentes missionários', 'agentes:gerenciar', () =>
            import('@/presentation/funcionalidades/agentes/pagina-agentes').then(
              (m) => m.PaginaAgentes,
            ),
          ),
          rota(
            'agentes/novo',
            'Novo agente',
            'agentes:gerenciar',
            () =>
              import('@/presentation/funcionalidades/agentes/pagina-formulario-agente').then(
                (m) => m.PaginaFormularioAgente,
              ),
            { voltar: '/agentes', tarefa: true },
          ),
          rota(
            'agentes/:id',
            'Agente missionário',
            'agentes:gerenciar',
            () =>
              import('@/presentation/funcionalidades/agentes/pagina-detalhe-agente').then(
                (m) => m.PaginaDetalheAgente,
              ),
            { voltar: '/agentes' },
          ),
          rota(
            'agentes/:id/editar',
            'Editar agente',
            'agentes:gerenciar',
            () =>
              import('@/presentation/funcionalidades/agentes/pagina-formulario-agente').then(
                (m) => m.PaginaFormularioAgente,
              ),
            { voltar: '/agentes/:id', tarefa: true },
          ),
          rota('taloes', 'Talões', 'taloes:gerenciar', () =>
            import('@/presentation/funcionalidades/taloes/pagina-taloes').then(
              (m) => m.PaginaTaloes,
            ),
          ),
          rota(
            'taloes/novo',
            'Novos talões',
            'taloes:gerenciar',
            () =>
              import('@/presentation/funcionalidades/taloes/pagina-formulario-talao').then(
                (m) => m.PaginaFormularioTalao,
              ),
            { voltar: '/taloes', tarefa: true },
          ),
          rota(
            'taloes/:id',
            'Talão',
            'taloes:gerenciar',
            () =>
              import('@/presentation/funcionalidades/taloes/pagina-detalhe-talao').then(
                (m) => m.PaginaDetalheTalao,
              ),
            { voltar: '/taloes' },
          ),
          rota(
            'taloes/:id/editar',
            'Editar talão',
            'taloes:gerenciar',
            () =>
              import('@/presentation/funcionalidades/taloes/pagina-formulario-talao').then(
                (m) => m.PaginaFormularioTalao,
              ),
            { voltar: '/taloes/:id', tarefa: true },
          ),
          rota('contribuicoes', 'Contribuições', 'prestacoes:gerenciar', () =>
            import('@/presentation/funcionalidades/contribuicoes/pagina-contribuicoes').then(
              (m) => m.PaginaContribuicoes,
            ),
          ),
          rota(
            'contribuicoes/nova',
            'Registrar prestação',
            'prestacoes:gerenciar',
            () =>
              import('@/presentation/funcionalidades/contribuicoes/pagina-registrar-prestacao').then(
                (m) => m.PaginaRegistrarPrestacao,
              ),
            { voltar: '/contribuicoes', tarefa: true },
          ),
          rota('relatorios', 'Relatórios', 'relatorios:gerar', () =>
            import('@/presentation/funcionalidades/relatorios/pagina-relatorios').then(
              (m) => m.PaginaRelatorios,
            ),
          ),
          rota(
            'relatorios/envios',
            'Envios por e-mail',
            'emails:enviar',
            () =>
              import('@/presentation/funcionalidades/integracoes/pagina-envios').then(
                (m) => m.PaginaEnvios,
              ),
            { voltar: '/relatorios' },
          ),
          rota('importacoes', 'Importação de planilhas', 'importacoes:gerenciar', () =>
            import('@/presentation/funcionalidades/integracoes/pagina-importacoes').then(
              (m) => m.PaginaImportacoes,
            ),
          ),
          rota(
            'importacoes/nova',
            'Nova importação',
            'importacoes:gerenciar',
            () =>
              import('@/presentation/funcionalidades/integracoes/pagina-importacao').then(
                (m) => m.PaginaImportacao,
              ),
            { voltar: '/importacoes', tarefa: true },
          ),
          rota(
            'importacoes/:id',
            'Importação',
            'importacoes:gerenciar',
            () =>
              import('@/presentation/funcionalidades/integracoes/pagina-importacao').then(
                (m) => m.PaginaImportacao,
              ),
            { voltar: '/importacoes', tarefa: true },
          ),
          rota('configuracoes', 'Configurações', 'cadastros:gerenciar', () =>
            import('@/presentation/funcionalidades/configuracoes/pagina-configuracoes').then(
              (m) => m.PaginaConfiguracoes,
            ),
          ),
          rota('auditoria', 'Histórico de operações', 'auditoria:ver', () =>
            import('@/presentation/funcionalidades/auditoria/pagina-auditoria').then(
              (m) => m.PaginaAuditoria,
            ),
          ),
          // Todos os perfis trocam a própria senha (PUT /usuarios/me/senha).
          rota(
            'minha-senha',
            'Alterar minha senha',
            'conta:gerenciar',
            () =>
              import('@/presentation/funcionalidades/conta/pagina-alterar-senha').then(
                (m) => m.PaginaAlterarSenha,
              ),
            { voltar: '/', tarefa: true },
          ),
          rota('*', 'Página não encontrada', undefined, async () => PaginaNaoEncontrada),
        ],
      },
    ],
  },
]
