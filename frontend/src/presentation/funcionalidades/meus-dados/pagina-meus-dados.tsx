import { KeyRound, MapPinned, UserRound } from 'lucide-react'
import { Link } from 'react-router'

import { ErroNaoEncontrado } from '@/application/erros'
import { CabecalhoPagina } from '@/presentation/componentes/cabecalho-pagina'
import { SeloAgente } from '@/presentation/componentes/selos-status'
import { AvisoErro } from '@/presentation/componentes/ui/aviso'
import { Cartao, DescricaoCartao, TituloCartao } from '@/presentation/componentes/ui/cartao'
import { EsqueletoFormulario } from '@/presentation/componentes/ui/esqueleto'
import { useSessao } from '@/presentation/contexto/sessao'
import { formatarData, ouTraco } from '@/presentation/lib/formatadores'
import { formatarCpf, formatarTelefone } from '@/presentation/lib/mascaras'

import { AvisoSemCadastro } from '../area-agente/aviso-sem-cadastro'
import { useMeuCadastro } from '../gestao/consultas-gestao'

function Dado({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-rotulo text-suave">{rotulo}</dt>
      <dd className="mt-0.5 font-semibold break-words text-texto-forte">{children}</dd>
    </div>
  )
}

/**
 * Meu cadastro: os dados do agente como a coordenação registrou. Só leitura; para corrigir algo, o agente fala com a
 * coordenação (o agente nunca lança nada no sistema). A senha ele mesmo troca.
 */
export function PaginaMeusDados() {
  const sessao = useSessao()
  const cadastro = useMeuCadastro()
  if (!sessao) return null
  const agente = cadastro.data

  return (
    <div className="flex flex-col gap-5">
      <CabecalhoPagina
        titulo="Meu cadastro"
        descricao="Seus dados no Departamento de Missões. Algo errado? Fale com a coordenação."
        tituloVisivelNoCelular
      />
      {cadastro.error instanceof ErroNaoEncontrado ? (
        <AvisoSemCadastro mensagem={cadastro.error.message} />
      ) : cadastro.isError ? (
        <AvisoErro erro={cadastro.error} aoTentarDeNovo={() => void cadastro.refetch()} />
      ) : !agente ? (
        <EsqueletoFormulario campos={3} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Cartao aria-labelledby="titulo-pessoais" className="grid gap-4">
            <div className="flex items-center justify-between gap-3">
              <TituloCartao id="titulo-pessoais" icone={UserRound}>
                Dados pessoais
              </TituloCartao>
              <SeloAgente situacao={agente.situacao} />
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Dado rotulo="Nome">{agente.nome}</Dado>
              <Dado rotulo="CPF">
                <span data-sensivel>{ouTraco(formatarCpf(agente.cpf))}</span>
              </Dado>
              <Dado rotulo="Telefone">
                <span data-sensivel>{ouTraco(formatarTelefone(agente.telefone))}</span>
              </Dado>
              <Dado rotulo="E-mail">
                <span data-sensivel>{ouTraco(agente.email)}</span>
              </Dado>
              <Dado rotulo="Agente desde">{formatarData(agente.dataCadastro)}</Dado>
            </dl>
          </Cartao>
          <Cartao aria-labelledby="titulo-vinculo" className="grid gap-4">
            <TituloCartao id="titulo-vinculo" icone={MapPinned}>
              Onde atua
            </TituloCartao>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Dado rotulo="Congregação">{agente.congregacao.nome}</Dado>
              <Dado rotulo="Área">{agente.area.nome}</Dado>
            </dl>
          </Cartao>
        </div>
      )}
      <Cartao className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <TituloCartao icone={KeyRound}>Acesso</TituloCartao>
          <DescricaoCartao className="mt-0.5">
            Você entra como <strong className="text-texto-forte">{sessao.usuario.login}</strong>.
          </DescricaoCartao>
        </div>
        <Link
          viewTransition
          to="/minha-senha"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-corpo font-semibold text-tinta underline-offset-4 hover:underline"
        >
          <KeyRound className="size-4" aria-hidden /> Alterar minha senha
        </Link>
      </Cartao>
    </div>
  )
}
