import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const origin = 'https://zn3utr4l.github.io'
const labels = ['Instagram', 'Facebook', 'YouTube', 'TikTok']

for (const [site, instagram, facebook, youtube, tiktok] of [
  ['PumpLog', 'pumplog.app', '1410802532111816', 'pumplogapp', 'pumplog.app'],
  ['Carburo', 'carburo.app', '1417791524754482', 'carburoapp', 'carburo.app'],
  ['Cattedra', 'cattedra.app', 'cattedra.app1/', 'cattedra.app1', 'cattedra.app'],
]) {
  test(site + ' collega i quattro profili ufficiali', () => {
    const html = readFileSync(new URL(site + '/index.html', root), 'utf8')
    const profiles = [
      'https://www.instagram.com/' + instagram + '/',
      'https://www.facebook.com/' + facebook,
      'https://www.youtube.com/@' + youtube,
      'https://www.tiktok.com/@' + tiktok,
    ]
    const links = [...html.matchAll(/<a\b[^>]*href="(https:\/\/www\.(?:instagram|facebook|youtube|tiktok)\.com\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
    assert.deepEqual(links.map(([, href]) => href), profiles)
    for (const [index, [tag, , content]] of links.entries()) {
      assert.match(tag, /\starget="_blank"/)
      assert.match(tag, /\srel="noopener"/)
      assert.match(content, /<svg\b[^>]*aria-hidden="true"/)
      assert.equal(content.replace(/<svg\b[\s\S]*?<\/svg>/, '').trim(), labels[index])
    }

    for (const [, json] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
      const data = JSON.parse(json)
      for (const item of data['@graph'] ?? [data]) {
        if (['Organization', 'SoftwareApplication', 'WebApplication'].includes(item['@type'])) {
          assert.deepEqual(item.sameAs, profiles)
        }
      }
    }
  })
}

test('La radice dichiara icone, URL canonico e anteprima social 1200 × 630', () => {
  const html = readFileSync(new URL('index.html', root), 'utf8')
  const head = html.match(/<head>([\s\S]*?)<\/head>/)[1]
  const meta = Object.fromEntries([...head.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]+)">/g)]
    .map(([, key, value]) => [key, value]))
  const description = "PumpLog per l'allenamento, Carburo per consumi e spese auto e Cattedra per interpelli e punteggio GPS. App di zN3utr4l."

  assert.ok(head.includes('<link rel="canonical" href="' + origin + '/">'))
  for (const path of ['favicon.svg', 'favicon.ico']) {
    assert.match(head, new RegExp('<link rel="icon"[^>]*href="/' + path.replace('.', '\\.') + '"'))
    assert.ok(readFileSync(new URL(path, root)).length)
  }
  assert.equal(meta.description, description)
  assert.equal(meta['og:description'], description)
  assert.equal(meta['twitter:description'], description)
  assert.equal(meta['og:url'], origin + '/')
  assert.equal(meta['og:type'], 'website')
  assert.equal(meta['og:title'], 'App utili. Dati tuoi.')
  assert.equal(meta['twitter:title'], meta['og:title'])
  assert.equal(meta['twitter:card'], 'summary_large_image')
  assert.equal(meta['twitter:image'], meta['og:image'])
  assert.ok(meta['og:image:alt'])
  assert.equal(meta['twitter:image:alt'], meta['og:image:alt'])
  assert.deepEqual([meta['og:image:width'], meta['og:image:height']], ['1200', '630'])
  const image = new URL(meta['og:image'])
  assert.equal(image.origin, origin)
  const png = readFileSync(new URL(image.pathname.slice(1), root))
  assert.equal(png.toString('ascii', 1, 4), 'PNG')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630])
})
