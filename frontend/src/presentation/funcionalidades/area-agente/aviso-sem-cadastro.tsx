import { UserRoundX } from 'lucide-react'

import { Cartao } from '@/presentation/componentes/ui/cartao'

/** O usuário AGENTE existe, mas a coordenação ainda não ligou o acesso a um cadastro de agente. */
export function AvisoSemCadastro({ mensagem }: { mensagem: string }) {
  return (
    <Cartao className="flex items-start gap-4" role="status">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-atencao-fundo text-atencao">
        <UserRoundX aria-hidden className="size-5" />
      </span>
      <div>
        <p className="font-semibold text-texto-forte">Cadastro pendente</p>
        <p className="mt-1 text-corpo text-suave">{mensagem}</p>
      </div>
    </Cartao>
  )
}
