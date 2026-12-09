/**
 * Nomes da troca de tela (View Transitions). Um elemento com o mesmo nome nas duas telas
 * viaja de um lugar para o outro; nunca pode haver dois iguais na mesma tela.
 */
export function nomeDoCarne(idFicha: string): string {
  return `carne-${idFicha.replace(/[^a-zA-Z0-9_-]/g, '')}`
}
