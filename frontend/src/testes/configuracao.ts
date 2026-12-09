import '@testing-library/jest-dom/vitest'

import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// As telas são carregadas sob demanda (import dinâmico por rota) e os testes rodam em paralelo:
// com a máquina carregada, 1 s (o padrão do findBy/waitFor) não basta para a primeira renderização.
configure({ asyncUtilTimeout: 5_000 })

afterEach(() => {
  cleanup()
  window.sessionStorage.clear()
  window.localStorage.clear()
})

// O jsdom ainda não implementa o modo modal do <dialog>: basta abrir e fechar.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}

// O jsdom não rola a página; o ScrollRestoration do roteador só precisa que a função exista.
window.scrollTo = () => {}
