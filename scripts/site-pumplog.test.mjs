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
    for (const [html, lang, other, prefix, date] of [
      [it, 'it', 'en', 'en/', '22 dicembre 2026'],
      [en, 'en', 'it', '../', '22 December 2026']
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

test('Il codice PT non compare negli eventi delle statistiche', () => {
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
    { site: 'pumplog', event: 'visita', page: '/PumpLog/', source: 'diretto' }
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
  for (const [, asset] of read('PumpLog/style.css').matchAll(/url\("([^"]+(?:\.woff2|disco-1rm\.svg|cronometro-recupero\.svg))"\)/g)) {
    assert.ok(files.has(new URL('../' + asset, scope).href), asset)
  }
})

test('Il kill-switch PWA coincide con la versione pubblicata', () => {
  const normalized = read('PumpLog/sw.js').replaceAll('\r\n', '\n')
  assert.equal(createHash('sha256').update(normalized).digest('hex'), 'a503af451a6c93382eb560d218afb9f7059a4da3c5ff513dafc9441786ef7db4')
})

test('Il bilanciere segue la lettura anche senza la timeline CSS', () => {
  const script = read('PumpLog/lettura.js')
  const listeners = new Map()
  const frames = []
  const values = []
  const root = {
    scrollHeight: 1400,
    clientHeight: 400,
    style: { setProperty: (name, value) => values.push([name, value]) }
  }
  const window = {
    scrollY: 0,
    addEventListener: (name, handler, options) => listeners.set(name, { handler, options })
  }
  const context = {
    window,
    document: { documentElement: root, body: {} },
    CSS: { supports: () => true },
    ResizeObserver: class { observe() {} },
    requestAnimationFrame: callback => frames.push(callback)
  }
  runInNewContext(script, context)
  assert.equal(listeners.size, 0)
  assert.equal(frames.length, 0)

  context.CSS.supports = () => false
  runInNewContext(script, context)
  const scroll = listeners.get('scroll')
  assert.equal(scroll.options.passive, true)
  frames.shift()()
  window.scrollY = 250
  scroll.handler()
  scroll.handler()
  assert.equal(frames.length, 1)
  frames.shift()()
  window.scrollY = 1010
  scroll.handler()
  frames.shift()()
  root.scrollHeight = root.clientHeight
  listeners.get('resize').handler()
  frames.shift()()
  assert.deepEqual(values, [
    ['--lettura', '0%'], ['--lettura', '25%'], ['--lettura', '100%'], ['--lettura', '0%']
  ])
})
