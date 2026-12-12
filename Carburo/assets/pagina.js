// Schermate: il cambio fatto da garage.js passa in una view transition, dove il browser la offre.
const selettore = document.querySelector('.screen-picker')
const schermata = document.querySelector('#anteprima img')
const movimentoRidotto = matchMedia('(prefers-reduced-motion: reduce)')
let ripetuto = false
selettore?.addEventListener('click', event => {
  const button = event.target.closest('[data-screen]')
  if (!button || ripetuto || movimentoRidotto.matches || !document.startViewTransition) return
  event.stopPropagation()
  document.startViewTransition(async () => {
    ripetuto = true
    button.click()
    ripetuto = false
    try { await schermata.decode() } catch { /* l'immagine compare appena pronta */ }
  })
}, true)

const visualizzatore = document.querySelector('.capture-viewer')
if (typeof visualizzatore?.showModal === 'function') {
  const cornice = visualizzatore.querySelector('.capture-image')
  const foto = cornice.querySelector('img')
  const originale = visualizzatore.querySelector('input')
  let apertura
  document.querySelector('.atlas').addEventListener('click', event => {
    const link = event.target.closest('.map-shot')
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const cattura = link.querySelector('img')
    foto.width = cattura.getAttribute('width')
    foto.height = cattura.getAttribute('height')
    foto.alt = cattura.alt
    foto.src = link.href
    originale.checked = false
    visualizzatore.querySelector('h3').textContent = link.closest('figure').querySelector('h3').textContent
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
  let fotogramma
  function aggiornaStrada() {
    if (fotogramma) return
    fotogramma = requestAnimationFrame(() => {
      fotogramma = 0
      const percorso = pagina.scrollHeight - pagina.clientHeight
      const avanzamento = percorso > 0 ? Math.min(1, Math.max(0, pagina.scrollTop / percorso)) : 0
      barra.style.setProperty('--avanzamento', avanzamento)
    })
  }
  addEventListener('scroll', aggiornaStrada, { passive: true })
  addEventListener('resize', aggiornaStrada)
  if ('ResizeObserver' in window) new ResizeObserver(aggiornaStrada).observe(document.body)
  aggiornaStrada()
}

// Scontrino: da litri, importo e chilometri a km/L, L/100 km e costo al chilometro.
const scontrino = document.getElementById('scontrino')
const contachilometri = document.getElementById('esempio-km')
function numero(name) {
  let text = scontrino.elements[name].value.replace(/\s/g, '')
  // «1.200» e «1.200,5» usano il punto per le migliaia; «6.5» resta un decimale.
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(text)) text = text.replaceAll('.', '')
  if (!/^(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?$/i.test(text)) return null
  const value = Number(text.replace(',', '.'))
  return Number.isFinite(value) && value > 0 ? value : null
}
function scrivi(id, value, unit, digits) {
  document.getElementById(id).textContent = value === null ? '—'
    : value.toLocaleString('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: 2 }) + ' ' + unit
}
function aggiornaScontrino() {
  const litri = numero('litri'), euro = numero('euro'), km = numero('km')
  const distanza = km === null ? '—' : String(km).replace('.', ',')
  scontrino.elements.km.setAttribute('aria-invalid', String(km === null))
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
