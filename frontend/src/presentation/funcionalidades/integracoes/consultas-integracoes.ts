import { useQuery } from '@tanstack/react-query'

import { useCasosDeUso } from '@/presentation/contexto/casos-de-uso'

export const chavesIntegracoes = {
  recuperacao: ['recuperacao', 'disponivel'] as const,
}

export function useRecuperacaoDisponivel() {
  const { recuperacao } = useCasosDeUso().integracoes
  return useQuery({
    queryKey: chavesIntegracoes.recuperacao,
    queryFn: () => recuperacao.disponivel(),
    staleTime: 5 * 60_000,
  })
}
