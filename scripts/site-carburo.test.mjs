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
    assert.match(html, /<title>[^<]{1,60}<\/title>/)
    assert.match(html, /<meta name="description" content="[^"]{1,155}"/)
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1)
    assert.match(html, /class="skip" href="#contenuto"/)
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
      const target = new URL(ref.replaceAll('&amp;', '&'), url)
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
    if (medium) assert.match(html, /<a\b[^>]*href="https:\/\/play\.google\.com\/store\/apps\/details/)
    for (const [link] of links) {
      const play = new URL(link.replaceAll('&amp;', '&'))
      assert.equal(play.searchParams.get('id'), 'io.github.zn3utr4l.carburo')
      assert.equal(play.searchParams.get('referrer'),
        'utm_source=sito&utm_medium=' + medium + '&utm_campaign=' + (slug || section || 'carburo'))
    }
  })
}

test('le risorse locali del foglio di stile esistono', async () => {
  const css = await readFile(join(root, 'Carburo/style.css'), 'utf8')
  for (const [, asset] of css.matchAll(/url\(["']?([^)'"]+)["']?\)/g)) {
    assert.ok((await stat(join(root, 'Carburo', asset))).isFile(), asset)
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
