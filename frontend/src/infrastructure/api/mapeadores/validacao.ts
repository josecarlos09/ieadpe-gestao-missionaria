import { ErroValidacao } from '@/application/erros'

/**
 * A API devolve os erros por campo com os nomes dela (ex.: "nomeCliente").
 * Aqui eles passam para os nomes do domínio (ex.: "nome"), para a interface não conhecer a API.
 */
export async function comCamposDoDominio<T>(
  operacao: () => Promise<T>,
  camposApiParaDominio: Readonly<Record<string, string>>,
): Promise<T> {
  try {
    return await operacao()
  } catch (erro) {
    if (!(erro instanceof ErroValidacao)) throw erro
    const campos = Object.fromEntries(
      Object.entries(erro.campos).map(([campo, mensagem]) => [
        camposApiParaDominio[campo] ?? campo,
        mensagem,
      ]),
    )
    throw new ErroValidacao(erro.message, campos, {
      orientacao: erro.orientacao,
      status: erro.status,
    })
  }
}
