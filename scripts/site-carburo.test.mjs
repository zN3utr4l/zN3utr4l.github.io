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

test('la sitemap contiene tutte e sole le pagine pubblicate', async () => {
  const sitemap = await readFile(join(root, 'Carburo/sitemap.xml'), 'utf8')
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1])
  const expected = files.map(file => new URL('Carburo/' + file.split(sep).join('/').replace(/index\.html$/, ''), base).href)
  assert.deepEqual(urls.sort(), expected.sort())
})

for (const name of files) {
  test(name, async () => {
    const file = join(root, 'Carburo', name)
    const html = await readFile(file, 'utf8')
    const url = new URL(relative(root, file).split(sep).join('/').replace(/index\.html$/, ''), base)
    assert.match(html, /<title>[^<]+<\/title>/)
    assert.match(html, /<meta name="description" content="[^"]+"/)
    assert.ok(html.includes('<link rel="canonical" href="' + url + '"'))
    for (const prop of ['title', 'description', 'url', 'type', 'image']) {
      assert.match(html, new RegExp('<meta property="og:' + prop + '" content="[^"]+"'))
    }
    assert.match(html, /<meta name="twitter:card" content="summary_large_image"/)
    const card = new URL(html.match(/<meta property="og:image" content="([^"]+)"/)[1])
    assert.equal(card.origin, base.origin)
    assert.ok((await stat(join(root, card.pathname))).isFile())
    for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const target = new URL(match[1].replaceAll('&amp;', '&'), url)
      if (target.origin !== base.origin) continue
      const path = join(root, decodeURIComponent(target.pathname), target.pathname.endsWith('/') ? 'index.html' : '')
      assert.ok((await stat(path)).isFile(), name + ' → ' + match[1])
      if (target.hash) {
        const linked = await readFile(path, 'utf8')
        assert.ok(linked.includes('id="' + decodeURIComponent(target.hash.slice(1)) + '"'), target.href)
      }
    }
    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      assert.doesNotThrow(() => JSON.parse(match[1]))
    }
  })
}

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
