import { Copy, MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Botao } from '@/presentation/componentes/ui/botao'
import { Folha } from '@/presentation/componentes/ui/folha'

export interface AcessoCriado {
  login: string
  senha: string
}

/**
 * Logo depois do cadastro (ou da redefinição de senha): o login e a senha, grandes, para a coordenação passar à
 * pessoa. A senha só aparece aqui; depois, só dá para trocar por uma nova.
 */
export function FolhaAcessoCriado({
  acesso,
  aoFechar,
  titulo = 'Acesso criado',
}: {
  acesso: AcessoCriado
  aoFechar: () => void
  titulo?: string
}) {
  const [concluida, setConcluida] = useState(false)
  const mensagem = [
    'Seu acesso ao Sistema de Missões (IEADPE Caruaru):',
    `Usuário: ${acesso.login}`,
    `Senha: ${acesso.senha}`,
    `Entre em ${window.location.origin}`,
  ].join('\n')
  const linkWhatsApp = `https://wa.me/?text=${encodeURIComponent(mensagem)}`

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensagem)
      toast.success('Acesso copiado. É só colar na conversa.')
    } catch {
      toast.error('Não deu para copiar. Anote o usuário e a senha.')
    }
  }

  return (
    <Folha aberta={!concluida} aoFechar={aoFechar} titulo={titulo}>
      <div className="flex flex-col gap-5 px-2 pt-3 pb-1">
        <p className="text-corpo text-suave">
          Passe estes dados para a pessoa. A senha só aparece agora; depois, só dá para trocar por
          uma nova.
        </p>
        <dl className="grid gap-3 rounded-lg bg-gelo p-4">
          <div>
            <dt className="text-sm text-suave">Usuário</dt>
            <dd className="text-lg font-semibold break-all text-texto-forte">{acesso.login}</dd>
          </div>
          <div>
            <dt className="text-sm text-suave">Senha</dt>
            <dd className="text-lg font-semibold break-all text-texto-forte numeros">
              {acesso.senha}
            </dd>
          </div>
        </dl>
        <div className="grid gap-2 sm:grid-cols-2">
          <Botao variante="secundario" onClick={copiar} data-autofocus>
            <Copy aria-hidden /> Copiar
          </Botao>
          <Botao comoFilho variante="contorno">
            <a href={linkWhatsApp} target="_blank" rel="noreferrer">
              <MessageCircle aria-hidden /> Mandar no WhatsApp
            </a>
          </Botao>
        </div>
        <Botao tamanho="grande" largo onClick={() => setConcluida(true)}>
          Pronto
        </Botao>
      </div>
    </Folha>
  )
}
