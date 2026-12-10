import { Earth } from 'lucide-react'

import { cn } from '@/presentation/lib/cn'

/**
 * Identificação institucional em texto. Os logotipos oficiais (agentes missionários IEADPE e o selo da
 * Filial Caruaru) só entram quando a coordenação fornecer os arquivos autorizados: até lá, nada de imagem
 * que pareça um logotipo oficial.
 */
export const NOME_MARCA = 'Departamento de Missões'
export const INSTITUICAO = 'IEADPE · Filial Caruaru'
export const LEMA = 'Doe para semear, semeie para salvar.'

/** Símbolo neutro (globo), referência discreta à obra missionária. Não é o logotipo da igreja. */
export function MarcaMissoes({
  compacta = false,
  sobreClaro = false,
  className,
}: {
  compacta?: boolean
  /** No fundo branco: quadrado em azul royal com o globo branco. */
  sobreClaro?: boolean
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-md',
        sobreClaro ? 'bg-tinta text-white' : 'bg-white text-tinta',
        compacta ? 'size-8' : 'size-10',
        className,
      )}
    >
      <Earth className={compacta ? 'size-4.5' : 'size-5.5'} strokeWidth={1.75} />
    </span>
  )
}

/** Nome em duas linhas: "Departamento de Missões" e, embaixo, "IEADPE · Filial Caruaru". */
export function NomeMissoes({
  sobreClaro = false,
  className,
}: {
  sobreClaro?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'flex flex-col font-titulo leading-none tracking-marca whitespace-nowrap',
        sobreClaro ? 'text-tinta' : 'text-white',
        className,
      )}
    >
      <span className="font-bold">Missões</span>{' '}
      <span
        className={cn('mt-0.5 text-[0.75em] font-medium', sobreClaro ? 'text-suave' : 'text-ceu')}
      >
        {INSTITUICAO}
      </span>
    </span>
  )
}
