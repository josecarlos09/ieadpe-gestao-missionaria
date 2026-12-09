import { CloudOff, Loader2, RotateCw, Wifi, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Botao } from '@/presentation/componentes/ui/botao'
import { useConexao } from '@/presentation/contexto/conexao'
import { cn } from '@/presentation/lib/cn'

/**
 * A faixa da conexão: quem vende na rua perde o sinal e, sem ela, só veria telas que não carregam e
 * botões que não salvam. Desde 26/11/2026 diferencia o aparelho sem internet do sistema fora do ar
 * (a internet pode estar boa e a API não responder), mostra a reconexão e oferece "Tentar agora".
 * Não bloqueia a tela: o que já está nela continua à vista.
 *
 * A região fica sempre na página (vazia quando está tudo bem) para o leitor de tela anunciar a
 * mudança.
 */
export function AvisoConexao({ className }: { className?: string }) {
  const { estado, tentarAgora } = useConexao()
  const segundos = useSegundosAte(estado.proximaTentativaEm)

  const faixa =
    'flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-4 py-2.5 text-corpo font-medium md:px-8 lg:px-10'
  const atencao = cn(faixa, 'border-b border-atencao/30 bg-atencao-fundo text-atencao')
  return (
    <div role="status" aria-live="polite" className={className}>
      {estado.situacao === 'sem-internet' ? (
        <p className={atencao}>
          <WifiOff aria-hidden className="size-5 shrink-0" />
          <span>
            <strong className="font-semibold">Sem internet agora.</strong> O que já está na tela
            continua aqui; para salvar, espere o sinal voltar.
          </span>
        </p>
      ) : estado.situacao === 'servidor-indisponivel' ? (
        <div className={atencao}>
          <CloudOff aria-hidden className="size-5 shrink-0" />
          <span className="min-w-0 flex-1">
            <strong className="font-semibold">O sistema não está respondendo.</strong> Nada é
            gravado enquanto isso.{' '}
            {estado.esgotou
              ? 'Paramos de tentar sozinhos.'
              : segundos !== undefined
                ? `Nova tentativa em ${segundos} s.`
                : ''}
          </span>
          <Botao variante="contorno" tamanho="pequeno" onClick={tentarAgora}>
            <RotateCw aria-hidden /> Tentar agora
          </Botao>
        </div>
      ) : estado.situacao === 'reconectando' ? (
        <p className={atencao}>
          <Loader2 aria-hidden className="size-5 shrink-0 animate-spin" />
          <span>Reconectando…</span>
        </p>
      ) : estado.situacao === 'restabelecida' ? (
        <p className={cn(faixa, 'border-b border-sucesso/30 bg-sucesso-fundo text-sucesso')}>
          <Wifi aria-hidden className="size-5 shrink-0" />
          <span>
            {estado.ultimaQueda === 'servidor'
              ? 'Conexão restabelecida: o sistema voltou a responder.'
              : 'A internet voltou.'}
          </span>
        </p>
      ) : null}
    </div>
  )
}

/** Segundos até a próxima tentativa automática, atualizados a cada segundo. */
function useSegundosAte(instante: number | undefined): number | undefined {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (instante === undefined) return
    const relogio = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(relogio)
  }, [instante])
  if (instante === undefined) return undefined
  return Math.max(0, Math.ceil((instante - agora) / 1000))
}
