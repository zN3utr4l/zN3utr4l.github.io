const nota = document.getElementById('offline-state')
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('../offline-worker.js').then(registration => {
    const worker = registration.active || registration.installing || registration.waiting
    if (!worker) return
    const aggiorna = () => {
      if (worker.state === 'activated') nota.textContent = 'Disponibile offline su questo dispositivo. Puoi riaprire questo indirizzo senza rete.'
    }
    worker.addEventListener('statechange', aggiorna)
    aggiorna()
  }).catch(() => {
    nota.textContent = 'Puoi continuare a usare lo strumento senza rete finché la pagina rimane aperta.'
  })
}
