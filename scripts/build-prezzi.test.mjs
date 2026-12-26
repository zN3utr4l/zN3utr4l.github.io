/**
 * Test del parser del CSV MIMIT. Gira con `node --test scripts/` — `node:test` è
 * integrato, quindi questo repo resta senza dipendenze e senza package.json.
 *
 * Il parser è il pezzo rischioso: se il formato cambia, la pagina non deve
 * uscire vuota o con numeri sbagliati — deve rifiutarsi di essere scritta.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseMediaRegionale, renderPagina, scriviPrezzi } from './build-prezzi.mjs'

const CSV = [
  'Aggiornamento 28-08-2026',
  'REGIONE;TIPOLOGIA;EROGAZIONE;PREZZO MEDIO',
  'Abruzzo;Gasolio;SELF;2.134',
  'Abruzzo;Benzina;SELF;2.016',
  'Abruzzo;GPL;SERVITO;0.769',
  'Lombardia;Benzina;SELF;2.009',
  'Lombardia;Gasolio;SELF;2.128',
  ''
].join('\r\n')

test('genera uno snapshot e conserva i file quando il CSV è invalido', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'carburo-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await scriviPrezzi(CSV, dir)
  const regione = await readFile(join(dir, 'lombardia/index.html'), 'utf8')
  assert.match(regione, /2,009/)
  assert.match(regione, /28 agosto 2026/)
  const dati = JSON.parse(await readFile(join(dir, 'medie.json'), 'utf8'))
  assert.equal(dati.data, '2026-08-28')
  assert.equal(dati.regioni.Lombardia.Benzina, 2.009)
  const indice = await readFile(join(dir, 'index.html'), 'utf8')
  const mappa = await readFile(join(dir, 'sitemap.xml'), 'utf8')
  assert.equal((mappa.match(/<lastmod>2026-08-28<\/lastmod>/g) ?? []).length, 3)
  assert.match(mappa, /<loc>https:\/\/zn3utr4l\.github\.io\/Carburo\/prezzi\/lombardia\/<\/loc>/)
  for (const csv of ['non CSV', CSV.replaceAll(/;(?:2|0)\.\d+/g, ';-'), CSV.replaceAll(/Benzina|Gasolio|GPL/g, 'Altro')]) {
    await assert.rejects(scriviPrezzi(csv, dir))
    assert.equal(await readFile(join(dir, 'index.html'), 'utf8'), indice)
    assert.equal(await readFile(join(dir, 'lombardia/index.html'), 'utf8'), regione)
    assert.equal(await readFile(join(dir, 'sitemap.xml'), 'utf8'), mappa)
  }
  assert.deepEqual((await readdir(dir)).sort(), ['abruzzo', 'index.html', 'lombardia', 'medie.json', 'sitemap.xml'])
  await scriviPrezzi(CSV.replace('28-08', '29-08'), dir)
  const successiva = await readFile(join(dir, 'sitemap.xml'), 'utf8')
  assert.equal((successiva.match(/<lastmod>2026-08-29<\/lastmod>/g) ?? []).length, 3)
})

test('non pubblica prezzi impossibili, date future o precedenti, né territori mancanti', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'carburo-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = ['index.html', 'lombardia/index.html', 'sitemap.xml', 'medie.json']
  const leggi = () => Promise.all(file.map(nome => readFile(join(dir, nome), 'utf8')))
  await scriviPrezzi(CSV, dir)
  const pubblicato = await leggi()
  const nuovo = CSV.replace('28-08', '29-08')
  const casi = [
    ...['1862', '21.27', '0.187', '5.001', '0.299', '-2.009'].map(p => [nuovo.replace('2.009', p), /fuori intervallo/]),
    [CSV.replace('2026', '2062'), /futura/],
    [CSV.replace('28-08', '27-08'), /precedente/],
    [nuovo.replace(/^Lombardia;.*$/gm, ''), /mancant/],
  ]
  for (const [csv, errore] of casi) {
    await assert.rejects(scriviPrezzi(csv, dir), errore)
    assert.deepEqual(await leggi(), pubblicato)
  }
  assert.deepEqual((await readdir(dir)).sort(), ['abruzzo', 'index.html', 'lombardia', 'medie.json', 'sitemap.xml'])
  // La stessa data si può rigenerare; gli estremi dell'intervallo sono validi.
  await scriviPrezzi(CSV.replace('2.009', '5').replace('0.769', '0.30'), dir)
})

test('collega le medie alla mappa e al diario, con una campagna per pagina', () => {
  const dataset = parseMediaRegionale(CSV)
  for (const [regione, campagna] of [[undefined, 'prezzi'], ['Lombardia', 'lombardia']]) {
    const pagina = renderPagina(dataset, regione)
    assert.deepEqual([...pagina.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(([, src]) => src),
      regione ? ['/PumpLog/statistiche.js'] : ['/PumpLog/statistiche.js', '/Carburo/assets/tabella.js'])
    assert.match(pagina, new RegExp('utm_medium%3Dprezzi%26utm_campaign%3D' + campagna + '"'))
    assert.match(pagina, /registra il (?:pieno|rifornimento)/i)
    assert.ok(pagina.indexOf('class="app-link"') < pagina.indexOf(regione ? 'Quanto costano 40' : 'class="prices-scroll"'))
  }
  assert.match(renderPagina(dataset, 'Lombardia'), /<title>Prezzi benzina e gasolio · Lombardia<\/title>/)
  const soloGpl = parseMediaRegionale(CSV.split('\r\n').filter(r => !/;SELF;/.test(r)).join('\r\n'))
  assert.doesNotMatch(renderPagina(soloGpl, 'Abruzzo'), /<title>[^<]*(?:benzina|gasolio)/i)
})

test('legge data, regioni e prezzi', () => {
  const d = parseMediaRegionale(CSV)

  assert.equal(d.data.toISOString().slice(0, 10), '2026-08-28')
  assert.deepEqual(d.regioni, ['Abruzzo', 'Lombardia'])
  assert.equal(d.prezzo('Abruzzo', 'Benzina', 'SELF'), 2.016)
  assert.equal(d.prezzo('Lombardia', 'GPL', 'SERVITO'), null)
})

test('rifiuta un CSV senza intestazione invece di produrre una pagina vuota', () => {
  assert.throws(() => parseMediaRegionale('qualcosa\naltro\n'), /intestazione/)
})

test('rifiuta un CSV con la sola intestazione', () => {
  assert.throws(
    () => parseMediaRegionale('Aggiornamento 28-08-2026\nREGIONE;TIPOLOGIA;EROGAZIONE;PREZZO MEDIO\n'),
    /nessun prezzo valido/
  )
})

test('scarta le righe con prezzo mancante o a zero', () => {
  const d = parseMediaRegionale([
    'Aggiornamento 28-08-2026',
    'REGIONE;TIPOLOGIA;EROGAZIONE;PREZZO MEDIO',
    'Lazio;Benzina;SELF;n.d.',
    'Lazio;Metano;SERVITO;',
    'Lazio;Gasolio;SELF;0',
    'Lazio;GPL;SERVITO;0.733'
  ].join('\n'))

  assert.equal(d.prezzo('Lazio', 'Benzina', 'SELF'), null)
  assert.equal(d.prezzo('Lazio', 'Gasolio', 'SELF'), null)
  assert.equal(d.prezzo('Lazio', 'Metano', 'SERVITO'), null)
  assert.equal(d.prezzo('Lazio', 'GPL', 'SERVITO'), 0.733)
})

test('la pagina porta i numeri nel corpo, non in uno script', () => {
  // È tutto il punto della pagina: Google deve leggerli senza eseguire JS.
  const html = renderPagina(parseMediaRegionale(CSV))

  assert.match(html, /2,016/)
  assert.match(html, /28 agosto 2026/)
  assert.match(html, /<th scope="row"><a href="lombardia\/">Lombardia<\/a><\/th>/)
})

test('mantiene il sommario nazionale come media semplice delle aree disponibili', () => {
  const pagina = renderPagina(parseMediaRegionale(CSV.replace('2.009', '2.010')))
  assert.match(pagina, /Media semplice delle aree disponibili/)
  assert.match(pagina, /Benzina self<\/dt><dd>2,013/)
  assert.match(pagina, /Gasolio self<\/dt><dd>2,131/)
})

test('una colonna senza nessun dato non compare in tabella', () => {
  // Il CSV del MIMIT pubblica benzina e gasolio solo in SELF: una colonna
  // «Benzina servito» sempre vuota sarebbe rumore.
  const html = renderPagina(parseMediaRegionale(CSV))

  assert.doesNotMatch(html, /Benzina servito/)
  assert.match(html, /Benzina self/)
})

test('le virgolette nei nomi non rompono l’HTML', () => {
  const html = renderPagina(parseMediaRegionale([
    'Aggiornamento 28-08-2026',
    'REGIONE;TIPOLOGIA;EROGAZIONE;PREZZO MEDIO',
    'Valle d<script>;Benzina;SELF;2.031'
  ].join('\n')))

  assert.doesNotMatch(html, /Valle d<script>/)
  assert.match(html, /Valle d&lt;script&gt;/)
})

test('ogni scheda dice il posto in classifica, l’indice manda alla ricerca del Ministero', () => {
  const dataset = parseMediaRegionale(CSV + ['Lazio;Benzina;SELF;2.010', 'Molise;Benzina;SELF;2.010', 'Umbria;Gasolio;SELF;2.200'].join('\r\n'))
  const posto = regione => renderPagina(dataset, regione).match(/<p class="posto">([\s\S]*?)<\/p>/)[1]
  assert.match(posto('Lombardia'), /<strong>la più economica su 4<\/strong> per la benzina/)
  assert.match(posto('Lazio'), /<strong>la 2ª più economica su 4<\/strong> per la benzina \(a pari prezzo con altre\)/)
  assert.match(posto('Abruzzo'), /<strong>la più cara su 4<\/strong> per la benzina e <strong>la 2ª più economica su 3<\/strong> per il gasolio/)
  assert.doesNotMatch(posto('Umbria'), /benzina/)
  const indice = renderPagina(dataset)
  assert.doesNotMatch(indice, /class="posto"/)
  assert.ok(indice.includes('href="https://carburanti.mise.gov.it/ospzSearch/home"'))
  assert.doesNotMatch(renderPagina(parseMediaRegionale('Aggiornamento 28-08-2026\nREGIONE;T;E;P\nLazio;Benzina;SELF;2.0'), 'Lazio'), /class="posto"/)
  for (const pagina of [indice, renderPagina(dataset, 'Lazio')]) {
    assert.ok(pagina.includes('<nav aria-label="Principale"><a href="/Carburo/prezzi/">Prezzi</a><a href="/Carburo/strumenti/">Strumenti</a><a href="/Carburo/guide/">Guide</a></nav>'))
    assert.ok(pagina.includes('<span class="recapito">giuseppe.chirico.gc1@gmail.com</span>'))
  }
})

test('i dati freschi riportano la data senza avvisi', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-08-28T12:00:00Z') })
  const html = renderPagina(parseMediaRegionale(CSV))

  for (const tag of ['<title>', '<h1>', '<meta name="description"']) {
    assert.match(html.slice(html.indexOf(tag)).split(/<\/(?:title|h1|p)>|\n  <meta name="theme-color"/)[0], /28 agosto 2026/)
  }
  assert.match(html, /<title>Prezzi benzina e gasolio/)
  assert.match(html, /<h1>Prezzi benzina e gasolio/)
  assert.doesNotMatch(html, /Dati non aggiornati|oggi/i)
})

test('i dati di dodici giorni prima sono segnalati come non aggiornati', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-09-09T00:00:00Z') })
  const html = renderPagina(parseMediaRegionale(CSV))

  for (const tag of ['<title>', '<h1>', '<meta name="description"', '<p class="callout">']) {
    const testo = html.slice(html.indexOf(tag)).split(/<\/(?:title|h1|p)>|\n  <meta name="theme-color"/)[0]
    assert.match(testo, /28 agosto 2026/)
    assert.match(testo, /Dati non aggiornati/)
  }
  assert.doesNotMatch(html, /oggi|aggiornate ogni giorno|adesso/i)
})

test('l’avviso scatta solo oltre due giorni dalla data del dataset', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-08-30T00:00:00Z') })
  const dataset = parseMediaRegionale(CSV)
  assert.doesNotMatch(renderPagina(dataset), /Dati non aggiornati/)
  t.mock.timers.tick(1)
  assert.match(renderPagina(dataset), /Dati non aggiornati/)
})

test('rifiuta date mancanti, illeggibili o impossibili', () => {
  for (const data of ['', 'data sconosciuta', '31-02-2026', '28-13-2026']) {
    assert.throws(() => parseMediaRegionale(CSV.replace('28-08-2026', data)), /data.*valida/i)
  }
})

test('il rendering rifiuta un dataset senza data valida', () => {
  for (const data of [null, new Date('non valida')]) {
    assert.throws(() => renderPagina({ ...parseMediaRegionale(CSV), data }), /data.*valida/i)
  }
})

test('rifiuta un prezzo non numerico di un carburante noto', () => {
  for (const prezzo of ['1,709', '1.709 €', '0.7.69']) {
    assert.throws(() => parseMediaRegionale(CSV.replace('0.769', prezzo)), /non numerico: Abruzzo GPL SERVITO/)
  }
})

test('non pubblica se una regione perde benzina o gasolio self', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'carburo-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = ['index.html', 'lombardia/index.html', 'sitemap.xml', 'medie.json']
  const leggi = () => Promise.all(file.map(nome => readFile(join(dir, nome), 'utf8')))
  await scriviPrezzi(CSV, dir)
  const pubblicato = await leggi()
  const nuovo = CSV.replace('28-08', '29-08')
  for (const tipo of ['Benzina', 'Gasolio']) {
    const riga = new RegExp('Lombardia;' + tipo + ';SELF;[\\d.]+')
    for (const sostituto of ['', 'Lombardia;' + tipo + ';SELF;', 'Lombardia;' + tipo + ';SELF;0', 'Lombardia;' + tipo + ';SERVITO;2.200']) {
      await assert.rejects(scriviPrezzi(nuovo.replace(riga, sostituto), dir), new RegExp('mancante: Lombardia ' + tipo))
      assert.deepEqual(await leggi(), pubblicato)
    }
  }
})

test('accetta una regione che quel carburante non l’ha mai avuto', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'carburo-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const senza = CSV.replace(/Lombardia;Gasolio;SELF;[\d.]+/, '')
  await scriviPrezzi(senza, dir)
  await scriviPrezzi(senza.replace('28-08', '29-08'), dir)
  const dati = JSON.parse(await readFile(join(dir, 'medie.json'), 'utf8'))
  assert.equal(dati.data, '2026-08-29')
  assert.equal(dati.regioni.Lombardia.Gasolio, null)
})

test('il totale per 40 unità corrisponde al prezzo stampato', () => {
  // La media di 2,016 e 2,009 e un prezzo a quattro decimali: entrambi si arrotondano in pagina.
  const pagina = renderPagina(parseMediaRegionale(CSV.replace('2.009', '2.0094')), 'Lombardia')
  const numero = testo => Number(testo.replace(',', '.'))
  const [, prezzo] = pagina.match(/Benzina self<\/dt><dd>(\d,\d{3})/)
  const [, totale] = pagina.match(/<strong>([\d,]+)/)
  const [, media, totaleMedia] = pagina.match(/\((\d,\d{3}) €\/L\) dà ([\d,]+)/)
  assert.equal(numero(totale).toFixed(2), (40 * numero(prezzo)).toFixed(2))
  assert.equal(numero(totaleMedia).toFixed(2), (40 * numero(media)).toFixed(2))
})
