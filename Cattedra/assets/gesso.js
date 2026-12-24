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

// Col mouse il bottone va incontro al puntatore, la scritta un po' di più. Col dito basta la pressione.
if (window.matchMedia?.('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  for (const bottone of document.querySelectorAll('.button, .open-app')) {
    let riquadro
    let voce
    bottone.addEventListener('pointerenter', () => {
      riquadro = bottone.getBoundingClientRect()
      if (!voce) {
        voce = document.createElement('span')
        voce.className = 'voce'
        voce.append(...bottone.childNodes)
        bottone.append(voce)
      }
    })
    bottone.addEventListener('pointermove', evento => {
      if (!riquadro) return
      const x = (evento.clientX - riquadro.left) / riquadro.width - .5
      const y = (evento.clientY - riquadro.top) / riquadro.height - .5
      bottone.style.translate = `${x * 10}px ${y * 8}px`
      voce.style.translate = `${x * 6}px ${y * 4}px`
    })
    bottone.addEventListener('pointerleave', () => {
      riquadro = null
      bottone.style.translate = ''
      if (voce) voce.style.translate = ''
    })
  }
}
