import { useSyncExternalStore } from 'react'

function assinar(avisar: () => void) {
  window.addEventListener('online', avisar)
  window.addEventListener('offline', avisar)
  return () => {
    window.removeEventListener('online', avisar)
    window.removeEventListener('offline', avisar)
  }
}

const estaConectado = () => navigator.onLine

/**
 * Se o aparelho tem internet agora, pelo que o navegador sabe (sem sinal, modo avião, Wi-Fi
 * desligado). Uma rede que existe mas não responde aparece como conectada; para essa, vale o
 * tempo-limite dos pedidos.
 */
export function useConectado(): boolean {
  return useSyncExternalStore(assinar, estaConectado, () => true)
}
