import { ChevronRight } from 'lucide-react'
import { type ReactNode, useContext, useState } from 'react'
import { Link } from 'react-router'

import { ITENS_MENU } from './itens-menu'
import { ContextoDefinirNome, ContextoNome } from './trilha-contexto'

/**
 * A trilha do cabeçalho do computador: "Vendas › Fichas › Maria José da Silva".
 * O último pedaço é o título da tela; uma tela de detalhe pode trocá-lo pelo nome do que mostra
 * (useNomeNaTrilha), para a pessoa saber onde está.
 */
export function ProvedorTrilha({ children }: { children: ReactNode }) {
  const [nome, setNome] = useState<string>()
  return (
    <ContextoDefinirNome value={setNome}>
      <ContextoNome value={nome}>{children}</ContextoNome>
    </ContextoDefinirNome>
  )
}

export function Trilha({
  titulo,
  voltar,
  caminho,
}: {
  titulo: string
  voltar?: string
  caminho: string
}) {
  const nome = useContext(ContextoNome)
  // Voltar para um detalhe ("/fichas/f1") ainda é a seção Fichas.
  const pai = voltar
    ? (ITENS_MENU.find((item) => item.caminho === voltar) ??
      ITENS_MENU.find((item) => item.caminho !== '/' && voltar.startsWith(`${item.caminho}/`)))
    : undefined
  // Uma aba com endereço próprio ("/areas-congregacoes/areas") ainda é a seção do menu.
  const daTela =
    ITENS_MENU.find((item) => item.caminho === caminho) ??
    ITENS_MENU.find((item) => item.caminho !== '/' && caminho.startsWith(`${item.caminho}/`))
  // Volta para o Início (ex.: Alterar minha senha): "Início › …", sem o grupo Vendas.
  const grupo = pai?.caminho === '/' ? undefined : (pai ?? daTela)?.grupo
  const ultimo = nome ?? titulo
  const pedacos: { rotulo: string; para?: string }[] = [
    ...(grupo && caminho !== '/' ? [{ rotulo: grupo }] : []),
    ...(pai ? [{ rotulo: pai.rotulo, para: pai.caminho }] : []),
    { rotulo: ultimo },
  ]

  return (
    <nav aria-label="Você está em" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {pedacos.map((pedaco, i) => {
          const atual = i === pedacos.length - 1
          return (
            <li key={`${pedaco.rotulo}-${i}`} className="flex min-w-0 items-center gap-1.5">
              {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-aco" aria-hidden />}
              {pedaco.para ? (
                <Link
                  to={pedaco.para}
                  viewTransition
                  className="-my-3 shrink-0 rounded py-3 font-medium text-acao underline-offset-4 hover:underline"
                >
                  {pedaco.rotulo}
                </Link>
              ) : (
                <span
                  aria-current={atual ? 'page' : undefined}
                  className={
                    atual ? 'truncate font-semibold text-texto-forte' : 'shrink-0 text-suave'
                  }
                >
                  {pedaco.rotulo}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
