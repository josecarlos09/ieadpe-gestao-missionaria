/** "Bom dia" das 5h às 11h, "Boa tarde" das 12h às 17h e "Boa noite" no resto (login, boas-vindas). */
export function saudacaoDoHorario(agora: Date = new Date()): string {
  const hora = agora.getHours()
  if (hora >= 5 && hora < 12) return 'Bom dia'
  if (hora >= 12 && hora < 18) return 'Boa tarde'
  return 'Boa noite'
}
