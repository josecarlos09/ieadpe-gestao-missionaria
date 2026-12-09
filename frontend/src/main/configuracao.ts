export interface Configuracao {
  urlApi: string
}

/** Lê as variáveis VITE_* (ver .env.example). */
export function lerConfiguracao(variaveis: ImportMetaEnv): Configuracao {
  return {
    urlApi: (variaveis.VITE_API_URL ?? '/missoes').replace(/\/+$/, ''),
  }
}
