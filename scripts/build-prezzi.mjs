#!/usr/bin/env node
/**
 * Genera le pagine in `Carburo/prezzi/` dalle medie regionali ufficiali del MIMIT.
 *
 * Perché HTML generato e non fetch dal browser:
 *  - i numeri finiscono DENTRO la pagina, quindi Google li indicizza senza
 *    dover eseguire JavaScript — che è tutto il punto di questa pagina;
 *  - il CSV del MIMIT non dichiara CORS, quindi un fetch dal browser
 *    fallirebbe comunque;
 *  - il file è di ~2,4 KB (medie regionali), non gli ~8 MB del dataset per
 *    distributore che l'app scarica: qui non serve nessuna pipeline pesante.
 *
 * Se il MIMIT non risponde o il CSV arriva vuoto lo script ESCE IN ERRORE senza
 * scrivere: meglio lasciare online la pagina di ieri, che porta la sua data in
 * chiaro, che pubblicarne una vuota.
 */
import { glob, writeFile, mkdir, readFile, rename, rm } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const CSV_URL = 'https://www.mimit.gov.it/images/stories/carburanti/MediaRegionaleStradale.csv'
const OUT = 'Carburo/prezzi'
const BASE = 'https://zn3utr4l.github.io/Carburo/'
const FONTE = 'https://www.mimit.gov.it/it/prezzo-medio-carburanti'
const OSSERVAPREZZI = 'https://carburanti.mise.gov.it/ospzSearch/home'
const PLAY = 'https://play.google.com/store/apps/details?id=io.github.zn3utr4l.carburo'
// Due giorni tollerano il normale intervallo fra le pubblicazioni giornaliere.
const SOGLIA_DATI_OBSOLETI_MS = 2 * 24 * 60 * 60 * 1000
// Fuori da questo intervallo (€/L, €/kg per il metano) il file è guasto.
const PREZZO_MINIMO = 0.3
const PREZZO_MASSIMO = 5

const MESI = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'
]

/** Le colonne che mostriamo, nell'ordine in cui interessano a chi cerca. */
const COLONNE = [
  { tipo: 'Benzina', erogazione: 'SELF', label: 'Benzina self' },
  { tipo: 'Gasolio', erogazione: 'SELF', label: 'Gasolio self' },
  { tipo: 'Benzina', erogazione: 'SERVITO', label: 'Benzina servito' },
  { tipo: 'Gasolio', erogazione: 'SERVITO', label: 'Gasolio servito' },
  { tipo: 'GPL', erogazione: 'SERVITO', label: 'GPL' },
  { tipo: 'Metano', erogazione: 'SERVITO', label: 'Metano' }
]

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
))

/**
 * Il CSV ha una riga di intestazione fuori formato («Aggiornamento 28-08-2026»),
 * poi `REGIONE;TIPOLOGIA;EROGAZIONE;PREZZO MEDIO`. Il separatore decimale è il
 * punto e il separatore di campo è il punto e virgola.
 */
export function parseMediaRegionale(csv) {
  const righe = csv.split(/\r?\n/).map((r) => r.trim()).filter(Boolean)
  const aggiornamento = (righe[0] ?? '').match(/(\d{2})-(\d{2})-(\d{4})/)
  const intestazione = righe.findIndex((r) => r.toUpperCase().startsWith('REGIONE;'))
  if (intestazione < 0) throw new Error('CSV senza intestazione REGIONE;…')
  if (!aggiornamento) throw new Error('CSV senza data valida di aggiornamento')
  const data = new Date(Date.UTC(+aggiornamento[3], +aggiornamento[2] - 1, +aggiornamento[1]))
  if (data.getUTCFullYear() !== +aggiornamento[3]
    || data.getUTCMonth() !== +aggiornamento[2] - 1
    || data.getUTCDate() !== +aggiornamento[1]) {
    throw new Error('CSV senza data valida di aggiornamento')
  }

  const prezzi = new Map()
  for (const riga of righe.slice(intestazione + 1)) {
    const [regione, tipo, erogazione, prezzo = ''] = riga.split(';').map((c) => (c ?? '').trim())
    const valore = Number(prezzo)
    if (!regione || !COLONNE.some(c => c.tipo === tipo && c.erogazione === erogazione)) continue
    // Una cifra scritta in un altro formato ferma tutto; «n.d.» è solo un prezzo che manca.
    if (!Number.isFinite(valore) && /\d/.test(prezzo)) {
      throw new Error(`Prezzo non numerico: ${regione} ${tipo} ${erogazione} ${prezzo}`)
    }
    if (!Number.isFinite(valore) || valore === 0) continue
    if (valore < PREZZO_MINIMO || valore > PREZZO_MASSIMO) {
      throw new Error(`Prezzo fuori intervallo: ${regione} ${tipo} ${erogazione} ${prezzo}`)
    }
    prezzi.set(`${regione}|${tipo}|${erogazione}`, valore)
  }
  if (prezzi.size === 0) throw new Error('CSV senza nessun prezzo valido')

  const regioni = [...new Set([...prezzi.keys()].map((k) => k.split('|')[0]))].sort(
    (a, b) => a.localeCompare(b, 'it')
  )
  return {
    data,
    regioni,
    prezzo: (regione, tipo, erogazione) => prezzi.get(`${regione}|${tipo}|${erogazione}`) ?? null
  }
}

const fmt = (v) => (v == null ? '—' : v.toFixed(3).replace('.', ','))

function dataLunga(d) {
  if (!(d instanceof Date) || !Number.isFinite(d.getTime())) throw new Error('Dataset senza data valida')
  return `${d.getUTCDate()} ${MESI[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

/** Media nazionale semplice sulle regioni disponibili, per il sommario. */
function media(dataset, tipo, erogazione) {
  const valori = dataset.regioni
    .map((r) => dataset.prezzo(r, tipo, erogazione))
    .filter((v) => v != null)
  if (valori.length === 0) return null
  return valori.reduce((a, b) => a + b, 0) / valori.length
}

/** Il posto di una regione tra quelle che hanno il prezzo, dalla più economica. */
function classifica(dataset, regione, { tipo, erogazione }) {
  // Si confrontano le tre cifre stampate, così il posto torna con la tabella.
  const prezzo = r => dataset.prezzo(r, tipo, erogazione)?.toFixed(3)
  const mio = prezzo(regione)
  const altri = dataset.regioni.filter(r => r !== regione).map(prezzo).filter(v => v != null)
  if (mio == null || altri.length === 0) return null
  const prima = altri.filter(v => Number(v) < Number(mio)).length
  const pari = altri.includes(mio)
  const posto = prima === 0 ? 'la più economica' : prima === altri.length ? 'la più cara' : 'la ' + (prima + 1) + 'ª più economica'
  return '<strong>' + posto + ' su ' + (altri.length + 1) + '</strong> per ' + (tipo === 'Benzina' ? 'la benzina' : 'il gasolio')
    + (pari ? ' (a pari prezzo con altre)' : '')
}

function slug(regione) {
  const id = regione.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  if (!id) throw new Error('Nome regione senza percorso valido')
  return id
}

export function renderPagina(dataset, regione) {
  const giorno = dataLunga(dataset.data)
  const iso = dataset.data.toISOString().slice(0, 10)
  const obsoleto = Date.now() - dataset.data.getTime() > SOGLIA_DATI_OBSOLETI_MS
  const avviso = obsoleto ? 'Dati non aggiornati. ' : ''
  const area = regione || 'Italia'
  const id = regione ? slug(regione) : 'italia'
  const url = BASE + 'prezzi/' + (regione ? id + '/' : '')
  const immagine = BASE + 'assets/social/prezzi-' + id + '.jpg'
  const colonne = COLONNE.filter(c => (regione ? [regione] : dataset.regioni)
    .some(r => dataset.prezzo(r, c.tipo, c.erogazione) != null))
  const prodotti = ['Benzina', 'Gasolio'].every(tipo => colonne.some(c => c.tipo === tipo))
    ? 'Prezzi benzina e gasolio' : 'Prezzi carburanti'
  const titolo = regione ? prodotti + ' · ' + regione : prodotti + ' per regione'
  const titoloSeo = regione ? titolo : (obsoleto ? avviso + 'Carburanti' : titolo) + ' · ' + giorno
  const descrizione = avviso + 'Medie stradali MIMIT del ' + giorno + ' per ' + area
    + '. Confronta i prezzi e calcola la spesa per il pieno.'
  const righe = dataset.regioni.map(r => {
    const celle = colonne.map(c => '<td>' + fmt(dataset.prezzo(r, c.tipo, c.erogazione)) + '</td>').join('')
    return '<tr><th scope="row"><a href="' + slug(r) + '/">' + escape(r) + '</a></th>' + celle + '</tr>'
  })
  const unita = c => c.tipo === 'Metano' ? '€/kg' : '€/L'
  const nome = c => c.label + (['Metano','GPL'].includes(c.tipo) ? ' servito' : '')
  const carburante = colonne.find(c => c.tipo !== 'Metano') || colonne[0]
  const valore = regione ? dataset.prezzo(regione, carburante.tipo, carburante.erogazione) : null
  const confronto = media(dataset, carburante.tipo, carburante.erogazione)
  const quantita = carburante.tipo === 'Metano' ? 'kg' : 'L'
  // Il totale parte dal prezzo a tre decimali, quello stampato accanto.
  const euro40 = v => (40 * Number(v.toFixed(3))).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })
  const self = colonne.filter(c => c.erogazione === 'SELF')
  const posti = regione ? self.map(c => classifica(dataset, regione, c)).filter(Boolean) : []
  const ricerca = `<p>La mappa dei distributori vicini è dentro l’app Carburo. Per il prezzo di un singolo distributore cerca sull’<a href="${OSSERVAPREZZI}">Osservaprezzi del Ministero</a>.</p>`
  const app = `<aside class="install-note" aria-label="Carburo per Android">
      <div><strong>Quanto costa il pieno al tuo distributore?</strong>
      <p>Confronta i prezzi dei singoli impianti sulla mappa di Carburo. Dopo la sosta, registra il pieno per misurare consumi e spesa.</p></div>
      <a class="app-link" href="${PLAY}&amp;referrer=utm_source%3Dsito%26utm_medium%3Dprezzi%26utm_campaign%3D${regione ? id : 'prezzi'}">Apri Carburo su Google Play</a></aside>`
  const corpo = regione ? `
    <dl class="quotazioni">${colonne.map(c =>
      '<div><dt>' + nome(c) + '</dt><dd>' + fmt(dataset.prezzo(regione, c.tipo, c.erogazione))
        + ' <small>' + unita(c) + '</small></dd></div>').join('')}</dl>${posti.length ? `
    <p class="posto">Tra regioni e province autonome ${escape(area)} è ${posti.join(' e ')}. <a href="../">Vedi la tabella</a>.</p>` : ''}
    ${app}
    <h2>Quanto costano 40 ${quantita}?</h2>
    <p>Al prezzo medio di ${nome(carburante).toLowerCase()} rilevato per ${escape(area)}, 40 ${quantita} costano
      <strong>${euro40(valore)}</strong>. Per la stessa quantità, la media semplice dei prezzi delle aree disponibili
      (${fmt(confronto)} ${unita(carburante)}) dà ${euro40(confronto)}. Il totale alla pompa dipende dal prezzo esposto.</p>
    <p><a class="action" href="/Carburo/strumenti/costo-carburante-viaggio/?regione=${encodeURIComponent(regione)}">Calcola il costo del viaggio</a></p>` : `
${self.length ? `    <section class="media-aree"><h2>Media semplice delle aree disponibili</h2>
      <dl class="quotazioni">${self.map(c => '<div><dt>' + nome(c) + '</dt><dd>' +
        fmt(media(dataset, c.tipo, c.erogazione)) + ' <small>€/L</small></dd></div>').join('')}</dl>
      <p class="fine">Ogni regione o provincia autonoma con un prezzo disponibile ha lo stesso peso.</p></section>` : ''}
    ${ricerca}
    ${app}
    <div class="prices-scroll" tabindex="0" role="region" aria-label="Tabella scorrevole dei prezzi">
      <table class="prices"><caption>Prezzi medi sulla rete stradale per regione e provincia autonoma</caption>
        <thead><tr><th scope="col">Territorio</th>${colonne.map(c => '<th scope="col">' + nome(c) + '<br>' + unita(c) + '</th>').join('')}</tr></thead>
        <tbody>${righe.join('\n')}</tbody>
      </table>
    </div>
    <p>Apri un territorio per vedere il costo di un rifornimento e confrontarlo con la media delle aree rilevate. Un trattino indica un dato assente.</p>`
  const percorso = [['Carburo', BASE], ['Prezzi', BASE + 'prezzi/']]
  if (regione) percorso.push([regione, url])
  const dati = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'Dataset', name: titolo, description: descrizione, temporalCoverage: iso,
        dateModified: iso, isBasedOn: CSV_URL, spatialCoverage: area,
        creator: { '@type': 'GovernmentOrganization', name: 'MIMIT' } },
      { '@type': 'BreadcrumbList', itemListElement: percorso.map(([name, item], i) =>
        ({ '@type': 'ListItem', position: i + 1, name, item })) }
    ]
  }
  return `<!doctype html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(titoloSeo)}</title>
  <meta name="description" content="${escape(descrizione)}">
  <meta name="theme-color" content="#00443f">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${escape(titoloSeo)}">
  <meta property="og:description" content="${escape(descrizione)}">
  <meta property="og:image" content="${immagine}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${immagine}">
  <link rel="icon" href="/Carburo/assets/carburo.png">
  <link rel="stylesheet" href="/Carburo/style.css">
  <script type="application/ld+json">${JSON.stringify(dati).replaceAll('<', '\\u003c')}</script>
  <script defer src="/PumpLog/statistiche.js"></script>${regione ? '' : '\n  <script defer src="/Carburo/assets/tabella.js"></script>'}
</head>
<body>
<a class="skip" href="#contenuto">Vai al contenuto</a>
<header class="wrap nav">
  <a class="brand" href="/Carburo/"><img src="/Carburo/assets/carburo.png" width="38" height="38" alt="" aria-hidden="true">Carburo</a>
  <nav aria-label="Principale"><a href="/Carburo/prezzi/">Prezzi</a><a href="/Carburo/strumenti/">Strumenti</a><a href="/Carburo/guide/">Guide</a></nav>
</header>
<main id="contenuto" class="wrap bollettino">
  <nav class="crumb" aria-label="Percorso"><a href="/Carburo/">Carburo</a><span>/</span>${regione ? '<a href="../">Prezzi</a><span>/</span>' + escape(area) : 'Prezzi'}</nav>
  <div class="price-head"><p class="kicker"><i></i> MIMIT · Rete stradale</p>
  <h1>${regione ? prodotti + ' <span class="territorio">' + escape(area) + '</span>' : titolo}<span class="data-rilievo">${avviso}Rilevazione del <time datetime="${iso}">${giorno}</time></span></h1></div>
  <article class="price-body">
${obsoleto ? '    <p class="callout">Dati non aggiornati. L’ultima rilevazione disponibile è del ' + giorno + '.</p>' : ''}
${corpo}
    <h2>Come leggere i prezzi</h2>
    <p>Confronta lo stesso carburante e lo stesso servizio. Benzina, gasolio e GPL sono espressi in euro al litro, il metano in euro al chilogrammo. Il Ministero distingue la rete stradale dalla rete autostradale e pubblica separatamente Trento e Bolzano.</p>
    <p>Per scegliere una sosta controlla anche la data del singolo impianto e la distanza da percorrere. <a href="/Carburo/guide/prezzi-benzina-vicino/">Come confrontare due distributori</a>.</p>
    <p class="source">Fonte: <a href="${FONTE}">metodologia MIMIT</a> · <a href="${CSV_URL}">CSV ufficiale</a>.</p>
  </article>
</main>
<footer class="wrap"><a class="brand" href="/Carburo/"><img src="/Carburo/assets/carburo.png" width="30" height="30" alt="" aria-hidden="true" loading="lazy">Carburo</a>
  <span>Di Giuseppe Chirico</span><span class="recapito">giuseppe.chirico.gc1@gmail.com</span><nav aria-label="Assistenza"><a href="/Carburo/privacy.html">Privacy</a><a href="/Carburo/delete-account.html">Cancellazione dati</a><a href="mailto:giuseppe.chirico.gc1@gmail.com?subject=%5BCarburo%5D">Contatti</a></nav></footer>
</body>
</html>
`
}

export async function scriviPrezzi(csv, dir = OUT) {
  const dataset = parseMediaRegionale(csv)
  const data = dataset.data.toISOString().slice(0, 10)
  const oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' })
  if (data > oggi) throw new Error(`Data del CSV futura: ${data}`)
  const pubblicato = await readFile(join(dir, 'medie.json'), 'utf8').catch(e => {
    if (e.code !== 'ENOENT') throw e
  })
  if (pubblicato && data < JSON.parse(pubblicato).data) {
    throw new Error(`Data del CSV ${data} precedente a quella pubblicata`)
  }
  const pagine = new Map()
  const percorsi = new Set([''])
  const regioni = Object.create(null)
  for (const regione of dataset.regioni) {
    const file = join(slug(regione), 'index.html')
    if (pagine.has(file)) throw new Error('Percorso regione duplicato')
    pagine.set(file, renderPagina(dataset, regione))
    percorsi.add(slug(regione) + '/')
    regioni[regione] = Object.fromEntries(['Benzina', 'Gasolio'].map(tipo => [tipo, dataset.prezzo(regione, tipo, 'SELF')]))
  }
  // Ogni scheda già pubblicata deve essere nel CSV: una rilevazione parziale non esce.
  await mkdir(dir, { recursive: true })
  for await (const file of glob('*/index.html', { cwd: dir })) {
    const nome = basename(dirname(file))
    if (!percorsi.has(nome + '/') && /^[a-z0-9-]+$/.test(nome)) throw new Error(`Territorio mancante nel CSV: ${nome}`)
  }
  // Né può perdere benzina o gasolio self che una regione aveva nell'ultima pubblicata.
  for (const [regione, prima] of Object.entries(pubblicato ? JSON.parse(pubblicato).regioni : {})) {
    for (const [tipo, prezzo] of Object.entries(prima)) {
      if (prezzo != null && dataset.prezzo(regione, tipo, 'SELF') == null) {
        throw new Error(`Prezzo self mancante: ${regione} ${tipo}`)
      }
    }
  }
  const voci = [...percorsi].sort((a, b) => a.localeCompare(b, 'it')).map(path =>
    `  <url><loc>${BASE}prezzi/${path}</loc><lastmod>${data}</lastmod></url>`)
  pagine.set('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + voci.join('\n') + '\n</urlset>\n')
  pagine.set('medie.json', JSON.stringify({ data, regioni }) + '\n')
  pagine.set('index.html', renderPagina(dataset))
  // Completa la validazione prima della prima scrittura; pubblica l'indice per ultimo.
  for (const [nome, contenuto] of pagine) {
    const percorso = join(dir, nome)
    await mkdir(dirname(percorso), { recursive: true })
    const temporaneo = percorso + '.' + crypto.randomUUID() + '.tmp'
    try {
      await writeFile(temporaneo, contenuto, 'utf8')
      await rename(temporaneo, percorso)
    } finally {
      await rm(temporaneo, { force: true })
    }
  }
  return dataset
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const risposta = await fetch(CSV_URL, { redirect: 'follow' })
  if (!risposta.ok) throw new Error(`MIMIT ha risposto ${risposta.status}`)
  const dataset = await scriviPrezzi(await risposta.text())
  console.log(`Scritte ${dataset.regioni.length} schede e indice del ${dataLunga(dataset.data)}`)
}
