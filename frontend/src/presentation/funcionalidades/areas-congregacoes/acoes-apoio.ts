import { CircleCheck, CircleSlash, Trash2 } from 'lucide-react'
import { useCallback } from 'react'
import { toast } from 'sonner'

import type { CadastroApoio, TipoCadastroApoio } from '@/domain/entidades/gestao'
import type { AcaoDaLinha } from '@/presentation/componentes/tabela/menu-acoes'
import { useConfirmar } from '@/presentation/contexto/confirmacao'
import { avisarErro } from '@/presentation/lib/erros'

import { useAtivoCadastroApoio, useExcluirCadastroApoio } from '../gestao/consultas-gestao'
import { TEXTOS_TELA_APOIO } from './textos-apoio'

/**
 * O "⋯" de uma área ou congregação: inativar ou reativar, e excluir — cada um com confirmação. A exclusão só vale
 * para o que ninguém usa; em uso, a API recusa e a mensagem dela diz por quem e sugere inativar.
 */
export function useAcoesApoio(tipo: TipoCadastroApoio, aoExcluir?: () => void) {
  const textos = TEXTOS_TELA_APOIO[tipo]
  const alterarAtivo = useAtivoCadastroApoio(tipo)
  const excluir = useExcluirCadastroApoio(tipo)
  const confirmar = useConfirmar()

  return useCallback(
    (item: CadastroApoio): AcaoDaLinha[] => [
      {
        rotulo: item.ativo ? 'Inativar' : 'Reativar',
        icone: item.ativo ? CircleSlash : CircleCheck,
        desabilitada: alterarAtivo.isPending,
        aoEscolher: async () => {
          const ok = await confirmar(
            item.ativo
              ? {
                  titulo: `Inativar a ${textos.singular} “${item.nome}”?`,
                  mensagem: textos.aoInativar,
                  acao: 'Inativar',
                  perigo: true,
                }
              : {
                  titulo: `Reativar a ${textos.singular} “${item.nome}”?`,
                  mensagem: 'Ela volta a aparecer nas opções de cadastro.',
                  acao: 'Reativar',
                },
          )
          if (!ok) return
          alterarAtivo.mutate(
            { id: item.id, ativo: !item.ativo },
            {
              onSuccess: () =>
                toast.success(
                  `${textos.Singular} “${item.nome}” ${item.ativo ? 'inativada' : 'reativada'}.`,
                ),
              onError: avisarErro,
            },
          )
        },
      },
      {
        rotulo: 'Excluir',
        icone: Trash2,
        perigo: true,
        desabilitada: excluir.isPending,
        aoEscolher: async () => {
          const ok = await confirmar({
            titulo: `Excluir a ${textos.singular} “${item.nome}”?`,
            mensagem: textos.aoExcluir,
            acao: 'Excluir',
            perigo: true,
          })
          if (!ok) return
          excluir.mutate(item.id, {
            onSuccess: () => {
              toast.success(`${textos.Singular} “${item.nome}” excluída.`)
              aoExcluir?.()
            },
            onError: avisarErro,
          })
        },
      },
    ],
    [textos, alterarAtivo, excluir, confirmar, aoExcluir],
  )
}
