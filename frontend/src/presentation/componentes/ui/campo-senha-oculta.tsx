import { Eye, EyeOff } from 'lucide-react'
import { type ComponentProps, useState } from 'react'

import { cn } from '@/presentation/lib/cn'

import { CampoTexto } from './campos'

type CampoSenhaOcultaProps = Omit<ComponentProps<'input'>, 'type'> & {
  /** Para quem precisa mostrar a senha de fora (ex.: depois de "Gerar"). */
  visivel?: boolean
  aoMudarVisivel?: (visivel: boolean) => void
}

/**
 * Campo de senha com o olho para conferir o que foi digitado: no celular, um toque errado no
 * teclado é comum e a pessoa não vê. Igual no login e no cadastro de usuário.
 */
export function CampoSenhaOculta({
  visivel: visivelDeFora,
  aoMudarVisivel,
  className,
  ...props
}: CampoSenhaOcultaProps) {
  const [visivelAqui, setVisivelAqui] = useState(false)
  const visivel = visivelDeFora ?? visivelAqui

  function alternar() {
    setVisivelAqui(!visivel)
    aoMudarVisivel?.(!visivel)
  }

  return (
    <div className="relative flex-1">
      <CampoTexto
        type={visivel ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={cn('pr-12', visivel && 'numeros', className)}
        {...props}
      />
      <button
        type="button"
        onClick={alternar}
        aria-label={visivel ? 'Esconder senha' : 'Mostrar senha'}
        aria-pressed={visivel}
        className="absolute top-1/2 right-0.5 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-aco transition-colors hover:bg-gelo hover:text-texto-forte"
      >
        {visivel ? (
          <EyeOff className="size-5" aria-hidden />
        ) : (
          <Eye className="size-5" aria-hidden />
        )}
      </button>
    </div>
  )
}
