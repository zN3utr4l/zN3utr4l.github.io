import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { SIZES, layout, link, paint, still } from '../GitOpen/grafo.js'
import {
  FILM, HISTORY, START, TIDES, VERSIONS, chainHTML, filmHTML, merged, moved, restore, resultHTML, rowsHTML, sheetHTML,
  sidesHTML, takenHTML, versionsHTML, whoHTML,
} from '../GitOpen/esempi.js'

const root = new URL('../', import.meta.url)
// A Windows checkout may have CRLF line ends.
const read = path => readFileSync(new URL(path, root), 'utf8').replaceAll('\r\n', '\n')
const html = read('GitOpen/index.html')
const page = 'https://zn3utr4l.github.io/GitOpen/'
const releases = 'https://github.com/samuu98/GitOpen/releases/latest'
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]))

test('titolo, descrizione, anteprima e dati strutturati descrivono la stessa pagina', () => {
  const tags = [...html.matchAll(/<(?:meta|link)\b[^>]*>/g)].map(([tag]) => attrs(tag))
  const meta = key => tags.find(tag => tag.name === key || tag.property === key)?.content
  const title = html.match(/<title>(.+?)<\/title>/)[1]
  assert.match(html, /<html lang="en">/)
  assert.equal(html.match(/<h1\b/g).length, 1)
  assert.ok(title.length <= 60)
  assert.equal(meta('og:title'), title)
  assert.ok(meta('description').length <= 155)
  assert.equal(meta('og:description'), meta('description'))
  assert.equal(tags.find(tag => tag.rel === 'canonical').href, page)
  assert.equal(meta('og:url'), page)
  const image = readFileSync(new URL(new URL(meta('og:image')).pathname.slice(1), root))
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1200, 630])
  const app = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
  assert.equal(app['@type'], 'SoftwareApplication')
  assert.equal(app.url, page)
  assert.equal(app.offers.price, '0')
  assert.equal(app.downloadUrl, releases)
  assert.equal('v' + app.softwareVersion, html.match(/class="sign">(v[\d.]+)</)[1])
  assert.ok(read('GitOpen/sitemap.xml').includes(`<loc>${page}</loc>`))
})

test('collegamenti e risorse locali esistono e la pagina non carica nulla da altri siti', () => {
  for (const [tag, kind] of html.matchAll(/<(a|img|link|script|source|iframe)\b[^>]*>/g)) {
    const { href, src } = attrs(tag)
    for (const value of [href, src].filter(Boolean)) {
      const url = new URL(value, page)
      if (kind !== 'a') assert.equal(url.origin, new URL(page).origin, value)
      if (url.origin !== new URL(page).origin) continue
      const target = url.pathname.slice(1).replace(/\/$/, '/index.html')
      assert.ok(statSync(new URL(target, root)).isFile(), value)
      if (url.hash) assert.ok(read(target).includes(`id="${url.hash.slice(1)}"`), value)
    }
  }
  const css = read('GitOpen/style.css')
  assert.doesNotMatch(css, /@import|url\(\s*["']?(?:https?:)?\/\//i)
  for (const [, file] of css.matchAll(/url\("([^"]+)"\)/g)) assert.ok(statSync(new URL('GitOpen/' + file, root)).isFile(), file)
})

test('senza JavaScript si scarica per i due sistemi e si legge come installare', () => {
  const links = [...html.matchAll(/<a\b[^>]*data-file="(\w+)"[^>]*>/g)]
  assert.deepEqual(links.map(([, kind]) => kind), ['mine', 'other', 'windows', 'linux'])
  for (const [tag] of links) assert.equal(attrs(tag).href, releases)
  for (const words of ['not signed yet', 'Windows protected your PC', 'More info', 'Run anyway', 'sudo apt install ./gitopen_*_amd64.deb']) assert.ok(html.includes(words), words)
})

test('l’immagine ferma nell’HTML è quella che disegna il grafo', () => {
  const taken = new Set(START)
  for (const [name, part] of Object.entries({
    'storia larga': still(HISTORY, SIZES.wide), 'storia stretta': still(HISTORY, SIZES.small), 'righe': rowsHTML(HISTORY, 'b'),
    'modifiche': sheetHTML(taken), 'commit': takenHTML(taken), 'catena': chainHTML(),
    'lati': sidesHTML(['mine', 'main']), 'risultato': resultHTML(['mine', 'main']),
    'file': filmHTML(3), 'autore': whoHTML(3), 'comando': restore(3), 'versioni': versionsHTML(),
    'mappa larga': still(TIDES, SIZES.large), 'mappa stretta': still(TIDES, SIZES.medium), 'righe della mappa': rowsHTML(TIDES),
  })) assert.ok(html.includes(part), name)
})

test('merge e rebase mostrano i commit giusti, nell’ordine giusto', () => {
  const ids = rows => rows.map(c => c.i).join('')
  const names = (rows, id) => (rows.find(c => c.i === id).r || []).map(r => r.n)
  const before = structuredClone(HISTORY)
  assert.equal(ids(merged()), 'z' + ids(HISTORY))
  assert.deepEqual(merged()[0].p, ['a', 'b'])
  assert.deepEqual(names(merged(), 'a'), ['main', 'origin/main'])
  assert.deepEqual(names(merged(true), 'z'), ['main'])
  assert.deepEqual(names(merged(true), 'a'), ['origin/main'])
  assert.equal(ids(moved()), 'bcfadeghijkl')
  assert.deepEqual(moved().slice(0, 3).map(c => [c.p[0], c.l]), [['c', 0], ['f', 0], ['a', 0]])
  assert.deepEqual(HISTORY, before)
  for (const rows of [HISTORY, merged(), merged(true), moved(), moved(true), TIDES]) {
    assert.equal(rows.filter(c => c.h).length, rows === TIDES ? 0 : 1)
    rows.forEach((c, k) => c.p.forEach(id => { const at = rows.findIndex(r => r.i === id); assert.ok(at < 0 || at > k, `${c.i} sopra ${id}`) }))
  }
})

test('le linee partono e arrivano sulle fermate, tratteggiate solo finché è un’anteprima', () => {
  for (const early of [true, false]) for (const across of [true, false]) {
    const d = link([10, 20], [94, 220], early, 36, across)
    assert.ok(d.startsWith('M10 20') && d.endsWith('94 220'), d)
  }
  assert.equal(link([10, 20], [10, 220], false, 36), 'M10 20L10 220')
  const rows = merged(), dashed = view => (paint(rows, layout(rows, SIZES.wide, view).stops, SIZES.wide).match(/stroke-dasharray/g) || []).length
  assert.equal(dashed({ ghosts: ['z'] }), 3)
  assert.equal(dashed({}), 0)
  const open = layout(HISTORY, SIZES.wide, { open: 'c', gap: 100 }), closed = layout(HISTORY, SIZES.wide)
  assert.deepEqual(HISTORY.map(c => open.stops.get(c.i).y - closed.stops.get(c.i).y), HISTORY.map((c, k) => k > 2 ? 100 : 0))
  for (const size of [SIZES.wide, SIZES.small]) {
    const last = HISTORY.at(-1).i
    const normal = layout(HISTORY, size)
    const expanded = layout(HISTORY, size, { open: last, gap: 100 })
    assert.deepEqual(expanded.stops, normal.stops)
    assert.equal(expanded.height - normal.height, 100)
  }
})

test('ogni versione del file si chiude e cambia rispetto alla precedente', () => {
  const at = v => FILM.filter(([, from, to]) => from <= v && v < to).map(([text]) => text).join('\n')
  VERSIONS.forEach((_, v) => {
    const code = at(v), count = c => code.split(c).length
    assert.equal(count('{'), count('}'), v)
    assert.equal(count('('), count(')'), v)
    if (v) assert.notEqual(code, at(v - 1))
  })
})
