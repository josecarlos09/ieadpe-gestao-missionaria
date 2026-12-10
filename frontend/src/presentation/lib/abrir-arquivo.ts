import type { Arquivo } from '@/application/portas/arquivo'

/**
 * Abre um PDF gerado pela API numa aba nova (no celular, o leitor de PDF do aparelho).
 * A aba abre já no toque: aberta depois do await, o navegador do celular a bloqueia.
 * Se o navegador bloquear a aba, o arquivo é baixado com o nome que veio da API; a aba do
 * sistema nunca é trocada pelo PDF.
 */
export async function abrirArquivoEmAba(gerar: () => Promise<Arquivo>): Promise<void> {
  const aba = window.open('', '_blank')
  try {
    const arquivo = await gerar()
    const endereco = URL.createObjectURL(arquivo.conteudo)
    if (aba) aba.location.href = endereco
    else baixar(endereco, arquivo.nomeArquivo)
    setTimeout(() => URL.revokeObjectURL(endereco), 60_000)
  } catch (erro) {
    aba?.close()
    throw erro
  }
}

function baixar(endereco: string, nomeArquivo: string): void {
  const link = document.createElement('a')
  link.href = endereco
  link.download = nomeArquivo
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
}

/** Baixa o arquivo gerado pela API (ex.: planilha), com o nome que veio dela. */
export async function baixarArquivo(gerar: () => Promise<Arquivo>): Promise<void> {
  const arquivo = await gerar()
  const endereco = URL.createObjectURL(arquivo.conteudo)
  baixar(endereco, arquivo.nomeArquivo)
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000)
}
