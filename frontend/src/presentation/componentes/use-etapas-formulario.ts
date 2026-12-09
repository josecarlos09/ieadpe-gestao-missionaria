import { useState } from 'react'

import { useTelaPequena } from '@/presentation/lib/use-tela-pequena'

export interface EtapaFormulario {
  /** O nome da etapa, como a pessoa lê: "Dados pessoais", "Endereço de entrega". */
  titulo: string
  /** Os campos da etapa (nomes do react-hook-form), conferidos antes de seguir. */
  campos: readonly string[]
}

/**
 * Formulário longo em etapas no celular: uma seção por vez, "Continuar" confere os campos dela
 * antes de seguir, e a última etapa tem o botão de salvar. No computador (e nos testes, sem
 * matchMedia) tudo fica numa página só, como antes.
 */
export function useEtapasFormulario(etapas: readonly EtapaFormulario[]) {
  const celular = useTelaPequena()
  const [atual, setAtual] = useState(0)
  const emEtapas = celular && etapas.length > 1
  const ultima = etapas.length - 1

  function irPara(indice: number) {
    setAtual(Math.min(ultima, Math.max(0, indice)))
    // A etapa nova começa do topo, com o foco no título dela (o leitor de tela anuncia).
    window.scrollTo({ top: 0 })
    requestAnimationFrame(() => document.getElementById('titulo-etapa')?.focus())
  }

  return {
    emEtapas,
    atual,
    etapa: etapas[atual],
    total: etapas.length,
    /** A seção `indice` aparece agora? No computador, sempre. */
    mostra: (indice: number) => !emEtapas || indice === atual,
    /** Na última etapa (ou no computador) entra o botão de salvar. */
    naUltima: !emEtapas || atual === ultima,
    async avancar(validar: (campos: readonly string[]) => Promise<boolean>) {
      if (await validar(etapas[atual]?.campos ?? [])) irPara(atual + 1)
    },
    voltar: () => irPara(atual - 1),
    /** Salvar falhou num campo de outra etapa: volta para ela, onde o erro aparece. */
    irParaOErro(erros: Record<string, unknown>) {
      if (!emEtapas) return
      const indice = etapas.findIndex((etapa) =>
        etapa.campos.some((campo) => (campo.split('.')[0] ?? campo) in erros),
      )
      if (indice >= 0 && indice !== atual) irPara(indice)
    },
  }
}
