/* The invented project shown on the page, and the markup made from it.
   Everything here is text in, text out: index.html carries the same markup,
   so the page reads complete before the script, or without it. */

import { escape } from './grafo.js'

export const PEOPLE = {
  N: ['Nora', 'NL', '#8a5a12'], T: ['Tomas', 'TR', '#3b5fa8'], I: ['Ines', 'IM', '#a3417f'],
  K: ['Kofi', 'KM', '#0a6e5c'], Y: ['Yuki', 'YA', '#6a4fb0'],
}
export const face = w => `<span class="av" style="background:${PEOPLE[w][2]}" aria-hidden="true">${PEOPLE[w][1]}</span>`

/* Names are road signs: filled when local, outlined on the server. */
export const sign = r => {
  const at = `class="sign${r.o ? ' o' : ''}" style="--c:var(--l${r.c})" data-b="${r.n}"`
  return r.drag ? `<button type="button" ${at} aria-label="${r.n}: merge or move it onto main">${r.n}</button>` : `<span ${at}>${r.n}</span>`
}
/* A message is one string, or [what fits on a phone, the rest]. */
const message = m => Array.isArray(m) ? `${escape(m[0])}<span class="more">${escape(m[1])}</span>` : escape(m)
export const rowBody = c => `<span class="m">${c.r ? `<span class="signs">${c.r.map(sign).join('')}</span>` : ''}${c.f ? `<button type="button" class="msg" aria-expanded="false">${message(c.m)}</button>` : `<span class="msg">${message(c.m)}</span>`}</span>`
  + (c.w ? `<span class="who">${face(c.w)}<span>${PEOPLE[c.w][0]}</span></span><span class="sha">${c.s || ''}</span><span class="ago">${c.t}</span>` : '')
export const rowsHTML = (rows, sel) => rows.map((c, k) => `<li class="row${c.i === sel ? ' sel' : ''}" data-i="${c.i}" style="--k:${k}">${rowBody(c)}</li>`).join('')

/* The example project, "meridian": a weather station site. Invented.
   Commit c adds a line to units.ts where main adds another, and b takes it out again:
   so the merge is clean and the rebase, which replays c, stops there. */
export const HISTORY = [
  { i: 'a', l: 0, p: ['d'], m: ['Show the station name', ' in the tab title'], w: 'T', t: '2 h ago', s: 'f20c1ab', r: [{ n: 'main', c: 0 }, { n: 'origin/main', c: 0, o: 1 }],
    f: [['M', 'src/station/title.ts', 3, 1], ['M', 'src/units.ts', 1, 0]], d: [['-', "document.title = 'Meridian'"], ['+', 'document.title = `${station.name}, Meridian`'], ['+', 'watch(station, updateTitle)']] },
  { i: 'b', l: 1, p: ['c'], m: ['Draw the wind rose', ' from hourly averages'], w: 'N', t: '3 h ago', s: '9d41e07', h: 1, r: [{ n: 'feature/wind-rose', c: 1, drag: 1 }],
    f: [['A', 'src/wind/rose.ts', 24, 0], ['M', 'src/station/panel.vue', 1, 1], ['M', 'src/units.ts', 0, 1]], d: [[' ', '<section class="wind">'], ['-', '  <WindList :data="wind" />'], ['+', '  <WindRose :data="wind" />'], [' ', '</section>']] },
  { i: 'c', l: 1, p: ['f'], m: 'Group wind samples by sector', w: 'N', t: '5 h ago', s: '51be2c9',
    f: [['A', 'src/wind/sectors.ts', 11, 0], ['M', 'src/units.ts', 1, 0]], d: [['+', 'export const sector = (s, width) =>'], ['+', '  Math.round(s.degrees / width) % (360 / width)']] },
  { i: 'd', l: 0, p: ['g', 'e'], m: 'Merge fix/timezone-drift', w: 'I', t: 'yesterday', s: 'c07a83d',
    f: [['M', 'src/sun/times.ts', 4, 2], ['A', 'src/sun/times.test.ts', 18, 0]], d: [[' ', 'export function sunrise(station, day) {'], ['-', '  return at(day, localZone())'], ['+', '  return at(day, station.timeZone)'], [' ', '}']] },
  { i: 'e', l: 2, p: ['h'], m: ['Read sunrise', ' in the station’s time zone'], w: 'I', t: 'yesterday', s: '2e95f1b', r: [{ n: 'fix/timezone-drift', c: 2 }],
    f: [['M', 'src/sun/times.ts', 4, 2]], d: [['-', '  return at(day, localZone())'], ['+', '  return at(day, station.timeZone)']] },
  { i: 'f', l: 1, p: ['g'], m: ['Add the wind sensor', ' to the station model'], w: 'N', t: 'yesterday', s: 'e18d440',
    f: [['M', 'src/station/model.ts', 5, 0]], d: [[' ', 'export interface Station {'], ['+', '  wind?: WindSensor'], [' ', '  timeZone: string']] },
  { i: 'g', l: 0, p: ['i'], m: 'Release 2.4.0', w: 'K', t: '2 days ago', s: '70c2b6e', r: [{ n: 'v2.4.0', c: 4 }],
    f: [['M', 'package.json', 1, 1]], d: [['-', '"version": "2.3.2",'], ['+', '"version": "2.4.0",']] },
  { i: 'h', l: 2, p: ['i'], m: ['Reproduce the drift', ' with a failing test'], w: 'I', t: '2 days ago', s: 'b3f7705',
    f: [['A', 'src/sun/times.test.ts', 18, 0]], d: [['+', "test('sunrise follows the station', () => {"], ['+', '  expect(sunrise(tromso, june)).toBeNull()'], ['+', '})']] },
  { i: 'i', l: 0, p: ['k', 'j'], m: 'Merge feature/offline-cache', w: 'K', t: '3 days ago', s: '1d6a9f2',
    f: [['A', 'src/store/readings.ts', 32, 0], ['M', 'src/main.ts', 2, 0]], d: [['+', "import { restore } from './store/readings'"], ['+', 'await restore()']] },
  { i: 'j', l: 3, p: ['l'], m: ['Keep readings', ' when the network drops'], w: 'Y', t: '4 days ago', s: '88e0c31',
    f: [['M', 'src/store/readings.ts', 9, 1]], d: [['-', '  throw error'], ['+', '  return lastKnown(station)']] },
  { i: 'k', l: 0, p: ['m'], m: ['Speed up the map', ' when zoomed out'], w: 'T', t: '4 days ago', s: 'a54f0d8',
    f: [['M', 'src/map/tiles.ts', 6, 3]], d: [['-', 'const tiles = all()'], ['+', 'const tiles = visible(zoom)']] },
  { i: 'l', l: 3, p: ['n'], m: 'Store readings in IndexedDB', w: 'Y', t: '5 days ago', s: '6cb21e4',
    f: [['A', 'src/store/readings.ts', 24, 0]], d: [['+', "const db = await open('readings')"]] },
]

const swap = (rows, id, change) => rows.map(c => c.i === id ? { ...c, ...change } : c)
const signs = id => HISTORY.find(c => c.i === id).r

/* What a merge of feature/wind-rose into main would leave. */
export function merged(done) {
  let rows = swap(HISTORY, 'b', { h: 0 })
  if (done) rows = swap(rows, 'a', { r: signs('a').slice(1) })
  return [{ i: 'z', l: 0, p: ['a', 'b'], h: 1, m: 'Merge feature/wind-rose', w: 'N', t: done ? 'now' : 'preview', s: done ? 'e5a90c1' : '', r: done ? signs('a').slice(0, 1) : null }, ...rows]
}

/* What a rebase would leave: the same three commits, on top of main, still in their colour. */
export function moved(started, finished = false) {
  const parent = { b: 'c', c: 'f', f: 'a' }, sha = { b: '93bf2e1', c: 'c3845fa', f: 'a7c30de' }
  const mine = ['b', 'c', 'f'].map(id => ({ ...HISTORY.find(c => c.i === id), l: 0, c: 1, p: [parent[id]],
    h: +(id === (started && !finished ? 'f' : 'b')),
    t: !started ? 'preview' : finished || id === 'f' ? 'now' : id === 'c' ? 'conflict' : 'waiting',
    s: started && (finished || id === 'f') ? sha[id] : '' }))
  return [...mine, ...HISTORY.filter(c => !parent[c.i])]
}

/* The branch and the two sides of the conflict belong to the same operation. */
export class BranchDemo {
  state = 'idle'
  kept = []
  before = null

  reset() {
    this.confirm('idle')
  }
  confirm(mode) {
    this.state = mode
    this.kept = []
    this.before = null
  }
  /* A preview starts from the untouched history. Cancelling it brings back what was there. */
  hold() {
    if (!this.before || this.kept.length) this.before = { state: this.state === 'preview' ? 'idle' : this.state, kept: this.kept }
    this.state = 'idle'
    this.kept = []
  }
  cancel() {
    if (this.before && !this.kept.length) Object.assign(this, this.before)
    else this.state = 'idle'
    this.before = null
  }
  keep(id) {
    if (this.merged) return
    if (this.finished) this.state = 'rebase'
    this.kept = this.kept.includes(id) ? this.kept.filter(k => k !== id) : [...this.kept, id]
  }
  continue() {
    if (this.finished) this.confirm('rebase')
    else if (this.kept.length) this.state = 'finished'
  }
  get merged() { return this.state === 'merge' }
  get finished() { return this.state === 'finished' }
  get rows() {
    if (this.merged) return merged(true)
    if (this.finished) return moved(true, true)
    if (this.state === 'rebase') return this.kept.length ? swap(moved(true), 'c', { t: 'solved' }) : moved(true)
    return HISTORY
  }
}

/* ---------- Lines into the commit ---------- */
export const CHANGES = [
  ['src/wind/rose.ts', [
    [' ', 'export function windRose(samples) {'],
    ['-', '  const n = new Array(8).fill(0)'],
    ['+', '  const n = new Array(16).fill(0)'],
    [' ', '  for (const s of samples) {'],
    ['-', '    n[sector(s, 45)] += s.speed'],
    ['+', '    if (s.speed < CALM) continue'],
    ['+', '    n[sector(s, 22.5)] += s.speed'],
    [' ', '  }'],
    [' ', '  return n'],
    [' ', '}'],
  ]],
  ['src/units.ts', [
    [' ', 'export const CALM = 0.5'],
    ['+', 'export const toKnots = v => v * 1.94'],
    ['+', "console.log('debug units')"],
  ]],
]
export const START = ['0-1', '0-2']
const KIND = { '+': ' add', '-': ' del', ' ': '' }
const SPOKEN = { '+': 'Added', '-': 'Removed' }
export const line = ([s, text]) => `<div class="l${KIND[s]}" data-s="${s}">${escape(text) || ' '}</div>`
export const lines = n => `${n} line${n === 1 ? '' : 's'}`

export const sheetHTML = (taken, done = new Set()) => CHANGES.map(([file, diff], f) => {
  const left = diff.filter(([s], k) => s !== ' ' && !done.has(`${f}-${k}`)).length
  return `<h3>${file} <span>${left ? lines(left) + ' changed' : 'nothing left'}</span></h3><div class="code">${diff.map(([s, text], k) => {
    const id = `${f}-${k}`
    if (s === ' ') return line([s, text])
    return `<button type="button" class="l${KIND[s]}${done.has(id) ? ' done' : ''}" data-s="${s}" data-k="${id}" aria-pressed="${taken.has(id)}" aria-label="${SPOKEN[s]}: ${escape(text.trim())}">${escape(text)}</button>`
  }).join('')}</div>`
}).join('')

export const takenHTML = taken => CHANGES.map(([file, diff], f) => {
  const mine = diff.map((l, k) => [l, `${f}-${k}`]).filter(([, id]) => taken.has(id))
  return mine.length ? `<h4>${file}</h4><div class="code">${mine.map(([l, id]) => line(l).replace('data-s', `data-k="${id}" data-s`)).join('')}</div>` : ''
}).join('') || '<p class="none">Nothing taken yet. Click a green or red line.</p>'

export const CHAIN = [
  { i: 'new', l: 0, p: ['b'], c: 1, h: 1, m: 'This commit' },
  { i: 'b', l: 0, p: ['c'], c: 1, m: 'Draw the wind rose' },
  { i: 'c', l: 0, p: ['f'], c: 1, m: 'Group wind samples' },
]
export const label = c => `<span>${c.t ? `<b>${escape(c.m)}</b>${c.t}` : escape(c.m)}</span>`
const across = rows => rows.map((c, k) => `<li class="row" data-i="${c.i}" style="--k:${k}">${label(c)}</li>`).join('')
export const chainHTML = () => across([...CHAIN].reverse())

/* ---------- Conflict ---------- */
export const SIDES = {
  mine: { n: 'feature/wind-rose', c: 1, who: 'Nora, 5 h ago', text: 'export const toKnots = v => v * 1.94' },
  main: { n: 'main', c: 0, who: 'Tomas, 2 h ago', text: 'export const toKmh = v => v * 3.6' },
}
export const sidesHTML = kept => Object.entries(SIDES).map(([id, s]) => {
  const on = kept.includes(id)
  return `<div class="half${on ? ' on' : ''}" data-side="${id}" style="--c:var(--l${s.c})"><div class="head">${sign(s)}<span>${s.who}</span><button type="button" class="btn js-only" aria-pressed="${on}">${on ? 'Kept' : 'Keep this'}</button></div><div class="code">${line([' ', 'export const CALM = 0.5'])}${line(['+', s.text])}</div></div>`
}).join('\n    ')
export const resultHTML = kept => line([' ', "import type { Unit } from './types'"]) + line([' ', 'export const CALM = 0.5'])
  + kept.map(id => line(['+', SIDES[id].text]).replace('data-s', `data-from="${id}" data-s`)).join('')

/* ---------- Versions of a file ---------- */
export const VERSIONS = [
  { i: '0', m: 'Start the wind rose', w: 'N', t: '15 Dec', s: 'b70e2f4' },
  { i: '1', m: 'Scale the rose to its longest arm', w: 'N', t: '16 Dec', s: '2c6d9a8' },
  { i: '2', m: 'Show wind in knots', w: 'I', t: '17 Dec', s: '8f02ad6' },
  { i: '3', m: 'Count wind in sixteen sectors', w: 'N', t: '19 Dec', s: '4be1f07' },
  { i: '4', m: 'Leave calm samples out', w: 'T', t: '20 Dec', s: 'c93a51e' },
  { i: '5', m: 'Report how often it is calm', w: 'N', t: '22 Dec', s: '07d4e8b' },
].map((v, k) => ({ ...v, l: 0, c: 1, p: [String(k - 1)] }))
export async function playAll(put, advance) {
  put(0)
  for (let n = 1; n < VERSIONS.length; n++) if (!await advance(n)) return
}
/* Each line lives from one version up to, not including, another. */
export const FILM = [
  ['export function windRose(samples) {', 0, 9],
  ['  const n = new Array(8).fill(0)', 0, 3],
  ['  const n = new Array(16).fill(0)', 3, 9],
  ['  for (const s of samples) {', 0, 9],
  ['    if (s.speed < CALM) continue', 4, 9],
  ['    n[sector(s, 45)] += s.speed', 0, 2],
  ['    n[sector(s, 45)] += toKnots(s)', 2, 3],
  ['    n[sector(s, 22.5)] += toKnots(s)', 3, 9],
  ['  }', 0, 9],
  ['  const top = Math.max(...n)', 1, 9],
  ['  return n', 0, 1],
  ['  return n.map(v => v / top)', 1, 9],
  ['}', 0, 9],
  ['', 5, 9],
  ['export function calmShare(samples) {', 5, 9],
  ['  const calm = samples.filter(isCalm)', 5, 9],
  ['  return calm.length / samples.length', 5, 9],
  ['}', 5, 9],
]
export const isNew = ([, from], v) => from === v && v > 0
export const filmHTML = v => FILM.map(l => {
  const html = line([isNew(l, v) ? '+' : ' ', l[0]])
  return l[1] <= v && v < l[2] ? html : html.replace('>', ' style="height:0;opacity:0">')
}).join('')
export const whoHTML = v => `${face(VERSIONS[v].w)}${PEOPLE[VERSIONS[v].w][0]}, ${VERSIONS[v].t}, version ${v + 1} of ${VERSIONS.length}`
export const restore = v => `git restore -s ${VERSIONS[v].s} src/wind/rose.ts`
export const versionsHTML = () => across(VERSIONS)

/* ---------- The branch that comes back ---------- */
export const TIDES = [
  { i: 't3', l: 1, c: 3, p: ['t2'], m: 'Warn before a spring tide', r: [{ n: 'experiment/tides', c: 3 }] },
  { i: 't2', l: 1, c: 3, p: ['t1'], m: 'Draw the tide as a curve' },
  { i: 'm1', l: 0, p: ['m2'], m: 'Show the station name', r: [{ n: 'main', c: 0 }] },
  { i: 't1', l: 1, c: 3, p: ['m2'], m: 'Read the tide tables' },
  { i: 'm2', l: 0, p: ['m3'], m: 'Merge fix/timezone-drift' },
  { i: 'm3', l: 0, p: ['m4'], m: 'Release 2.4.0' },
  { i: 'm4', l: 0, p: ['m5'], m: 'Merge feature/offline-cache' },
  { i: 'm5', l: 0, p: ['m6'], m: 'Speed up the map' },
  { i: 'm6', l: 0, p: ['m7'], m: 'Round the pressure' },
  { i: 'm7', l: 0, p: ['m8'], m: 'Update the station list' },
  { i: 'm8', l: 0, p: ['m9'], m: 'Load the map tiles last' },
]
