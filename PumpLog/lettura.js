if (!CSS.supports('animation-timeline: scroll(root)')) {
  const pagina = document.documentElement
  let fotogramma

  function aggiorna() {
    fotogramma = undefined
    const distanza = pagina.scrollHeight - pagina.clientHeight
    const lettura = distanza > 0 ? Math.min(1, Math.max(0, window.scrollY / distanza)) : 0
    pagina.style.setProperty('--lettura', `${lettura * 100}%`)
  }

  function pianifica() {
    fotogramma ??= requestAnimationFrame(aggiorna)
  }

  window.addEventListener('scroll', pianifica, { passive: true })
  window.addEventListener('resize', pianifica)
  new ResizeObserver(pianifica).observe(document.body)
  pianifica()
}
