import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const root = new URL('../', import.meta.url)
const origin = 'https://zn3utr4l.github.io'
const app = 'https://cattedra.pages.dev'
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
          assert.equal(url.searchParams.get('utm_source'), 'sito')
          assert.match(url.searchParams.get('utm_medium') ?? '', /^[a-z0-9-]{1,32}$/)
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

test('la landing mostra la schermata e collega gli strumenti alle rispettive viste', () => {
  const html = read('Cattedra/index.html')
  const shot = [...html.matchAll(/<img\b[^>]*>/g)].map(([tag]) => attrs(tag))
    .find(img => img.src.endsWith('/scadenze-app.webp'))
  assert.ok(shot && Number(shot.height) > Number(shot.width) && shot.alt.trim(), 'schermata con descrizione e dimensioni')
  const webp = readFileSync(new URL(shot.src.slice(1), root))
  assert.equal(webp.toString('ascii', 8, 12), 'WEBP')
  const section = html.match(/<section\b[^>]*\bid="strumenti"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  assert.ok(section)
  const paths = [...section.matchAll(/<a\b[^>]*>/g)].map(([tag]) => {
    const url = new URL(attrs(tag).href)
    assert.equal(url.origin, app)
    assert.equal(url.searchParams.get('utm_medium'), 'strumenti')
    return url.pathname
  })
  assert.deepEqual(paths.sort(), ['/punteggio', '/simulatore', '/interpelli', '/concorsi', '/scadenze',
    '/strumenti/stipendio', '/strumenti/cedolino', '/strumenti/carta-docente'].sort())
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
