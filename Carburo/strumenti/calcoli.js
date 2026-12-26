const form = document.getElementById('calcolatore')
const campi = form.elements
const risultato = document.getElementById('risultato')
const dettaglio = document.getElementById('dettaglio')
const decimali = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2, useGrouping: 'always' })
const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' })

function positivo(input) {
  return leggiNumero(input.value, input.name === 'km' || input.name === 'distanza')
}
function aggiorna() {
  if (campi.extra) return aggiornaConfronto()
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
  if (campi.persone) dividiSpesa(valido ? totale : NaN)
}
function dividiSpesa(totale) {
  const scritte = campi.persone.value.trim()
  const persone = scritte ? positivo(campi.persone) : 1
  document.getElementById('a-testa').textContent = !Number.isFinite(totale) ? ''
    : !Number.isInteger(persone) ? 'Scrivi in quanti siete con un numero intero.'
      : persone > 1 ? euro.format(totale / persone) + ' a testa, in ' + persone + '.' : ''
}

// Confronto di un anno: ogni carburante ha il suo consumo e il suo prezzo.
const CARBURANTI = [
  { id: 'benzina', nome: 'Benzina', di: 'della benzina', il: 'la benzina' },
  { id: 'gasolio', nome: 'Diesel', di: 'del diesel', il: 'il diesel' },
  { id: 'gpl', nome: 'GPL', di: 'del GPL', il: 'il GPL' }
]
function rientro(costi, km) {
  if (!campi.extra.value.trim()) return ''
  const extra = positivo(campi.extra)
  if (Number.isNaN(extra)) return 'Scrivi la spesa in più con un numero maggiore di zero.'
  const benzina = costi[0], scelto = costi.find(({ id }) => id === campi['extra-per'].value)
  const risparmio = benzina.alKm - scelto.alKm
  if (Number.isNaN(risparmio)) return 'Per sapere quando si ripaga servono consumo e prezzo di benzina e ' + scelto.nome + '.'
  if (risparmio <= 0) return 'La spesa in più non si ripaga: con questi numeri ' + scelto.il + ' non costa meno della benzina.'
  const distanza = extra / risparmio, anni = distanza / km
  const quanto = distanza < 1000 ? Math.ceil(distanza) : Math.round(distanza / 100) * 100
  return 'La spesa in più per ' + scelto.il + ' si ripaga dopo circa ' + decimali.format(quanto) + ' km'
    + (Number.isNaN(anni) ? '' : anni < 1 ? ', in meno di un anno'
      : ', in circa ' + anni.toLocaleString('it-IT', { maximumFractionDigits: 1 }) + (anni < 1.05 ? ' anno' : ' anni')) + '.'
}
function aggiornaConfronto() {
  const km = positivo(campi.km)
  let strano = false
  const costi = CARBURANTI.map(carburante => {
    const consumo = positivo(campi['consumo-' + carburante.id])
    const plausibile = consumoPlausibile(consumo)
    strano ||= !plausibile && Boolean(campi['consumo-' + carburante.id].value.trim())
    const alKm = plausibile ? consumo * positivo(campi['prezzo-' + carburante.id]) / 100 : NaN
    document.getElementById('anno-' + carburante.id).textContent = Number.isFinite(alKm * km) ? euro.format(alKm * km) : '—'
    return { ...carburante, alKm, anno: alKm * km }
  })
  const [primo, ...altri] = costi.filter(({ anno }) => Number.isFinite(anno)).sort((a, b) => a.anno - b.anno)
  risultato.textContent = altri.length ? primo.nome : '—'
  let spiegazione = altri.length
    ? 'Costa ' + euro.format(primo.anno) + ' l’anno: ' + altri.map(({ anno, di }) => euro.format(anno - primo.anno) + ' in meno ' + di).join(' e ') + '.'
    : Number.isNaN(km) ? 'Scrivi quanti chilometri fai in un anno.' : 'Servono consumo e prezzo di almeno due carburanti.'
  if (strano) spiegazione += ' Controlla i consumi: di solito stanno tra 2 e 40 L/100 km.'
  dettaglio.textContent = spiegazione
  document.getElementById('rientro').textContent = rientro(costi, km)
}

form.addEventListener('submit', event => event.preventDefault())
form.addEventListener('input', aggiorna)
campi.ritorno?.addEventListener('change', () => campi.ritorno.classList.add('mosso'))
aggiorna()

async function leggiMedie() {
  const risposta = await fetch('../../prezzi/medie.json')
  if (!risposta.ok) return null
  const dati = await risposta.json()
  const data = new Date(dati.data + 'T12:00:00Z')
  return {
    regioni: dati.regioni,
    giorno: data.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' }),
    // Giorni di calendario italiani tra la rilevazione e oggi: fino a due la media si propone.
    recente() {
      const oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })
      const eta = (Date.parse(oggi) - Date.parse(dati.data)) / 86400000
      return eta >= 0 && eta <= 2
    }
  }
}
async function caricaMedie() {
  const fonte = document.getElementById('fonte-prezzo')
  const medie = await leggiMedie()
  if (!medie) return
  const { regioni, giorno, recente } = medie
  let aMano = Boolean(campi.prezzo.value)
  const regione = campi.regione
  for (const nome of Object.keys(regioni)) regione.add(new Option(nome, nome))
  const richiesta = new URLSearchParams(location.search).get('regione')
  regione.value = Object.hasOwn(regioni, richiesta) ? richiesta : 'Lombardia'
  function scegliPrezzo() {
    if (aMano) return aggiorna()
    const prezzo = regioni[regione.value]?.[campi.carburante.value]
    if (campi.carburante.value === 'GPL') {
      campi.prezzo.value = ''
      fonte.textContent = 'Per il GPL scrivi il prezzo esposto alla pompa.'
    } else if (recente() && Number.isFinite(prezzo) && prezzo > 0) {
      campi.prezzo.value = prezzo.toFixed(3).replace('.', ',')
      fonte.textContent = 'Media MIMIT self del ' + giorno + ' · ' + regione.value + '. Puoi modificare il prezzo.'
    } else {
      campi.prezzo.value = ''
      fonte.textContent = regione.value ? 'Media recente non disponibile. Ultima rilevazione: ' + giorno + '. Inserisci il prezzo alla pompa.' : 'Inserisci il prezzo esposto alla pompa.'
    }
    aggiorna()
  }
  regione.addEventListener('change', scegliPrezzo)
  let gpl = campi.carburante.value === 'GPL'
  campi.carburante.addEventListener('change', () => {
    // Un litro di GPL costa meno della metà: il prezzo scritto per l'uno non vale per gli altri.
    if (gpl !== (campi.carburante.value === 'GPL')) {
      gpl = !gpl
      aMano = false
    }
    scegliPrezzo()
  })
  campi.prezzo.addEventListener('input', () => {
    aMano = Boolean(campi.prezzo.value)
    fonte.textContent = 'Prezzo inserito manualmente.'
  })
  scegliPrezzo()
}
async function proponiMediaItaliana() {
  const medie = await leggiMedie()
  if (!medie) return
  const recente = medie.recente()
  for (const [id, tipo] of [['benzina', 'Benzina'], ['gasolio', 'Gasolio']]) {
    const prezzi = Object.values(medie.regioni).map(prezzo => prezzo[tipo]).filter(prezzo => prezzo > 0)
    const campo = campi['prezzo-' + id]
    if (recente && prezzi.length && !campo.value) campo.value = (prezzi.reduce((a, b) => a + b, 0) / prezzi.length).toFixed(3).replace('.', ',')
  }
  document.getElementById('fonte-prezzo').textContent = recente
    ? 'Benzina e diesel: media italiana self del ' + medie.giorno + ', cioè la media delle medie regionali MIMIT. Puoi cambiarla. Il prezzo del GPL lo scrivi tu.'
    : 'Media recente non disponibile. Ultima rilevazione: ' + medie.giorno + '. Scrivi i prezzi che vedi alla pompa.'
  aggiorna()
}
if (campi.prezzo) caricaMedie().catch(() => {})
if (campi.extra) proponiMediaItaliana().catch(() => {})
if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {})
