const movimentoRidotto = matchMedia('(prefers-reduced-motion: reduce)')

const visualizzatore = document.querySelector('.capture-viewer')
if (typeof visualizzatore?.showModal === 'function') {
  const cornice = visualizzatore.querySelector('.capture-image')
  const foto = cornice.querySelector('img')
  const originale = visualizzatore.querySelector('input')
  let apertura
  document.getElementById('contenuto').addEventListener('click', event => {
    const link = event.target.closest('a[data-titolo]')
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    // Un link di solo testo porta con sé misure e descrizione dell'immagine.
    const cattura = link.querySelector('img')
    foto.width = cattura?.getAttribute('width') ?? link.dataset.larghezza
    foto.height = cattura?.getAttribute('height') ?? link.dataset.altezza
    foto.alt = cattura?.alt ?? link.dataset.descrizione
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
  const tratti = document.querySelectorAll('.tappa .tratto, .video-section .tratto')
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

// Scontrino: da litri, importo e chilometri a L/100 km, km/L, prezzo al litro e costo al chilometro.
// Finché tutti i campi sono vuoti mostra il conto dei segnaposto, detto esempio.
const scontrino = document.getElementById('scontrino')
const contachilometri = document.getElementById('esempio-km')
const ESEMPIO = { litri: '42', euro: '80,22', km: '630', dichiarato: '5,5' }
const MEMORIA = 'carburo-scontrino'
function scrivi(id, value, unit, minimo, massimo = 2) {
  document.getElementById(id).textContent = Number.isFinite(value)
    ? value.toLocaleString('it-IT', { minimumFractionDigits: minimo, maximumFractionDigits: massimo }) + ' ' + unit : '—'
}
function scriviFrase(id, frase) {
  const riga = document.getElementById(id)
  riga.textContent = frase
  riga.hidden = !frase
}
function confrontaDichiarato(l100, dichiarato, scritto) {
  if (!scritto) return ''
  if (!consumoPlausibile(dichiarato)) return 'Controlla il consumo dichiarato: di solito sta tra 2 e 40 L/100 km.'
  if (!consumoPlausibile(l100)) return ''
  const scarto = Math.round((l100 / dichiarato - 1) * 100)
  if (!scarto) return 'Pari al dichiarato.'
  return Math.abs(scarto) + '% in ' + (scarto > 0 ? 'più' : 'meno') + ' del dichiarato.'
}
function aggiornaScontrino() {
  const campi = scontrino.elements
  const esempio = Object.keys(ESEMPIO).every(nome => !campi[nome].value.trim())
  const valori = {}
  for (const nome of Object.keys(ESEMPIO)) {
    valori[nome] = leggiNumero(esempio ? ESEMPIO[nome] : campi[nome].value, nome === 'km')
    campi[nome].setAttribute('aria-invalid', String(Boolean(campi[nome].value.trim()) && Number.isNaN(valori[nome])))
  }
  const { litri, euro, km, dichiarato } = valori
  const distanza = Number.isNaN(km) ? '—' : String(km).replace('.', ',')
  if (contachilometri.textContent !== distanza) {
    contachilometri.textContent = distanza
    contachilometri.classList.toggle('cifre-lunghe', distanza.length > 10)
    contachilometri.getAnimations?.().forEach(animazione => animazione.cancel())
    if (!movimentoRidotto.matches) {
      contachilometri.animate?.([{ transform: 'translateY(-.55em)', opacity: .35 }, { transform: 'none', opacity: 1 }],
        { duration: 260, easing: 'cubic-bezier(.16, 1, .3, 1)' })
    }
  }
  const l100 = litri * 100 / km
  const strano = Number.isFinite(l100) && !consumoPlausibile(l100)
  scriviFrase('esempio-nota', esempio ? 'Esempio con 42 litri, 80,22 € e 630 km'
    : Number.isFinite(l100) ? 'Con i tuoi numeri' : 'Scrivi litri e chilometri per il consumo')
  scrivi('esempio-l100', strano ? NaN : l100, 'L/100 km', 0)
  scrivi('esempio-kml', strano ? NaN : km / litri, 'km/L', 0)
  scrivi('esempio-litro', euro / litri, '€/L', 3, 3)
  scrivi('esempio-eurkm', strano ? NaN : euro / km, '€', 2)
  scriviFrase('esempio-dichiarato', confrontaDichiarato(l100, dichiarato, esempio || campi.dichiarato.value.trim()))
  scriviFrase('esempio-avviso', strano ? 'Controlla litri e chilometri: così verrebbero '
    + l100.toLocaleString('it-IT', { maximumFractionDigits: 2 }) + ' L/100 km. Un’auto sta di solito tra 2 e 40.' : '')
}
// I numeri scritti valgono per la home e per la guida, finché la scheda resta aperta.
function riprendiScontrino() {
  try {
    const salvati = JSON.parse(sessionStorage.getItem(MEMORIA)) ?? {}
    for (const nome of Object.keys(ESEMPIO)) {
      if (typeof salvati[nome] === 'string') scontrino.elements[nome].value = salvati[nome]
    }
  } catch { /* Senza memoria il calcolatore parte vuoto. */ }
  aggiornaScontrino()
}
if (scontrino) {
  scontrino.addEventListener('input', () => {
    aggiornaScontrino()
    try {
      sessionStorage.setItem(MEMORIA, JSON.stringify(Object.fromEntries(
        Object.keys(ESEMPIO).map(nome => [nome, scontrino.elements[nome].value]))))
    } catch { /* La memoria può essere negata: il conto resta sulla pagina. */ }
  })
  scontrino.addEventListener('submit', event => event.preventDefault())
  for (const campo of scontrino.querySelectorAll('input')) campo.readOnly = false
  riprendiScontrino()
  // Tornando indietro il browser può ridare la pagina com'era, con i numeri di prima.
  addEventListener('pageshow', event => { if (event.persisted) riprendiScontrino() })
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
