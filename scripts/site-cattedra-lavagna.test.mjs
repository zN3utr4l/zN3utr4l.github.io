import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const script = readFileSync(new URL('../Cattedra/assets/lavagna.js', import.meta.url), 'utf8')
const interpelli = 'https://cattedra.pages.dev/interpelli?utm_source=sito&utm_medium=provincia&utm_campaign=cattedra'
const pagina = sigla => 'https://cattedra.pages.dev/provincia/' + sigla + '?utm_source=sito&utm_medium=provincia&utm_campaign=cattedra'
const adesso = Date.parse('2026-12-22T09:00:00Z')
const nomi = { '': 'Scegli provincia', MI: 'Milano (MI)', BA: 'Bari (BA)', AO: "Valle d'Aosta/Vallée d'Aoste (AO)",
  RM: 'Roma (RM)', TO: 'Torino (TO)', NA: 'Napoli (NA)', PA: 'Palermo (PA)' }

class Nodo {
  constructor(tag, testo = '') {
    Object.assign(this, { tag, figli: [], testo, attributi: {}, className: '', stile: {} })
    this.style = { setProperty: (nome, valore) => { this.stile[nome] = valore } }
    const classi = new Set()
    this.classList = { add: c => classi.add(c), remove: c => classi.delete(c), contains: c => classi.has(c),
      toggle: (c, si) => si ? classi.add(c) : classi.delete(c) }
  }
  get children() { return this.figli }
  get textContent() { return this.testo + this.figli.map(figlio => figlio.textContent).join('') }
  set textContent(testo) { this.testo = testo; this.figli = [] }
  set innerHTML(_) { throw new Error('HTML dal feed') }
  insertAdjacentHTML() { throw new Error('HTML dal feed') }
  append(...nodi) { this.figli.push(...nodi) }
  prepend(...nodi) { this.figli.unshift(...nodi) }
  replaceChildren(...nodi) { this.testo = ''; this.figli = nodi }
  setAttribute(nome, valore) { this.attributi[nome] = valore }
  animate() { return { cancel() {} } }
  addEventListener(_, azione) { this.premi = azione }
  querySelector() { return new Nodo('div') }
  getBoundingClientRect() { return { top: 0 } }
  focus() {}
  tutti(classe) { return this.figli.flatMap(figlio => [...(figlio.className.split(' ').includes(classe) ? [figlio] : []), ...figlio.tutti(classe)]) }
}

function apri(rispondi, ora = adesso) {
  const nodi = Object.fromEntries(['provincia', 'nome-provincia', 'preposizione', 'cerchio', 'lavagna', 'italia', 'vai-provincia']
    .map(id => [id, new Nodo(id)]))
  const hero = new Nodo('section')
  let cambia
  Object.assign(nodi.provincia, { value: '', closest: () => hero, addEventListener: (_, azione) => { cambia = azione } })
  nodi.provincia.options = Object.entries(nomi).map(([value, textContent]) => ({ value, textContent }))
  nodi['vai-provincia'].href = interpelli
  nodi['vai-provincia'].textContent = 'Guarda tutti i posti aperti'
  nodi.lavagna.append(new Nodo('p', 'Che cosa fa Cattedra'), nodi.italia)
  const richieste = []
  let orologio = 0, sveglie = []
  runInNewContext(script, {
    Intl, AbortController,
    Date: class extends Date { static now() { return ora } },
    document: { getElementById: id => nodi[id], createElement: tag => new Nodo(tag), createElementNS: (_, tag) => new Nodo(tag) },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: disegna => { disegna() },
    setTimeout: (azione, attesa = 0) => { sveglie.push({ azione, quando: orologio + attesa }); return sveglie.at(-1) },
    clearTimeout: sveglia => { sveglie = sveglie.filter(una => una !== sveglia) },
    fetch: (url, opzioni) => new Promise((si, no) => {
      richieste.push({ url, opzioni })
      opzioni.signal.addEventListener('abort', () => no(new Error('tempo scaduto')))
      rispondi(si, no)
    }),
  })
  const respiro = () => new Promise(setImmediate)
  return {
    nodi, richieste,
    get scritto() { return nodi.lavagna.textContent },
    scegli(sigla) { nodi.provincia.value = sigla; cambia() },
    async passa(ms) {
      await respiro()
      orologio += ms
      for (const sveglia of sveglie.filter(una => una.quando <= orologio)) {
        sveglie = sveglie.filter(una => una !== sveglia)
        sveglia.azione()
      }
      await respiro()
    },
  }
}
const elenco = provinces => si => si({ ok: true, json: async () => ({ version: 1, provinces }) })
const avviso = (deadline, hours = 18, place = 'Rozzano', code = 'A022') => ({ deadline, hours, place, code })
async function risposta(provinces, sigla = 'MI') {
  const p = apri(typeof provinces === 'function' ? provinces : elenco(provinces))
  p.scegli(sigla)
  await p.passa(240)
  return p
}

test('scelta la provincia, tre righe nell’ordine di chiusura e il conto', async () => {
  const p = apri(elenco([{ province: 'MI', open: 7, next: [
    avviso('2027-01-07T11:00:00Z', 9, 'Milano', 'ADEE'), avviso('2026-12-23T08:30:00Z', 14, 'Milano', 'A028'),
    avviso('2026-12-22T12:00:00Z'), avviso('2026-12-29T09:00:00Z', 1, 'Pioltello', 'A021')] }]))
  p.scegli('MI')
  assert.equal(p.nodi['vai-provincia'].href, pagina('MI'))
  assert.equal(p.nodi['vai-provincia'].textContent, 'Guarda tutti i posti aperti a Milano')
  await p.passa(240)
  assert.deepEqual(p.nodi.lavagna.tutti('quando').map(n => n.textContent), ['oggi, 13', 'domani, 9:30', 'mar 29, 10'])
  assert.deepEqual(p.nodi.lavagna.tutti('cosa').map(n => n.textContent), ['18 ore a Rozzano', '14 ore a Milano', '1 ora a Pioltello'])
  assert.deepEqual(p.nodi.lavagna.tutti('caselle').map(n => n.tutti('piena').length), [18, 14, 1])
  assert.equal(p.nodi.lavagna.tutti('conto')[0].textContent, '7 posti aperti a Milano')
  const segni = p.nodi.lavagna.tutti('classe').map(n => n.figli[0]?.figli[0].attributi.href)
  assert.deepEqual(segni, ['/Cattedra/assets/segni.svg#subject-letters', '/Cattedra/assets/segni.svg#subject-maths', undefined])

  p.scegli('BA')
  await p.passa(240)
  assert.equal(p.richieste.length, 1, 'l’elenco resta in memoria')
  assert.equal(p.richieste[0].url, 'https://cattedra.pages.dev/feed/v1/index.json')
  assert.equal(p.richieste[0].opzioni.credentials, 'omit')
  p.scegli('')
  assert.match(p.scritto, /^Che cosa fa Cattedra/)
  assert.equal(p.nodi['vai-provincia'].href, interpelli)
})

test('le righe già chiuse spariscono anche dal conto; le ore si leggono in Italia', async () => {
  const p = await risposta([{ province: 'MI', open: 3, next: [
    avviso('2026-12-22T09:00:00Z', 6, 'Chiuso'), avviso('2026-12-22T22:59:00Z'), avviso('2027-01-07T11:00:00Z')] }])
  assert.deepEqual(p.nodi.lavagna.tutti('quando').map(n => n.textContent), ['oggi, 23:59', 'gio 7 gen, 12'])
  assert.equal(p.nodi.lavagna.tutti('conto')[0].textContent, '2 posti aperti a Milano')
  const chiusi = await risposta([{ province: 'MI', open: 1, next: [avviso('2026-12-21T09:00:00Z')] }])
  assert.equal(chiusi.scritto, 'Adesso non vedo posti aperti a Milano.')
})

test('ore, comune e classe mancanti si dichiarano o si tacciono', async () => {
  const p = await risposta([{ province: 'AO', open: 3, next: [avviso('2026-12-23T09:00:00Z', null, 'Aosta', null),
    avviso('2026-12-23T10:00:00Z', 12, null), avviso('2026-12-23T11:00:00Z', null, null)] }], 'AO')
  assert.deepEqual(p.nodi.lavagna.tutti('cosa').map(n => n.textContent),
    ['Aosta, ore non indicate', '12 ore, comune non indicato', 'Ore e comune non indicati'])
  assert.equal(p.nodi.lavagna.tutti('ignote').length, 2)
  assert.equal(p.nodi.lavagna.tutti('classe').length, 2)
  assert.equal(p.nodi.lavagna.tutti('conto')[0].textContent, "3 posti aperti in Valle d'Aosta")
})

test('senza «next», con una forma sbagliata o senza rete resta una frase vera, mai una riga', async () => {
  const frase = 'I posti aperti a Milano li trovi nell’app, con la scadenza e l’avviso della scuola.'
  for (const [caso, provinces] of [
    ['senza next', [{ province: 'MI', count: 12 }]],
    ['provincia assente', [{ province: 'BA', open: 1, next: [avviso('2026-12-23T09:00:00Z')] }]],
    ['next non elenco', [{ province: 'MI', open: 1, next: { deadline: 1 } }]],
    ['conto non numero', [{ province: 'MI', open: '7', next: [avviso('2026-12-23T09:00:00Z')] }]],
    ['righe illeggibili', [null, { province: 'MI', open: 4, next: [null, 3, avviso('domani'), avviso(12)] }]],
    ['province non elenco', { MI: 1 }],
    ['risposta 500', si => si({ ok: false })],
    ['non JSON', si => si({ ok: true, json: async () => JSON.parse('<') })],
    ['rete assente', (_, no) => no(new TypeError('rete'))],
  ]) {
    const p = await risposta(provinces)
    assert.equal(p.scritto, frase, caso)
    assert.equal(p.nodi.lavagna.tutti('quando').length, 0, caso)
    assert.equal(p.nodi['vai-provincia'].href, pagina('MI'), caso)
  }
})

test('dopo quattro secondi smette di aspettare e la scelta seguente riprova', async () => {
  let risponde = false
  const p = apri(si => { if (risponde) elenco([{ province: 'BA', open: 1, next: [avviso('2026-12-23T09:00:00Z', 6, 'Bitonto')] }])(si) })
  p.scegli('MI')
  await p.passa(240)
  assert.equal(p.scritto, 'Leggo i posti aperti a Milano…')
  await p.passa(3759)
  assert.equal(p.scritto, 'Leggo i posti aperti a Milano…')
  await p.passa(1)
  assert.match(p.scritto, /^I posti aperti a Milano li trovi nell’app/)
  risponde = true
  p.scegli('BA')
  await p.passa(240)
  assert.equal(p.richieste.length, 2)
  assert.match(p.scritto, /6 ore a Bitonto/)
})

test('una seconda scelta veloce annulla la risposta e la scrittura della prima', async () => {
  let arriva
  const p = apri(si => { arriva = () => elenco(['MI', 'BA'].map(province => ({ province, open: 1,
    next: [avviso('2026-12-23T09:00:00Z', 6, 'Comune di ' + province)] })))(si) })
  p.scegli('MI')
  await p.passa(240)
  p.scegli('BA')
  arriva()
  await p.passa(100)
  assert.equal(p.scritto, 'Leggo i posti aperti a Milano…', 'il cancellino passa prima di riscrivere')
  await p.passa(140)
  assert.match(p.scritto, /Comune di BA/)
  assert.doesNotMatch(p.scritto, /Comune di MI/)
  assert.equal(p.richieste.length, 1)
  assert.equal(p.nodi['vai-provincia'].href, pagina('BA'))
})

test('il testo dell’elenco resta testo', async () => {
  const place = '<img src=x onerror=alert(1)>', code = '"><script>'
  const p = await risposta([{ province: 'MI', open: 1, next: [avviso('2026-12-23T09:00:00Z', 18, place, code)] }])
  assert.equal(p.nodi.lavagna.tutti('cosa')[0].testo, '18 ore a ' + place)
  assert.equal(p.nodi.lavagna.tutti('classe')[0].testo, code)
  assert.equal(p.nodi.lavagna.tutti('classe')[0].figli.length, 0)
})

const quattro = [
  { province: 'MI', open: 1200, next: [avviso('2026-12-22T08:00:00Z'), avviso('2026-12-23T09:00:00Z')] },
  { province: 'BA', open: 40, next: [avviso('2026-12-22T08:00:00Z')] },
  { province: 'AO', open: 0, next: [] }, { province: 'RM', open: 900, next: [avviso('2026-12-24T09:00:00Z')] },
  { province: 'XX', open: 5000, next: [] }, { province: 'NA', open: 7, next: [] },
  { province: 'PA', open: 3, next: [] }, { province: 'TO', open: 50, next: [] },
]
const proposte = p => p.nodi.italia.tutti('provincia').map(n => n.textContent)

test('prima della scelta la lavagna somma i posti d’Italia e propone le cinque province con più posti', async () => {
  const p = apri(elenco(quattro))
  assert.equal(p.richieste.length, 0, 'la lettura parte dopo il primo disegno')
  await p.passa(0)
  assert.equal(p.richieste.length, 1)
  assert.equal(p.nodi.italia.tutti('totale')[0].textContent, 'Oggi in Italia 7.198 posti aperti')
  assert.deepEqual(proposte(p), ['Milano', 'Roma', 'Torino', 'Bari', 'Napoli'])
  assert.match(p.nodi.italia.figli[1].figli[0].textContent, /^1\.199 posti aperti a Milano/)
  assert.ok(!p.nodi.italia.hidden)
})

test('una provincia toccata sulla lavagna si sceglie e riusa la stessa lettura', async () => {
  const p = apri(elenco(quattro))
  await p.passa(0)
  p.nodi.italia.figli[1].figli[1].figli[0].premi({ detail: 1 })
  assert.equal(p.nodi.provincia.value, 'RM')
  assert.equal(p.nodi['vai-provincia'].href, pagina('RM'))
  await p.passa(240)
  assert.equal(p.nodi.lavagna.tutti('conto')[0].textContent, '900 posti aperti a Roma')
  assert.equal(p.richieste.length, 1)
})

test('se il conto d’Italia non si legge il suo posto si chiude, senza frasi', async () => {
  for (const [caso, provinces] of [
    ['rete assente', (_, no) => no(new TypeError('rete'))],
    ['elenco senza «open»', [{ province: 'MI', count: 12 }]],
    ['una sola voce illeggibile', [...quattro, { province: 'FI', count: 3 }]],
    ['voce nulla', [...quattro, null]],
    ['nessun posto', [{ province: 'MI', open: 0, next: [] }]],
    ['nessuna provincia', []],
  ]) {
    const p = apri(typeof provinces === 'function' ? provinces : elenco(provinces))
    await p.passa(0)
    assert.equal(p.nodi.italia.hidden, true, caso)
    assert.equal(p.scritto, 'Che cosa fa Cattedra', caso)
  }
})

test('se la scelta arriva prima del conto, la risposta resta e il conto aspetta il ritorno', async () => {
  let arriva
  const p = apri(si => { arriva = () => elenco(quattro)(si) })
  await p.passa(0)
  p.scegli('RM')
  await p.passa(240)
  arriva()
  await p.passa(0)
  assert.match(p.scritto, /900 posti aperti a Roma$/)
  p.scegli('')
  assert.match(p.scritto, /Oggi in Italia/)
})

test('la scelta ripristinata dal browser si scrive da sola, con una sola lettura', async () => {
  const p = apri(elenco(quattro))
  p.nodi.provincia.value = 'RM'
  await p.passa(0)
  await p.passa(240)
  assert.match(p.scritto, /900 posti aperti a Roma$/)
  assert.equal(p.richieste.length, 1)
})
