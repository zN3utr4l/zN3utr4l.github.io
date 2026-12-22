const form = document.getElementById('calcolatore')
const campi = form.elements
const risultato = document.getElementById('risultato')
const dettaglio = document.getElementById('dettaglio')
const decimali = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })
const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })

function positivo(input) {
  return leggiNumero(input.value, input.name === 'km' || input.name === 'distanza')
}
function aggiorna() {
  const consumo = positivo(campi.consumo)
  const perCento = campi.unita.value === 'l100'
  let totale, testo, spiegazione, km, prezzo
  if (campi.km) {
    km = positivo(campi.km) * (campi.ritorno.checked ? 2 : 1)
    prezzo = positivo(campi.prezzo)
    const litri = perCento ? km * consumo / 100 : km / consumo
    totale = litri * prezzo
    testo = euro.format(totale)
    spiegazione = decimali.format(litri) + ' L per ' + decimali.format(km) + ' km' + (campi.ritorno.checked ? ', andata e ritorno.' : ', sola andata.')
  } else {
    totale = 100 / consumo
    testo = decimali.format(totale) + (perCento ? ' km/L' : ' L/100 km')
    spiegazione = perCento ? 'Chilometri che percorri con un litro.' : 'Litri necessari per percorrere 100 chilometri.'
  }
  const valido = Number.isFinite(totale) && totale > 0
  risultato.textContent = valido ? testo : '—'
  if (!valido) {
    if (!Number.isFinite(consumo)) spiegazione = 'Inserisci un consumo maggiore di zero.'
    else if (campi.km && !Number.isFinite(km)) spiegazione = 'Inserisci una distanza maggiore di zero.'
    else if (campi.prezzo && !Number.isFinite(prezzo)) spiegazione = 'Inserisci il prezzo al litro per vedere la stima.'
    else spiegazione = 'Controlla i valori inseriti.'
  }
  dettaglio.textContent = spiegazione
}

form.addEventListener('submit', event => event.preventDefault())
form.addEventListener('input', aggiorna)
aggiorna()

async function caricaMedie() {
  const fonte = document.getElementById('fonte-prezzo')
  const risposta = await fetch('../../prezzi/medie.json')
  if (!risposta.ok) return
  const dati = await risposta.json()
  const data = new Date(dati.data + 'T12:00:00Z')
  const giorno = data.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })
  // Giorni di calendario italiani tra la rilevazione e oggi: fino a due la media si propone.
  const recente = () => {
    const oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })
    const eta = (Date.parse(oggi) - Date.parse(dati.data)) / 86400000
    return eta >= 0 && eta <= 2
  }
  let aMano = Boolean(campi.prezzo.value)
  const regione = campi.regione
  for (const nome of Object.keys(dati.regioni)) regione.add(new Option(nome, nome))
  const richiesta = new URLSearchParams(location.search).get('regione')
  regione.value = Object.hasOwn(dati.regioni, richiesta) ? richiesta : 'Lombardia'
  function scegliPrezzo() {
    if (aMano) return aggiorna()
    const prezzo = dati.regioni[regione.value]?.[campi.carburante.value]
    if (recente() && Number.isFinite(prezzo) && prezzo > 0) {
      campi.prezzo.value = prezzo.toFixed(3).replace('.', ',')
      fonte.textContent = 'Media MIMIT del ' + giorno + ' · ' + regione.value + '. Puoi modificare il prezzo.'
    } else {
      campi.prezzo.value = ''
      fonte.textContent = regione.value ? 'Media recente non disponibile. Ultima rilevazione: ' + giorno + '. Inserisci il prezzo alla pompa.' : 'Inserisci il prezzo esposto alla pompa.'
    }
    aggiorna()
  }
  regione.addEventListener('change', scegliPrezzo)
  campi.carburante.addEventListener('change', scegliPrezzo)
  campi.prezzo.addEventListener('input', () => {
    aMano = Boolean(campi.prezzo.value)
    fonte.textContent = 'Prezzo inserito manualmente.'
  })
  scegliPrezzo()
}
if (campi.prezzo) caricaMedie().catch(() => {})
if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {})
