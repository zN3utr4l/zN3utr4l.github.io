import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))
const base = new URL('https://zn3utr4l.github.io/')
const files = (await readdir(join(root, 'Carburo'), { recursive: true }))
  .filter(name => name.endsWith('.html')).sort()

test('la guida ai consumi riusa il convertitore con i dati dell’esempio', async () => {
  const html = await readFile(join(root, 'Carburo/guide/consumo-auto/index.html'), 'utf8')
  assert.match(html, /<script defer src="\/Carburo\/strumenti\/calcoli\.js"><\/script>/)
  assert.match(html, /<form id="calcolatore" aria-labelledby="titolo-calcolo">/)
  assert.match(html, /<input name="litri" inputmode="decimal" value="42"/)
  assert.match(html, /<input name="distanza" inputmode="decimal" value="630"/)
  assert.match(html, /<output id="km-l"[^>]*><\/output>/)
  assert.match(html, /<output id="risultato"[^>]*><\/output>/)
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

test('la mappa prezzi è raggiungibile e offre entrambe le immagini originali anche senza JavaScript', async () => {
  const html = await readFile(join(root, 'Carburo/index.html'), 'utf8')
  assert.match(html, /<nav aria-label="Principale">[^\n]*href="#mappa-prezzi"/)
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
  assert.match(html, /<dialog\b[^>]*aria-labelledby="[^\"]+"/)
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
    for (const [, proprieta] of passi.matchAll(/[{;]\s*([\w-]+):/g)) assert.equal(proprieta, 'transform', nome)
  }
  // Fuori dal consenso al movimento non parte niente: la scena resta ferma.
  const [prima, dopo] = css.split('@media (prefers-reduced-motion: no-preference) {')
  assert.doesNotMatch(prima, /animation(?:-name)?:\s*(?:guida|partenza|arrivo|sorge|tramonta)/)
  assert.match(dopo, /animation: guida/)
  const greeting = html.match(/<button id="saluta"[\s\S]*?<\/button>/)?.[0]
  assert.ok(greeting)
  assert.doesNotMatch(greeting, /\sautoplay\b/)
})

test('senza linea temporale di scorrimento lo script sposta l’auto avanti e indietro', async () => {
  const script = await readFile(join(root, 'Carburo/assets/pagina.js'), 'utf8')
  const stile = () => ({ valori: {}, setProperty(nome, valore) { this.valori[nome] = valore } })
  const pagina = { scrollHeight: 5000, clientHeight: 1000, scrollTop: 0 }
  const tratto = { style: stile(), offsetHeight: 200, getBoundingClientRect: () => ({ top: 2000 - pagina.scrollTop }) }
  const partenza = { style: stile() }, arriva = { style: stile() }
  const body = { style: stile(), classList: { add() {} } }
  const ascolti = {}
  runInNewContext(script, {
    CSS: { supports: () => false }, matchMedia: () => ({ matches: false }), innerHeight: 1000, window: {},
    getComputedStyle: () => ({ getPropertyValue: () => '.2' }), requestAnimationFrame: fn => { fn() },
    addEventListener: (tipo, fn) => { ascolti[tipo] = fn },
    document: {
      body, scrollingElement: pagina, getElementById: () => null, querySelectorAll: () => [tratto],
      querySelector: selettore => ({ '.partenza': partenza, '.arriva': arriva })[selettore] ?? null,
    },
  })
  const passo = scrollTop => { pagina.scrollTop = scrollTop; ascolti.scroll(); return [partenza, tratto, arriva].map(({ style }) => style.valori['--strada']) }
  assert.deepEqual(passo(0), [0, 0, 0])
  const mezzo = passo(1600)
  assert.ok(Math.abs(mezzo[1] - .5) < .001)
  assert.deepEqual(passo(4000), [1, 1, 1])
  assert.deepEqual(passo(1600), mezzo)
})

test('le pagine statiche caricano statistiche locali e le due informative le descrivono', async () => {
  for (const name of files) {
    const page = await readFile(join(root, 'Carburo', name), 'utf8')
    const scripts = [...page.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)].map(([, src]) => src)
    // Le pagine dei prezzi sono un'istantanea: il test del generatore copre la prossima pubblicazione.
    if (!name.startsWith('prezzi' + sep)) {
      assert.equal(scripts.filter(src => src === '/PumpLog/statistiche.js').length, 1, name)
    }
    for (const src of scripts) assert.equal(new URL(src, base).origin, base.origin, name)
  }
  for (const [file, title] of [['privacy.html', 'Statistiche del sito'], ['privacy-en.html', 'Website statistics']]) {
    const policy = await readFile(join(root, 'Carburo', file), 'utf8')
    assert.match(policy, new RegExp(title + '[\\s\\S]*Cloudflare Workers Analytics Engine'))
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
  for (const [search, valid] of [['', false], ['?friend=invalid', false], ['?friend=0123456789ABCDEF', true]]) {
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
