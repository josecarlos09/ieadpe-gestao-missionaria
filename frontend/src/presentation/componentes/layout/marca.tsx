import { cn } from '@/presentation/lib/cn'

/**
 * Identidade institucional. O emblema é a logomarca da Assembleia de Deus · Caruaru fornecida pela
 * coordenação (10/12/2026), recortada do fundo original sem nenhuma alteração do desenho. Arquivo em
 * public/marca/ieadpe-caruaru.png: para trocar por uma versão em melhor resolução, basta substituir o
 * arquivo (mesma proporção, fundo transparente).
 */
export const NOME_MARCA = 'Secretaria de Missões'
export const INSTITUICAO = 'IEADPE · Filial Caruaru'
export const INSTITUICAO_COMPLETA = 'Assembleia de Deus em Pernambuco · Filial Caruaru'
export const LEMA =
  'Missão se faz com os pés dos que vão, os joelhos dos que oram e as mãos de quem contribui.'
export const ARQUIVO_MARCA = '/marca/ieadpe-caruaru.png'
/**
 * Versão para fundo escuro (menu azul): o mesmo emblema, com os letreiros "Assembleia de Deus" e
 * "Caruaru" em branco (o azul original sumia sobre o azul); globo, chama, pessoas e livro intactos.
 */
export const ARQUIVO_MARCA_NEGATIVA = '/marca/ieadpe-caruaru-negativa.png'
const NOME_EMBLEMA = 'Assembleia de Deus · Caruaru'
/**
 * Fotografia institucional do login (trabalho missionário da igreja). Só entra material autorizado
 * pela coordenação: coloque o arquivo em public/marca/ e informe o caminho aqui (ex.: '/marca/foto-login.jpg').
 * Sem foto, o painel azul fica só com a identificação e a frase.
 */
export const FOTO_LOGIN: string | null = null

const TAMANHOS = {
  /** Cabeçalho do celular e barra lateral recolhida. */
  pequena: 'h-8',
  /** Barra lateral aberta e telas de senha. */
  media: 'h-11',
  /** Barra institucional do login. */
  cabecalho: 'h-12 lg:h-16',
  /** Telas de destaque. */
  grande: 'h-28 lg:h-44',
} as const

/**
 * O emblema oficial. Sobre fundo claro, a versão original; sobre o azul (fundo="escuro"), a versão
 * negativa. Proporção original (≈ 1,2 : 1), sem esticar nem recortar.
 */
export function MarcaMissoes({
  tamanho = 'media',
  decorativa = false,
  fundo = 'claro',
  className,
}: {
  /** Cor do fundo onde a marca fica: decide entre a versão original e a negativa. */
  fundo?: 'claro' | 'escuro'
  tamanho?: keyof typeof TAMANHOS
  /** Ao lado do nome por extenso: o leitor de tela não precisa ouvir a marca duas vezes. */
  decorativa?: boolean
  className?: string
}) {
  return (
    <img
      src={fundo === 'escuro' ? ARQUIVO_MARCA_NEGATIVA : ARQUIVO_MARCA}
      alt={decorativa ? '' : NOME_EMBLEMA}
      aria-hidden={decorativa || undefined}
      width={743}
      height={617}
      decoding="async"
      draggable={false}
      className={cn('w-auto shrink-0 select-none', TAMANHOS[tamanho], className)}
    />
  )
}

/** Nome em duas linhas: "Secretaria de Missões" e, embaixo, "IEADPE · Filial Caruaru". */
export function NomeMissoes({ className }: { className?: string }) {
  return (
    <span className={cn('flex flex-col leading-tight whitespace-nowrap', className)}>
      <span className="font-semibold tracking-[-0.01em] text-texto-forte">{NOME_MARCA}</span>
      <span className="text-[0.8em] font-medium text-suave">{INSTITUICAO}</span>
    </span>
  )
}

/**
 * As quatro cores institucionais que acompanham o emblema (verde, vermelho, amarelo e azul), na
 * mesma ordem do material oficial. Usada só como fio de identidade no topo do login e do menu.
 */
export function FaixaInstitucional({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('flex h-1 w-full', className)}>
      <span className="flex-1 bg-[#018c48]" />
      <span className="flex-1 bg-[#be090e]" />
      <span className="flex-1 bg-[#e3c72f]" />
      <span className="flex-1 bg-[#029ddf]" />
    </div>
  )
}
