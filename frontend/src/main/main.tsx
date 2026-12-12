import '@/presentation/estilos/fontes/source-sans-3.css'
import '@/presentation/estilos/global.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { Aplicacao } from '@/presentation/app/aplicacao'
import { criarClienteConsultas } from '@/presentation/app/cliente-consultas'
import { iniciarModoDemonstracao } from '@/presentation/lib/modo-demonstracao'

import { MonitorConexao, verificarApi } from '@/infrastructure/http/monitor-conexao'

import { lerConfiguracao } from './configuracao'
import { montarCasosDeUso } from './container'

function iniciar(): void {
  const configuracao = lerConfiguracao(import.meta.env)
  iniciarModoDemonstracao()
  const raiz = document.getElementById('raiz')
  if (!raiz) throw new Error('Elemento #raiz não encontrado no index.html.')
  // Conexão (26/11/2026): confere a API de verdade (sonda de prontidão) para saber se ela voltou.
  const monitorConexao = new MonitorConexao({ verificar: verificarApi(configuracao.urlApi) })

  createRoot(raiz).render(
    <StrictMode>
      <Aplicacao
        casosDeUso={montarCasosDeUso(configuracao, monitorConexao)}
        clienteConsultas={criarClienteConsultas()}
        monitorConexao={monitorConexao}
      />
    </StrictMode>,
  )
}

iniciar()
