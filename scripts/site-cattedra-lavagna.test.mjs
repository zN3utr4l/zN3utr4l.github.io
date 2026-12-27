import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const script = readFileSync(new URL('../Cattedra/assets/lavagna.js', import.meta.url), 'utf8')
const interpelli = 'https://cattedra.pages.dev/interpelli?utm_source=sito&utm_medium=provincia&utm_campaign=cattedra'
const pagina = sigla => 'https://cattedra.pages.dev/provincia/' + sigla + '?utm_source=sito&utm_medium=provincia&utm_campaign=cattedra'
const adesso = Date.parse('2026-12-22T09:00:00Z')
const nomi = { '': 'Scegli provincia', MI: 'Milano (MI)', BA: 'Bari (BA)', AO: "Valle d'Aosta/Vallée d'Aoste (AO)",
  RM: 'Roma (RM)', TO: 'Torino (TO)', NA: 'Napoli (NA)', PA: 'Palermo (PA)', AN: 'Ancona (AN)', VS: 'Medio Campidano (VS)', VA: 'Varese (VA)', PV: 'Pavia (PV)' }
const materie = { letters: 'lettere', maths: 'matematica', music: 'musica', support: 'sul sostegno', primary: 'alla primaria', educator: 'come educatore' }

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
  isEqualNode(nodo) { return JSON.stringify(this) === JSON.stringify(nodo) }
  setAttribute(nome, valore) { this.attributi[nome] = valore }
  getAttribute(nome) { return this.attributi[nome] ?? null }
  removeAttribute(nome) { delete this.attributi[nome] }
  animate() { return { cancel() {} } }
  addEventListener(_, azione) { this.premi = azione }
  querySelector() { return new Nodo('div') }
  getBoundingClientRect() { return { top: 0 } }
  focus() {}
  tutti(classe) { return this.figli.flatMap(figlio => [...(figlio.className.split(' ').includes(classe) ? [figlio] : []), ...figlio.tutti(classe)]) }
}

function apri(rispondi, ora = adesso, { salvata, senzaMemoria, rete = { onLine: true } } = {}) {
  const nodi = Object.fromEntries(['provincia', 'nome-provincia', 'preposizione', 'cerchio', 'lavagna', 'italia', 'vai-provincia',
    'materia', 'nome-materia', 'apri-finale', 'nota-materia']
    .map(id => [id, new Nodo(id)]))
  let cambia
  Object.assign(nodi.provincia, { value: '', addEventListener: (_, azione) => { cambia = azione } })
  nodi.provincia.options = Object.entries(nomi).map(([value, textContent]) => ({ value, textContent }))
  nodi['vai-provincia'].href = interpelli
  nodi['vai-provincia'].textContent = 'Guarda tutti gli interpelli aperti'
  nodi['nome-provincia'].textContent = 'una provincia'
  nodi['nome-materia'].textContent = 'qualsiasi materia'
  Object.assign(nodi.materia, { value: '', selectedOptions: [{ textContent: 'qualsiasi materia' }] })
  nodi.lavagna.append(new Nodo('p', 'Che cosa fa Cattedra'))
  const richieste = []
  const collegamento = href => Object.assign(new Nodo('a'), { href })
  const collegamenti = [collegamento('https://cattedra.pages.dev/?utm_source=sito&utm_medium=testata&utm_campaign=cattedra'),
    collegamento('https://cattedra.pages.dev/punteggio?utm_source=sito&utm_medium=anteprima&utm_campaign=cattedra'),
    collegamento('https://cattedra.pages.dev/?utm_source=sito&utm_medium=chiusura&utm_campaign=cattedra')]
  collegamenti[2].append(nodi['apri-finale'])
  nodi['apri-finale'].textContent = 'Apri Cattedra'
  const memoria = new Map(salvata ? [['cattedra-provincia', salvata]] : [])
  let orologio = 0, sveglie = [], scarto = 0
  runInNewContext(script, {
    Intl, AbortController, URL, navigator: rete,
    localStorage: { getItem: chiave => { if (senzaMemoria) throw new Error('bloccata'); return memoria.get(chiave) ?? null },
      setItem: (chiave, valore) => { if (senzaMemoria) throw new Error('bloccata'); memoria.set(chiave, valore) },
      removeItem: chiave => memoria.delete(chiave) },
    Date: class extends Date { static now() { return ora + scarto } },
    document: { visibilityState: 'visible', addEventListener: (_, azione) => { nodi.torna = azione }, getElementById: id => nodi[id], querySelectorAll: () => [...collegamenti, nodi['vai-provincia']], createElement: tag => new Nodo(tag), createElementNS: (_, tag) => new Nodo(tag) },
    matchMedia: () => ({ matches: true, addEventListener() {} }),
    requestAnimationFrame: disegna => { disegna() },
    setTimeout: (azione, attesa = 0) => { sveglie.push({ azione, quando: orologio + attesa }); return sveglie.at(-1) },
    clearTimeout: sveglia => { sveglie = sveglie.filter(una => una !== sveglia) },
    fetch: (url, opzioni) => new Promise((si, no) => {
      richieste.push({ url, opzioni })
      opzioni.signal.addEventListener('abort', () => no(new Error('tempo scaduto')))
      rispondi(si, no, url)
    }),
  })
  const respiro = () => new Promise(setImmediate)
  return {
    nodi, richieste, collegamenti, memoria,
    get scritto() { return nodi.lavagna.textContent },
    ritorna(ms) { scarto += ms; nodi.torna() },
    scegli(sigla) { nodi.provincia.value = sigla; cambia() },
    materia(gruppo) {
      nodi.materia.value = gruppo
      nodi.materia.selectedOptions = [{ textContent: materie[gruppo] ?? 'qualsiasi materia' }]
      nodi.materia.premi()
    },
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
const elenco = (provinces, versione = 1) => si => si({ ok: true, json: async () => ({
  version: versione, generatedAt: new Date(adesso).toISOString(), provinces
}) })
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
  assert.equal(p.nodi['vai-provincia'].textContent, 'Apri gli interpelli di Milano')
  await p.passa(240)
  assert.deepEqual(p.nodi.lavagna.tutti('quando').map(n => n.textContent), ['entro oggi alle\u00a013', 'entro domani alle\u00a09:30', 'entro martedì\u00a029 alle\u00a010'])
  assert.deepEqual(p.nodi.lavagna.tutti('cosa').map(n => n.textContent), ['18 ore a Rozzano', '14 ore a Milano', '1 ora a Pioltello'])
  assert.deepEqual(p.nodi.lavagna.tutti('caselle').map(n => n.tutti('piena').length), [18, 14, 1])
  assert.equal(p.nodi.lavagna.tutti('conto')[0].textContent, '7 interpelli aperti a Milano')
  const segni = p.nodi.lavagna.tutti('classe').map(n => n.figli[0]?.figli[0].attributi.href)
  assert.deepEqual(segni, ['/Cattedra/assets/segni.svg#subject-letters', '/Cattedra/assets/segni.svg#subject-maths', undefined])

  p.scegli('BA')
  await p.passa(240)
  assert.equal(p.richieste.length, 2, 'i due elenchi restano in memoria')
  assert.equal(p.richieste[0].url, 'https://cattedra.pages.dev/feed/v1/index.json')
  assert.equal(p.richieste[0].opzioni.credentials, 'omit')
  p.scegli('')
  assert.match(p.scritto, /^Che cosa fa Cattedra/)
  assert.equal(p.nodi['vai-provincia'].href, interpelli)
})

test('le righe già chiuse spariscono anche dal conto; le ore si leggono in Italia', async () => {
  const p = await risposta([{ province: 'MI', open: 3, next: [
    avviso('2026-12-22T09:00:00Z', 6, 'Chiuso'), avviso('2026-12-22T22:59:00Z'), avviso('2027-01-07T11:00:00Z')] }])
  assert.deepEqual(p.nodi.lavagna.tutti('quando').map(n => n.textContent), ['entro oggi alle\u00a023:59', 'entro giovedì\u00a07 gennaio alle\u00a012'])
  assert.equal(p.nodi.lavagna.tutti('conto')[0].textContent, '2 interpelli aperti a Milano')
  const chiusi = await risposta([{ province: 'MI', open: 1, next: [avviso('2026-12-21T09:00:00Z')] }])
  assert.equal(chiusi.scritto, 'Adesso non vedo interpelli aperti a Milano.')
})

test('se l’atto dà solo il giorno, la lavagna non inventa un’ora', async () => {
  const p = await risposta([{ province: 'MI', open: 2, next: [avviso('2026-12-22T22:59:59.999Z'), avviso('2026-12-23T22:59:59Z')] }])
  assert.deepEqual(p.nodi.lavagna.tutti('quando').map(n => n.textContent), ['entro oggi', 'entro domani'])
})

test('ore, comune e classe mancanti si dichiarano o si tacciono', async () => {
  const p = await risposta([{ province: 'AO', open: 3, next: [avviso('2026-12-23T09:00:00Z', null, 'Aosta', null),
    avviso('2026-12-23T10:00:00Z', 12, null), avviso('2026-12-23T11:00:00Z', null, null)] }], 'AO')
  assert.deepEqual(p.nodi.lavagna.tutti('cosa').map(n => n.textContent),
    ['Aosta, ore non indicate', '12 ore, comune non indicato', 'Ore e comune non indicati'])
  assert.equal(p.nodi.lavagna.tutti('caselle').length, 1, 'senza ore restano le parole')
  assert.equal(p.nodi.lavagna.tutti('classe').length, 2)
  assert.equal(p.nodi.lavagna.tutti('conto')[0].textContent, "3 interpelli aperti in Valle d'Aosta")
})

test('senza «next», con una forma sbagliata o senza rete resta una frase vera, mai una riga', async () => {
  const frase = 'Gli interpelli aperti a Milano li trovi nell’app, con la scadenza e l’avviso della scuola.'
  for (const [caso, provinces] of [
    ['senza next', [{ province: 'MI', count: 12 }]],
    ['provincia assente', [{ province: 'BA', open: 1, next: [avviso('2026-12-23T09:00:00Z')] }]],
    ['next non elenco', [{ province: 'MI', open: 1, next: { deadline: 1 } }]],
    ['conto non numero', [{ province: 'MI', open: '7', next: [avviso('2026-12-23T09:00:00Z')] }]],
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
  assert.equal(p.scritto, 'Leggo gli interpelli aperti a Milano…')
  await p.passa(3759)
  assert.equal(p.scritto, 'Leggo gli interpelli aperti a Milano…')
  await p.passa(1)
  assert.match(p.scritto, /^Gli interpelli aperti a Milano li trovi nell’app/)
  risponde = true
  p.scegli('BA')
  await p.passa(240)
  assert.equal(p.richieste.length, 4)
  assert.match(p.scritto, /6 ore a Bitonto/)
})

test('una seconda scelta veloce annulla la risposta e la scrittura della prima', async () => {
  const attese = [], arriva = () => attese.forEach(una => una())
  const p = apri(si => { attese.push(() => elenco(['MI', 'BA'].map(province => ({ province, open: 1,
    next: [avviso('2026-12-23T09:00:00Z', 6, 'Comune di ' + province)] })))(si)) })
  p.scegli('MI')
  await p.passa(240)
  p.scegli('BA')
  arriva()
  await p.passa(0)
  assert.match(p.scritto, /Comune di BA/)
  assert.doesNotMatch(p.scritto, /Comune di MI/)
  assert.equal(indici(p), 1)
  assert.equal(p.nodi['vai-provincia'].href, pagina('BA'))
})

test('il testo dell’elenco resta testo', async () => {
  const place = '<img src=x onerror=alert(1)>', code = '"><script>'
  const p = await risposta([{ province: 'MI', open: 1, next: [avviso('2026-12-23T09:00:00Z', 18, place, code)] }])
  assert.equal(p.nodi.lavagna.tutti('cosa')[0].testo, '18 ore a ' + place)
  assert.equal(p.nodi.lavagna.tutti('classe')[0].testo, code)
  assert.equal(p.nodi.lavagna.tutti('classe')[0].figli.length, 0)
})

test('la lavagna scrive comuni e posti come li dice chi insegna', async () => {
  const p = await risposta([{ province: 'MI', open: 3, next: [
    avviso('2026-12-23T09:00:00Z', null, 'MILANO', 'EEEE'),
    avviso('2026-12-24T09:00:00Z', 12, "REGGIO NELL'EMILIA", 'ADSS'),
    avviso('2026-12-24T11:00:00Z', 6, "FORLI'", 'A022')
  ] }])
  assert.deepEqual(p.nodi.lavagna.tutti('cosa').map(n => n.testo),
    ['Milano, ore non indicate', '12 ore a Reggio nell’Emilia', '6 ore a Forlì'])
  assert.deepEqual(p.nodi.lavagna.tutti('classe').map(n => n.testo), ['primaria', 'sostegno superiori', 'A022'])
})

const quattro = [
  { province: 'MI', open: 1200, next: [avviso('2026-12-22T08:00:00Z'), avviso('2026-12-23T09:00:00Z')] },
  { province: 'BA', open: 40, next: [avviso('2026-12-22T08:00:00Z')] },
  { province: 'AO', open: 0, next: [] }, { province: 'RM', open: 900, next: [avviso('2026-12-24T09:00:00Z')] },
  { province: 'XX', open: 5000, next: [] }, { province: 'NA', open: 7, next: [] },
  { province: 'PA', open: 3, next: [] }, { province: 'TO', open: 50, next: [] },
]
const indici = p => p.richieste.filter(r => r.url.endsWith('index.json')).length
const proposte = p => p.nodi.italia.tutti('provincia').map(n => n.textContent)

test('prima della scelta la lavagna somma i posti d’Italia e propone le cinque province con più posti', async () => {
  const p = apri(elenco(quattro))
  assert.equal(p.richieste.length, 0, 'la lettura parte dopo il primo disegno')
  await p.passa(0)
  assert.equal(p.richieste.length, 1)
  assert.equal(p.nodi.italia.tutti('totale')[0].textContent, 'Oggi in Italia 7.198 interpelli aperti')
  assert.deepEqual(proposte(p), ['Milano', 'Roma', 'Torino', 'Bari', 'Napoli'])
  assert.match(p.nodi.italia.figli[1].figli[0].textContent, /^1\.199 interpelli aperti a Milano/)
  assert.ok(!p.nodi.italia.hidden)
  assert.equal(p.nodi.provincia.value, '', 'nessuna provincia scelta per chi arriva la prima volta')
  assert.equal(p.scritto, 'Che cosa fa Cattedra')
})

test('una città della fascia apre l’elenco di quella provincia', async () => {
  const p = apri(elenco(quattro))
  await p.passa(0)
  const voci = p.nodi.italia.figli[1].figli.map(voce => voce.figli[0])
  assert.deepEqual(voci.map(voce => voce.tag), ['a', 'a', 'a', 'a', 'a'])
  assert.equal(voci[1].href, pagina('RM'))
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

test('se la scelta arriva prima del conto, la risposta vince e il conto rimane in vista', async () => {
  const attese = [], arriva = () => attese.forEach(una => una())
  const p = apri(si => { attese.push(() => elenco(quattro)(si)) })
  await p.passa(0)
  p.scegli('RM')
  await p.passa(240)
  arriva()
  await p.passa(0)
  assert.match(p.scritto, /900 interpelli aperti a Roma$/)
  assert.match(p.nodi.italia.textContent, /Oggi in Italia/)
})

test('la materia chiede la bacheca una volta, scarta altre materie e riusa i dati al cambio di provincia', async () => {
  let arrivaBacheca
  const futuro = '2026-12-24T11:00:00Z'
  const p = apri((si, _, url) => {
    if (url.endsWith('index.json')) elenco(quattro)(si)
    else arrivaBacheca = () => elenco([
      { province: 'MI', groups: { letters: { open: 1, next: [avviso(futuro, 18, 'Lettere Milano')] } } },
      { province: 'RM', groups: { maths: { open: 2, next: [
        avviso(futuro, 8, 'Matematica Roma', 'A028'), avviso(futuro, 9, 'Materia errata', 'A022')
      ] }, letters: { open: 0, next: [] } } }
    ])(si)
  })
  await p.passa(0)
  assert.equal(p.richieste.length, 1)
  p.materia('letters')
  assert.doesNotMatch(p.scritto, /Rozzano/)
  p.scegli('RM')
  p.materia('maths')
  arrivaBacheca()
  await p.passa(0)
  assert.match(p.scritto, /Matematica Roma/)
  assert.doesNotMatch(p.scritto, /Materia errata|Lettere Milano/)
  p.materia('letters')
  await p.passa(0)
  assert.match(p.scritto, /^Di lettere, a Roma, adesso non vedo interpelli aperti\./)
  p.materia('')
  await p.passa(0)
  assert.match(p.scritto, /900 interpelli aperti a Roma/)
  assert.deepEqual(p.richieste.map(r => [r.url.split('/').at(-1), r.opzioni.credentials]), [
    ['index.json', 'omit'], ['bacheca.json', 'omit']
  ])
})

test('bacheca assente, scaduta nelle righe, di altra versione o in timeout', async () => {
  for (const [bacheca, messaggio, letture = 3] of [
    [si => si({ ok: false }), /non riesco a leggere gli avvisi per materia/],
    [elenco([], 2), /non riesco a leggere gli avvisi per materia/],
    [() => {}, /non riesco a leggere gli avvisi per materia/],
    [elenco([{ province: 'MI', groups: { letters: { open: 1, next: [avviso('2026-12-22T09:00:00Z')] } } }]),
      /non vedo interpelli aperti/, 2],
  ]) {
    const p = apri((si, no, url) => (url.endsWith('index.json') ? elenco(quattro) : bacheca)(si, no))
    await p.passa(0)
    p.materia('letters')
    p.scegli('MI')
    await p.passa(4000)
    assert.match(p.scritto, messaggio)
    assert.equal(p.nodi['vai-provincia'].href, interpelli + '&provincia=MI&classe=' +
      'A011,A012,A013,A022,A023,A070,A071,A072,A073,A074,A075,A077,A078,A079,A080,A081,A082,A083,A084,A085,AM12,AM70,AM71,AS12,AS70,AS71,AT23')
    assert.equal(p.nodi.lavagna.tutti('quando').length, 0)
    p.materia('maths')
    await p.passa(0)
    assert.equal(p.richieste.length, letture, 'una lettura non riuscita si riprova')
  }
})

for (const matches of [true, false]) test('il totale cambia subito senza sostituire le cifre immutate, movimento ridotto ' + matches, () => {
  const html = readFileSync(new URL('../Cattedra/index.html', import.meta.url), 'utf8')
  const score = readFileSync(new URL('../Cattedra/assets/punteggio.js', import.meta.url), 'utf8')
  const punti = new Nodo('span', html.match(/id="punti-gps">([^<]+)</)[1])
  const totale = new Nodo('svg')
  const path = cifra => Object.assign(new Nodo('path'), {
    dataset: { cifra },
    remove() { totale.figli = totale.figli.filter(n => n !== this) },
  })
  totale.append(...[...html.matchAll(/data-cifra="([^"]+)"/g)].map(([, cifra]) => path(cifra)))
  const cifreFisse = totale.children.slice(2)
  const voci = [...html.matchAll(/data-punti="(\d+)"/g)].map(([, numero]) => Object.assign(new Nodo('button'), { dataset: { punti: numero } }))
  const pianerottolo = new Nodo('div')
  const sezione = Object.assign(new Nodo('section'), {
    querySelector: selettore => selettore === '.conto-scroll' ? pianerottolo : new Nodo('div'),
    querySelectorAll: selettore => selettore === '[data-punti]' ? voci : [],
  })
  const nodi = { 'totale-gps': { querySelector: () => totale }, 'punti-gps': punti, punteggio: sezione }
  runInNewContext(score, {
    Intl, document: { getElementById: id => nodi[id], createElementNS: () => path() },
    CSS: { supports: () => false }, matchMedia: () => ({ matches, addEventListener() {} }),
    addEventListener() {}, location: { hash: '' },
    IntersectionObserver: class { constructor(cb) { this.cb = cb } observe() { this.cb([{ isIntersecting: true }]) } },
    cancelAnimationFrame() {}, setTimeout() { throw new Error('spunta rimandata') },
  })
  assert.ok(voci.every(voce => !voce.disabled))
  for (const [voce, atteso] of [[0,69], [1,71], [2,74], [0,62], [1,60], [2,57]]) {
    voci[voce].premi()
    assert.equal(punti.textContent, `${atteso},00 punti`)
    assert.equal(totale.children.length, 5)
    assert.ok(cifreFisse.every(cifra => totale.children.includes(cifra)))
    assert.ok(totale.children.some(n => n.dataset.cifra === `148-${String(atteso)[0]}`))
    assert.ok(totale.children.some(n => n.dataset.cifra === `104-${String(atteso)[1]}`))
  }
})

test('la scelta ripristinata dal browser si scrive da sola, con una sola lettura', async () => {
  const p = apri(elenco(quattro))
  p.nodi.provincia.value = 'RM'
  await p.passa(0)
  await p.passa(240)
  assert.match(p.scritto, /900 interpelli aperti a Roma$/)
  assert.equal(p.nodi.cerchio.classList.contains('evidenzia'), false)
  assert.equal(indici(p), 1)
})

test('un conto senza orari verificati si dice, e una materia che la bacheca non nomina vale zero', async () => {
  const p = apri((si, _, url) => (url.endsWith('index.json')
    ? elenco([{ province: 'AN', open: 27, next: [] }, { province: 'VS', open: 1, next: [] }])
    : elenco([{ province: 'AN', groups: {} }]))(si))
  p.scegli('AN')
  await p.passa(240)
  assert.equal(p.scritto, '27 interpelli aperti ad Ancona. Nell’app trovi le scadenze e l’avviso di ogni scuola.')
  const illeggibili = await risposta([null, { province: 'MI', open: 4, next: [null, 3, avviso('domani'), avviso(12)] }])
  assert.match(illeggibili.scritto, /^4 interpelli aperti a Milano\./)
  assert.equal(illeggibili.nodi.lavagna.tutti('quando').length, 0)
  p.scegli('VS')
  await p.passa(240)
  assert.match(p.scritto, /^1 interpello aperto nel Medio Campidano\./)
  p.scegli('AN')
  p.materia('music')
  await p.passa(240)
  assert.equal(p.scritto, 'Di musica, ad Ancona, adesso non vedo interpelli aperti.Apri gli interpelli di Ancona')
})

test('una scheda ripresa dopo ore rilegge l’elenco; dopo un minuto no', async () => {
  const p = apri(elenco(quattro))
  await p.passa(0)
  p.scegli('RM')
  await p.passa(240)
  p.ritorna(60e3)
  await p.passa(0)
  assert.equal(indici(p), 1)
  p.ritorna(3 * 36e5)
  await p.passa(0)
  assert.equal(indici(p), 2)
  assert.match(p.scritto, /900 interpelli aperti a Roma$/)
})

test('la risposta d’esempio non si annuncia: la lavagna parla solo dopo una scelta', async () => {
  const p = apri(elenco(quattro))
  await p.passa(0)
  assert.equal(p.nodi.lavagna.getAttribute('aria-live'), null)
  p.scegli('RM')
  assert.equal(p.nodi.lavagna.getAttribute('aria-live'), 'polite')
})

const soloBacheca = (indice, bacheca) => (si, _, url) => (url.endsWith('index.json') ? elenco(indice) : elenco(bacheca))(si)
const vicino = { ...avviso('2026-12-23T09:00:00Z'), id: 'e133cede4a0d4c023de7' }

test('il primo avviso reale si apre senza attribuire una provincia a chi arriva', async () => {
  const p = apri(elenco([{ province: 'RM', open: 1, undated: 0, next: [{ ...vicino, place: 'Roma', deadline: '2026-12-25T09:00:00Z' }] },
    { province: 'MI', open: 1, undated: 0, next: [vicino] }]))
  await p.passa(0)
  assert.equal(p.nodi.provincia.value, '')
  assert.match(p.scritto, /^Le prime a chiudere in tutta Italia/)
  assert.equal(p.nodi.lavagna.tutti('apri-avviso')[0].href, 'https://cattedra.pages.dev/avvisi/MI-' + vicino.id + '?utm_source=sito&utm_medium=provincia&utm_campaign=cattedra')
  assert.equal(p.richieste.length, 1)
})

test('prima della scelta si vedono le prime due a chiudere in tutta Italia, ognuna con il suo collegamento', async () => {
  const p = apri(elenco([{ province: 'MI', open: 2, undated: 0, next: [vicino, { ...vicino, id: '00000000000000000001', place: 'Assago', deadline: '2026-12-27T09:00:00Z' }] },
    { province: 'RM', open: 1, undated: 1, next: [{ ...vicino, id: '00000000000000000002', deadline: '2026-12-24T11:00:00Z' }] }]))
  await p.passa(0)
  assert.deepEqual(p.nodi.lavagna.tutti('apri-avviso').map(a => new URL(a.href).pathname),
    ['/avvisi/MI-' + vicino.id, '/avvisi/RM-00000000000000000002'])
})

test('due avvisi uguali in tutto ciò che si vede sono una riga con il conto, che apre l’elenco della classe', async () => {
  const gemelli = [{ province: 'MI', open: 2, next: [vicino, { ...vicino, id: '00000000000000000001' }] }]
  const prima = apri(elenco(gemelli))
  await prima.passa(0)
  const scelta = await risposta(gemelli)
  for (const p of [prima, scelta]) {
    const righe = p.nodi.lavagna.tutti('apri-avviso')
    assert.equal(righe.length, 1)
    assert.match(righe[0].textContent, /2 avvisi/)
    assert.equal(righe[0].href, interpelli + '&provincia=MI&classe=A022')
  }
})

test('un avviso parziale resta da verificare per materia anche se l’indice arriva dopo', async () => {
  let arriva
  const p = apri((si, _, url) => {
    if (url.endsWith('index.json')) arriva = () => elenco([{ province: 'MI', open: 1, next: [{ ...vicino, verified: false }] }])(si)
    else elenco([{ province: 'MI', groups: { letters: { open: 1, next: [vicino] } } }])(si)
  })
  p.scegli('MI')
  p.materia('letters')
  await p.passa(0)
  const riga = p.nodi.lavagna.tutti('apri-avviso')[0]
  arriva()
  await p.passa(0)
  assert.equal(p.nodi.lavagna.tutti('apri-avviso')[0], riga)
  assert.match(riga.textContent, /Da verificare/)
  p.materia('')
  p.materia('letters')
  assert.match(p.scritto, /Da verificare/)
})

test('la bacheca tardiva non sostituisce un collegamento già leggibile se i dati coincidono', async () => {
  let arriva
  const p = apri((si, _, url) => {
    if (url.endsWith('index.json')) elenco([{ province: 'MI', open: 1, next: [vicino] }])(si)
    else arriva = () => elenco([{ province: 'MI', groups: { letters: { open: 1, next: [vicino] } } }])(si)
  })
  p.scegli('MI')
  await p.passa(0)
  const prima = p.nodi.lavagna.tutti('apri-avviso')[0]
  arriva()
  await p.passa(0)
  assert.equal(p.nodi.lavagna.tutti('apri-avviso')[0], prima)
})

test('aperti e senza scadenza restano distinti, anche senza aperti e nella somma nazionale', async () => {
  const p = await risposta([{ province: 'MI', open: 3, undated: 4, next: [{ ...vicino, verified: false }] },
    { province: 'RM', open: 0, undated: 1, next: [] }])
  assert.match(p.scritto, /3 aperti · 4 usciti negli ultimi 7 giorni senza scadenza/)
  assert.match(p.scritto, /Nell’app ci sono anche gli avvisi più vecchi da controllare\./)
  assert.match(p.nodi.lavagna.tutti('apri-avviso')[0].textContent, /Da verificare/)
  assert.match(p.nodi.italia.textContent, /3 aperti · 5 usciti negli ultimi 7 giorni senza scadenza/)
  p.scegli('RM')
  await p.passa(0)
  assert.match(p.scritto, /0 aperti · 1 uscito negli ultimi 7 giorni senza scadenza/)
  const solo = await risposta([{ province: 'MI', open: 0, undated: 2, next: [] }])
  assert.match(solo.nodi.italia.textContent, /0 aperti · 2 usciti negli ultimi 7 giorni senza scadenza/)
  for (const undated of [undefined, -1, 0.5, '4']) {
    const vecchio = await risposta([{ province: 'MI', open: 1, next: [vicino], undated }, { province: 'RM', open: 2, undated: 1, next: [] }])
    assert.doesNotMatch(vecchio.scritto + vecchio.nodi.italia.textContent, /senza scadenza|più vecchi/)
  }
})

test('un avviso per identificativo, anche con lo stesso comune e la stessa scadenza o con dati diversi', async () => {
  const altro = { ...vicino, id: 'bd98f3b9159c1b3f9732', place: 'Assago' }
  const p = await risposta(soloBacheca([{ province: 'MI', open: 2, next: [vicino] }], [{ province: 'MI', groups: {
    letters: { open: 2, next: [altro, { ...vicino, hours: 9 }] }
  } }]))
  assert.deepEqual(p.nodi.lavagna.tutti('apri-avviso').map(a => new URL(a.href).pathname),
    [vicino, altro].map(n => '/avvisi/MI-' + n.id))
  const misto = await risposta(soloBacheca([{ province: 'MI', open: 1, next: [avviso(vicino.deadline)] }],
    [{ province: 'MI', groups: { letters: { open: 1, next: [vicino] } } }]))
  assert.deepEqual(misto.nodi.lavagna.tutti('apri-avviso').map(a => new URL(a.href).pathname), ['/avvisi/MI-' + vicino.id])
})

test('la riga per materia usa il suo avviso, un identificativo non testuale apre la classe', async () => {
  const p = apri(soloBacheca([], [{ province: 'MI', groups: { letters: { open: 2,
    next: [vicino, { ...vicino, id: [vicino.id], place: 'Segrate' }] } } }]))
  p.materia('letters')
  p.scegli('MI')
  await p.passa(0)
  const [prima, seconda] = p.nodi.lavagna.tutti('apri-avviso')
  assert.equal(new URL(prima.href).pathname, '/avvisi/MI-' + vicino.id)
  assert.equal(seconda.href, interpelli + '&provincia=MI&classe=A022')
})

test('tutte le classi e la provincia arrivano subito ai pulsanti e al testo finale', async () => {
  const p = apri(() => {})
  p.materia('maths')
  const finale = p.collegamenti[2]
  assert.equal(finale.textContent, 'Apri Cattedra')
  assert.equal(new URL(p.nodi['vai-provincia'].href).searchParams.get('classe'), 'A026,A027,A028,A047')
  p.scegli('MI')
  assert.equal(finale.textContent, 'Apri gli interpelli di Milano')
  for (const a of [...p.collegamenti, p.nodi['vai-provincia']]) {
    const url = new URL(a.href)
    assert.equal(url.searchParams.get('provincia'), 'MI')
    assert.deepEqual(url.searchParams.getAll('classe'), ['A026,A027,A028,A047'])
  }
  assert.equal(new URL(finale.href).pathname, '/interpelli')
  assert.equal(new URL(finale.href).searchParams.get('utm_medium'), 'chiusura')
  p.scegli('AO')
  assert.equal(finale.textContent, "Apri gli interpelli in Valle d'Aosta")
  p.scegli('')
  assert.equal(finale.textContent, 'Apri Cattedra')
  assert.equal(new URL(finale.href).searchParams.has('provincia'), false)
})

test('l’indice pronto si legge subito anche se la bacheca tarda, senza riscrivere la scelta seguente', async () => {
  let arriva
  const p = apri((si, _, url) => {
    if (url.endsWith('index.json')) elenco([{ province: 'MI', open: 1, next: [vicino] }])(si)
    else arriva = () => elenco([{ province: 'MI', groups: {} }])(si)
  })
  await p.passa(0)
  p.scegli('MI')
  await p.passa(0)
  assert.match(p.scritto, /Rozzano/)
  p.scegli('RM')
  arriva()
  await p.passa(0)
  assert.doesNotMatch(p.scritto, /Rozzano/)
})

test('solo la prima risposta con avvisi accende il cerchio, al cambio i dati in memoria sono immediati', async () => {
  const p = apri(soloBacheca([{ province: 'MI', open: 1, next: [vicino] }, { province: 'RM', open: 1, next: [{ ...vicino, place: 'Roma' }] }], []))
  await p.passa(0)
  p.scegli('BA')
  await p.passa(0)
  assert.equal(p.nodi.cerchio.classList.contains('evidenzia'), false)
  p.scegli('MI')
  assert.match(p.scritto, /Rozzano/)
  assert.equal(p.nodi.cerchio.classList.contains('evidenzia'), true)
  p.scegli('RM')
  assert.match(p.scritto, /ore a Roma/)
  assert.equal(p.nodi.cerchio.classList.contains('evidenzia'), false)
})

test('solo l’ultima schermata decodificata può sostituire quella visibile, anche dopo un errore', async () => {
  const html = readFileSync(new URL('../Cattedra/index.html', import.meta.url), 'utf8')
  const codice = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(([, s]) => s.includes('data-screen'))[1]
  class Immagine {
    constructor(width, height) { Object.assign(this, { width, height }) }
    getAttribute(nome) { return String(this[nome]) }
    decode() { return new Promise((ok, no) => attese.push({ ok, no, immagine: this })) }
    replaceWith(altra) { schermata = altra }
  }
  let schermata = Object.assign(new Immagine(720, 1558), { id: 'schermata', src: 'interpelli.webp' })
  const pulsanti = ['oggi', 'punteggio'].map(screen => Object.assign(new Nodo('button'), {
    dataset: { screen }, closest: () => new Nodo('div')
  }))
  const attese = []
  runInNewContext(codice, {
    matchMedia: () => ({ matches: true }),
    document: { getElementById: () => schermata, querySelectorAll: () => pulsanti },
    Image: Immagine
  })
  const prima = pulsanti[0].premi(), ultima = pulsanti[1].premi()
  assert.equal(schermata.src, 'interpelli.webp')
  attese[1].ok()
  await ultima
  attese[0].ok()
  await prima
  assert.equal(schermata, attese[1].immagine)
  assert.deepEqual([schermata.id, schermata.width, schermata.height], ['schermata', 720, 1558])
  assert.equal(schermata.src, '/Cattedra/assets/app/punteggio.webp')
  assert.equal(pulsanti[1].getAttribute('aria-pressed'), 'true')
  const errore = pulsanti[0].premi()
  attese[2].no(new Error('immagine assente'))
  await errore
  assert.equal(schermata.src, '/Cattedra/assets/app/punteggio.webp')
  assert.match(schermata.alt, /Punteggio/)
  const oggi = pulsanti[0].premi()
  attese[3].ok()
  await oggi
  assert.equal(schermata, attese[3].immagine)
  assert.match(schermata.srcset, /oggi-360\.webp 360w/)
})

const va = [{ province: 'VA', open: 3, institutions: 103, hostsOk: 84, next: [avviso('2026-12-30T22:59:00Z', 24, 'BUSTO ARSIZIO', 'ADEE')] }]
const vaBacheca = [{ province: 'VA', groups: {
  primary: { open: 1, next: [avviso('2026-12-22T22:59:59.999Z', 24, 'CUVEGLIO', 'EEEE')] },
  support: { open: 3, next: [avviso('2026-12-22T22:59:59.999Z', 24, 'CUVEGLIO', 'ADEE'),
    avviso('2026-12-30T22:59:00Z', 24, 'BUSTO ARSIZIO', 'ADEE'), avviso('2026-12-30T22:59:00Z', 24, 'BUSTO ARSIZIO', 'ADEE')] },
} }]

test('con «qualsiasi materia» si vedono i più urgenti di ogni materia, senza doppioni fra materie', async () => {
  const p = apri(soloBacheca(va, vaBacheca))
  p.scegli('VA')
  await p.passa(240)
  assert.deepEqual(p.nodi.lavagna.tutti('cosa').map(n => n.testo),
    ['24 ore a Cuveglio', '24 ore a Busto Arsizio'])
  assert.match(p.nodi.lavagna.tutti('apri-avviso')[1].textContent, /2 avvisi/)
  assert.equal(p.nodi.lavagna.tutti('conto')[0].textContent, '3 interpelli aperti a Varese')
})

test('la frase nomina materia e provincia', async () => {
  const p = apri(soloBacheca(va, vaBacheca))
  p.scegli('VA')
  p.materia('support')
  await p.passa(240)
  assert.equal(p.nodi.lavagna.tutti('conto')[0].textContent, 'Sul sostegno, a Varese, 3 interpelli aperti')
  p.materia('primary')
  await p.passa(240)
  assert.equal(p.nodi.lavagna.tutti('conto')[0].textContent, 'Alla primaria, a Varese, 1 interpello aperto')
})

test('una provincia senza interpelli dice quante scuole legge', async () => {
  const p = apri(soloBacheca([{ province: 'PV', open: 0, next: [], institutions: 52, hostsOk: 41 }], [{ province: 'PV', groups: {} }]))
  p.scegli('PV')
  await p.passa(240)
  assert.equal(p.scritto, 'Adesso non vedo interpelli aperti a Pavia. Leggo 41 scuole su 52.')
})

test('una riga si tocca: apre il suo avviso se l’elenco ne dà l’identificativo, altrimenti la sua classe', async () => {
  const id = 'e133cede4a0d4c023de7'
  const p = await risposta([{ province: 'MI', open: 3, next: [{ ...avviso('2026-12-23T09:00:00Z'), id },
    { ...avviso('2026-12-23T10:00:00Z', 6, 'Assago', 'A028'), id: '../x' }, avviso('2026-12-23T11:00:00Z', 6, 'Segrate', null)] }])
  const righe = p.nodi.lavagna.tutti('riga-posto').map(riga => riga.figli[0])
  const utm = '?utm_source=sito&utm_medium=provincia&utm_campaign=cattedra'
  const elencoMI = 'https://cattedra.pages.dev/interpelli' + utm + '&provincia=MI&classe='
  assert.deepEqual(righe.map(a => [a.tag, a.href]), [['a', 'https://cattedra.pages.dev/avvisi/MI-' + id + utm],
    ['a', elencoMI + 'A028'], ['a', elencoMI + 'TUTTE']])
})

test('ogni pulsante che apre l’app porta provincia e materia', async () => {
  const utm = medium => '?utm_source=sito&utm_medium=' + medium + '&utm_campaign=cattedra'
  const app = 'https://cattedra.pages.dev'
  const p = apri(soloBacheca(va, vaBacheca))
  await p.passa(0)
  assert.equal(p.collegamenti[0].href, app + '/' + utm('testata'))
  p.scegli('VA')
  assert.equal(p.collegamenti[0].href, app + '/interpelli' + utm('testata') + '&provincia=VA&classe=TUTTE')
  assert.equal(p.collegamenti[1].href, app + '/punteggio' + utm('anteprima') + '&provincia=VA')
  assert.equal(p.nodi['vai-provincia'].href, pagina('VA'))
  p.materia('educator')
  assert.equal(p.collegamenti[0].href, app + '/interpelli' + utm('testata') + '&provincia=VA&classe=PPPP')
  assert.equal(p.collegamenti[1].href, app + '/punteggio' + utm('anteprima') + '&provincia=VA&classe=PPPP')
  assert.equal(p.nodi['vai-provincia'].href, app + '/interpelli' + utm('provincia') + '&provincia=VA&classe=PPPP')
  p.materia('')
  p.scegli('')
  assert.equal(p.collegamenti[0].href, app + '/' + utm('testata'))
  assert.equal(p.nodi['vai-provincia'].href, interpelli)
})

test('la provincia scelta si ritrova alla visita seguente; una sigla sconosciuta o la memoria bloccata no', async () => {
  const p = apri(elenco(quattro))
  await p.passa(0)
  p.scegli('RM')
  assert.equal(p.memoria.get('cattedra-provincia'), 'RM')
  const torna = apri(elenco(quattro), adesso, { salvata: 'RM' })
  await torna.passa(0)
  await torna.passa(240)
  assert.equal(torna.nodi.provincia.value, 'RM')
  assert.match(torna.scritto, /900 interpelli aperti a Roma$/)
  for (const opzioni of [{ salvata: 'ZZ' }, { senzaMemoria: true }]) {
    const nuovo = apri(elenco(quattro), adesso, opzioni)
    await nuovo.passa(0)
    assert.equal(nuovo.nodi.provincia.value, '')
    nuovo.scegli('RM')
    await nuovo.passa(240)
    assert.match(nuovo.scritto, /900 interpelli aperti a Roma$/)
  }
})

test('la materia prima della provincia chiede la provincia, senza leggere la materia come un guasto', async () => {
  const p = apri(elenco(quattro))
  await p.passa(0)
  p.materia('support')
  await p.passa(0)
  assert.equal(p.scritto, 'Sul sostegno: scegli la provincia e qui scrivo gli interpelli aperti.')
})

test('scorrendo, voci e cifre dell’esempio restano scritte: si disegna solo la riga', () => {
  const score = readFileSync(new URL('../Cattedra/assets/punteggio.js', import.meta.url), 'utf8')
  const linea = new Nodo('path'), righe = [new Nodo('div'), new Nodo('div')]
  const cifre = [new Nodo('path'), new Nodo('path')]
  for (const path of cifre) path.getTotalLength = () => 0
  const totale = new Nodo('svg')
  totale.append(...cifre)
  const tratto = Object.assign(new Nodo('div'), { clientHeight: 1000 })
  tratto.getBoundingClientRect = () => ({ top: 24 })
  tratto.classList.add('scorre')
  const sezione = Object.assign(new Nodo('section'), {
    querySelector: selettore => selettore === '.conto-scroll' ? tratto : selettore === '.riga-gps path' ? linea
      : selettore === '.lavagna-gps' ? { offsetHeight: 500 } : new Nodo('div'),
    querySelectorAll: selettore => selettore === '.addendi > div' ? righe : [],
  })
  const punti = new Nodo('span', '57,00 punti')
  runInNewContext(score, {
    Intl, document: { getElementById: id => ({ 'totale-gps': { querySelector: () => totale }, 'punti-gps': punti, punteggio: sezione })[id] },
    CSS: { supports: () => true }, matchMedia: () => ({ matches: false, addEventListener() {} }), innerHeight: 900,
    addEventListener() {}, location: { hash: '' }, requestAnimationFrame: disegna => disegna(), cancelAnimationFrame() {},
    ResizeObserver: class { observe() {} },
    IntersectionObserver: class { constructor(cb) { this.cb = cb } observe() { this.cb([{ isIntersecting: true }]) } },
  })
  assert.equal(linea.style.strokeDashoffset, '1', 'lo scorrimento è all’inizio')
  for (const riga of righe) assert.ok(!riga.style.clipPath)
  for (const cifra of cifre) assert.ok(!cifra.style.opacity && !cifra.style.strokeDashoffset)
})

test('il pulsante grande dice dove porta', async () => {
  const p = apri(soloBacheca(va, vaBacheca))
  const scritta = () => p.nodi['vai-provincia'].textContent
  await p.passa(0)
  assert.equal(scritta(), 'Guarda tutti gli interpelli aperti')
  p.scegli('VA')
  assert.equal(scritta(), 'Apri gli interpelli di Varese')
  p.materia('maths')
  assert.equal(scritta(), 'Apri matematica a Varese')
  p.materia('support')
  assert.equal(scritta(), 'Apri gli interpelli sul sostegno a Varese')
  p.scegli('')
  assert.equal(scritta(), 'Apri gli interpelli sul sostegno')
  p.materia('letters')
  assert.equal(scritta(), 'Apri gli interpelli di lettere')
  p.materia('')
  assert.equal(scritta(), 'Guarda tutti gli interpelli aperti')
})

test('una materia senza risultati offre l’elenco della sola provincia e le scuole lette', async () => {
  const p = apri(soloBacheca([{ province: 'PV', open: 2, next: [], institutions: 52, hostsOk: 41 }], [{ province: 'PV', groups: {} }]))
  p.scegli('PV')
  p.materia('maths')
  await p.passa(240)
  assert.match(p.scritto, /Leggo 41 scuole su 52\./)
  const link = p.nodi.lavagna.tutti('testo')[0]
  assert.equal(link.textContent, 'Apri gli interpelli di Pavia')
  assert.equal(link.href, pagina('PV'))
})

test('le scuole lette si dicono anche quando ci sono righe; senza rete i dati sono quelli già letti', async () => {
  const rete = { onLine: true }
  const p = apri(elenco([{ province: 'MI', open: 1, next: [vicino], institutions: 331, hostsOk: 226 }]), adesso, { rete })
  p.scegli('MI')
  await p.passa(240)
  assert.match(p.scritto, /Leggo 226 scuole su 331\./)
  assert.doesNotMatch(p.scritto, /Senza rete/)
  rete.onLine = false
  p.ritorna(3 * 36e5)
  await p.passa(0)
  assert.equal(indici(p), 1)
  p.scegli('MI')
  assert.match(p.scritto, /Senza rete: questi sono i dati già letti\./)
})

test('«lingue» dice quali comprende e la classe precisa si sceglie nell’app', () => {
  const html = readFileSync(new URL('../Cattedra/index.html', import.meta.url), 'utf8')
  assert.match(html, /<option value="languages">lingue \(inglese, francese, spagnolo…\)<\/option>/)
  assert.match(html, /id="nota-materia">La classe precisa si sceglie nell’app\./)
  const p = apri(() => {})
  p.nodi.materia.value = 'languages'
  p.nodi.materia.selectedOptions = [{ textContent: 'lingue (inglese, francese, spagnolo…)' }]
  p.nodi.materia.premi()
  assert.equal(p.nodi['nome-materia'].textContent, 'lingue')
  assert.equal(p.nodi['nota-materia'].textContent, 'Lingue: inglese, francese, spagnolo… La classe precisa si sceglie nell’app.')
  assert.equal(p.nodi['vai-provincia'].textContent, 'Apri gli interpelli di lingue')
})
