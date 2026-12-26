const movimentoRidotto = matchMedia('(prefers-reduced-motion: reduce)')

const visualizzatore = document.querySelector('.capture-viewer')
if (typeof visualizzatore?.showModal === 'function') {
  const cornice = visualizzatore.querySelector('.capture-image')
  const foto = cornice.querySelector('img')
  const originale = visualizzatore.querySelector('input')
  let apertura, transizione, destinazione, premuto
  movimentoRidotto.addEventListener('change', () => transizione?.skipTransition())
  function mostra(apri) {
    if (!apri) return visualizzatore.close()
    // Un link di solo testo porta con sé misure e descrizione dell'immagine.
    const cattura = apertura.querySelector('img')
    foto.width = cattura?.getAttribute('width') ?? apertura.dataset.larghezza
    foto.height = cattura?.getAttribute('height') ?? apertura.dataset.altezza
    foto.alt = cattura?.alt ?? apertura.dataset.descrizione
    foto.src = apertura.href
    originale.checked = false
    visualizzatore.querySelector('h3').textContent = apertura.dataset.titolo
    visualizzatore.showModal()
    cornice.scrollTop = cornice.scrollLeft = 0
  }
  async function ingrandisci(apri, stessa = true) {
    const miniatura = apertura.querySelector('img')
    if (transizione && stessa) {
      if (apri === destinazione) return
      destinazione = apri
      // Se il verso cambia, ripercorri solo la parte già vista.
      const corrente = transizione
      corrente.ready.then(() => {
        if (corrente !== transizione) return
        for (const a of document.getAnimations()) {
          if (a.effect.pseudoElement?.startsWith('::view-transition')) a.reverse()
        }
      }, () => {})
      return
    }
    transizione?.skipTransition()
    transizione = null
    destinazione = apri
    premuto?.classList.remove('premuto')
    premuto = null
    if (!miniatura || movimentoRidotto.matches || !document.startViewTransition) return mostra(apri)
    const da = apri ? miniatura : visualizzatore, a = apri ? visualizzatore : miniatura
    // Mostra subito la pressione, prima di catturare le due immagini.
    const comando = apri ? apertura : visualizzatore.querySelector('button')
    premuto = comando
    comando.classList.add('premuto')
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)))
    if (premuto !== comando) return
    premuto = null
    if (movimentoRidotto.matches) {
      comando.classList.remove('premuto')
      return mostra(apri)
    }
    da.style.viewTransitionName = 'scatto'
    const cambio = document.startViewTransition(() => {
      comando.classList.remove('premuto')
      da.style.viewTransitionName = ''
      if (cambio !== transizione) return
      mostra(apri)
      a.style.viewTransitionName = 'scatto'
    })
    transizione = cambio
    cambio.ready.catch(() => {}) // Il dialogo funziona anche se la cattura viene saltata.
    cambio.finished.then(() => {
      a.style.viewTransitionName = ''
      if (transizione !== cambio) return
      transizione = null
      if (destinazione !== apri) mostra(destinazione)
    })
  }
  document.getElementById('contenuto').addEventListener('click', event => {
    const link = event.target.closest('a[data-titolo]')
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const stessa = apertura === link
    apertura = link
    ingrandisci(true, stessa)
    event.preventDefault()
  })
  for (const tipo of ['submit', 'cancel']) visualizzatore.addEventListener(tipo, event => {
    event.preventDefault()
    ingrandisci(false)
  })
  visualizzatore.addEventListener('close', () => {
    if (!visualizzatore.open) apertura.focus({ preventScroll: true })
  })
}

const arrivo = document.querySelector('.arrivo')
if (arrivo && !movimentoRidotto.matches && typeof IntersectionObserver !== 'undefined') {
  arrivo.classList.add('attesa')
  const osservatore = new IntersectionObserver(([voce]) => {
    if (!voce.isIntersecting) return
    osservatore.disconnect()
    arrivo.classList.add('a-casa')
  }, { rootMargin: '0px 0px -48px' })
  osservatore.observe(arrivo.querySelector('.tratto'))
  movimentoRidotto.addEventListener('change', () => {
    osservatore.disconnect()
    arrivo.classList.remove('attesa', 'a-casa')
  }, { once: true })
}

if (!CSS.supports('animation-timeline: scroll(root block)')) {
  const barra = document.body
  const pagina = document.scrollingElement
  const tratti = document.querySelectorAll('.tappa .tratto, .video-section .tratto')
  const partenza = document.querySelector('.partenza')
  let fotogramma
  const limita = valore => Math.min(1, Math.max(0, valore))
  function aggiornaStrada() {
    if (fotogramma) return
    fotogramma = requestAnimationFrame(() => {
      fotogramma = 0
      const percorso = pagina.scrollHeight - pagina.clientHeight
      barra.style.setProperty('--avanzamento', percorso > 0 ? limita(pagina.scrollTop / percorso) : 0)
      if (!partenza) return
      // Gli stessi intervalli di style.css, --margine compreso.
      const alta = innerHeight, margine = Number(getComputedStyle(barra).getPropertyValue('--margine'))
      partenza.style.setProperty('--strada', limita(pagina.scrollTop / (alta * .9)))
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
const formati = scontrino && {
  consumo: new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 }),
  importo: new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  prezzo: new Intl.NumberFormat('it-IT', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
}
function scrivi(id, value, unit, formato) {
  const riga = document.getElementById(id)
  const testo = Number.isFinite(value) ? formato.format(value) + ' ' + unit : '—'
  if (riga.textContent !== testo) riga.textContent = testo
}
function scriviFrase(id, frase) {
  const riga = document.getElementById(id)
  if (riga.textContent !== frase) riga.textContent = frase
  if (riga.hidden !== !frase) riga.hidden = !frase
}
function confrontaDichiarato(l100, dichiarato, scritto) {
  if (!scritto) return ''
  if (!consumoPlausibile(dichiarato)) return 'Controlla il consumo dichiarato: di solito sta tra 2 e 40 L/100 km.'
  if (!consumoPlausibile(l100)) return ''
  const scarto = Math.round((l100 / dichiarato - 1) * 100)
  if (!scarto) return 'Pari al dichiarato.'
  return Math.abs(scarto) + '% in ' + (scarto > 0 ? 'più' : 'meno') + ' del dichiarato.'
}
let stampato = false
function aggiornaScontrino(daInput = false) {
  const campi = scontrino.elements
  const esempio = Object.keys(ESEMPIO).every(nome => !campi[nome].value.trim())
  const valori = {}
  for (const nome of Object.keys(ESEMPIO)) {
    valori[nome] = leggiNumero(esempio ? ESEMPIO[nome] : campi[nome].value, nome === 'km')
  }
  const { litri, euro, km, dichiarato } = valori
  const distanza = Number.isNaN(km) ? '—' : String(km).replace('.', ',')
  if (contachilometri.textContent !== distanza) {
    contachilometri.textContent = distanza
    contachilometri.classList.toggle('cifre-lunghe', distanza.length > 10)
  }
  const l100 = litri * 100 / km
  const strano = Number.isFinite(l100) && !consumoPlausibile(l100)
  const completo = !esempio && consumoPlausibile(l100) && Number.isFinite(euro / km * 100)
  scriviFrase('esempio-nota', esempio ? 'Esempio con 42 litri, 80,22 € e 630 km'
    : completo ? 'Ogni 100 km spendi ' + formati.importo.format(euro / km * 100) + ' €'
    : Number.isFinite(l100) ? 'Con i tuoi numeri' : 'Scrivi litri e chilometri per il consumo')
  scrivi('esempio-l100', strano ? NaN : l100, 'L/100 km', formati.consumo)
  scrivi('esempio-kml', strano ? NaN : km / litri, 'km/L', formati.consumo)
  scrivi('esempio-litro', euro / litri, '€/L', formati.prezzo)
  scrivi('esempio-eurkm', strano ? NaN : euro / km, '€', formati.importo)
  scriviFrase('esempio-dichiarato', confrontaDichiarato(l100, dichiarato, esempio || campi.dichiarato.value.trim()))
  scriviFrase('esempio-avviso', strano ? 'Controlla litri e chilometri: così verrebbero '
    + formati.consumo.format(l100) + ' L/100 km. Un’auto sta di solito tra 2 e 40.' : '')
  if (completo && !stampato) {
    stampato = true
    if (daInput && !movimentoRidotto.matches) {
      scontrino.classList.add('stampato')
      movimentoRidotto.addEventListener('change', () => scontrino.classList.remove('stampato'), { once: true })
    }
  }
}
// I numeri scritti valgono per la home e per la guida, finché la scheda resta aperta.
function riprendiScontrino() {
  try {
    const salvati = JSON.parse(sessionStorage.getItem(MEMORIA)) ?? {}
    for (const nome of Object.keys(ESEMPIO)) {
      const campo = scontrino.elements[nome]
      campo.removeAttribute('aria-invalid')
      if (typeof salvati[nome] === 'string') campo.value = salvati[nome]
    }
  } catch { /* Senza memoria il calcolatore parte vuoto. */ }
  aggiornaScontrino()
}
if (scontrino) {
  scontrino.addEventListener('input', () => {
    aggiornaScontrino(true)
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

// Il puntatore resta sul supporto fermo, non sulla superficie inclinata.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  for (const superficie of document.querySelectorAll('.schermo img, .scontrino, .app-preview video')) {
    const base = superficie.closest('.schermo') || superficie.parentElement
    base.addEventListener('pointermove', event => {
      if (movimentoRidotto.matches || event.pointerType !== 'mouse') return
      const area = base.getBoundingClientRect()
      const x = (event.clientX - area.left) / area.width - .5
      const y = (event.clientY - area.top) / area.height - .5
      superficie.style.setProperty('--piega', `rotateX(${-5 * y}deg) rotateY(${5 * x}deg)`)
    })
    base.addEventListener('pointerleave', () => superficie.style.removeProperty('--piega'))
  }
}
