import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'

const root = new URL('../', import.meta.url)
const site = 'https://zn3utr4l.github.io'
const read = path => readFileSync(new URL(path, root), 'utf8')
const pages = readdirSync(new URL('PumpLog/', root), { recursive: true })
  .filter(path => path.endsWith('.html'))
  .map(path => 'PumpLog/' + path.replaceAll('\\', '/'))
const route = path => '/' + path.replace(/index\.html$/, '')
const landing = read('PumpLog/index.html')
const legalFiles = ['privacy.html', 'community-terms.html', 'community-rules.html', 'delete-account.html']

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)]
    .map(([, key, value]) => [key, value.replaceAll('&amp;', '&')]))
}

test('Ogni pagina ha metadati coerenti e una propria anteprima 1200 × 630', () => {
  const images = new Set()
  for (const path of pages) {
    const html = read(path)
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
    assert.ok(title && title.length <= 60, path + ' titolo')
    const tags = [...html.matchAll(/<(?:meta|link)\b[^>]*>/gi)].map(([tag]) => attributes(tag))
    const meta = key => tags.find(tag => tag.name === key || tag.property === key)?.content
    const description = meta('description')
    assert.ok(description && description.length <= 155, path + ' descrizione')
    const redirect = tags.find(tag => tag['http-equiv'] === 'refresh')
    assert.equal((html.match(/<h1\b/gi) || []).length, 1, path + ' titolo principale')
    const expected = redirect ? new URL(redirect.content.split('url=')[1], site + route(path)).href : site + route(path)
    assert.equal(tags.find(tag => tag.rel === 'canonical')?.href, expected, path)
    assert.equal(meta('og:url'), expected, path)
    for (const key of ['og:title', 'og:description', 'og:type', 'og:image:alt', 'twitter:title', 'twitter:description']) {
      assert.ok(meta(key), path + ' ' + key)
    }
    assert.equal(meta('twitter:card'), 'summary_large_image', path)
    const image = new URL(meta('og:image'))
    assert.equal(image.origin, site, path)
    assert.equal(meta('twitter:image'), image.href, path)
    if (path.startsWith('PumpLog/en/')) {
      assert.equal(image.href, attributes(read(path.replace('/en/', '/')).match(/<meta property="og:image"[^>]+>/)[0]).content, path)
    } else {
      assert.ok(!images.has(image.href), path + ' immagine dedicata')
      images.add(image.href)
    }
    const png = readFileSync(new URL(image.pathname.slice(1), root))
    assert.equal(png.toString('ascii', 1, 4), 'PNG', path)
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], path)
  }
})

test('Le pagine legali hanno date, ancore e collegamenti bilingui', () => {
  for (const file of legalFiles) {
    const it = read('PumpLog/' + file)
    const en = read('PumpLog/en/' + file)
    const ids = html => [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id)
    assert.deepEqual(ids(en), ids(it), file)
    const [itDate, enDate] = ['privacy.html', 'delete-account.html'].includes(file) ? ['2 gennaio 2027', '2 January 2027'] : ['24 dicembre 2026', '24 December 2026']
    for (const [html, lang, other, prefix, date] of [
      [it, 'it', 'en', 'en/', itDate],
      [en, 'en', 'it', '../', enDate]
    ]) {
      assert.ok(html.includes(`<html lang="${lang}">`), file)
      assert.match(html, new RegExp(`<p class="updated">[^<]*${date}`), file)
      assert.ok(html.includes(`<link rel="alternate" hreflang="${other}" href="${site}/PumpLog/${other === 'en' ? 'en/' : ''}${file}">`), file)
      assert.ok(html.includes(`<a href="${prefix}${file}" hreflang="${other}" lang="${other}">`), file)
    }
  }
})

test('La privacy descrive backup automatico e comando reale per gli errori', () => {
  const privacy = read('PumpLog/privacy.html')
  assert.doesNotMatch(privacy, /backup[^.<]*solo su tua richiesta/i)
  assert.match(privacy, /class="callout"[^\n]*segnalazioni di errore/)
  assert.match(privacy, /Download\/PumpLog/)
  assert.match(privacy, /Tu → Impostazioni → Privacy e assistenza → Segnalazioni di errore/)
})

test('Link, risorse locali e destinazioni dei frammenti esistono', () => {
  for (const [, url] of read('PumpLog/style.css').matchAll(/url\("([^"]+)"\)/g)) {
    assert.ok(statSync(new URL('PumpLog/' + url, root)).isFile(), url)
  }
  for (const path of pages) {
    const html = read(path)
    for (const [tag] of html.matchAll(/<(?:a|link|img|script|source|track|video)\b[^>]*>/gi)) {
      const { href, src, srcset, poster } = attributes(tag)
      const urls = [href, src, poster, ...(srcset || '').split(',').map(part => part.trim().split(/\s+/)[0])].filter(Boolean)
      for (const value of urls) {
        const url = new URL(value, site + route(path))
        if (url.origin !== site) {
          assert.ok(!src && !srcset && !poster, path + ' risorsa remota ' + value)
          continue
        }
        let target = url.pathname.slice(1)
        if (!target || target.endsWith('/')) target += 'index.html'
        assert.ok(statSync(fileURLToPath(new URL(target, root))).isFile(), path + ' → ' + value)
        if (url.hash) assert.ok(read(target).includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"'), path + ' → ' + value)
      }
    }
  }
})

test('Tutte le pagine caricano le statistiche locali e l’informativa le descrive', () => {
  for (const path of pages) {
    const scripts = [...read(path).matchAll(/<script\b[^>]*>/gi)].map(([tag]) => attributes(tag).src).filter(Boolean)
    assert.equal(scripts.filter(src => src === '/PumpLog/statistiche.js').length, 1, path)
    for (const src of scripts) assert.equal(new URL(src, site + route(path)).origin, site, path)
  }
  assert.match(read('PumpLog/privacy.html'), /Statistiche del sito[\s\S]*Cloudflare Workers Analytics Engine/)
})

test('Il diario collega il foglio CSV vuoto e l’esempio con le colonne della scheda', () => {
  const dir = 'PumpLog/guide/diario-palestra/'
  const html = read(dir + 'index.html')
  const header = 'esercizio,serie,ripetizioni,recupero,carico_kg,ripetizioni_effettive,note'
  for (const [file, filled] of [['diario-palestra-vuoto.csv', false], ['diario-palestra-esempio.csv', true]]) {
    assert.ok(html.includes(`href="${file}" download`), file)
    const [first, ...rows] = read(dir + file).trim().split(/\r?\n/)
    assert.equal(first, header, file)
    assert.equal(rows.some(row => row.split(',')[0].trim()), filled, file)
  }
})

test('La scheda su tre giorni collega il PDF di esempio e il programma completo', () => {
  const dir = 'PumpLog/guide/scheda-palestra-3-giorni/'
  const html = read(dir + 'index.html')
  const name = 'scheda-palestra-3-giorni-esempio'
  for (const ext of ['pdf', 'json']) assert.ok(html.includes(`href="${name}.${ext}" download`))
  assert.ok(read(dir + name + '.pdf').startsWith('%PDF-'))
  const program = JSON.parse(read(dir + name + '.json'))
  assert.deepEqual(program.days.map(day => day.label), ['A', 'B', 'C'])
  assert.ok(program.days.every(day => day.groups.length >= 4))
  const tables = [...html.matchAll(/<table class="giorno">[\s\S]*?<\/table>/g)].map(([table]) =>
    [...table.matchAll(/<tr><th scope="row">(.*?)<br><small>.*?<\/small><\/th><td>(.*?)<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map(match => match.slice(1)))
  assert.deepEqual(tables, program.days.map(day => day.groups.flatMap(group => group.items.map(item => [
    item.exerciseName, String(item.targetSets), `${item.targetRepsMin}-${item.targetRepsMax}`,
    [Math.floor(group.restSec / 60) + ' min', group.restSec % 60 ? group.restSec % 60 + ' s' : ''].join(' ').trim()
  ]))))
})

test('Ogni piede PumpLog scrive per esteso l’indirizzo dell’assistenza', () => {
  for (const path of pages) {
    const footer = read(path).match(/<footer[\s\S]*?<\/footer>/)?.[0]
    if (!footer?.includes('mailto:')) continue
    assert.match(footer, />(?:Assistenza|Support): [\w.]+@gmail\.com<\/a>/, path)
  }
})

test('Le cinque schermate della landing sono descritte e i loro AVIF a 486 restano sotto 40 kB', () => {
  const figures = [...landing.matchAll(/<figure class="schermata" [^>]*>([\s\S]*?)<\/figure>/g)].map(match => match[1])
  assert.equal(figures.length, 5)
  for (const figure of figures) {
    const { src, alt } = attributes(figure.match(/<img\b[^>]*>/)[0])
    assert.ok(alt?.trim(), src)
    assert.match(figure, /<figcaption>\S/, src)
    const avif = figure.match(/(assets\/\w+-486\.avif) 486w/)[1]
    assert.ok(statSync(new URL('PumpLog/' + avif, root)).size < 40_000, avif)
  }
})

test('Le schermate delle guide sono WebP locali, descritte e sotto 64 KiB', () => {
  for (const [page, count] of [
    ['guide/creare-scheda-palestra', 7],
    ['guide/progressi-palestra', 1],
    ['strumenti/calcolo-massimale', 1]
  ]) {
    const path = 'PumpLog/' + page + '/index.html'
    const figures = [...read(path).matchAll(/<figure class="guide-shot">([\s\S]*?)<\/figure>/g)]
    assert.equal(figures.length, count, path)
    for (const [, figure] of figures) {
      const { src, alt, width, height, loading } = attributes(figure.match(/<img\b[^>]*>/)[0])
      assert.ok(alt?.trim() && Number(width) > 0 && Number(height) > 0, src)
      assert.equal(loading, 'lazy', src)
      assert.match(figure, /<figcaption>\S/, src)
      const url = new URL(src, site + route(path))
      assert.equal(url.origin, site, src)
      assert.match(url.pathname, /\.webp$/, src)
      const image = readFileSync(new URL(url.pathname.slice(1), root))
      assert.equal(image.toString('ascii', 8, 12), 'WEBP', src)
      assert.ok(image.length < 64 * 1024, src + ' supera 64 KiB')
    }
  }
})

test('La sitemap data tutte le pagine canoniche e il sito offre strumenti e guide', () => {
  const paths = pages.filter(path => !read(path).includes('http-equiv="refresh"')).map(route)
  const entries = [...read('PumpLog/sitemap.xml').matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => {
    const url = entry.match(/<loc>(.*?)<\/loc>/)?.[1]
    const date = entry.match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/)?.[1]
    assert.ok(date && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date), url + ' lastmod')
    return url
  })
  assert.deepEqual(entries.sort(), paths.map(path => site + path).sort())
  assert.ok(paths.filter(path => path.startsWith('/PumpLog/strumenti/')).length >= 2)
  assert.ok(paths.filter(path => path.startsWith('/PumpLog/guide/')).length >= 4)
})

test('Icona Play nelle testate e nei piè di pagina, favicon e icona Apple locali', () => {
  for (const path of pages) {
    const html = read(path)
    if (!html.includes('http-equiv="refresh"')) {
      for (const region of ['header', 'footer']) {
        const section = html.match(new RegExp('<' + region + '\\b[^>]*>([\\s\\S]*?)</' + region + '>'))?.[1]
        const image = section?.match(/<a class="wordmark"[^>]*>\s*(<img\b[^>]*>)/)?.[1]
        assert.ok(image, path + ' ' + region)
        const { src, alt, width, height } = attributes(image)
        assert.equal(new URL(src, site + route(path)).pathname, '/PumpLog/assets/icon.png')
        assert.ok(alt === '' && Number(width) > 0 && width === height)
      }
    }
    const links = [...html.matchAll(/<link\b[^>]*>/g)].map(([tag]) => attributes(tag))
    for (const [size, rel] of [[16, 'icon'], [32, 'icon'], [180, 'apple-touch-icon']]) {
      const link = links.find(tag => tag.rel === rel && tag.sizes === size + 'x' + size)
      assert.ok(link, path + ' icona ' + size)
      const png = readFileSync(new URL(new URL(link.href, site + route(path)).pathname.slice(1), root))
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size])
    }
  }
})

test('Tutti i link Play attribuiscono il canale, la pagina o la posizione', () => {
  for (const path of pages) {
    const medium = path.includes('/guide/') ? 'guida' : path.includes('/strumenti/') ? 'strumento' : 'landing'
    const slug = route(path).split('/').filter(Boolean).at(-1).replace(/\.html$/, '').toLowerCase()
    const html = read(path)
    const links = [...html.matchAll(/https:\/\/play\.google\.com\/[^"\s<]+/g)]
    const positions = path === 'PumpLog/index.html'
      ? ['hero', 'testata', 'invito', 'hero', 'video', 'chiusura', 'barra']
      : links.map(() => slug)
    assert.equal(links.length, positions.length, path)
    if (!html.includes('http-equiv="refresh"')) assert.ok(links.length, path)
    for (const [index, [link]] of links.entries()) {
      const url = new URL(link.replaceAll('&amp;', '&'))
      assert.equal(url.pathname, '/store/apps/details', path)
      assert.equal(url.searchParams.get('id'), 'io.github.zn3utr4l.pumplog', path)
      const position = positions[index]
      const channel = position === 'video' ? 'video' : medium
      assert.equal(url.searchParams.get('referrer'), 'utm_source=sito&utm_medium=' + channel + '&utm_campaign=' + position, path)
    }
    if (path === 'PumpLog/index.html') assert.equal(links[0][0], links[3][0].replaceAll('&amp;', '&'))
  }
})

test('I tre video pubblicano file locali e metadati coerenti con i player', () => {
  const graph = JSON.parse(landing.match(/<script type="application\/ld\+json" id="dati-video">([\s\S]*?)<\/script>/)[1])['@graph']
  const videos = [...landing.matchAll(/(<video\b[^>]*>)([\s\S]*?)<\/video>/g)]
  assert.equal(videos.length, 3)
  assert.equal(graph.length, videos.length)
  for (const [index, [, tag, children]] of videos.entries()) {
    assert.ok(!/\sautoplay\b/.test(tag) || /\smuted\b/.test(tag))
    const { poster, width, height, preload } = attributes(tag)
    assert.ok(Number(width) > 0 && Number(height) > 0)
    assert.equal(preload, 'none')
    assert.match(tag, /\scontrols\b/)
    const { src } = attributes(children.match(/<source\b[^>]*type="video\/mp4"[^>]*>/)[0])
    const item = graph[index]
    assert.equal(item['@type'], 'VideoObject')
    assert.ok(item.name && item.description && Number.isFinite(Date.parse(item.uploadDate)))
    assert.match(item.duration, /^PT(?:\d+M)?\d+(?:\.\d+)?S$/)
    for (const [url, file] of [[item.thumbnailUrl, poster], [item.contentUrl, src]]) {
      assert.equal(url, site + '/PumpLog/' + file)
      assert.ok(statSync(new URL(url.slice(site.length + 1), root)).isFile(), url)
    }
    if (!src.includes('/previews/')) assert.match(children, /<track\b[^>]*kind="captions"[^>]*srclang="it"/)
  }
})

test('Inviti e ritorno Google mantengono avviso, precedenza, codice e intent Android', () => {
  const script = landing.match(/<script id="app-links">([\s\S]*?)<\/script>/)?.[1]
  assert.ok(script, 'gestore App Links')
  for (const [search, kind, value, intentSearch] of [
    ['', null], ['?auth=other', null], ['?join=', null], ['?join=ab12', 'join', 'AB12'],
    ['?partner=xy98', 'partner', 'XY98'], ['?auth=google&code=a%2Bb', 'auth'],
    ['?join=abc&partner=def&auth=google', 'join', 'ABC'], ['?partner=abc&auth=google', 'partner', 'ABC'],
    ['?pt=pt-ab23wx', 'pt', 'PT-AB23WX', '?pt=PT-AB23WX'], ['?pt=PT-222222&join=abc', 'pt', 'PT-222222', '?pt=PT-222222'],
    ['?pt=', null], ['?pt=PT-AB23W', null], ['?pt=PT-AB23WXZ', null], ['?pt=PT-AB23W0', null], ['?pt=PT-AB23WZ', null],
    ['?pt=%3Cb%3E', null], ['?pt=%E2%84%AA-invalid', null], ['?pt=%23Intent%3Bend&join=abc', 'join', 'ABC', '?join=abc']
  ]) {
    const nodes = new Map([...landing.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g)]
      .map(([tag, id]) => [id, { hidden: /\bhidden\b/.test(tag), textContent: '', href: attributes(tag).href }]))
    runInNewContext(script, { URLSearchParams, location: { search }, document: { getElementById: id => nodes.get(id) } })
    for (const notice of ['join', 'partner', 'pt', 'auth']) assert.equal(nodes.get(notice + '-notice').hidden, notice !== kind, search)
    if (value) assert.equal(nodes.get(kind + '-code').textContent, value, search)
    const link = nodes.get('open-app')
    assert.equal(link.hidden, !kind, search)
    const fallback = nodes.get('pt-play')
    assert.equal(fallback.hidden, kind !== 'pt', search)
    if (kind) {
      const intent = link.href.split('#Intent;')
      assert.equal(intent[0], 'intent://zn3utr4l.github.io/PumpLog/' + (intentSearch ?? search), search)
      assert.match(intent[1], /^scheme=https;package=io\.github\.zn3utr4l\.pumplog;/)
      if (kind === 'pt') assert.ok(intent[1].includes('S.browser_fallback_url=' + encodeURIComponent(fallback.href) + ';'))
      else assert.equal(intent[1], 'scheme=https;package=io.github.zn3utr4l.pumplog;end')
    }
  }
})

test('L’invito PT si conta senza il suo codice', () => {
  const code = 'PT-AB23WX'
  const events = []
  runInNewContext(read('PumpLog/statistiche.js'), {
    URL, location: { href: site + '/PumpLog/?pt=' + code },
    navigator: { sendBeacon: (_url, data) => events.push(data) },
    window: {}, performance: { getEntriesByType: () => [] },
    document: {
      referrer: '', addEventListener() {}, querySelectorAll: () => [],
      querySelector: selector => selector === '#pt-notice:not([hidden])'
    }
  })
  assert.deepEqual(events.map(event => JSON.parse(event)), [
    { site: 'pumplog', event: 'visita', page: '/PumpLog/', source: 'diretto' },
    { site: 'pumplog', event: 'app-link', page: '/PumpLog/', source: 'diretto', detail: 'pt' }
  ])
})

test('La cache degli strumenti include le risorse e riapre le pagine con parametri', async () => {
  const scope = site + '/PumpLog/strumenti/'
  const handlers = new Map()
  const files = new Set()
  const cache = { addAll: urls => urls.forEach(url => files.add(url)) }
  runInNewContext(read('PumpLog/strumenti/offline-worker.js'), {
    URL, self: { registration: { scope }, addEventListener: (type, handler) => handlers.set(type, handler) },
    caches: { open: async () => cache, match: async request => files.has(request) ? request : undefined },
    fetch: async () => { throw new Error('offline') }
  })
  let pending
  handlers.get('install')({ waitUntil: promise => { pending = promise } })
  await pending
  for (const name of ['calcolo-massimale/', 'timer-recupero/']) {
    const url = new URL(name, scope).href
    let response
    handlers.get('fetch')({
      request: { url: url + '?utm_source=sito', method: 'GET', mode: 'navigate' },
      respondWith: result => { response = result }
    })
    assert.equal(await response, url)
    const html = read('PumpLog/strumenti/' + name + 'index.html')
    for (const [tag] of html.matchAll(/<(?:img|script|link)\b[^>]*>/g)) {
      const { src, srcset, href, rel } = attributes(tag)
      const assets = [src, ...(['icon', 'apple-touch-icon', 'stylesheet'].includes(rel) ? [href] : []),
        ...(srcset || '').split(',').map(part => part.trim().split(/\s+/)[0])]
      for (const asset of assets.filter(Boolean)) assert.ok(files.has(new URL(asset, url).href), asset)
    }
  }
  for (const [, asset] of read('PumpLog/style.css').matchAll(/url\("([^"]+\.woff2)"\)/g)) {
    assert.ok(files.has(new URL('../' + asset, scope).href), asset)
  }
})

test('La sitemap descrive i video come i dati strutturati della pagina', () => {
  const graph = JSON.parse(read('PumpLog/index.html').match(/id="dati-video">([\s\S]*?)<\/script>/)[1])['@graph']
  const page = graph.filter(item => item['@type'] === 'VideoObject').map(video => [
    video.contentUrl, video.name, video.description, video.uploadDate, Math.floor(Number(video.duration.match(/^PT([\d.]+)S$/)[1]))
  ])
  const home = read('PumpLog/sitemap.xml').match(/<url>([\s\S]*?)<\/url>/)[1]
  const field = (video, name) => video.match(new RegExp('<video:' + name + '>(.*?)</video:' + name + '>'))[1].replaceAll('&apos;', "'")
  const map = [...home.matchAll(/<video:video>([\s\S]*?)<\/video:video>/g)].map(([, video]) => [
    field(video, 'content_loc'), field(video, 'title'), field(video, 'description'), field(video, 'publication_date'), Number(field(video, 'duration'))
  ])
  assert.deepEqual(map.sort(), page.sort())
})

test('La cache nuova degli strumenti cancella quelle vecchie e nessun’altra', async () => {
  const worker = read('PumpLog/strumenti/offline-worker.js')
  const current = worker.match(/const cacheName = '([^']+)'/)[1]
  const handlers = new Map()
  const deleted = []
  runInNewContext(worker, {
    URL, self: {
      registration: { scope: site + '/PumpLog/strumenti/' }, clients: { claim: async () => {} },
      addEventListener: (type, handler) => handlers.set(type, handler)
    },
    caches: { keys: async () => ['pumplog-strumenti-v1', current, 'altra-app-v1'], delete: async name => deleted.push(name) }
  })
  let pending
  handlers.get('activate')({ waitUntil: promise => { pending = promise } })
  await pending
  assert.deepEqual(deleted, ['pumplog-strumenti-v1'])
})

test('Il kill-switch PWA coincide con la versione pubblicata', () => {
  const normalized = read('PumpLog/sw.js').replaceAll('\r\n', '\n')
  assert.equal(createHash('sha256').update(normalized).digest('hex'), 'a503af451a6c93382eb560d218afb9f7059a4da3c5ff513dafc9441786ef7db4')
})

function prova() {
  const context = { Intl }
  runInNewContext(read('PumpLog/prova.js'), context)
  return context.Prova
}
// I valori nati in un altro contesto si confrontano come dati.
const dati = value => JSON.parse(JSON.stringify(value))

test('I dischi della prova fanno il peso scritto e dichiarano quello che resta fuori', () => {
  const { perLato, fuori, descrivi } = prova()
  for (const [tipo, kg, dischi, resto] of [
    ['bil', 102.5, [25, 15, 1.25], 0], ['bil', 103, [25, 15, 1.25], .5], ['bil', 20, [], 0], ['bil', 21, [], 1], ['bil', 15, [], 0],
    ['bil', 22.49, [], 2.49], ['bil', 500, [...Array(9).fill(25), 15], 0], ['cor', 0, [], 0], ['cor', 10, [10], 0], ['cor', 27.6, [25, 2.5], .1]
  ]) {
    assert.deepEqual(dati(perLato(tipo, kg)), dischi, tipo + ' ' + kg)
    assert.equal(fuori(tipo, kg, perLato(tipo, kg)), resto, tipo + ' ' + kg)
  }
  assert.equal(descrivi('bil', 103, [25, 15, 1.25]), '25 + 15 + 1,25 per lato, +0,5 kg fuori dai dischi')
  assert.equal(descrivi('bil', 15, []), 'Meno della sola barra, che pesa 20 kg')
})

test('Un peso fuori dalla scala della macchina si aggiunge tra le piastre', () => {
  const { scala, descrivi } = prova()
  assert.deepEqual(dati(scala(37)).filter(p => p.k > 30 && p.k < 45), [{ k: 35 }, { k: 37, extra: true }, { k: 40 }])
  assert.ok(!scala(35).some(p => p.extra))
  assert.match(descrivi('cav', 35, []), /^7ª piastra/)
  assert.equal(descrivi('cav', 37, []), 'Peso aggiunto tra le piastre')
})

test('La prossima volta segue le regole dell’app e tace dove non ne hanno una', () => {
  const { prossima } = prova()
  for (const [tipo, serie, kg] of [
    ['bil', [[102.5, 6]], 102.5], ['bil', [[102.5, 3]], 102.5], ['bil', [[102.5, 7]], 105], ['bil', [[102.5, 6], [102.5, 7]], 105],
    ['bil', [[110, 7]], 110], ['bil', [[90, 9]], 90], ['bil', [[90, 9], [102.5, 5]], 105],
    ['man', [[20, 11]], 22.5], ['cav', [[35, 13]], 40], ['cav', [[37, 13]], 37],
    ['cor', [[10, 8]], 10], ['cor', [[10, 9]], 12.5], ['cor', [[15, 9]], null], ['cor', [[0, 20]], null], ['bil', [[0, 6]], null]
  ]) assert.equal(prossima(tipo, serie.map(([kg, rip]) => ({ kg, rip })))?.kg ?? null, kg, tipo + ' ' + JSON.stringify(serie))
})

test('Dopo un peso diverso dalla scheda la prova dice quando si sale', () => {
  const { prossima } = prova()
  assert.match(prossima('bil', [{ kg: 30, rip: 8 }]).perche, /superi ancora 6 ripetizioni, l’app propone 32,5 kg/)
  assert.match(prossima('bil', [{ kg: 30, rip: 5 }]).perche, /superi 6 ripetizioni, l’app propone 32,5 kg/)
  assert.match(prossima('bil', [{ kg: 102.5, rip: 8 }]).perche, /il peso sale a 105 kg/)
})

test('I record contano tutte le serie precedenti e la stima si ferma a 12 ripetizioni', () => {
  const { record } = prova()
  assert.deepEqual(dati(record('bil', 102.5, 6)), ['peso massimo', 'massimale stimato'])
  assert.deepEqual(dati(record('bil', 102.5, 1)), ['peso massimo'])
  assert.deepEqual(dati(record('bil', 100, 7)), ['massimale stimato'])
  assert.deepEqual(dati(record('bil', 100, 6)), [])
  assert.deepEqual(dati(record('bil', 100, 20)), [])
  assert.deepEqual(dati(record('bil', 102.5, 6, [{ kg: 102.5, rip: 6 }])), [])
})

test('La chiusura confronta la serie registrata con la prima della volta scorsa', () => {
  const { confronto, ESERCIZI, serie } = prova()
  for (const [tipo, e] of Object.entries(ESERCIZI)) {
    const [kg, rip] = e.scorsa[0]
    const predefinita = confronto(tipo, [])
    assert.equal(predefinita.prima, serie(tipo, kg, rip))
    assert.equal(predefinita.ora, serie(tipo, e.kg, e.rip))
    for (const [peso, n, migliora] of [[kg, rip, false], [kg, rip + 1, true], [kg - 1, rip + 2, false], [kg + 1, rip - 1, true], [0, rip, false]]) {
      const esito = confronto(tipo, [{ kg: peso, rip: n }])
      assert.equal(esito.ora, serie(tipo, peso, n))
      assert.equal(esito.migliora, migliora)
    }
  }
  const fatta = confronto('bil', [{ kg: 90, rip: 6 }, { kg: 102.5, rip: 8 }, { kg: 95, rip: 4 }])
  assert.equal(fatta.ora, '102,5 × 8')
  const { prima, ora } = confronto('bil', [])
  assert.ok(landing.includes(`${ESERCIZI.bil.nome} <span>${prima} → <b>${ora}</b></span>`))
})

test('Senza JavaScript la landing mostra la serie disegnata, i muscoli e i dieci allenamenti', () => {
  const { ESERCIZI, disegna, perLato, descrivi, prossima, serie, rastrelliera } = prova()
  const { kg, rip } = ESERCIZI.bil
  const dischi = perLato('bil', kg)
  assert.ok(landing.includes(`<div class="palco" id="palco">${disegna('bil', kg, dischi)}</div>`))
  assert.ok(landing.includes(`id="rastrelliera">${rastrelliera('bil', kg)}</div>`))
  assert.ok(landing.includes(`id="carico-testo">${descrivi('bil', kg, dischi)}</p>`))
  assert.ok(landing.includes(`<span class="senza-js">${prossima('bil', [{ kg, rip }]).perche}</span>`))
  ESERCIZI.bil.scorsa.forEach((scorsa, i) => assert.match(landing, new RegExp(`id="serie-${i + 1}"[^>]*><th scope="row">${i + 1}</th><td>${serie('bil', ...scorsa)}</td>`)))
  assert.equal(landing.match(/class="m m-chest primario"/g).length, landing.match(/\bm-chest\b/g).length)
  assert.equal(landing.match(/<table id="curva-dati">[\s\S]*?<\/table>/)[0].match(/<tr>/g).length, 11)
  const comandi = [...landing.match(/id="prova"[\s\S]*?<\/section>/)[0].matchAll(/<(?:button|input|fieldset)\b[^>]*>/g)].map(([tag]) => tag)
  for (const tag of comandi.filter(tag => !/type="radio"/.test(tag))) assert.match(tag, /class="[^"]*\bsolo-js\b|\sdisabled>|\sdisabled\s/, tag)
  assert.match(read('PumpLog/style.css'), /:root:not\(\.js\) \.solo-js, \.js \.senza-js \{ display: none !important; \}/)
})

test('Senza JavaScript la prima scena è disegnata e tutte le righe si leggono', () => {
  const context = { Prova: prova() }
  runInNewContext(read('PumpLog/oltre.js'), context)
  const righe = [...landing.matchAll(/<details name="oltre"( open)?><summary><h3>([^<]+)<\/h3><p>([^<]+)<\/p><\/summary><div class="scena" data-scena="(\w+)" role="img" aria-label="([^"]+)">(.*?)<\/div><\/details>/g)]
  assert.deepEqual(righe.map(([,,,, nome]) => nome), Object.keys(context.Oltre.SCENE))
  righe.forEach(([, aperta, , , nome, descrizione, disegno], i) => {
    assert.equal(Boolean(aperta), i === 0, nome)
    assert.equal(descrizione, context.Oltre.SCENE[nome][0])
    assert.equal(disegno, i ? '' : context.Oltre.disegna(nome))
  })
})

test('Il massimale carica la barra della percentuale, in chili e in libbre', () => {
  const { barra } = prova()
  assert.equal(barra(55, 'kg').testo, '15 + 2,5 per lato')
  assert.equal(barra(205, 'lb').testo, '45 + 35 per lato')
  assert.equal(barra(45, 'lb').testo, 'Solo la barra, 45 lb')
  assert.equal(barra(15, 'kg').testo, 'Meno della sola barra, che pesa 20 kg')
  const html = read('PumpLog/strumenti/calcolo-massimale/index.html')
  assert.ok(html.includes(`aria-hidden="true">${barra(55, 'kg').disegno}</div>`))
})

test('La landing dichiara l’app Android gratuita', () => {
  const app = JSON.parse(landing.match(/<script type="application\/ld\+json" id="dati-app">([\s\S]*?)<\/script>/)[1])
  assert.equal(app['@type'], 'MobileApplication')
  assert.equal(app.operatingSystem, 'Android')
  assert.ok(app.applicationCategory)
  assert.equal(app.offers.price, '0')
})

test('Ogni campo dei due strumenti descrive i propri limiti sotto il valore', () => {
  for (const [pagina, limiti] of [
    ['calcolo-massimale', { peso: ['0,01', '1000', 'kg'], ripetizioni: ['1', '10'] }],
    ['timer-recupero', { durata: ['1', '3.600'] }]
  ]) {
    const html = read('PumpLog/strumenti/' + pagina + '/index.html')
    for (const [id, valori] of Object.entries(limiti)) {
      const campo = [...html.matchAll(/<input\b[^>]*>/g)].find(([tag]) => attributes(tag).id === id)[0]
      const aiuto = attributes(campo)['aria-describedby']
      assert.ok(aiuto, id)
      const testo = html.split(campo)[1].match(new RegExp('^\\s*<small id="' + aiuto + '">([\\s\\S]*?)</small>'))?.[1]
      const parole = testo?.replace(/<[^>]+>/g, ' ').match(/\d+(?:[.,]\d+)?|[a-z]+/gi)
      for (const valore of valori) assert.ok(parole?.includes(valore), id + ' ' + valore)
    }
  }
})

test('La tabella dei carichi arrotonda come l’app, in chili e in libbre', () => {
  const html = read('PumpLog/strumenti/calcolo-massimale/index.html')
  const context = {}
  runInNewContext(html.match(/<script id="conti">([\s\S]*?)<\/script>/)[1], context)
  const pesi = (massimale, unita) => dati(context.tabellaCarichi(massimale, unita)).map(riga => riga.peso)
  assert.deepEqual(pesi(70, 'kg'), [67.5, 62.5, 60, 55, 52.5, 50, 45, 42.5])
  assert.deepEqual(pesi(225, 'lb'), [215, 205, 190, 180, 170, 160, 145, 135])
  assert.deepEqual(pesi(5, 'kg'), [5, 2.5])
  assert.deepEqual(pesi(0, 'kg'), [])
  assert.deepEqual([...html.matchAll(/<td>([\d,]+) kg<\/td>/g)].map(([, peso]) => Number(peso.replace(',', '.'))), pesi(70, 'kg'))
})
