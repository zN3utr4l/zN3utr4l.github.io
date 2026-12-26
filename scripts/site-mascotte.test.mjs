import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')
const pages = [['Carburo', 'Goccio'], ['Cattedra', 'Fibbia']]

test('Carburo e Cattedra hanno uno slot nel hero, il controller condiviso e nessuna mascotte fluttuante doppia', () => {
  for (const [dir, nome] of pages) {
    const html = read(dir + '/index.html')
    assert.match(html, /<script (?:defer )?src="\/mascotte\.js"><\/script>/, dir)
    assert.match(html, /<link rel="stylesheet" href="\/mascotte\.css">/, dir)
    assert.match(html, /<div class="mascotte-slot[^"]*"[^>]*><button[^>]*class="[^"]*\bmascotte\b/, dir)
    const codice = dir === 'Carburo' ? read('Carburo/garage.js') : html
    assert.match(codice, new RegExp("Mascotte\\.dock\\(.*'" + nome + "'\\)"), dir)
    assert.equal((codice.match(/Mascotte\.dock\(/g) || []).length, 1, dir)
  }
})

test('Fibbia vive trasparente: niente foto incorniciata né filmato prima dell’interazione', () => {
  const html = read('Cattedra/index.html')
  const css = read('Cattedra/style.css')
  assert.doesNotMatch(css, /fibbia-440\.webp/)
  assert.doesNotMatch(css, /saluta-etichetta/)
  assert.doesNotMatch(html, /id="saluta"[^>]*><video/)
  assert.match(html, /FibbiaLive\.buildFibbia/)
  assert.match(html, /id="saluta"[^>]*><img src="\/Cattedra\/assets\/fibbia\.svg"/)
})

test('Ghisa sta una volta sola nella landing, accanto alla prova, senza il controller fluttuante', () => {
  const html = read('PumpLog/index.html')
  assert.doesNotMatch(html, /mascotte\.(?:js|css)/)
  assert.equal((html.match(/assets\/ghisa\.svg/g) || []).length, 1)
  assert.match(html, /id="prova"[\s\S]*id="ghisa-prova"[\s\S]*id="annuncio"/)
})

test('Goccio e Ghisa usano il loro repertorio reale', () => {
  assert.match(read('Carburo/garage.js'), /\['wave', 'cheer', 'point', 'think', 'tap'\]/)
  assert.match(read('PumpLog/prova.js'), /\['wave', 'curl', 'flex', 'drink', 'cheer'\]/)
  assert.match(read('PumpLog/prova.js'), /GhisaLive\.equipGhisa\(rig, 'headphones'\)/)
})

test('il CSS condiviso ancora la mascotte nell’angolo con safe area e rispetta stampa e movimento', () => {
  const css = read('mascotte.css')
  assert.match(css, /env\(safe-area-inset-right\)/)
  assert.match(css, /env\(safe-area-inset-bottom\)/)
  assert.match(css, /@media print/)
})

function ambiente({ ridotto = false, scrollY = 0, storage = { getItem: () => null, setItem() {} } } = {}) {
  const timer = [], ascolti = {}, frames = new Map(), annullati = [], visibili = []
  let id = 0
  const media = {
    matches: ridotto, ascolti: [],
    addEventListener(tipo, fn, { signal } = {}) {
      this.ascolti.push(fn)
      signal?.addEventListener('abort', () => this.ascolti.splice(this.ascolti.indexOf(fn), 1))
    },
  }
  const elemento = () => ({
    style: {}, hidden: false, disabled: false, parentElement: null, clicks: 0, listeners: {},
    classList: { add() {}, remove() {} },
    setAttribute() {}, removeAttribute() {}, remove() {}, focus(opts) { this.focusOpts = opts }, append() {},
    addEventListener(tipo, fn) { this.listeners[tipo] = fn },
    click() { this.clicks++ },
    rect: { left: 100, top: 300, width: 200, height: 250, bottom: 550 },
    getBoundingClientRect() { return this.rect },
  })
  const slot = elemento(), host = elemento(), ancora = elemento(), chiudi = elemento()
  host.parentElement = slot
  const creati = [ancora, chiudi]
  ancora.rect = { left: 280, top: 600, right: 360, bottom: 700, width: 80, height: 100 }
  const doc = {
    hidden: false, body: { append() {} },
    createElement: () => creati.shift(),
    activeElement: chiudi,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener(tipo, fn, { signal } = {}) {
      if (tipo !== 'visibilitychange') return
      visibili.push(fn)
      signal?.addEventListener('abort', () => visibili.splice(visibili.indexOf(fn), 1))
    },
  }
  const ctx = {
    window: {}, document: doc, innerHeight: 800, innerWidth: 360, scrollY,
    matchMedia: () => media,
    getComputedStyle: () => ({ aspectRatio: '4 / 5' }),
    sessionStorage: storage,
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame(fn) { frames.set(++id, fn); return id },
    cancelAnimationFrame(n) { frames.delete(n) },
    setTimeout(fn, ms) { timer.push({ id: ++id, fn, ms }); return id },
    clearTimeout(n) { if (n) annullati.push(n) },
    addEventListener(tipo, fn) { ascolti[tipo] = fn }, ascolti,
    AbortController,
  }
  ctx.window = ctx
  vm.createContext(ctx)
  vm.runInContext(read('mascotte.js'), ctx)
  const disegna = () => {
    const coda = [...frames.values()]
    frames.clear()
    for (const fn of coda) fn(0)
  }
  const visibilita = hidden => {
    doc.hidden = hidden
    for (const fn of visibili) fn()
  }
  return { ctx, doc, slot, host, timer, chiudi, media, frames, annullati, disegna, visibilita }
}

test('in cima la mascotte coincide con lo slot, in fondo è nell’angolo e ritorna identica', () => {
  const { ctx, host, disegna } = ambiente()
  ctx.Mascotte.dock(host, 'Goccio')
  assert.equal(host.style.transform, 'translate(100px,300px) scale(1)')
  ctx.scrollY = 5000
  ctx.ascolti.scroll()
  disegna()
  assert.equal(host.style.transform, 'translate(280px,600px) scale(0.4)')
  ctx.scrollY = 0
  ctx.ascolti.scroll()
  disegna()
  assert.equal(host.style.transform, 'translate(100px,300px) scale(1)')
})

test('nell’angolo lascia leggibile anche l’ultima riga del paragrafo', () => {
  const { ctx, host, slot, doc } = ambiente({ scrollY: 1900 })
  slot.rect.top -= 1900
  slot.rect.bottom -= 1900
  const rect = { left: 18, right: 342, top: 670, bottom: 694, height: 24 }
  const p = { matches: () => true, getBoundingClientRect: () => rect }
  doc.querySelectorAll = () => [p]
  doc.createRange = () => ({ selectNodeContents() {}, getClientRects: () => [rect] })
  ctx.Mascotte.dock(host, 'Goccio')
  assert.equal(host.style.transform, 'translate(280px,564px) scale(0.4)')
})

test('in uno spazio stretto si riduce e lascia liberi i comandi, anche quando torna grande', () => {
  const { ctx, host, slot, doc, chiudi, disegna } = ambiente({ scrollY: 1900 })
  slot.rect.top -= 1900
  slot.rect.bottom -= 1900
  const area = { left: 18, right: 310, top: 360, bottom: 720, height: 360 }
  doc.querySelectorAll = () => [{ matches: () => false, getBoundingClientRect: () => area }]
  ctx.Mascotte.dock(host, 'Ghisa')
  assert.equal(host.hidden, false)
  assert.equal(host.style.transform, 'translate(312px,640px) scale(0.24)')
  assert.equal(chiudi.style.transform, 'translate(312px,615px)')
  area.right = 359
  ctx.ascolti.scroll()
  disegna()
  assert.equal(host.hidden, true)
  assert.equal(chiudi.hidden, true)
  area.right = 200
  ctx.ascolti.scroll()
  disegna()
  assert.equal(host.hidden, false)
  assert.equal(host.style.transform, 'translate(280px,600px) scale(0.4)')
})

test('nascondere la mascotte mantiene il punto di lettura', () => {
  const { ctx, host, chiudi } = ambiente({ scrollY: 1900 })
  ctx.Mascotte.dock(host, 'Ghisa')
  chiudi.listeners.click()
  assert.equal(host.focusOpts?.preventScroll, true)
})

test('se la chiude la pagina, il focus resta dove stava', () => {
  const { ctx, host, chiudi, doc } = ambiente({ scrollY: 1900 })
  const link = { focus() { this.spostato = true }, matches: () => false, getBoundingClientRect: () => ({ width: 0 }) }
  doc.activeElement = link
  doc.querySelectorAll = () => [link]
  ctx.Mascotte.dock(host, 'Fibbia')
  chiudi.listeners.click()
  assert.equal(host.focusOpts, undefined)
  assert.equal(link.spostato, undefined)
})

test('i gesti girano in ordine e con il movimento ridotto la mascotte sta ferma', () => {
  for (const ridotto of [false, true]) {
    const { ctx, host, doc, disegna, visibilita } = ambiente({ ridotto })
    const script = {}, campioni = []
    doc.createElement = () => script
    doc.createElementNS = () => ({ setAttribute() {} })
    doc.head = { append() {} }
    host.replaceChildren = () => {}
    ctx.performance = { now: () => 0 }
    const rig = { kind: 'fibbia', anims: { wave: { dur: 1 }, cheer: { dur: 1 } }, sample: gesto => gesto, render: gesto => campioni.push(gesto) }
    ctx.Mascotte.anima(host, 'rig.js', () => rig, ['wave', 'cheer'])
    script.onload()
    assert.equal(host.disabled, ridotto)
    for (let i = 0; i < 3; i++) { host.listeners.click(); disegna() }
    assert.deepEqual(campioni, ridotto ? ['idle'] : ['idle', 'wave', 'cheer', 'wave'])
    visibilita(true)
    const fermi = campioni.length
    disegna()
    assert.equal(campioni.at(-1), 'idle')
    assert.equal(campioni.length, fermi)
  }
})

test('× nasconde la mascotte solo fino al reload: nessun flag scritto, flag vecchio ignorato', () => {
  const scritti = []
  const storage = { getItem: () => '1', setItem: (k, v) => scritti.push([k, v]) }
  const { ctx, host, chiudi, doc } = ambiente({ storage })
  let aggiunti = 0
  doc.body.append = () => { aggiunti++ }
  ctx.Mascotte.dock(host, 'Ghisa')
  assert.equal(aggiunti, 1)
  chiudi.listeners.click()
  assert.deepEqual(scritti, [])
})

test('i gesti sono irregolari, si fermano a pagina nascosta e non partono con movimento ridotto', () => {
  const a = ambiente()
  a.ctx.Mascotte.dock(a.host, 'Goccio')
  assert.equal(a.timer.length, 1)
  assert.ok(a.timer[0].ms >= 12000 && a.timer[0].ms <= 30000)
  a.timer[0].fn()
  assert.equal(a.host.clicks, 1)
  a.doc.hidden = true
  a.timer.at(-1).fn()
  assert.equal(a.host.clicks, 1)
  const r = ambiente({ ridotto: true })
  r.ctx.Mascotte.dock(r.host, 'Goccio')
  r.timer[0].fn()
  assert.equal(r.host.clicks, 0)
})

function chiudiConCandidati({ ridotto = false, slotFuori = true, candidati }) {
  const a = ambiente({ ridotto, scrollY: 1900 })
  a.ctx.Mascotte.dock(a.host, 'Ghisa')
  if (slotFuori) a.slot.rect = { left: 100, top: -1600, width: 200, height: 250, right: 300, bottom: -1350 }
  else a.host.disabled = true
  const elementi = candidati.map(([tipo, top]) => ({
    tipo, attributi: {}, tabIndex: tipo === 'a' ? 0 : -1, focusOpts: undefined,
    matches: () => false,
    getBoundingClientRect: () => ({ left: 18, right: 342, width: 324, height: 40, top, bottom: top + 40 }),
    setAttribute(nome, valore) { this.attributi[nome] = valore },
    focus(opts) { this.focusOpts = opts },
  }))
  a.doc.querySelectorAll = () => elementi
  a.chiudi.listeners.click()
  return { ...a, elementi }
}

test('× con lo slot fuori schermo porta il focus al titolo vicino, senza scorrere', () => {
  const { host, elementi: [sopra, lontano, vicino] } = chiudiConCandidati({ candidati: [['h2', -900], ['a', 500], ['h2', 60]] })
  assert.equal(host.focusOpts, undefined)
  assert.equal(sopra.focusOpts, undefined)
  assert.equal(lontano.focusOpts, undefined)
  assert.equal(vicino.focusOpts?.preventScroll, true)
  assert.equal(vicino.attributi.tabindex, '-1')
})

test('× con la mascotte disabilitata porta il focus a un link visibile, senza tabindex aggiunto', () => {
  const { host, elementi: [link] } = chiudiConCandidati({ ridotto: true, slotFuori: false, candidati: [['a', 120]] })
  assert.equal(host.focusOpts, undefined)
  assert.equal(link.focusOpts?.preventScroll, true)
  assert.deepEqual(link.attributi, {})
})

test('il cambio di movimento ridotto ridisegna la mascotte ancorata, non dopo la chiusura', () => {
  const { ctx, host, media, frames, chiudi, disegna } = ambiente()
  ctx.Mascotte.dock(host, 'Ghisa')
  ctx.scrollY = 300
  ctx.ascolti.scroll()
  disegna()
  const fluido = host.style.transform
  media.matches = true
  for (const fn of media.ascolti) fn()
  assert.equal(frames.size, 1)
  disegna()
  assert.notEqual(host.style.transform, fluido)
  chiudi.listeners.click()
  assert.equal(media.ascolti.length, 0)
})

test('a pagina nascosta il timer dei gesti è annullato e riparte al ritorno', () => {
  const { ctx, host, timer, annullati, visibilita } = ambiente()
  ctx.Mascotte.dock(host, 'Goccio')
  visibilita(true)
  assert.ok(annullati.includes(timer.at(-1).id))
  const prima = timer.length
  visibilita(false)
  assert.equal(timer.length, prima + 1)
  assert.ok(!annullati.includes(timer.at(-1).id))
})
