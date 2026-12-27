// Le cifre e la loro griglia sono quelle di glyphs.ts, nella lavagna dell'app.
{
  const cifre = {
    0: 'M20 6C8 6 5 22 5 38S9 70 20 70 35 54 35 38 32 6 20 6',
    1: 'M12 20 25 7V70',
    2: 'M6 20C7 4 34 3 34 21 34 38 12 50 6 68H36',
    3: 'M7 14C14 2 34 5 33 20 32 32 22 35 16 35 26 35 36 40 35 53 34 72 9 74 5 59',
    4: 'M25 70V7L4 50H37',
    5: 'M33 8H11L8 34C20 26 36 33 35 50 34 71 11 75 5 60',
    6: 'M31 9C14 12 5 32 6 52 7 72 34 74 35 52 35 34 12 32 7 48',
    7: 'M5 8H36C26 28 19 48 16 70',
    8: 'M31 14C25 2 8 6 9 19 10 34 34 36 34 54 34 74 6 74 6 54 6 38 32 34 31 14',
    9: 'M34 24C30 40 6 40 6 23 6 2 34 1 34 24 35 44 30 62 14 70',
    ',': 'M8 64C10 68 8 76 3 80'
  }
  const ridotto = matchMedia('(prefers-reduced-motion: reduce)')
  const sezione = document.getElementById('punteggio')
  const tratto = sezione.querySelector('.conto-scroll')
  const lavagna = sezione.querySelector('.lavagna-gps')
  const linea = sezione.querySelector('.riga-gps path')
  const esito = sezione.querySelector('.esito-gps')
  const totale = document.getElementById('totale-gps').querySelector('svg')
  const punti = document.getElementById('punti-gps')
  const gesso = esito.querySelector('.gessetto-gps')
  const aggiunte = [...sezione.querySelectorAll('[data-punti]')]
  const formato = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2 })
  const base = Number(punti.textContent.split(',')[0])
  const limita = n => Math.max(0, Math.min(1, n))
  const trasla = (x, y, angolo) => `translate(${x}px, ${y}px) rotate(${angolo}deg)`

  function posizione(path, lunghezza, avanzamento, origine) {
    const p = path.getPointAtLength(lunghezza * avanzamento).matrixTransform(path.getScreenCTM())
    return trasla(p.x - origine.left - 4, p.y - origine.top, -38)
  }

  function incisione(path, frazione) {
    path.style.opacity = frazione > 0 ? '' : '0'
    path.style.strokeDashoffset = String(1 - frazione)
  }

  // Voci e totale restano sempre scritti: lo scorrimento traccia solo la riga e muove il gesso.
  const supportaScorrimento = CSS.supports('animation-timeline: scroll()')
  const iniziali = [...totale.children]
  let visibile = false, usato = false, frame = 0, corsa = 0, progresso
  function disegna(frazione) {
    if (frazione === progresso) return
    progresso = frazione
    const passo = limita((frazione * 8 - 5) / 3) * iniziali.length
    const attiva = iniziali[Math.floor(passo)]
    const avanzamento = passo % 1
    const punta = attiva && avanzamento
      ? posizione(attiva, attiva.getTotalLength(), avanzamento, esito.getBoundingClientRect())
      : ''
    incisione(linea, limita(frazione * 8 - 4))
    if (punta) gesso.style.transform = punta
    gesso.style.opacity = punta ? '1' : ''
  }
  function aggiorna() {
    frame = 0
    if (corsa > 0) disegna(limita((24 - tratto.getBoundingClientRect().top) / corsa))
  }
  function scorri() {
    if (!usato && visibile && tratto.classList.contains('scorre') && !frame) frame = requestAnimationFrame(aggiorna)
  }
  function adatta() {
    const altezza = lavagna.offsetHeight
    const attiva = supportaScorrimento && !ridotto.matches && altezza <= innerHeight
    tratto.classList.toggle('scorre', attiva)
    corsa = tratto.clientHeight - altezza
    if (usato) return
    if (attiva) scorri()
    else {
      cancelAnimationFrame(frame)
      frame = 0
      disegna(1)
    }
  }

  // I posti sono contati da destra: anche un cambio di larghezza lascia ferme le cifre identiche.
  function riscrivi(testo) {
    const prima = new Map([...totale.children].map(path => [path.dataset.cifra, path]))
    let destra = 0
    for (const cifra of [...testo].reverse()) {
      const chiave = `${destra}-${cifra}`
      const larghezza = cifra === ',' ? 16 : 44
      if (prima.has(chiave)) prima.delete(chiave)
      else {
        const path = document.createElementNS(totale.namespaceURI, 'path')
        path.setAttribute('d', cifre[cifra])
        path.setAttribute('pathLength', '1')
        path.setAttribute('transform', `translate(${236 - destra - larghezza} 3)`)
        path.dataset.cifra = chiave
        totale.append(path)
      }
      destra += larghezza
    }
    for (const path of prima.values()) path.remove()
  }

  for (const voce of aggiunte) {
    voce.disabled = false
    voce.addEventListener('click', () => {
      if (!usato) {
        cancelAnimationFrame(frame)
        disegna(1)
        usato = true
      }
      voce.setAttribute('aria-pressed', String(voce.getAttribute('aria-pressed') !== 'true'))
      const somma = aggiunte.reduce((n, una) => n + (una.getAttribute('aria-pressed') === 'true' ? Number(una.dataset.punti) : 0), base)
      const testo = formato.format(somma)
      punti.textContent = `${testo} punti`
      riscrivi(testo)
    })
  }

  new IntersectionObserver(([voce]) => {
    visibile = voce.isIntersecting
    if (visibile) scorri()
    else {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }).observe(tratto)
  if (supportaScorrimento) {
    addEventListener('scroll', scorri, { passive: true })
    new ResizeObserver(adatta).observe(lavagna)
  }
  ridotto.addEventListener('change', adatta)
  // Chi arriva dal menu trova la somma e la riga già scritte.
  function arriva() {
    if (location.hash !== '#punteggio' || usato) return
    usato = true
    cancelAnimationFrame(frame)
    disegna(1)
  }
  addEventListener('hashchange', arriva)
  adatta()
  arriva()
}
