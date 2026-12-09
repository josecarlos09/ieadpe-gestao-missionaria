import { Check, Circle, RefreshCw } from 'lucide-react'
import { type ComponentProps, useState } from 'react'

import { conferirSenha } from '@/domain/entidades/usuario'
import { Botao } from '@/presentation/componentes/ui/botao'
import { CampoSenhaOculta } from '@/presentation/componentes/ui/campo-senha-oculta'
import { cn } from '@/presentation/lib/cn'
import { gerarSenha } from '@/presentation/lib/gerar-senha'

type CampoSenhaProps = ComponentProps<'input'> & {
  /** O que está digitado agora (para conferir a regra enquanto a pessoa digita). */
  valor: string
  aoGerar: (senha: string) => void
  /** Na edição a senha é opcional: a regra só aparece quando alguém começa a digitar. */
  regraSoAoDigitar?: boolean
}

/**
 * Senha com a regra à vista: cada exigência ganha um ✓ quando é cumprida. "Gerar" cria uma
 * senha legível (Feira#4821) e a deixa visível, para o gerente passar para a pessoa.
 */
export function CampoSenha({
  valor,
  aoGerar,
  regraSoAoDigitar = false,
  className,
  ...props
}: CampoSenhaProps) {
  const [visivel, setVisivel] = useState(false)
  const conferencia = conferirSenha(valor)
  const regras = [
    {
      rotulo: 'Pelo menos 8 caracteres, sem espaço',
      ok: conferencia.tamanho && conferencia.semEspaco,
    },
    { rotulo: 'Uma letra', ok: conferencia.letra },
    { rotulo: 'Um número', ok: conferencia.numero },
  ]

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex gap-2">
        <CampoSenhaOculta
          visivel={visivel}
          aoMudarVisivel={setVisivel}
          autoComplete="new-password"
          className={className}
          {...props}
        />
        <Botao
          variante="secundario"
          onClick={() => {
            aoGerar(gerarSenha())
            setVisivel(true)
          }}
          className="px-3.5"
        >
          <RefreshCw aria-hidden /> Gerar
        </Botao>
      </div>
      {(!regraSoAoDigitar || valor) && (
        <ul className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2" aria-label="Regra da senha">
          {regras.map((regra) => (
            <li
              key={regra.rotulo}
              className={cn(
                'flex items-center gap-1.5',
                regra.ok ? 'font-medium text-sucesso' : 'text-suave',
              )}
            >
              {regra.ok ? (
                <Check className="size-4 shrink-0" aria-hidden />
              ) : (
                <Circle className="size-3.5 shrink-0 text-aco" aria-hidden />
              )}
              {regra.rotulo}
              <span className="sr-only">{regra.ok ? ' (ok)' : ' (falta)'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
