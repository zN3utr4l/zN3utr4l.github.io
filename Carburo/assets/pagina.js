const movimentoRidotto = matchMedia('(prefers-reduced-motion: reduce)')

const visualizzatore = document.querySelector('.capture-viewer')
if (typeof visualizzatore?.showModal === 'function') {
  const cornice = visualizzatore.querySelector('.capture-image')
  const foto = cornice.querySelector('img')
  const originale = visualizzatore.querySelector('input')
  let apertura
  document.getElementById('contenuto').addEventListener('click', event => {
    const link = event.target.closest('.schermo')
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const cattura = link.querySelector('img')
    foto.width = cattura.getAttribute('width')
    foto.height = cattura.getAttribute('height')
    foto.alt = cattura.alt
    foto.src = link.href
    originale.checked = false
    visualizzatore.querySelector('h3').textContent = link.dataset.titolo
    apertura = link
    visualizzatore.showModal()
    cornice.scrollTop = 0
    cornice.scrollLeft = 0
    event.preventDefault()
  })
  visualizzatore.addEventListener('close', () => apertura.focus({ preventScroll: true }))
}

if (!CSS.supports('animation-timeline: scroll(root block)')) {
  const barra = document.body
  const pagina = document.scrollingElement
  const tratti = document.querySelectorAll('.tappa .tratto, .receipt-section .tratto, .video-section .tratto')
  const partenza = document.querySelector('.partenza'), arriva = document.querySelector('.arriva')
  let fotogramma
  const limita = valore => Math.min(1, Math.max(0, valore))
  function aggiornaStrada() {
    if (fotogramma) return
    fotogramma = requestAnimationFrame(() => {
      fotogramma = 0
      const percorso = pagina.scrollHeight - pagina.clientHeight
      barra.style.setProperty('--avanzamento', percorso > 0 ? limita(pagina.scrollTop / percorso) : 0)
      if (!arriva) return
      // Gli stessi intervalli di style.css, --margine compreso.
      const alta = innerHeight, margine = Number(getComputedStyle(barra).getPropertyValue('--margine'))
      partenza.style.setProperty('--strada', limita(pagina.scrollTop / (alta * .9)))
      arriva.style.setProperty('--strada', limita(1 - (percorso - pagina.scrollTop) / (alta * .65)))
      for (const { tratto, top, height } of [...tratti].map(tratto => ({ tratto, top: tratto.getBoundingClientRect().top, height: tratto.offsetHeight }))) {
        tratto.style.setProperty('--strada', limita(((alta - top) / (alta + height) + margine) / (1 + 2 * margine)))
      }
    })
  }
  barra.classList.add('in-viaggio')
  addEventListener('scroll', aggiornaStrada, { passive: true })
  addEventListener('resize', aggiornaStrada)
  if ('ResizeObserver' in window) new ResizeObserver(aggiornaStrada).observe(document.body)
  aggiornaStrada()
}

// Scontrino: da litri, importo e chilometri a km/L, L/100 km e costo al chilometro.
const scontrino = document.getElementById('scontrino')
const contachilometri = document.getElementById('esempio-km')
function numero(name) {
  return leggiNumero(scontrino.elements[name].value, name === 'km')
}
function scrivi(id, value, unit, digits) {
  document.getElementById(id).textContent = value === null ? '—'
    : value.toLocaleString('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: 2 }) + ' ' + unit
}
function aggiornaScontrino() {
  const litri = numero('litri'), euro = numero('euro'), km = numero('km')
  const distanza = Number.isNaN(km) ? '—' : String(km).replace('.', ',')
  scontrino.elements.km.setAttribute('aria-invalid', String(Number.isNaN(km)))
  if (contachilometri.textContent !== distanza) {
    contachilometri.textContent = distanza
    contachilometri.classList.toggle('cifre-lunghe', distanza.length > 10)
    contachilometri.getAnimations?.().forEach(animazione => animazione.cancel())
    if (!movimentoRidotto.matches) {
      contachilometri.animate?.([{ transform: 'translateY(-.55em)', opacity: .35 }, { transform: 'none', opacity: 1 }],
        { duration: 260, easing: 'cubic-bezier(.16, 1, .3, 1)' })
    }
  }
  scrivi('esempio-kml', litri && km ? km / litri : null, 'km/L', 0)
  scrivi('esempio-l100', litri && km ? litri / km * 100 : null, 'L', 0)
  scrivi('esempio-eurkm', euro && km ? euro / km : null, '€', 2)
}
if (scontrino) {
  scontrino.addEventListener('input', aggiornaScontrino)
  scontrino.addEventListener('submit', event => event.preventDefault())
  for (const campo of scontrino.querySelectorAll('input')) campo.readOnly = false
  aggiornaScontrino()
}

// Il bottone di Google Play si sposta di poco verso il puntatore, solo dove c'è un mouse.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  for (const bottone of document.querySelectorAll('.badge')) {
    bottone.addEventListener('pointermove', event => {
      if (movimentoRidotto.matches) return
      const area = bottone.getBoundingClientRect()
      bottone.style.setProperty('--mx', ((event.clientX - area.x) / area.width - .5) * 12 + 'px')
      bottone.style.setProperty('--my', ((event.clientY - area.y) / area.height - .5) * 8 + 'px')
    })
    bottone.addEventListener('pointerleave', () => {
      bottone.style.removeProperty('--mx')
      bottone.style.removeProperty('--my')
    })
  }
}
