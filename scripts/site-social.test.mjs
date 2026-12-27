import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const origin = 'https://zn3utr4l.github.io'
const labels = ['Instagram', 'Facebook', 'YouTube', 'TikTok']

function jsonLd(html, page) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
  assert.ok(blocks.length, page + ' senza JSON-LD')
  return blocks.map(([, json]) => JSON.parse(json))
}

for (const [site, instagram, facebook, youtube, tiktok] of [
  ['PumpLog', 'pumplog.app', 'pumplogapp/', 'pumplogapp', 'pumplog.app'],
  ['Carburo', 'carburo.app', 'carburoapp/', 'carburoapp', 'carburo.app'],
  ['Cattedra', 'cattedra.app', 'cattedraapp/', 'cattedra.app1', 'cattedra.app'],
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

    for (const data of jsonLd(html, site)) {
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
  const description = "PumpLog per l'allenamento, Carburo per consumi e spese auto e Cattedra per interpelli e punteggio GPS. App di Giuseppe Chirico."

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


const htmlPages = ['PumpLog', 'Carburo', 'Cattedra'].flatMap(dir => readdirSync(new URL(dir + '/', root), { recursive: true })
  .filter(path => path.endsWith('.html')).map(path => dir + '/' + path.replaceAll('\\', '/')))

test('Le immagini decorative sono nascoste ai lettori di schermo e quelle del piede sono lazy', () => {
  assert.ok(htmlPages.length > 60)
  for (const path of htmlPages) {
    const html = readFileSync(new URL(path, root), 'utf8')
    for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
      if (/\balt=""/.test(tag)) assert.match(tag, /aria-hidden="true"/, path + ' ' + tag)
    }
    const footer = html.slice(html.indexOf('<footer'))
    for (const [tag] of footer.matchAll(/<img\b[^>]*>/g)) assert.match(tag, /loading="lazy"/, path + ' ' + tag)
  }
})

test('Il favicon di Carburo è l’icona 512 × 512 di Play, non una copia ridotta', () => {
  const png = readFileSync(new URL('Carburo/assets/carburo.png', root))
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [512, 512])
})

test('La radice ha una sitemap dichiarata in robots.txt e un WebPage JSON-LD', () => {
  assert.match(readFileSync(new URL('sitemap.xml', root), 'utf8'), /<loc>https:\/\/zn3utr4l\.github\.io\/<\/loc><lastmod>\d{4}-\d\d-\d\d<\/lastmod>/)
  assert.match(readFileSync(new URL('robots.txt', root), 'utf8'), /^Sitemap: https:\/\/zn3utr4l\.github\.io\/sitemap\.xml$/m)
  const [page] = jsonLd(readFileSync(new URL('index.html', root), 'utf8'), 'index.html')
  assert.equal(page['@type'], 'WebPage')
  assert.equal(page.inLanguage, 'it')
})

test('Le guide Cattedra dichiarano datePublished e Fibbia ha una posa statica locale', () => {
  for (const guide of readdirSync(new URL('Cattedra/guide/', root))) {
    assert.match(readFileSync(new URL(`Cattedra/guide/${guide}/index.html`, root), 'utf8'), /"datePublished": "\d{4}-\d\d-\d\d"/, guide)
  }
  const landing = readFileSync(new URL('Cattedra/index.html', root), 'utf8')
  assert.match(landing, /src="\/Cattedra\/assets\/fibbia\.svg"/)
  assert.match(readFileSync(new URL('Cattedra/assets/fibbia.svg', root), 'utf8'), /<svg [^>]+viewBox=/)
})

test('La sitemap radice elenca home e landing dei quattro progetti una volta, e la home linka gli strumenti reali', () => {
  const urls = [...readFileSync(new URL('sitemap.xml', root), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url)
  assert.deepEqual(urls, ['/', '/Carburo/', '/PumpLog/', '/Cattedra/', '/GitOpen/'].map(path => origin + path))
  assert.ok(urls.every(url => !url.includes('?')))

  const html = readFileSync(new URL('index.html', root), 'utf8')
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
  for (const dir of ['Carburo/', 'PumpLog/', 'Cattedra/', 'GitOpen/', '/portfolio/it/']) assert.ok(main.includes('href="' + dir + '"'), dir)
  const targets = ['Carburo/strumenti/costo-carburante-viaggio/', 'PumpLog/strumenti/calcolo-massimale/', 'Cattedra/guide/punteggio-gps/']
  const section = main.match(/<nav class="entry"[\s\S]*?<\/nav>/)?.[0] ?? ''
  assert.deepEqual([...section.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([, href]) => href), targets)
  assert.doesNotMatch(section, /<a\b[^>]*>[^<]*<a\b/)
  for (const target of targets) {
    assert.ok(statSync(new URL(target + 'index.html', root)).isFile(), target)
    assert.ok(readFileSync(new URL(target + 'index.html', root), 'utf8').includes('<link rel="canonical" href="' + origin + '/' + target + '">'), target)
  }
  for (const sitemap of ['PumpLog', 'Carburo', 'Cattedra', 'portfolio']) {
    assert.ok(statSync(new URL(sitemap + '/sitemap.xml', root)).isFile(), sitemap)
  }
})

test('404.html è in italiano e in inglese, autonoma, non indicizzata e porta alle quattro sezioni', () => {
  const html = readFileSync(new URL('404.html', root), 'utf8')
  assert.match(html, /<html lang="it">/)
  assert.match(html, /<title>Pagina non trovata · Page not found<\/title>/)
  assert.match(html, /<meta name="robots" content="noindex">/)
  assert.doesNotMatch(html, /<script[^>]*\bsrc|<img|<link[^>]*rel="stylesheet"|@import|url\(/)
  assert.deepEqual([...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([, href]) => href),
    ['/', '/portfolio/it/', '/PumpLog/', '/Carburo/', '/Cattedra/', '/portfolio/', '/portfolio/#brief', '/portfolio/#contact'])
  assert.match(html, /<section lang="en">\s*<h1>Page not found<\/h1>/)
})

test('Le pagine di Promo Studio hanno foglio, canonical e anteprima propri e si collegano tra loro', () => {
  const css = readFileSync(new URL('social/style.css', root), 'utf8')
  assert.doesNotMatch(css, /url\(|@import/)
  for (const [name, other] of [['privacy.html', 'terms.html'], ['terms.html', 'privacy.html']]) {
    const html = readFileSync(new URL('social/' + name, root), 'utf8')
    assert.deepEqual([...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(([, href]) => href), ['style.css'], name)
    const url = origin + '/social/' + name
    assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), name)
    assert.ok(html.includes('<meta property="og:url" content="' + url + '">'), name)
    for (const key of ['title', 'description']) assert.match(html, new RegExp('<meta property="og:' + key + '" content="[^"]+">'), name)
    assert.ok(html.includes('<meta property="og:image" content="' + origin + '/og.png">'), name)
    assert.ok(statSync(new URL('og.png', root)).isFile())
    assert.match(html, /<span class="logo">Promo Studio<i>\.<\/i><\/span>/, name)
    assert.match(html, /<a href="\.\.\/">Home<\/a>/, name)
    assert.ok(html.includes('<a href="' + other + '">'), name)
    assert.doesNotMatch(html, /PumpLog\/|Carburo\/|Cattedra\//, name)
  }
})

// Le schede del portfolio, generate altrove, usano le immagini delle landing: qui si vede se una viene rinominata.
test('Le anteprime delle pagine di portfolio/ esistono', () => {
  const pages = readdirSync(new URL('portfolio/', root), { recursive: true }).filter(file => file.endsWith('.html'))
  const images = new Set(pages.flatMap(file =>
    [...readFileSync(new URL('portfolio/' + file.replaceAll('\\', '/'), root), 'utf8').matchAll(/<meta property="og:image" content="([^"]+)">/g)].map(([, src]) => src)))
  assert.ok(images.size > 1)
  for (const src of images) assert.ok(statSync(new URL(src.replace(origin + '/', ''), root)).isFile(), src)
})
