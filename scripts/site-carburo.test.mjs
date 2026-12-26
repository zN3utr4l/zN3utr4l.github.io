import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createContext, runInContext, runInNewContext } from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))
const base = new URL('https://zn3utr4l.github.io/')
const files = (await readdir(join(root, 'Carburo'), { recursive: true }))
  .filter(name => name.endsWith('.html')).sort()

const MENU = '<a href="/Carburo/prezzi/">Prezzi</a><a href="/Carburo/strumenti/">Strumenti</a><a href="/Carburo/guide/">Guide</a>'
const INDIRIZZO = 'giuseppe.chirico.gc1@gmail.com'

test('ogni pagina ha lo stesso menu e l’indirizzo scritto nel piede', async () => {
  for (const name of files) {
    // Le pagine dei prezzi sono un'istantanea: il test del generatore copre la prossima pubblicazione.
    if (name.startsWith('prezzi' + sep)) continue
    const html = await readFile(join(root, 'Carburo', name), 'utf8')
    const menu = html.match(/<header\b[\s\S]*?<nav aria-label="[^"]+">([\s\S]*?)<\/nav>/)[1]
    assert.equal(menu.replaceAll(' lang="it" hreflang="it"', ''), MENU, name)
    const piede = html.match(/<footer\b[\s\S]*<\/footer>/)[0]
    assert.ok(piede.includes('<span class="recapito">' + INDIRIZZO + '</span>'), name)
    assert.ok(piede.includes('href="mailto:' + INDIRIZZO), name)
  }
})

test('la guida ai consumi ripete il calcolatore della home', async () => {
  const [home, guida] = await Promise.all(['index.html', 'guide/consumo-auto/index.html']
    .map(name => readFile(join(root, 'Carburo', name), 'utf8')))
  const modulo = html => html.match(/<form class="scontrino"[\s\S]*?<\/form>/)[0].replace(/^\s+/gm, '')
  assert.equal(modulo(guida), modulo(home))
  for (const [, campo] of modulo(home).matchAll(/<input ([^>]*)>/g)) assert.doesNotMatch(campo, /value=/)
})

test('le sitemap elencano tutte le pagine pubblicate con la data di modifica', async () => {
  const sitemap = await readFile(join(root, 'Carburo/sitemap.xml'), 'utf8')
  assert.match(sitemap, /<sitemapindex\b/)
  const urls = []
  for (const [, loc] of sitemap.matchAll(/<loc>(.*?)<\/loc>/g)) {
    const url = new URL(loc)
    assert.equal(url.origin, base.origin)
    const child = await readFile(join(root, url.pathname), 'utf8')
    assert.match(child, /<urlset\b/)
    for (const [, entry] of child.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
      const page = entry.match(/<loc>(.*?)<\/loc>/)[1]
      const date = entry.match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/)?.[1]
      assert.ok(date, page)
      assert.equal(new Date(date).toISOString().slice(0, 10), date, page)
      assert.ok(page.startsWith(new URL('.', url).href), page)
      urls.push(page)
    }
  }
  const expected = files.map(file => new URL('Carburo/' + file.split(sep).join('/').replace(/index\.html$/, ''), base).href)
  assert.deepEqual(urls.sort(), expected.sort())
})

for (const name of files) {
  test(name, async () => {
    const file = join(root, 'Carburo', name)
    const html = await readFile(file, 'utf8')
    const url = new URL(relative(root, file).split(sep).join('/').replace(/index\.html$/, ''), base)
    const documentBase = new URL(html.match(/<base href="([^"]+)"/)?.[1] ?? url, url)
    assert.match(html, /<title>[^<]{1,60}<\/title>/)
    assert.match(html, /<meta name="description" content="[^"]{1,155}"/)
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1)
    const skip = html.match(/class="skip" href="([^"]+)"/)?.[1]
    assert.ok(skip && new URL(skip, documentBase).href === url.href + '#contenuto')
    assert.ok(html.includes('<link rel="canonical" href="' + url + '"'))
    for (const prop of ['title', 'description', 'url', 'type', 'image']) {
      assert.match(html, new RegExp('<meta property="og:' + prop + '" content="[^"]+"'))
    }
    assert.match(html, /<meta name="twitter:card" content="summary_large_image"/)
    const card = new URL(html.match(/<meta property="og:image" content="([^"]+)"/)[1])
    assert.equal(card.origin, base.origin)
    assert.ok((await stat(join(root, card.pathname))).isFile())
    const refs = [...html.matchAll(/(?:href|src|poster)="([^"]+)"/g)].map(m => m[1])
    for (const [, candidates] of html.matchAll(/srcset="([^"]+)"/g)) {
      refs.push(...candidates.split(',').map(src => src.trim().split(/\s+/)[0]))
    }
    for (const [, image] of html.matchAll(/<meta name="twitter:image" content="([^"]+)"/g)) refs.push(image)
    for (const ref of new Set(refs)) {
      const target = new URL(ref.replaceAll('&amp;', '&'), documentBase)
      if (target.origin !== base.origin) continue
      const path = join(root, decodeURIComponent(target.pathname), target.pathname.endsWith('/') ? 'index.html' : '')
      assert.ok((await stat(path)).isFile(), name + ' → ' + ref)
      if (target.hash) {
        const linked = await readFile(path, 'utf8')
        assert.ok(linked.includes('id="' + decodeURIComponent(target.hash.slice(1)) + '"'), target.href)
      }
    }
    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      assert.doesNotThrow(() => JSON.parse(match[1]))
    }
    const links = [...html.matchAll(/https:\/\/play\.google\.com\/store\/apps\/details[^"\s<]*/g)]
    const [, , section, slug] = url.pathname.split('/')
    const medium = { strumenti: 'strumento', guide: 'guida', prezzi: 'prezzi', '': 'landing' }[section]
    const campaigns = name === 'index.html' ? ['hero', 'storie', 'arrivo'] : links.map(() => slug || section)
    assert.equal(links.length, campaigns.length, name)
    if (medium) assert.match(html, /<a\b[^>]*href="https:\/\/play\.google\.com\/store\/apps\/details/)
    for (const [index, [link]] of links.entries()) {
      const play = new URL(link.replaceAll('&amp;', '&'))
      assert.equal(play.searchParams.get('id'), 'io.github.zn3utr4l.carburo')
      const campaign = campaigns[index]
      const channel = campaign === 'storie' ? 'video' : medium
      assert.equal(play.searchParams.get('referrer'),
        'utm_source=sito&utm_medium=' + channel + '&utm_campaign=' + campaign)
    }
  })
}

test('le risorse locali del foglio di stile esistono', async () => {
  const css = await readFile(join(root, 'Carburo/style.css'), 'utf8')
  for (const [, asset] of css.matchAll(/url\(["']?([^)'"]+)["']?\)/g)) {
    assert.ok((await stat(join(root, 'Carburo', asset))).isFile(), asset)
  }
})

test('la sezione prezzi manda al Ministero chi vuole un prezzo adesso e offre entrambe le immagini originali anche senza JavaScript', async () => {
  const html = await readFile(join(root, 'Carburo/index.html'), 'utf8')
  const spread = html.match(/<section\b[^>]*id="mappa-prezzi"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  assert.ok(spread)
  for (const [file, width, height] of [['prezzi-mappa', 1080, 2214], ['prezzi-android-auto', 800, 480]]) {
    const url = `assets/${file}.webp`
    assert.ok(spread.includes(`href="${url}"`))
    assert.ok(spread.includes(`src="${url}" width="${width}" height="${height}"`))
  }
  assert.match(spread, /prezzi dimostrativi/i)
  assert.match(spread, /esempi indipendenti/i)
  assert.ok(spread.includes('href="assets/mappa.png"'))
  assert.ok(html.includes('href="prezzi/"'))
  assert.ok(spread.includes('href="https://carburanti.mise.gov.it/ospzSearch/home"'))
  assert.match(html, /<dialog\b[^>]*aria-labelledby="[^\"]+"/)
})

test('il calcolatore viene subito dopo l’apertura, prima del viaggio', async () => {
  const html = await readFile(join(root, 'Carburo/index.html'), 'utf8')
  const ordine = ['class="partenza"', 'id="calcola"', 'class="tappa pieno"', 'class="tappa costi"', 'class="video-section"', 'id="strumenti"'].map(x => html.indexOf(x))
  assert.ok(ordine.every((posto, n) => posto > (ordine[n - 1] ?? 0)), String(ordine))
})

test('le sei tappe seguono l’ordine del viaggio, ognuna con la sua schermata e la strada che continua', async () => {
  const html = await readFile(join(root, 'Carburo/index.html'), 'utf8')
  const tappe = [...html.matchAll(/<section class="tappa (\w+)"[^>]*>([\s\S]*?)<\/section>/g)]
  assert.deepEqual(tappe.map(([, nome]) => nome), ['pieno', 'consumo', 'prezzi', 'viaggi', 'scadenze', 'costi'])
  for (const [, nome, corpo] of tappe) {
    assert.match(corpo, /<h2\b/, nome)
    assert.match(corpo, /class="schermo"|<video\b/, nome)
    assert.match(corpo, /<div class="tratto[^>]*aria-hidden="true"/, nome)
  }
  for (const schermata of ['garage.png', 'consumo.png', 'spese.png', 'mappa.png']) assert.ok(html.includes('href="assets/' + schermata + '"'), schermata)
})

test('l’auto avanza con lo scorrimento muovendo solo transform e il saluto di Goccio parte su richiesta', async () => {
  const html = await readFile(join(root, 'Carburo/index.html'), 'utf8')
  const css = (await readFile(join(root, 'Carburo/style.css'), 'utf8')).replaceAll('\r', '')
  assert.match(css, /animation-timeline:\s*scroll\(root block\)/)
  assert.match(css, /view-timeline:\s*--tratto block/)
  const animazioni = [...css.matchAll(/@keyframes ([\w-]+) \{([\s\S]*?\})\s*\}/g)]
  assert.ok(['guida', 'partenza', 'arrivo', 'sorge', 'tramonta'].every(nome => animazioni.some(([, trovata]) => trovata === nome)))
  for (const [, nome, passi] of animazioni) {
    for (const [, proprieta] of passi.matchAll(/[{;]\s*([\w-]+):/g)) {
      assert.ok(proprieta === 'transform' || (proprieta === 'opacity' && ['fari', 'luce', 'casa'].includes(nome)), nome)
    }
  }
  // Fuori dal consenso al movimento non parte niente: la scena resta ferma.
  const [prima, dopo] = css.split('@media (prefers-reduced-motion: no-preference) {')
  assert.doesNotMatch(prima, /animation(?:-name)?:\s*(?:guida|partenza|arrivo|sorge|tramonta)/)
  assert.match(dopo, /animation: guida/)
  const greeting = html.match(/<button id="saluta"[\s\S]*?<\/button>/)?.[0]
  assert.ok(greeting)
  assert.doesNotMatch(greeting, /\sautoplay\b/)
})

test('senza linea temporale il viaggio segue lo scorrimento ma l’arrivo parte una sola volta in vista', async () => {
  const script = await readFile(join(root, 'Carburo/assets/pagina.js'), 'utf8')
  const stile = () => ({ valori: {}, setProperty(nome, valore) { this.valori[nome] = valore } })
  const pagina = { scrollHeight: 5000, clientHeight: 1000, scrollTop: 0 }
  const tratto = { style: stile(), offsetHeight: 200, getBoundingClientRect: () => ({ top: 2000 - pagina.scrollTop }) }
  const partenza = { style: stile() }, arriva = { style: stile() }
  const classi = new Set(), arrivo = { classList: {
    add: nome => classi.add(nome), remove: (...nomi) => nomi.forEach(nome => classi.delete(nome)),
  }, querySelector: () => arriva }
  let vista, osservato, riduci
  const body = { style: stile(), classList: { add() {} } }
  const ascolti = {}
  runInNewContext(script, {
    CSS: { supports: () => false }, innerHeight: 1000, window: {},
    matchMedia: () => ({ matches: false, addEventListener(tipo, fn) { if (tipo === 'change') riduci = fn } }),
    IntersectionObserver: class {
      constructor(fn) { vista = visibile => fn([{ isIntersecting: visibile }], this) }
      observe(nodo) { osservato = nodo }
      disconnect() { osservato = null }
    },
    getComputedStyle: () => ({ getPropertyValue: () => '.2' }), requestAnimationFrame: fn => { fn() },
    addEventListener: (tipo, fn) => { ascolti[tipo] = fn },
    document: {
      body, scrollingElement: pagina, getElementById: () => null, querySelectorAll: () => [tratto],
      querySelector: selettore => ({ '.partenza': partenza, '.arriva': arriva, '.arrivo': arrivo })[selettore] ?? null,
    },
  })
  const passo = scrollTop => { pagina.scrollTop = scrollTop; ascolti.scroll(); return [partenza, tratto, arriva].map(({ style }) => style.valori['--strada']) }
  assert.deepEqual(passo(0), [0, 0, undefined])
  const mezzo = passo(1600)
  assert.ok(Math.abs(mezzo[1] - .5) < .001)
  assert.deepEqual(passo(4000), [1, 1, undefined])
  assert.equal(osservato, arriva)
  vista(false)
  assert.ok(!classi.has('a-casa'))
  vista(true)
  assert.ok(classi.has('a-casa'))
  assert.equal(osservato, null)
  assert.deepEqual(passo(1600), mezzo)
  riduci()
  assert.equal(classi.size, 0)
})

test('le pagine statiche caricano solo statistiche e script locali', async () => {
  for (const name of files) {
    const page = await readFile(join(root, 'Carburo', name), 'utf8')
    const scripts = [...page.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)].map(([, src]) => src)
    // Le pagine dei prezzi sono un'istantanea: il test del generatore copre la prossima pubblicazione.
    if (!name.startsWith('prezzi' + sep)) {
      assert.equal(scripts.filter(src => src === '/PumpLog/statistiche.js').length, 1, name)
    }
    for (const src of scripts) assert.equal(new URL(src, base).origin, base.origin, name)
  }
})

test('i sei video pubblicano file locali e metadati coerenti con i player', async () => {
  const html = await readFile(join(root, 'Carburo/index.html'), 'utf8')
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json" id="dati-video">([\s\S]*?)<\/script>/)[1])['@graph']
  // Il saluto decorativo di Goccio (aria-hidden) è separato dai video con player.
  const videos = [...html.matchAll(/(<video\b[^>]*>)([\s\S]*?)<\/video>/g)].filter(([, tag]) => !/aria-hidden="true"/.test(tag))
  assert.equal(videos.length, 6)
  assert.equal(graph.length, videos.length)
  for (const [index, [, tag, children]] of videos.entries()) {
    assert.ok(!/\sautoplay\b/.test(tag) || /\smuted\b/.test(tag))
    assert.match(tag, /\scontrols\b/)
    assert.match(tag, /\spreload="none"/)
    assert.match(tag, /\swidth="[1-9]\d*"/)
    assert.match(tag, /\sheight="[1-9]\d*"/)
    const poster = tag.match(/\sposter="([^"]+)"/)[1]
    const src = children.match(/<source\b[^>]*src="([^"]+)"[^>]*type="video\/mp4"/)[1]
    const item = graph[index]
    assert.equal(item['@type'], 'VideoObject')
    assert.ok(item.name && item.description && Number.isFinite(Date.parse(item.uploadDate)))
    assert.match(item.duration, /^PT(?:\d+M)?\d+(?:\.\d+)?S$/)
    for (const [url, file] of [[item.thumbnailUrl, poster], [item.contentUrl, src]]) {
      assert.equal(url, new URL('Carburo/' + file, base).href)
      assert.ok((await stat(join(root, new URL(url).pathname))).isFile(), url)
    }
    if (!src.includes('/previews/')) assert.match(children, /<track\b[^>]*kind="captions"[^>]*srclang="it"/)
  }
})

test('il codice amico apre soltanto gli inviti validi', async () => {
  const html = await readFile(join(root, 'Carburo/index.html'), 'utf8')
  assert.match(html, /id="friend-notice" hidden/)
  const script = await readFile(join(root, 'Carburo/invito.js'), 'utf8')
  for (const [search, valid] of [['', false], ['?friend=invalid', false], ['?friend=0123456789ABCDEF', true],
    ['?friend=0123456789abcdef&friend=fedcba9876543210', false], ['?friend=0123456789abcdef&friend=', false]]) {
    const nodes = { 'friend-code': {}, 'friend-notice': { hidden: true }, 'open-app': { parentElement: { hidden: true } } }
    runInNewContext(script, { URLSearchParams, location: { search }, document: { getElementById: id => nodes[id] } })
    assert.equal(nodes['friend-notice'].hidden, !valid)
    assert.equal(nodes['open-app'].parentElement.hidden, !valid)
    if (valid) {
      assert.equal(nodes['friend-code'].textContent, '0123456789abcdef')
      assert.equal(nodes['open-app'].href, 'intent://zn3utr4l.github.io/Carburo/' + search + '#Intent;scheme=https;package=io.github.zn3utr4l.carburo;end')
    }
  }
})

// Stessa tabella per scontrino, viaggio e guida: [testo, come distanza, come litri/euro/prezzo].
const NUMERI = [
  ['1.200', 1200, 1.2], ['1.200,5', 1200.5, 1200.5], ['1200', 1200, 1200], ['42,5', 42.5, 42.5],
  ['1.799', 1799, 1.799], ['1,799', 1.799, 1.799], ['0', NaN, NaN], ['-3', NaN, NaN], ['abc', NaN, NaN], ['', NaN, NaN],
]
const OGGI = '2026-12-22T10:00:00Z'
const due = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })
const valuta = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' })

function elemento(value = '', name = '') {
  const ascolti = {}
  return {
    get value() { return value }, set value(v) { value = String(v) }, name, textContent: '', hidden: false, checked: false, readOnly: true, ascolti,
    addEventListener(tipo, fn) { (ascolti[tipo] ??= []).push(fn) },
    removeEventListener(tipo, fn) { ascolti[tipo] = (ascolti[tipo] ?? []).filter(f => f !== fn) },
    emetti(tipo) { for (const fn of ascolti[tipo] ?? []) fn({ preventDefault() {} }) },
    setAttribute() {}, removeAttribute() {}, classList: { toggle() {}, add() {} }, style: { setProperty() {} }, add() {},
  }
}

// Esegue gli script veri nell’ordine in cui li carica la pagina.
async function pagina(pageFile, nodi, extra = {}) {
  const html = await readFile(join(root, pageFile), 'utf8')
  const pageUrl = new URL(pageFile.replace('index.html', ''), base)
  const context = createContext({
    URL, URLSearchParams, Intl, location: { search: '' }, navigator: {}, matchMedia: () => ({ matches: true }),
    CSS: { supports: () => true }, window: {}, addEventListener() {}, document: {
      getElementById: id => nodi[id] ?? null, querySelector: () => null, querySelectorAll: () => [],
      body: elemento(), scrollingElement: {}, addEventListener() {},
    },
    ...extra,
  })
  for (const [, src] of html.matchAll(/<script defer src="([^"]+)"/g)) {
    const path = new URL(src, pageUrl).pathname.slice(1)
    if (path.startsWith('Carburo/')) runInContext(await readFile(join(root, path), 'utf8'), context)
  }
  return context
}

async function scontrino(pageFile = 'Carburo/index.html', sessionStorage) {
  const campi = Object.fromEntries(['litri', 'euro', 'km', 'dichiarato'].map(nome => [nome, elemento('', nome)]))
  const nodi = { scontrino: Object.assign(elemento(), { elements: campi, querySelectorAll: () => Object.values(campi) }) }
  let stampe = 0, riduci
  const classi = new Set()
  nodi.scontrino.classList.add = nome => { classi.add(nome); if (nome === 'stampato') stampe++ }
  nodi.scontrino.classList.remove = nome => classi.delete(nome)
  for (const id of ['km', 'nota', 'l100', 'kml', 'litro', 'eurkm', 'dichiarato', 'avviso']) nodi['esempio-' + id] = elemento()
  await pagina(pageFile, nodi, { sessionStorage, matchMedia: () => ({
    matches: false, addEventListener(tipo, fn) { if (tipo === 'change') riduci = fn },
  }) })
  const volte = () => stampe
  return { campi, volte, classi, riduci: () => riduci(), testo: id => nodi['esempio-' + id].textContent, nascosto: id => nodi['esempio-' + id].hidden, scrivi(valori) {
    for (const nome of Object.keys(campi)) campi[nome].value = valori[nome] ?? ''
    nodi.scontrino.emetti('input')
  } }
}

test('la stampa richiede il primo conto completo, mai un esempio, una correzione o il ripristino', async () => {
  const { volte, scrivi, testo, classi, riduci } = await scontrino()
  const pieno = { litri: '42', euro: '80,22', km: '630' }
  for (const euro of ['', '0', 'abc']) scrivi({ ...pieno, euro })
  scrivi({ ...pieno, km: '63' })
  assert.equal(volte(), 0)
  scrivi(pieno)
  assert.equal(volte(), 1)
  assert.match(testo('nota'), /12,73 €/)
  riduci()
  assert.ok(!classi.has('stampato'))
  scrivi({ ...pieno, km: '' })
  scrivi({ ...pieno, km: '650' })
  assert.match(testo('nota'), /12,34 €/)
  assert.equal(volte(), 1)
  const guida = await scontrino('Carburo/guide/consumo-auto/index.html', { getItem: () => JSON.stringify(pieno) })
  guida.scrivi({ ...pieno, km: '640' })
  assert.equal(guida.volte(), 0)
})

test('solo all’uscita si segnala il campo impossibile, correggendolo si toglie subito il segnale', async () => {
  const ascolti = {}
  runInNewContext(await readFile(join(root, 'Carburo/assets/numeri.js'), 'utf8'), {
    document: { addEventListener(tipo, fn) { ascolti[tipo] = fn } },
  })
  for (const [name, value, errore] of [['km', '1.000', false], ['extra', '', false], ['persone', '2,5', true],
    ['prezzo', '0', true], ['litri', 'abc', true], ['consumo-gpl', '40', false], ['dichiarato', '1,9', true]]) {
    const target = { name, value, matches: () => true, setAttribute(k, v) { this[k] = v }, removeAttribute(k) { delete this[k] } }
    ascolti.input({ target })
    assert.notEqual(target['aria-invalid'], 'true')
    ascolti.focusout({ target })
    assert.equal(target['aria-invalid'] === 'true', errore, name)
    target.value = '5'
    ascolti.input({ target })
    assert.notEqual(target['aria-invalid'], 'true')
  }
})

test('lo scontrino parte dall’esempio, dichiarato come tale, e lo lascia al primo numero', async () => {
  const { campi, testo, nascosto, scrivi } = await scontrino()
  assert.deepEqual(Object.values(campi).map(campo => campo.value), ['', '', '', ''])
  assert.match(testo('nota'), /^Esempio/)
  assert.deepEqual(['l100', 'kml', 'litro', 'eurkm'].map(testo), ['6,67 L/100 km', '15 km/L', '1,910 €/L', '0,13 €'])
  assert.equal(testo('dichiarato'), '21% in più del dichiarato.')
  scrivi({ litri: '34,2' })
  assert.doesNotMatch(testo('nota'), /^Esempio/)
  assert.deepEqual(['l100', 'kml', 'litro', 'eurkm'].map(testo), ['—', '—', '—', '—'])
  scrivi({ litri: '34,2', euro: '52,48', km: '478' })
  assert.deepEqual(['l100', 'kml', 'litro', 'eurkm'].map(testo), ['7,15 L/100 km', '13,98 km/L', '1,535 €/L', '0,11 €'])
  assert.ok(nascosto('dichiarato') && nascosto('avviso'))
  scrivi({})
  assert.match(testo('nota'), /^Esempio/)
})

test('lo scontrino legge i numeri scritti all’italiana', async () => {
  const { testo, scrivi } = await scontrino()
  const atteso = (v, unit, min, max = 2) => Number.isNaN(v) ? '—'
    : v.toLocaleString('it-IT', { minimumFractionDigits: min, maximumFractionDigits: max }) + ' ' + unit
  for (const [scritto, distanza, quantita] of NUMERI) {
    scrivi({ litri: Number.isNaN(distanza) ? '10' : String(distanza / 10), km: scritto })
    assert.equal(testo('kml'), Number.isNaN(distanza) ? '—' : '10 km/L', 'km ' + scritto)
    scrivi({ litri: scritto, km: Number.isNaN(quantita) ? '100' : String(quantita * 10).replace('.', ',') })
    assert.equal(testo('l100'), Number.isNaN(quantita) ? '—' : '10 L/100 km', 'litri ' + scritto)
    scrivi({ litri: '1', euro: scritto })
    assert.equal(testo('litro'), atteso(quantita, '€/L', 3, 3), 'euro ' + scritto)
  }
})

test('un consumo fuori da 2 a 40 L/100 km chiede di controllare i numeri', async () => {
  const { testo, nascosto, scrivi } = await scontrino()
  for (const [litri, buono] of [['1,9', false], ['2', true], ['40', true], ['40,1', false]]) {
    scrivi({ litri, euro: '50', km: '100' })
    assert.equal(nascosto('avviso'), buono, litri)
    assert.equal(testo('l100') !== '—' && testo('eurkm') !== '—', buono, litri)
    if (!buono) assert.match(testo('avviso'), /Controlla/)
  }
})

test('il consumo dichiarato dice quanto sei sopra o sotto', async () => {
  const { testo, nascosto, scrivi } = await scontrino()
  const base = { litri: '6', km: '100' }
  for (const [dichiarato, frase] of [['5', '20% in più del dichiarato.'], ['8', '25% in meno del dichiarato.'], ['6', 'Pari al dichiarato.']]) {
    scrivi({ ...base, dichiarato })
    assert.equal(testo('dichiarato'), frase)
  }
  for (const dichiarato of ['abc', '0,5', '55']) {
    scrivi({ ...base, dichiarato })
    assert.match(testo('dichiarato'), /^Controlla il consumo dichiarato/)
  }
  scrivi(base)
  assert.ok(nascosto('dichiarato'))
})

test('i numeri dello scontrino passano dalla home alla guida e una memoria guasta non ferma niente', async () => {
  const dati = {}
  const memoria = { getItem: chiave => dati[chiave] ?? null, setItem: (chiave, valore) => { dati[chiave] = valore } }
  const home = await scontrino('Carburo/index.html', memoria)
  home.scrivi({ litri: '34,2', euro: '52,48', km: '478', dichiarato: '5,7' })
  const guida = await scontrino('Carburo/guide/consumo-auto/index.html', memoria)
  assert.deepEqual(Object.values(guida.campi).map(campo => campo.value), ['34,2', '52,48', '478', '5,7'])
  assert.equal(guida.testo('l100'), '7,15 L/100 km')
  const [chiave] = Object.keys(dati)
  for (const guasto of ['{', 'null', '[1]', '{"litri":7}']) {
    dati[chiave] = guasto
    assert.equal((await scontrino('Carburo/index.html', memoria)).campi.litri.value, '', guasto)
  }
  const negata = await scontrino('Carburo/index.html', { getItem() { throw new Error('negata') }, setItem() { throw new Error('negata') } })
  negata.scrivi({ litri: '6', km: '100' })
  assert.equal(negata.testo('l100'), '6 L/100 km')
})

async function viaggio({ medie, prezzo = '' } = {}) {
  const campi = {
    km: elemento('100', 'km'), consumo: elemento('6'), unita: elemento('l100'), ritorno: elemento(),
    prezzo: elemento(prezzo), regione: elemento(), carburante: elemento('Benzina'), persone: elemento('1'),
  }
  const nodi = {
    calcolatore: Object.assign(elemento(), { elements: campi }),
    risultato: elemento(), dettaglio: elemento(), 'fonte-prezzo': elemento(), 'a-testa': elemento(),
  }
  const context = await pagina('Carburo/strumenti/costo-carburante-viaggio/index.html', nodi, {
    Option: function () {},
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [OGGI])) } },
    fetch: async () => ({ ok: Boolean(medie), json: async () => medie }),
  })
  await new Promise(resolve => setImmediate(resolve))
  return { campi, nodi, context, scrivi(valori) {
    for (const [nome, valore] of Object.entries(valori)) campi[nome].value = valore
    nodi.calcolatore.emetti('input')
  } }
}

test('il calcolo del viaggio legge i numeri scritti all’italiana', async () => {
  const { nodi, scrivi } = await viaggio()
  const atteso = v => Number.isNaN(v) ? '—' : valuta.format(v)
  for (const [testo, distanza, quantita] of NUMERI) {
    scrivi({ km: testo, consumo: '6', prezzo: '2' })
    assert.equal(nodi.risultato.textContent, atteso(distanza * 6 / 100 * 2), 'km ' + testo)
    scrivi({ km: '100', consumo: '1', prezzo: testo })
    assert.equal(nodi.risultato.textContent, atteso(quantita), 'prezzo ' + testo)
  }
  for (const parziale of ['6,', '6.']) {
    scrivi({ km: '100', consumo: parziale, prezzo: '2' })
    assert.equal(nodi.risultato.textContent, valuta.format(12), parziale)
  }
})

test('il viaggio si divide tra le persone e resta intero se il numero non torna', async () => {
  const { nodi, scrivi } = await viaggio()
  for (const [persone, frase] of [['3', valuta.format(4) + ' a testa, in 3.'], ['1', ''], ['', ''], ['2,5', 'Scrivi in quanti siete con un numero intero.'], ['0', 'Scrivi in quanti siete con un numero intero.']]) {
    scrivi({ km: '100', consumo: '6', prezzo: '2', persone })
    assert.equal(nodi.risultato.textContent, valuta.format(12), persone)
    assert.equal(nodi['a-testa'].textContent, frase, persone)
  }
  scrivi({ km: '', persone: '3' })
  assert.equal(nodi['a-testa'].textContent, '')
})

test('il GPL chiede il prezzo a chi viaggia e non eredita quello della benzina', async () => {
  const { campi, nodi } = await viaggio({ medie: medie('2026-12-22') })
  const scegli = tipo => { campi.carburante.value = tipo; campi.carburante.emetti('change') }
  scegli('GPL')
  assert.equal(campi.prezzo.value, '')
  assert.match(nodi['fonte-prezzo'].textContent, /GPL/)
  campi.prezzo.value = '0,85'
  campi.prezzo.emetti('input')
  scegli('Benzina')
  assert.equal(campi.prezzo.value, '1,799')
})

async function confronto({ dati, valori = {} } = {}) {
  const campi = {}
  const partenza = { km: '10.000', 'consumo-benzina': '6', 'consumo-gasolio': '5', 'consumo-gpl': '8', 'prezzo-benzina': '', 'prezzo-gasolio': '', 'prezzo-gpl': '', extra: '', 'extra-per': 'gpl' }
  for (const [nome, valore] of Object.entries({ ...partenza, ...valori })) campi[nome] = elemento(valore, nome)
  const nodi = { calcolatore: Object.assign(elemento(), { elements: campi }) }
  for (const id of ['risultato', 'dettaglio', 'fonte-prezzo', 'rientro', 'anno-benzina', 'anno-gasolio', 'anno-gpl']) nodi[id] = elemento()
  await pagina('Carburo/strumenti/confronto-carburanti/index.html', nodi, {
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [OGGI])) } },
    fetch: async () => ({ ok: Boolean(dati), json: async () => dati }),
  })
  await new Promise(resolve => setImmediate(resolve))
  return { campi, testo: id => nodi[id].textContent, scrivi(nuovi) {
    for (const [nome, valore] of Object.entries(nuovi)) campi[nome].value = valore
    nodi.calcolatore.emetti('input')
  } }
}

test('il confronto propone la media italiana con la sua data e lascia il GPL a chi scrive', async () => {
  const { campi, testo } = await confronto({ dati: medie('2026-12-22') })
  assert.equal(campi['prezzo-benzina'].value, '1,800')
  assert.equal(campi['prezzo-gasolio'].value, '1,800')
  assert.equal(campi['prezzo-gpl'].value, '')
  assert.match(testo('fonte-prezzo'), /media italiana.*22\/12\/2026/i)
  const vecchia = await confronto({ dati: medie('2026-12-01') })
  assert.equal(vecchia.campi['prezzo-benzina'].value, '')
  assert.match(vecchia.testo('fonte-prezzo'), /01\/12\/2026|1\/12\/2026/)
  const aMano = await confronto({ dati: medie('2026-12-22'), valori: { 'prezzo-benzina': '1,7' } })
  assert.equal(aMano.campi['prezzo-benzina'].value, '1,7')
})

test('il confronto dice il costo di un anno, il meno caro, la differenza e il rientro della spesa', async () => {
  const { testo, scrivi } = await confronto({ valori: { 'prezzo-benzina': '1,8', 'prezzo-gasolio': '2', 'prezzo-gpl': '0,9' } })
  assert.equal(testo('anno-benzina'), valuta.format(1080))
  assert.equal(testo('anno-gasolio'), valuta.format(1000))
  assert.equal(testo('anno-gpl'), valuta.format(720))
  assert.equal(testo('risultato'), 'GPL')
  assert.ok(testo('dettaglio').includes(valuta.format(280)) && /diesel/.test(testo('dettaglio')))
  assert.equal(testo('rientro'), '')
  scrivi({ extra: '1.800,00' })
  assert.match(testo('rientro'), /50\.000 km/)
  assert.match(testo('rientro'), /5 anni/)
  scrivi({ 'prezzo-gpl': '2' })
  assert.match(testo('rientro'), /non si ripaga/)
  scrivi({ 'prezzo-gpl': '' })
  assert.equal(testo('anno-gpl'), '—')
  assert.equal(testo('risultato'), 'Diesel')
  assert.match(testo('rientro'), /GPL/)
  scrivi({ 'consumo-gasolio': '60' })
  assert.equal(testo('anno-gasolio'), '—')
  assert.equal(testo('risultato'), '—')
  scrivi({ km: '' })
  assert.match(testo('dettaglio'), /chilometri/)
})

test('la tabella dei prezzi si ordina dalle intestazioni e lascia in fondo i dati assenti', async () => {
  const cella = testo => ({ textContent: testo })
  const righe = [['Abruzzo', '1,873', '—'], ['Lazio', '1,867', '0,9'], ['Valle', '1,9', '0,8']].map(testi => ({ cells: testi.map(cella) }))
  const corpo = { rows: righe, append(...nuove) { this.rows = nuove } }
  const testate = ['Territorio', 'Benzina', 'GPL'].map(nome => {
    const testata = { attributi: {}, textContent: nome, childNodes: [nome], setAttribute(n, v) { this.attributi[n] = v }, removeAttribute(n) { delete this.attributi[n] }, append(b) { this.bottone = b } }
    return testata
  })
  const tabella = { tHead: { rows: [{ cells: testate }] }, tBodies: [corpo] }
  runInNewContext(await readFile(join(root, 'Carburo/assets/tabella.js'), 'utf8'), {
    Intl, document: { querySelector: () => tabella, createElement: () => Object.assign(elemento(), { append() {} }) },
  })
  const ordine = () => corpo.rows.map(riga => riga.cells[0].textContent)
  assert.equal(testate[0].attributi['aria-sort'], 'ascending')
  testate[1].bottone.emetti('click')
  assert.deepEqual(ordine(), ['Lazio', 'Abruzzo', 'Valle'])
  assert.deepEqual(testate.map(t => t.attributi['aria-sort']), [undefined, 'ascending', undefined])
  testate[1].bottone.emetti('click')
  assert.deepEqual(ordine(), ['Valle', 'Abruzzo', 'Lazio'])
  assert.equal(testate[1].attributi['aria-sort'], 'descending')
  testate[2].bottone.emetti('click')
  assert.deepEqual(ordine(), ['Valle', 'Lazio', 'Abruzzo'])
  testate[2].bottone.emetti('click')
  assert.deepEqual(ordine(), ['Lazio', 'Valle', 'Abruzzo'])
})

const medie = data => ({ data, regioni: { Lombardia: { Benzina: 1.799, Gasolio: 1.9 }, Lazio: { Benzina: 1.8, Gasolio: 1.7 } } })

test('il viaggio propone l’ultima media di al massimo due giorni, con la sua data', async () => {
  for (const [data, giorno] of [['2026-12-22', '22/12/2026'], ['2026-12-21', '21/12/2026'], ['2026-12-20', '20/12/2026']]) {
    const { campi, nodi } = await viaggio({ medie: medie(data) })
    assert.equal(campi.prezzo.value, '1,799', data)
    assert.ok(nodi['fonte-prezzo'].textContent.includes(giorno), data)
  }
  for (const data of ['2026-12-19', '2026-12-23']) {
    const { campi, nodi } = await viaggio({ medie: medie(data) })
    assert.equal(campi.prezzo.value, '', data)
    assert.match(nodi['fonte-prezzo'].textContent, /Ultima rilevazione/)
  }
})

test('il prezzo scritto a mano resta cambiando regione o carburante', async () => {
  for (const data of ['2026-12-22', '2026-12-01']) {
    const { campi } = await viaggio({ medie: medie(data) })
    campi.prezzo.value = '1,555'
    campi.prezzo.emetti('input')
    campi.regione.value = 'Lazio'
    campi.regione.emetti('change')
    campi.carburante.value = 'Gasolio'
    campi.carburante.emetti('change')
    assert.equal(campi.prezzo.value, '1,555', data)
  }
  const { campi } = await viaggio({ medie: medie('2026-12-22') })
  campi.prezzo.value = ''
  campi.prezzo.emetti('input')
  campi.regione.value = 'Lazio'
  campi.regione.emetti('change')
  assert.equal(campi.prezzo.value, '1,800', 'un campo svuotato torna a proporre la media')
})

test('il service worker conserva gli script degli strumenti e ignora l’àncora', async () => {
  const ascolti = {}
  let salvati
  const self = { location: { href: new URL('Carburo/strumenti/sw.js', base).href }, addEventListener: (t, fn) => { ascolti[t] = fn }, skipWaiting() {} }
  runInNewContext(await readFile(join(root, 'Carburo/strumenti/sw.js'), 'utf8'), {
    URL, self, caches: { open: async () => ({ addAll: async files => { salvati = files }, add: async () => {}, match: async () => 'copia' }) },
  })
  let installazione
  ascolti.install({ waitUntil: p => { installazione = p } })
  await installazione
  for (const tool of ['costo-carburante-viaggio', 'convertitore-consumi', 'confronto-carburanti']) {
    const html = await readFile(join(root, 'Carburo/strumenti', tool, 'index.html'), 'utf8')
    for (const [, src] of html.matchAll(/<script defer src="([^"]+)"/g)) {
      const url = new URL(src, new URL('Carburo/strumenti/' + tool + '/', base))
      if (url.pathname.startsWith('/Carburo/') && !url.pathname.endsWith('pagina.js')) assert.ok(salvati.includes(url.href), url.href)
    }
    let risposto = false
    ascolti.fetch({ request: { method: 'GET', url: new URL('Carburo/strumenti/' + tool + '/#contenuto', base).href }, respondWith() { risposto = true } })
    assert.ok(risposto, tool)
  }
})

// Voci di menu copiate da lib/l10n/app_<lingua>.arb dell’app, e data di ogni informativa.
const INFORMATIVE = {
  it: ['Statistiche del sito', '24 dicembre 2026', 'Principale', 'Altro → Impostazioni → Segnalazioni di errore', 'Importo pedaggi da Autostrade', 'Impostazioni → Viaggi'],
  en: ['Website statistics', '24 December 2026', 'Main', 'More → Settings → Error reports', 'Toll amounts from Autostrade', 'Settings → Trips'],
  de: ['Website-Statistiken', '24. Dezember 2026', 'Hauptnavigation', 'Mehr → Einstellungen → Fehlerberichte', 'Mautbeträge von Autostrade', 'Einstellungen → Fahrten'],
  es: ['Estadísticas del sitio', '24 de diciembre de 2026', 'Principal', 'Más → Ajustes → Informes de errores', 'Importes de peajes de Autostrade', 'Ajustes → Viajes'],
  fr: ['Statistiques du site', '24 décembre 2026', 'Principale', 'Plus → Réglages → Rapports d’erreur<', 'Montants des péages via Autostrade', 'Réglages → Trajets'],
  nl: ['Websitestatistieken', '24 december 2026', 'Hoofdnavigatie', 'Meer → Instellingen → Foutmeldingen', 'Tolbedragen van Autostrade', 'Instellingen → Ritten'],
  pt: ['Estatísticas do site', '24 de dezembro de 2026', 'Principal', 'Mais → Definições → Relatórios de erros', 'Valores de portagens da Autostrade', 'Definições → Viagens'],
}
const informativa = lingua => 'Carburo/privacy' + (lingua === 'it' ? '' : '-' + lingua) + '.html'

test('le sette informative hanno le stesse sezioni, statistiche, lingue alternative e voci dell’app', async () => {
  const sezioni = []
  for (const [lingua, [statistiche, giorno, menu, errori, pedaggi, viaggi]] of Object.entries(INFORMATIVE)) {
    const html = await readFile(join(root, informativa(lingua)), 'utf8')
    sezioni.push(html.match(/<h2>/g).length)
    assert.match(html, new RegExp('<h2>' + statistiche + '</h2>[\\s\\S]*Cloudflare Workers Analytics Engine'), lingua)
    for (const testo of [giorno, `<nav aria-label="${menu}">`, errori.replace('<', '</em>'), pedaggi, viaggi]) {
      assert.ok(html.includes(testo), lingua + ' ' + testo)
    }
    assert.doesNotMatch(html, /Paramètres →|dans les Paramètres/)
    for (const altra of Object.keys(INFORMATIVE)) {
      const url = new URL(informativa(altra), base).href
      assert.ok(html.includes(`<link rel="alternate" hreflang="${altra}" href="${url}">`), lingua + ' → ' + altra)
    }
    for (const id of ['exports', 'android-backup', 'app-lock']) assert.ok(html.includes('id="' + id + '"'), lingua)
  }
  assert.deepEqual([...new Set(sezioni)], [14])
  assert.match(await readFile(join(root, 'Carburo/delete-account.html'), 'utf8'), /<nav aria-label="Principale">/)
})
