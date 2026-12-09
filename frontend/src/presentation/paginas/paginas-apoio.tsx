import { MapPinOff, TriangleAlert } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

import { Botao } from '@/presentation/componentes/ui/botao'

/** Mensagem de página inteira: ícone, título, explicação e o que fazer. */
export function MensagemPagina({
  icone: Icone,
  titulo,
  children,
  acao,
}: {
  icone: LucideIcon
  titulo: string
  children: ReactNode
  acao?: ReactNode
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-md border border-borda bg-superficie p-5 lg:max-w-lg">
      <Icone className="size-6 text-aco" aria-hidden strokeWidth={1.5} />
      <h2 className="text-base font-semibold text-texto-forte">{titulo}</h2>
      <div className="text-corpo text-suave">{children}</div>
      {acao}
    </div>
  )
}

/** Marca o lugar de uma tela que ainda será feita (mantém menu e permissões funcionando). */
export function PaginaNaoEncontrada() {
  return (
    <MensagemPagina
      icone={MapPinOff}
      titulo="Página não encontrada"
      acao={
        <Botao comoFilho variante="contorno">
          <Link viewTransition to="/">
            Voltar ao início
          </Link>
        </Botao>
      }
    >
      O endereço acessado não existe.
    </MensagemPagina>
  )
}

/** Exibida quando uma tela quebra de forma inesperada. */
export function PaginaErro() {
  const erro = useRouteError()
  const detalhe = isRouteErrorResponse(erro)
    ? `${erro.status} ${erro.statusText}`
    : erro instanceof Error
      ? erro.message
      : undefined

  return (
    <main className="grid min-h-dvh place-items-center bg-chao px-4">
      <MensagemPagina
        icone={TriangleAlert}
        titulo="Algo deu errado"
        acao={<Botao onClick={() => window.location.assign('/')}>Ir para o início</Botao>}
      >
        <p>Recarregue a página. Se o problema continuar, avise o gerente.</p>
        {detalhe && (
          <pre className="mt-3 overflow-auto rounded-sm bg-gelo p-2 text-xs text-ardosia">
            {detalhe}
          </pre>
        )}
      </MensagemPagina>
    </main>
  )
}
