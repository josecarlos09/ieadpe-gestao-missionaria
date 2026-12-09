import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'

import type { FonteConexao } from '@/application/portas/conexao'
import { Avisos } from '@/presentation/componentes/avisos'
import { type CasosDeUso, ContextoCasosDeUso } from '@/presentation/contexto/casos-de-uso'
import { ContextoConexao } from '@/presentation/contexto/conexao'

import { rotas } from './rotas'
import { comTransicaoDeTela } from './transicao-de-tela'

interface AplicacaoProps {
  casosDeUso: CasosDeUso
  clienteConsultas: QueryClient
  /** Situação da conexão com a API (faixa de aviso e recarga das telas quando ela volta). */
  monitorConexao?: FonteConexao
}

/** Ponto de entrada da interface. Recebe as dependências prontas da raiz de composição. */
export function Aplicacao({ casosDeUso, clienteConsultas, monitorConexao }: AplicacaoProps) {
  const [roteador] = useState(() => comTransicaoDeTela(createBrowserRouter(rotas)))
  useLimparCacheAoTrocarDeSessao(casosDeUso, clienteConsultas)
  // A conexão voltou: as consultas da tela são recarregadas (as gravações nunca se repetem sozinhas).
  useEffect(
    () => monitorConexao?.aoRestabelecer(() => void clienteConsultas.invalidateQueries()),
    [monitorConexao, clienteConsultas],
  )
  return (
    <ContextoCasosDeUso value={casosDeUso}>
      <ContextoConexao value={monitorConexao ?? null}>
        <QueryClientProvider client={clienteConsultas}>
          <RouterProvider router={roteador} />
          <Avisos />
        </QueryClientProvider>
      </ContextoConexao>
    </ContextoCasosDeUso>
  )
}

/**
 * Sessão acabou (Sair, token vencido, 401) ou trocou de pessoa: o cache das consultas vai junto.
 * Sem isso, quem entra depois na mesma aba podia ver por um instante as listas de quem saiu.
 */
function useLimparCacheAoTrocarDeSessao(casosDeUso: CasosDeUso, clienteConsultas: QueryClient) {
  const { sessao } = casosDeUso.autenticacao
  useEffect(() => {
    let dono = sessao.atual()?.usuario.id
    return sessao.observar((nova) => {
      const novoDono = nova?.usuario.id
      if (novoDono !== dono) clienteConsultas.clear()
      dono = novoDono
    })
  }, [sessao, clienteConsultas])
}
