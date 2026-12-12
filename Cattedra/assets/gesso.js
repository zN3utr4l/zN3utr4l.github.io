{
  // Nei browser con la timeline nativa basta il CSS.
  if (!CSS.supports('animation-timeline: scroll(root block)')) {
    const gesso = document.querySelector('.chalk-progress')
    const pagina = document.scrollingElement
    let frame

    function aggiorna() {
      frame = null
      const fondo = pagina.scrollHeight - pagina.clientHeight
      const lettura = fondo > 0 ? Math.min(1, Math.max(0, pagina.scrollTop / fondo)) : 0
      gesso.style.setProperty('--lettura', lettura)
    }

    function programma() {
      if (frame == null) frame = window.requestAnimationFrame(aggiorna)
    }

    window.addEventListener('scroll', programma, { passive: true })
    window.addEventListener('resize', programma)
    if (typeof ResizeObserver === 'function') new ResizeObserver(programma).observe(document.body)
    programma()
  }
}
