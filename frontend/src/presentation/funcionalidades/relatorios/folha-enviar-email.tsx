import { useState } from 'react'
import { toast } from 'sonner'

import type { FiltrosRelatorio, TipoRelatorio } from '@/domain/entidades/financeiro'
import { Botao } from '@/presentation/componentes/ui/botao'
import { AreaTexto, CampoTexto, GrupoCampo } from '@/presentation/componentes/ui/campos'
import { Folha } from '@/presentation/componentes/ui/folha'
import { mensagemDoErro } from '@/presentation/lib/erros'
import { cn } from '@/presentation/lib/cn'

import { useEnviarEmail } from '../integracoes/consultas-integracoes'

/**
 * Envia o relatório da tela, com o mesmo período e filtros, como anexo (PDF ou Excel).
 * Falhou o envio? Fica registrado no histórico de envios, de onde dá para reenviar.
 */
export function FolhaEnviarEmail({
  aberta,
  aoFechar,
  tipo,
  titulo,
  filtros,
}: {
  aberta: boolean
  aoFechar: () => void
  tipo: TipoRelatorio
  titulo: string
  filtros: FiltrosRelatorio
}) {
  const [destinatario, setDestinatario] = useState('')
  const [assunto, setAssunto] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [formato, setFormato] = useState<'pdf' | 'xlsx'>('pdf')
  const [erro, setErro] = useState<string>()
  const envio = useEnviarEmail()

  function enviar(evento: React.FormEvent) {
    evento.preventDefault()
    setErro(undefined)
    let pedido
    try {
      pedido = envio.mutateAsync({ ...filtros, tipo, formato, destinatario, assunto, mensagem })
    } catch (e) {
      setErro(mensagemDoErro(e))
      return
    }
    pedido.then(
      (resultado) => {
        if (resultado.situacao === 'FALHOU') {
          setErro(
            `O e-mail não saiu${resultado.erro ? `: ${resultado.erro}` : '.'} A tentativa ficou no histórico de envios para reenviar.`,
          )
          return
        }
        toast.success(`Relatório enviado para ${destinatario.trim()}.`)
        setDestinatario('')
        setAssunto('')
        setMensagem('')
        aoFechar()
      },
      (e: unknown) => setErro(mensagemDoErro(e)),
    )
  }

  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Enviar relatório por e-mail" sujo={Boolean(destinatario || mensagem)}>
      <form onSubmit={enviar} className="flex flex-col gap-4" noValidate>
        <p className="text-sm text-suave">
          {titulo}, com o período e os filtros da tela, vai como anexo.
        </p>
        <GrupoCampo rotulo="Destinatário" obrigatorio>
          {(a11y) => (
            <CampoTexto
              {...a11y}
              type="email"
              inputMode="email"
              autoComplete="email"
              data-autofocus
              value={destinatario}
              onChange={(e) => setDestinatario(e.target.value)}
              placeholder="nome@exemplo.org"
            />
          )}
        </GrupoCampo>
        <GrupoCampo rotulo="Assunto" dica="Em branco: o nome do relatório e o período.">
          {(a11y) => (
            <CampoTexto {...a11y} maxLength={200} value={assunto} onChange={(e) => setAssunto(e.target.value)} />
          )}
        </GrupoCampo>
        <GrupoCampo rotulo="Mensagem">
          {(a11y) => (
            <AreaTexto {...a11y} maxLength={2000} value={mensagem} onChange={(e) => setMensagem(e.target.value)} />
          )}
        </GrupoCampo>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-texto-forte">Formato do anexo</legend>
          <div className="inline-flex gap-0.5 rounded-md border border-borda bg-superficie p-0.5">
            {(
              [
                ['pdf', 'PDF'],
                ['xlsx', 'Excel'],
              ] as const
            ).map(([valor, rotulo]) => (
              <label
                key={valor}
                className={cn(
                  'inline-flex h-8 cursor-pointer items-center rounded-[0.25rem] px-3 text-sm has-[:focus-visible]:outline-2',
                  formato === valor ? 'bg-acao-suave font-semibold text-tinta' : 'font-medium text-suave hover:bg-gelo',
                )}
              >
                <input
                  type="radio"
                  name="formato-email"
                  value={valor}
                  checked={formato === valor}
                  onChange={() => setFormato(valor)}
                  className="sr-only"
                />
                {rotulo}
              </label>
            ))}
          </div>
        </fieldset>
        {erro && (
          <p role="alert" className="rounded-md bg-perigo-fundo px-3 py-2.5 text-sm text-perigo">
            {erro}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-borda pt-4">
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao type="submit" disabled={envio.isPending} aria-busy={envio.isPending}>
            {envio.isPending ? 'Enviando…' : 'Enviar'}
          </Botao>
        </div>
      </form>
    </Folha>
  )
}
