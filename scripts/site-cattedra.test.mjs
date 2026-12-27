import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const root = new URL('../', import.meta.url)
const origin = 'https://zn3utr4l.github.io'
const app = 'https://cattedra.pages.dev'
const media = new Set(['testata', 'hero', 'strumenti', 'invito', 'testo',
  'provincia', 'anteprima', 'video', 'guide', 'faq', 'chiusura'])
const read = path => readFileSync(new URL(path, root), 'utf8')
const files = () => readdirSync(new URL('Cattedra/', root), { recursive: true })
  .filter(path => path.endsWith('.html')).map(path => 'Cattedra/' + path.replaceAll('\\', '/'))
const route = path => '/' + path.replace(/index\.html$/, '')
const routes = new Map([
  ['cattedra', '/'], ['privacy', '/privacy'], ['punteggio-gps', '/punteggio'],
  ['interpelli-scuola', '/interpelli'], ['cedolino-noipa', '/strumenti/cedolino'],
  ['carta-docente', '/strumenti/carta-docente'], ['punteggio-mobilita', '/strumenti/mobilita'],
  ['convocazione-concorso', '/concorsi'],
])
function attrs(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)]
    .map(([, key, value]) => [key, value.replaceAll('&amp;', '&')]))
}

test('ogni pagina ha titolo, descrizione, anteprima locale e dati strutturati coerenti', () => {
  const titles = new Set()
  for (const file of files()) {
    const html = read(file)
    const url = origin + route(file)
    const tags = [...html.matchAll(/<(?:meta|link)\b[^>]*>/g)].map(([tag]) => attrs(tag))
    const meta = key => tags.find(tag => tag.name === key || tag.property === key)?.content
    const title = html.match(/<title>(.+?)<\/title>/)?.[1]
    assert.ok(title && title.length <= 60 && !titles.has(title), file)
    titles.add(title)
    assert.match(html, /<html lang="it">/)
    assert.equal((html.match(/<h1\b/g) || []).length, 1)
    assert.equal(tags.find(tag => tag.rel === 'canonical')?.href, url)
    assert.equal(meta('og:url'), url)
    assert.equal(meta('og:title'), title)
    assert.ok(meta('description')?.length <= 155 && meta('description').length > 0)
    assert.equal(meta('og:description'), meta('description'))
    assert.ok(meta('og:type') && meta('og:image:alt'))
    const image = new URL(meta('og:image'))
    assert.equal(image.origin, origin)
    assert.ok(statSync(new URL(image.pathname.slice(1), root)).isFile())
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
    assert.ok(graph.some(item => item['@type'] === 'WebApplication' || item['@type'] === 'Organization'))
    const crumbs = graph.find(item => item['@type'] === 'BreadcrumbList')
    assert.equal(crumbs.itemListElement.at(-1).item, url)
    if (file.includes('/guide/')) {
      assert.match(html, /Aggiornato al <time datetime="\d{4}-\d{2}-\d{2}">/)
      const citations = graph.find(item => item['@type'] === 'Article').citation
      assert.ok(citations.some(value => {
        const host = new URL(value).hostname
        return ['www.mim.gov.it', 'noipa.mef.gov.it', 'www.cartadeldocente.istruzione.it'].includes(host) &&
          html.includes('href="' + value.replaceAll('&', '&amp;') + '"')
      }), file + ' fonte nazionale')
    }
  }
})

test('risorse locali, frammenti e destinazioni UTM portano allo strumento della guida', () => {
  for (const file of files()) {
    const page = origin + route(file)
    const slug = route(file).split('/').filter(Boolean).at(-1).toLowerCase().replace(/\.html$/, '')
    const targets = []
    let stats = 0
    for (const [tag, kind] of read(file).matchAll(/<(a|img|link|script|source|iframe)\b[^>]*>/g)) {
      const { href, src, srcset, rel } = attrs(tag)
      for (const value of [href, src, ...(srcset || '').split(',').map(s => s.trim().split(/\s+/)[0])].filter(Boolean)) {
        const url = new URL(value, page)
        if (kind !== 'a') assert.equal(url.origin, origin, file + ' ' + value)
        if (url.origin === app) {
          assert.deepEqual(url.searchParams.getAll('utm_source'), ['sito'])
          const positions = url.searchParams.getAll('utm_medium')
          assert.equal(positions.length, 1, file + ' ' + value)
          assert.ok(media.has(positions[0]), file + ' ' + value)
          assert.deepEqual(url.searchParams.getAll('utm_campaign'), [slug], file + ' ' + value)
          targets.push(url.pathname)
        }
        if (url.origin !== origin) continue
        let target = url.pathname.slice(1)
        if (!target || target.endsWith('/')) target += 'index.html'
        assert.ok(statSync(new URL(target, root)).isFile(), value)
        if (url.hash) assert.ok(read(target).includes('id="' + url.hash.slice(1) + '"'), value)
        if (kind === 'script' && url.pathname === '/PumpLog/statistiche.js') stats++
        if (rel === 'icon') assert.ok(url.pathname.startsWith('/Cattedra/assets/'))
      }
    }
    assert.equal(stats, 1, file)
    assert.ok(targets.includes(routes.get(slug)), file)
  }
  assert.doesNotMatch(read('Cattedra/style.css'), /@import|url\(\s*["']?(?:https?:)?\/\//i)
})

test('sitemap, indice e guide sono raggiungibili dal sito principale', () => {
  const paths = files().map(route)
  const sitemap = [...read('Cattedra/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url)
  assert.deepEqual(sitemap.sort(), paths.map(path => origin + path).sort())
  const guides = paths.filter(path => path.includes('/guide/'))
  assert.ok(guides.length >= 6)
  for (const guide of guides) assert.ok(read('Cattedra/index.html').includes('href="' + guide + '"'), guide)
  assert.match(read('robots.txt'), /Sitemap: https:\/\/zn3utr4l\.github\.io\/Cattedra\/sitemap\.xml/)
  assert.match(read('index.html'), /href="\/?Cattedra\/"/)
})

test('il gesso avanza con lo scorrimento e si riallinea se cambia l’altezza', () => {
  for (const file of files().filter(file => !file.endsWith('/privacy.html'))) {
    const html = read(file)
    assert.match(html, /class="chalk-progress" aria-hidden="true"/, file)
    assert.match(html, /<script defer src="\/Cattedra\/assets\/gesso\.js"><\/script>/, file)
  }
  const callbacks = new Map()
  const frames = []
  const updates = []
  const track = { style: { setProperty: (_, value) => updates.push(Number(value)) } }
  const scroller = { scrollHeight: 1400, clientHeight: 400, scrollTop: 250 }
  const script = read('Cattedra/assets/gesso.js')
  const window = {
    addEventListener: (type, cb) => callbacks.set(type, cb),
    requestAnimationFrame: cb => frames.push(cb),
  }
  const context = {
    document: { querySelector: () => track, scrollingElement: scroller, body: {} },
    window,
    ResizeObserver: class { constructor(cb) { callbacks.set('resize', cb) } observe() {} },
  }
  runInNewContext(script, { ...context, CSS: { supports: () => true } })
  assert.equal(callbacks.size, 0)
  runInNewContext(script, { ...context, CSS: { supports: () => false } })
  frames.shift()()
  assert.deepEqual(updates, [.25])
  scroller.scrollTop = 500
  for (let i = 0; i < 3; i++) callbacks.get('scroll')()
  assert.equal(frames.length, 1)
  frames.shift()()
  scroller.scrollTop = 100
  callbacks.get('scroll')()
  frames.shift()()
  scroller.scrollHeight = 600
  callbacks.get('resize')()
  frames.shift()()
  scroller.scrollHeight = scroller.clientHeight
  callbacks.get('resize')()
  frames.shift()()
  assert.deepEqual(updates, [.25, .5, .1, .5, 0])
})

test('il saluto è volontario e il rimando finale torna alla testata', () => {
  const html = read('Cattedra/index.html')
  assert.match(html, /<header class="mast" id="inizio"/)
  assert.match(html, /<a class="back-top" href="#inizio">Torna in alto/)
  assert.match(html, /<button id="saluta"[^>]*\bdisabled\b/)
  assert.match(html, /<button type="button" data-screen="oggi" aria-pressed="false" disabled>/)
  assert.doesNotMatch(html, /<video\b[^>]*\bautoplay\b/)
})

test('interpelli e GPS aprono con l’esempio, la fonte ufficiale e lo strumento tracciato', () => {
  for (const [slug, source] of [
    ['interpelli-scuola', 'https://www.mim.gov.it/documents/20182/10323380/'],
    ['punteggio-gps', 'https://www.istruzioneliguria.gov.it/pagine/gps-2026-2027'],
  ]) {
    const html = read(`Cattedra/guide/${slug}/index.html`)
    const example = html.match(/<section class="tool guide-example"[^>]*>[\s\S]*?<\/section>/)
    assert.ok(example && example.index < html.indexOf('<div class="wrap reading">'), slug)
    const links = [...example[0].matchAll(/<a\b[^>]*>/g)].map(([tag]) => new URL(attrs(tag).href))
    assert.ok(links.some(link => link.href.startsWith(source)), slug)
    const tool = links.find(link => link.origin === app)
    assert.equal(tool?.pathname, routes.get(slug), slug)
    assert.deepEqual(Object.fromEntries(tool.searchParams), {
      utm_source: 'sito', utm_medium: 'invito', utm_campaign: slug,
    })
  }
})

test('la landing mostra la schermata e collega gli strumenti alle rispettive viste', () => {
  const html = read('Cattedra/index.html')
  const shot = [...html.matchAll(/<img\b[^>]*>/g)].map(([tag]) => attrs(tag))
    .find(img => img.id === 'schermata')
  assert.ok(shot && Number(shot.height) > Number(shot.width) && shot.alt.trim(), 'schermata con descrizione e dimensioni')
  assert.equal(shot.src, '/Cattedra/assets/app/interpelli.webp')
  assert.match(html, /data-screen="interpelli" aria-pressed="true"/)
  const screens = [...html.matchAll(/data-screen="([^"]+)"/g)].map(([, screen]) => screen)
  assert.deepEqual(screens, ['oggi', 'interpelli', 'graduatorie', 'punteggio', 'scadenze'])
  assert.equal((html.match(/id="schermata"/g) ?? []).length, 1)
  for (const screen of screens) {
    const webp = readFileSync(new URL('Cattedra/assets/app/' + screen + '.webp', root))
    assert.equal(webp.toString('ascii', 8, 12), 'WEBP', screen)
  }
  const section = html.match(/<section\b[^>]*\bid="strumenti"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  assert.ok(section)
  const paths = [...section.matchAll(/<ul\b[\s\S]*?<\/ul>/g)].flatMap(([list]) => [...list.matchAll(/<a\b[^>]*>/g)]).map(([tag]) => {
    const url = new URL(attrs(tag).href)
    assert.equal(url.origin, app)
    assert.equal(url.searchParams.get('utm_medium'), 'strumenti')
    return url.pathname
  })
  assert.deepEqual(paths.sort(), ['/', '/graduatoria/soglie', '/punteggio', '/simulatore', '/interpelli', '/concorsi', '/scadenze',
    '/strumenti/stipendio', '/strumenti/cedolino', '/strumenti/carta-docente'].sort())
})

test('le funzioni si raccontano una volta, e gli avvisi si attivano dal loro riquadro', () => {
  const html = read('Cattedra/index.html')
  for (const gone of ['Gli avvisi e le fonti', 'Guarda dentro', 'anteprima-video']) assert.ok(!html.includes(gone), gone)
  const link = [...html.matchAll(/(<a\b[^>]*>)Attiva gli avvisi nell’app<\/a>/g)].map(([, tag]) => attrs(tag).href)
  assert.deepEqual(link, [app + '/profilo/dati?utm_source=sito&utm_medium=anteprima&utm_campaign=cattedra#notifiche'])
})

test('la prima schermata è completa prima della scelta e senza JavaScript', () => {
  const html = read('Cattedra/index.html')
  const hero = html.match(/<section class="hero" id="interpelli"[^>]*>([\s\S]*?)<\/section>/)[1]
  const picker = hero.match(/<select id="provincia"[^>]*>([\s\S]*?)<\/select>/)[1]
  const provinces = [...picker.matchAll(/<option value="([A-Z]{2})">/g)].map(([, code]) => code)
  assert.equal(provinces.length, 110, 'le province dell’app, Sardegna compresa')
  assert.equal(new Set(provinces).size, provinces.length)
  assert.match(hero, /<label class="[^"]*" for="provincia">[^<]+<\/label>/)
  assert.match(hero, /<h1[^>]*>[\s\S]*Insegno[\s\S]*e cerco supplenze[\s\S]*<span class="senza-js[^"]*">Cerco supplenze nella mia provincia</)
  assert.match(hero, /<label class="[^"]*" for="materia">[^<]+<\/label>/)
  const materie = hero.match(/<select id="materia"[^>]*>([\s\S]*?)<\/select>/)[1]
  const gruppi = [...read('Cattedra/assets/lavagna.js').match(/MATERIE = \{([\s\S]*?)\n  \}/)[1].matchAll(/^    (\w+): /gm)]
    .map(([, group]) => group)
  assert.deepEqual([...materie.matchAll(/<option value="([^"]*)">/g)].map(([, value]) => value), ['', ...gruppi])
  assert.match(hero, /<p class="lead">[^<]+<\/p>/)

  const links = [...hero.matchAll(/(<a\b[^>]*>)([^<]+)<\/a>/g)].map(([, tag, text]) => [text, attrs(tag).href])
  assert.deepEqual(links, [
    ['Guarda tutti gli interpelli aperti', app + '/interpelli?utm_source=sito&utm_medium=provincia&utm_campaign=cattedra'],
  ])
  assert.ok(html.includes('href="' + app + '/?utm_source=sito&amp;utm_medium=hero&amp;utm_campaign=cattedra"'))
  assert.doesNotMatch(hero, /Gratis, senza account/)
  assert.match(html, /<script defer src="\/Cattedra\/assets\/lavagna\.js"><\/script>/)
})

test('ogni segno usato nelle pagine e sulla lavagna esiste tra quelli dell’app', () => {
  const signs = new Set([...read('Cattedra/assets/segni.svg').matchAll(/<symbol id="([^"]+)"/g)].map(([, id]) => id))
  const used = files().flatMap(file => [...read(file).matchAll(/segni\.svg#([\w-]+)"/g)].map(([, id]) => id))
  const subjects = [...read('Cattedra/assets/lavagna.js').match(/MATERIE = \{([\s\S]*?)\n  \}/)[1].matchAll(/^    (\w+): /gm)]
    .map(([, group]) => 'subject-' + group)
  assert.equal(subjects.length, 16)
  for (const id of [...used, ...subjects]) assert.ok(signs.has(id), id)
})

test('le guide aprono con titolo e risposta sulla lavagna, indice e fonti a righe', () => {
  for (const file of files().filter(file => file.includes('/guide/'))) {
    const html = read(file)
    const board = html.match(/<div class="article-head">([\s\S]*?)<\/div><\/div>/)[1]
    assert.match(board, /<h1>[\s\S]*<\/h1>\s*<p class="lead">[^<]+\.<\/p>/, file)
    const sources = html.match(/<section class="sources"[^>]*>([\s\S]*?)<\/section>/)[1]
    assert.equal((sources.match(/<li><svg\b/g) ?? []).length, (sources.match(/<li>/g) ?? []).length, file)
    assert.match(sources, /<ul class="register">/, file)
  }
})

test('la privacy dichiara l’elenco chiesto all’apertura della pagina', () => {
  const html = read('Cattedra/privacy.html')
  assert.match(html, /Quando apri la pagina iniziale, il browser chiede a cattedra\.pages\.dev l’elenco pubblico degli avvisi[^<]+indirizzo IP[^<]+non la provincia che hai scelto/)
  assert.match(html, /Quando scegli una provincia o una materia chiede anche l’elenco pubblico degli avvisi per materia/)
  assert.match(html, /ricorda la provincia che hai scelto[^<]+sul tuo dispositivo/)
})

test('la sezione di Fibbia dice chi è, sta in fondo e accompagna il solo video lungo con sitemap e sottotitoli', () => {
  const html = read('Cattedra/index.html')
  const sitemap = read('Cattedra/sitemap.xml')
  const sezione = html.match(/<section class="banda" aria-labelledby="titolo-video">([\s\S]*?)<\/section>/)
  assert.ok(sezione.index > html.indexOf('id="faq"') && sezione.index < html.indexOf('<section class="closing"'))
  assert.match(sezione[1], /^\s*<div class="wrap video-section">\s*<div class="video-copy">\s*<p class="chi-e">Fibbia, lo zaino di Cattedra<\/p>/)
  assert.match(sezione[1], /<\/video>\s*<p class="esempio">Nomi e punteggi sono di esempio\.<\/p>/)
  const videos = JSON.parse(html.match(/id="dati-video">([\s\S]*?)<\/script>/)[1])['@graph']
  assert.equal(videos.length, 1)
  assert.equal((sitemap.match(/<video:video>/g) ?? []).length, 1)
  const visible = [...html.matchAll(/<video\b[^>]*poster="([^"]+)"[^>]*>\s*<source src="([^"]+)"/g)]
  assert.equal(visible.length, 1)
  const [[, poster, source]] = visible
  assert.equal(videos[0]['@type'], 'VideoObject')
  assert.equal(videos[0].contentUrl, origin + source)
  assert.equal(videos[0].thumbnailUrl, origin + poster)
  assert.ok(statSync(new URL(source.slice(1), root)).size > 0)
  assert.ok(statSync(new URL(poster.slice(1), root)).size > 0)
  assert.ok(sitemap.includes('<video:content_loc>' + videos[0].contentUrl + '</video:content_loc>'))
  assert.ok(sitemap.includes('<video:thumbnail_loc>' + videos[0].thumbnailUrl + '</video:thumbnail_loc>'))
  const captions = '/Cattedra/media/captions/launch-cattedra-vertical.it.vtt'
  assert.ok(html.includes('<track src="' + captions + '" kind="captions" srclang="it"'))
  assert.match(read(captions.slice(1)), /^WEBVTT/)
  assert.match(html, /aria-label="Saluta Fibbia, lo zaino di Cattedra"/)
  assert.match(html, /\/Cattedra\/assets\/fibbia-live\.js/)
  assert.match(html, /\/Cattedra\/assets\/fibbia\.svg/)
  for (const file of ['saluto.webm', 'fibbia-live.js', 'fibbia-440.webp']) {
    assert.ok(statSync(new URL('Cattedra/assets/' + file, root)).size > 0)
  }
})

test('le domande e le risposte visibili coincidono con FAQPage', () => {
  const html = read('Cattedra/index.html')
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
  const faq = graph.find(item => item['@type'] === 'FAQPage')
  const visible = [...html.matchAll(/<details>\s*<summary>([^<]+)<\/summary>\s*<p>([^<]+)<\/p>\s*<\/details>/g)]
    .map(([, name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } }))
  assert.ok(visible.length >= 5 && visible.length <= 6)
  assert.equal(new Set(visible.map(item => item.name)).size, visible.length)
  assert.deepEqual(faq.mainEntity, visible)
})

test('una visita e i clic primario e centrale alla PWA conservano pagina e posizione', () => {
  const beacons = []
  const handlers = {}
  const href = app + '/punteggio?utm_source=sito&utm_medium=invito&utm_campaign=punteggio-gps'
  const link = Object.assign(new URL(href), { closest: () => null, matches: () => false })
  const page = '/Cattedra/guide/punteggio-gps/'
  runInNewContext(read('PumpLog/statistiche.js'), {
    URL, location: { href: origin + page }, window: {}, performance: { getEntriesByType: () => [] },
    document: { referrer: '', addEventListener: (type, cb) => { handlers[type] = cb },
      querySelectorAll: () => [], querySelector: () => null },
    navigator: { sendBeacon: (_, body) => beacons.push(JSON.parse(body)) },
  })
  const target = { closest: () => link }
  handlers.click({ target })
  handlers.auxclick({ target, button: 1 })
  link.href = 'https://www.mim.gov.it/'
  handlers.click({ target })
  assert.deepEqual(beacons.map(b => [b.site, b.page, b.event, b.detail]), [
    ['cattedra', page, 'visita', undefined], ['cattedra', page, 'clic-app', 'invito'],
    ['cattedra', page, 'clic-app', 'invito'],
  ])
})

test('in alto si legge che non è del Ministero, da dove vengono gli avvisi, come segnalare e chi c’è dietro', () => {
  const html = read('Cattedra/index.html')
  const fiducia = html.match(/<section class="fiducia[^"]*"[^>]*>([\s\S]*?)<\/section>/)
  assert.ok(fiducia && fiducia.index < html.indexOf('<section id="punteggio"'))
  assert.match(fiducia[1], /Non è del Ministero/)
  assert.match(fiducia[1], /albi online delle scuole[\s\S]*uffici scolastici[\s\S]*quante scuole mancano/)
  assert.match(fiducia[1], /<a [^>]*href="mailto:cattedra\.app@gmail\.com[^"]*"[^>]*>Segnala un errore<\/a>[\s\S]*cattedra\.app@gmail\.com/)
  assert.match(fiducia[1], /Giuseppe Chirico[\s\S]*href="https:\/\/cattedra\.pages\.dev\/chi-siamo\?/)
  for (const file of files()) {
    for (const [, address] of read(file).matchAll(/mailto:([^"?]+)/g)) assert.equal(address, 'cattedra.app@gmail.com', file)
    assert.doesNotMatch(read(file), /giuseppe\.chirico\.gc1/, file)
  }
})

test('le guide dicono subito se le prove si sono tenute, se la Carta spetta ai supplenti e come va il sostegno', () => {
  const guida = slug => read(`Cattedra/guide/${slug}/index.html`)
  // La risposta è il primo paragrafo dell'articolo, prima di ogni sezione.
  const primo = html => html.match(/<article[^>]*>\s*<p class="lead">([\s\S]*?)<\/p>/)[1]
  assert.match(primo(guida('convocazione-concorso')), /prove scritte[\s\S]*9 ottobre 2025[\s\S]*non ha potuto verificare/)
  assert.match(primo(guida('carta-docente')), /supplenti[\s\S]*31 agosto[\s\S]*30 giugno/)
  assert.match(guida('interpelli-scuola'), /<h2[^>]*>[^<]*sostegno[^<]*<\/h2>/i)
  const esempio = guida('interpelli-scuola').match(/<section class="tool guide-example"[\s\S]*?<\/section>/)[0]
  assert.match(esempio, /Varese|Milano|Torino|Roma|Napoli|Palermo|Bari/)
})

test('la privacy ha la testata della pagina principale e dice come chiedere la cancellazione', () => {
  const nav = file => [...read(file).match(/<nav aria-label="Principale">(.*?)<\/nav>/)[1].matchAll(/>([^<]+)<\/a>/g)].map(([, text]) => text)
  assert.deepEqual(nav('Cattedra/privacy.html'), nav('Cattedra/index.html'))
  assert.match(read('Cattedra/privacy.html'), /cancellazione[^<]*<a href="mailto:cattedra\.app@gmail\.com/)
})

test('la pagina che non esiste sotto /Cattedra/ porta colori, marchio e uscite di Cattedra', () => {
  const script = read('404.html').match(/<script>([\s\S]*?)<\/script>/)[1]
  function apri(pathname) {
    const nodo = (tag, extra) => Object.assign({ tag, figli: [], className: '', textContent: '',
      replaceChildren(...n) { this.figli = n }, append(...n) { this.figli.push(...n) }, prepend(...n) { this.figli.unshift(...n) } }, extra)
    const ancora = href => { const a = nodo('a', { href, pathname: href, textContent: href.replaceAll('/', '') || 'Tutte' }); a.parentElement = nodo('li', { figli: [a] }); return a }
    const sezione = links => {
      const elenco = nodo('ul')
      return nodo('section', { elenco, querySelector: q => q === 'ul' ? elenco : q === 'a' ? links[0]
        : links.find(a => q === 'a[href="' + a.href + '"]') ?? links.find(a => a.href.startsWith('/portfolio/')),
        querySelectorAll: () => links })
    }
    const it = sezione(['/', '/portfolio/it/', '/PumpLog/', '/Carburo/', '/Cattedra/'].map(ancora))
    const main = nodo('main'), body = nodo('body')
    runInNewContext(script, { location: { pathname }, document: { documentElement: {}, body, title: '',
      querySelectorAll: () => [it, sezione([])], querySelector: () => main, createElement: tag => nodo(tag) } })
    return { body, voci: it.elenco.figli.map(li => li.figli[0]) }
  }
  const { body, voci } = apri('/Cattedra/niente')
  assert.equal(body.className, 'cattedra')
  assert.deepEqual(voci.map(a => [a.textContent, a.className]), [['Torna a Cattedra', 'primary'], ['Apri gli interpelli', '']])
  assert.equal(voci[1].href, app + '/interpelli?utm_source=sito&utm_medium=testo&utm_campaign=cattedra')
  const altrove = apri('/Carburo/niente')
  assert.equal(altrove.body.className, '')
  assert.deepEqual(altrove.voci.map(a => a.textContent), ['Torna a Carburo', 'Tutte'])
})
