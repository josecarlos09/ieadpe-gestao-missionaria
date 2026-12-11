/**
 * Fundo institucional: o mapa-múndi (Natural Earth, domínio público) em branco translúcido sobre o
 * degradê azul. Usado no login e no cabeçalho do Início.
 */
export const FUNDO_MAPA = {
  backgroundColor: 'var(--marinho-2)',
  backgroundImage:
    "url('/marca/mapa-mundi.svg'), linear-gradient(180deg, var(--marinho-3) 0%, var(--marinho-2) 55%, var(--tinta) 100%)",
  backgroundRepeat: 'no-repeat, no-repeat',
  backgroundPosition: 'center 45%, center',
  backgroundSize: 'max(100%, 64rem) auto, cover',
} as const
