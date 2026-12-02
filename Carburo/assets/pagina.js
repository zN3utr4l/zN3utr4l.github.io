// Schermate: il cambio fatto da garage.js passa in una view transition, dove il browser la offre.
const selettore = document.querySelector('.screen-picker')
const schermata = document.querySelector('#anteprima img')
const movimentoRidotto = matchMedia('(prefers-reduced-motion: reduce)')
let ripetuto = false
selettore.addEventListener('click', event => {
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

// Scontrino: da litri, importo e chilometri a km/L, L/100 km e costo al chilometro.
const scontrino = document.getElementById('scontrino')
function numero(name) {
  let text = scontrino.elements[name].value.replace(/\s/g, '')
  // «1.200» e «1.200,5» usano il punto per le migliaia; «6.5» resta un decimale.
  if (text.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(text)) text = text.replaceAll('.', '')
  const value = Number(text.replace(',', '.') || NaN)
  return Number.isFinite(value) && value > 0 ? value : null
}
function scrivi(id, value, unit, digits) {
  document.getElementById(id).textContent = value === null ? '—'
    : value.toLocaleString('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: 2 }) + ' ' + unit
}
scontrino.addEventListener('input', () => {
  const litri = numero('litri'), euro = numero('euro'), km = numero('km')
  scrivi('esempio-kml', litri && km ? km / litri : null, 'km/L', 0)
  scrivi('esempio-l100', litri && km ? litri / km * 100 : null, 'L', 0)
  scrivi('esempio-eurkm', euro && km ? euro / km : null, '€', 2)
})
scontrino.addEventListener('submit', event => event.preventDefault())
