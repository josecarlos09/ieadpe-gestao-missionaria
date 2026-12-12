/**
 * Modo demonstração (11/12/2026): para gravar vídeos e apresentar o sistema sem expor dados pessoais.
 *
 * Liga com `?demonstracao=1` em qualquer endereço e desliga com `?demonstracao=0`; a escolha fica guardada neste
 * navegador até ser desligada. Ligado, a página ganha a classe `modo-demonstracao`: tudo o que estiver marcado com
 * `data-sensivel` (CPF, telefone, e-mail, nos detalhes e nos campos dos formulários) aparece desfocado, e a
 * Importação de planilhas sai do menu. Os dados em si não mudam: é só a apresentação na tela.
 */
const CHAVE = 'missoes:modo-demonstracao'

export function iniciarModoDemonstracao(endereco: string = window.location.search): boolean {
  const pedido = new URLSearchParams(endereco).get('demonstracao')
  try {
    if (pedido === '1') window.localStorage.setItem(CHAVE, '1')
    if (pedido === '0') window.localStorage.removeItem(CHAVE)
  } catch {
    // Navegador sem armazenamento local: vale só para esta abertura.
  }
  const ligado = pedido === '1' || (pedido !== '0' && modoDemonstracaoGuardado())
  document.documentElement.classList.toggle('modo-demonstracao', ligado)
  return ligado
}

export function modoDemonstracaoLigado(): boolean {
  return document.documentElement.classList.contains('modo-demonstracao')
}

function modoDemonstracaoGuardado(): boolean {
  try {
    return window.localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}
