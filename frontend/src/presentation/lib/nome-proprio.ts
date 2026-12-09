const LIGACOES = new Set(['da', 'das', 'de', 'do', 'dos', 'e'])

/**
 * Nome de pessoa como se escreve: "maria aparecida dos santos" → "Maria Aparecida dos Santos".
 * Só mexe no que veio todo minúsculo ou todo maiúsculo (digitado às pressas, ou com o Caps Lock);
 * um nome já escrito com cuidado ("McDonald", "da Silva") fica como está.
 */
export function capitalizarNome(texto: string): string {
  const limpo = texto.trim().replace(/\s+/g, ' ')
  if (limpo !== limpo.toLocaleLowerCase('pt-BR') && limpo !== limpo.toLocaleUpperCase('pt-BR')) {
    return limpo
  }
  return limpo
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .map((parte, i) =>
      i > 0 && LIGACOES.has(parte)
        ? parte
        : parte.charAt(0).toLocaleUpperCase('pt-BR') + parte.slice(1),
    )
    .join(' ')
}

/** Para comparar nomes: sem acento, sem maiúsculas e sem espaços a mais. */
export function nomeComparavel(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .trim()
    .replace(/\s+/g, ' ')
}
