/* The five things to try on the page. All of them use the graph in grafo.js;
   the text and the markup come from esempi.js. */

import { Graph, SIZES, calm, fly, link } from './grafo.js'
import {
  CHAIN, FILM, HISTORY, SIDES, START, TIDES, VERSIONS, isNew, label, line, lines, merged, moved,
  resultHTML, restore, rowBody, sheetHTML, takenHTML, whoHTML,
} from './esempi.js'

const $ = (at, root = document) => root.querySelector(at)
const phone = matchMedia('(max-width: 760px)')
const wait = ms => new Promise(done => setTimeout(done, ms))
const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
/* A live region speaks only when its text is really different. */
const say = (el, text) => { if (el.textContent !== text) el.textContent = text }
const slideFrom = (el, dy) => { if (dy && !calm()) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' }) }
/* Keeps the place of something that is still flying towards it. */
const hold = el => { if (!calm()) el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 370 }) }
const undoKey = e => e.key.toLowerCase() === 'z' && !e.shiftKey && (e.ctrlKey || e.metaKey)

/* ---------- 1. Drag a branch and see the future ---------- */
{
  const root = $('#try'), box = $('.graph', root), card = $('.card', root), toast = $('.toast', root), open = $('.open', root)
  const tether = $('.tether path', root), says = $('.hero [data-says]')
  const FROM = 'feature/wind-rose', TO = 'main'
  const graph = new Graph(box, { size: () => phone.matches ? SIZES.small : SIZES.wide, body: rowBody, onframe: unfold })
  const HOW = {
    merge: { title: 'Merge into main', what: 'Adds 1 commit, keeps the 3 you made', expect: 'No conflicts expected', go: 'Merge', ghosts: ['z'], rows: merged,
      cmd: `git switch ${TO}\ngit merge ${FROM}`,
      said: 'The dashed line is the merge that would be made. Nothing has changed yet.' },
    rebase: { title: 'Move on top of main', what: 'Rewrites 3 commits, none pushed yet', expect: '1 conflict expected in src/units.ts', go: 'Rebase', ghosts: ['b', 'c', 'f'], rows: moved,
      cmd: `git rebase ${TO}`,
      said: 'The dashed stops are your 3 commits, moved on top of main. One of them will need you. Nothing has changed yet.' },
  }
  let state = 'idle', mode = 'merge', opened = null, shown = null, lifted = null, run = 0, playing = false, touched = false

  const branch = () => $(`.rows [data-b="${FROM}"]`, box)
  const target = () => $(`.rows [data-b="${TO}"]`, box)
  const spot = el => {
    const a = el.getBoundingClientRect(), b = box.getBoundingClientRect()
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }
  }
  const show = (el, on) => { el.classList.toggle('on', on); el.inert = !on }

  function foot(name, colour, text, push, warn = false) {
    const f = $('.foot', root), b = $('[data-branch]', f)
    b.textContent = name
    b.style.setProperty('--fc', `var(--l${colour})`)
    $('[data-pending]', f).textContent = text
    $('.saved', f).hidden = warn
    f.classList.toggle('warn', warn)
    $('[data-count]', root).textContent = push
  }

  function idle(message) {
    state = 'idle'
    close()
    show(card, false)
    show(toast, false)
    foot(FROM, 1, '3 commits to push', 3)
    if (message) say(says, message)
    graph.show(HISTORY, { sel: 'b' })
  }

  function preview(next) {
    state = 'preview'
    mode = next
    close()
    const how = HOW[mode], expect = $('[data-expect]', card)
    $('[data-title]', card).textContent = how.title
    $('[data-what]', card).textContent = how.what
    expect.textContent = how.expect
    expect.classList.toggle('warn', mode === 'rebase')
    $('[data-cmd]', card).textContent = how.cmd
    $('[data-go]', card).textContent = how.go
    $(`[value=${mode}]`, card).checked = true
    show(card, true)
    say(says, how.said)
    graph.show(how.rows(), { ghosts: how.ghosts, sel: how.ghosts[0] })
  }

  function confirm() {
    state = 'done'
    show(card, false)
    const rebase = mode === 'rebase'
    graph.show(HOW[mode].rows(true), { ghosts: rebase ? ['b', 'c'] : [], sel: rebase ? 'c' : 'z' })
    if (rebase) foot(FROM, 1, 'Rebasing, 1 conflict to solve', 3, true)
    else foot(TO, 0, '4 commits to push', 4)
    const text = rebase ? 'Stopped at a conflict in src/units.ts' : 'Merged feature/wind-rose into main'
    $('[data-done]', toast).textContent = text
    $('[data-solve]', toast).hidden = !rebase
    show(toast, true)
    say(says, rebase ? `${text}, as expected. Solve it further down, or press Undo.` : `${text}. Undo puts everything back.`)
  }

  /* A commit opens inside the line: the rows below make room and the lines stretch. */
  function close() {
    if (!opened) return
    $(`[data-i="${opened}"] .msg`, box)?.setAttribute('aria-expanded', 'false')
    opened = null
  }
  function toggle(id) {
    const c = HISTORY.find(c => c.i === id), was = opened
    close()
    if (was === id) return graph.show(HISTORY, { sel: 'b' })
    opened = shown = id
    $(`[data-i="${id}"] .msg`, box).setAttribute('aria-expanded', 'true')
    const tint = { A: 'addc', D: 'delc', M: 'ac' }, small = phone.matches
    open.innerHTML = `<ul>${c.f.map(([k, file, add, del]) => `<li><b style="color:var(--${tint[k]})">${k}</b>${small ? file.replace('src/', '') : file}<span>+${add} −${del}</span></li>`).join('')}</ul><div class="code">${c.d.map(line).join('')}</div>`
    const gap = Math.max(c.f.length * 28 + 32, small ? 0 : c.d.length * 22 + 40)
    graph.show(HISTORY, { sel: id, open: id, gap })
  }
  function unfold(now, size) {
    if (!shown) return
    const at = now.get(shown), next = now.get(graph.rows[graph.rows.findIndex(c => c.i === shown) + 1]?.i)
    const room = at && next ? next.y - at.y - size.h : 0
    open.hidden = room < 10
    if (open.hidden) { if (!opened) shown = null } else Object.assign(open.style, { top: `${at.y + size.h / 2 + 4}px`, height: `${room - 8}px` })
  }

  function lift() {
    if (opened) { close(); graph.show(HISTORY, { sel: 'b' }, true) }
    const sign = branch(), home = spot(sign), el = document.createElement('span')
    el.className = 'sign lift'
    el.style.setProperty('--c', 'var(--l1)')
    el.textContent = FROM
    box.append(el)
    sign.classList.add('gone')
    lifted = { el, home }
    move(home.x, home.y)
  }
  function move(x, y) {
    const { el, home } = lifted, m = spot(target()), from = graph.now.get('b')
    Object.assign(lifted, { x, y, hot: x < m.x + m.w + 40 && x + home.w > m.x - 40 && y < m.y + m.h + 14 && y + home.h > m.y - 14 })
    el.style.transform = `translate(${x}px,${y}px)`
    target().classList.toggle('hot', lifted.hot)
    /* The line follows the hand. */
    tether.setAttribute('d', `M${from.x} ${from.y}Q${(from.x + x) / 2} ${from.y} ${x} ${y + home.h / 2}`)
  }
  function drop() {
    if (!lifted) return
    lifted.el.remove()
    lifted = null
    tether.removeAttribute('d')
    branch()?.classList.remove('gone')
    target()?.classList.remove('hot')
  }
  function glide(to, ms, bow, me) {
    if (calm()) { move(to.x, to.y); return Promise.resolve(true) }
    const { x, y } = lifted, T = performance.now()
    return new Promise(done => {
      const step = n => {
        if (me !== run || !lifted) return done(false)
        const t = clamp((n - T) / ms, 0, 1), q = t * t * (3 - 2 * t)
        move(x + (to.x - x) * q + Math.sin(q * Math.PI) * bow, y + (to.y - y) * q)
        if (t < 1) requestAnimationFrame(step)
        else done(true)
      }
      requestAnimationFrame(step)
    })
  }
  /* The same trip without a drag: for a click, a key, and the first showing. */
  async function carry(ms) {
    const me = ++run
    lift()
    const m = spot(target())
    if (!await glide({ x: m.x + 18, y: m.y + 8 }, ms, 40, me)) return false
    await wait(calm() ? 0 : 160)
    if (me !== run) return false
    drop()
    preview('merge')
    return true
  }
  const visible = el => el.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' })

  /* Any sign of life from the visitor ends the showing: a hand on the card keeps it, elsewhere it starts clean. */
  function takeOver(e) {
    touched = true
    if (!playing) return
    playing = false
    run++
    drop()
    if (state !== 'idle' && !e.target.closest('.card, .toast')) idle('Your turn. Drag the blue sign onto main.')
  }
  for (const kind of ['pointerdown', 'keydown', 'focusin']) root.addEventListener(kind, takeOver, true)

  let press = null, dragged = false
  box.addEventListener('pointerdown', e => {
    dragged = false
    if (state !== 'idle' || lifted || e.button || e.target.closest('.sign')?.dataset.b !== FROM) return
    const s = spot(branch()), b = box.getBoundingClientRect()
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - b.left - s.x, dy: e.clientY - b.top - s.y }
  })
  box.addEventListener('pointermove', e => {
    if (e.pointerId !== press?.id) return
    if (!dragged) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 4) return
      dragged = true
      run++
      box.setPointerCapture(e.pointerId)
      root.classList.add('dragging')
      lift()
    }
    if (!lifted) return
    const b = box.getBoundingClientRect()
    move(e.clientX - b.left - press.dx, e.clientY - b.top - press.dy)
  })
  const release = landed => async e => {
    if (e.pointerId !== press?.id) return
    press = null
    root.classList.remove('dragging')
    if (!lifted) return
    if (landed && lifted.hot) { drop(); preview('merge'); visible(card); return }
    const me = ++run
    if (!await glide(lifted.home, 180, 0, me)) return
    drop()
    say(says, 'Not there. Drop it on the green sign, main.')
  }
  box.addEventListener('pointerup', release(true))
  box.addEventListener('pointercancel', release(false))

  box.addEventListener('click', async e => {
    if (dragged) { dragged = false; return }
    if (state !== 'idle' || lifted || e.target.closest('.card, .toast, .open')) return
    if (e.target.closest('.sign')?.dataset.b === FROM) {
      if (await carry(520)) { visible(card); $('input:checked', card).focus({ preventScroll: true }) }
      return
    }
    const row = e.target.closest('.row')
    if (row) toggle(row.dataset.i)
  })
  const back = message => { idle(message); branch().focus({ preventScroll: true }) }
  const UNDONE = 'Undone. Every commit is back where it was.', CANCELLED = 'Cancelled. Nothing was changed.'
  card.addEventListener('change', e => { if (e.target.name === 'mode') preview(e.target.value) })
  card.addEventListener('submit', e => { e.preventDefault(); confirm(); $('[data-undo]', toast).focus({ preventScroll: true }) })
  $('[data-cancel]', card).addEventListener('click', () => back(CANCELLED))
  $('[data-undo]', toast).addEventListener('click', () => back(UNDONE))
  root.addEventListener('keydown', e => {
    if (undoKey(e) && state === 'done') { e.preventDefault(); back(UNDONE) }
    if (e.key !== 'Escape') return
    if (lifted) { run++; press = null; root.classList.remove('dragging'); drop() }
    else if (state === 'preview') back(CANCELLED)
    else if (opened) toggle(opened)
  })

  idle()

  /* It plays once by itself, when it can be seen and nobody has touched it. */
  async function play() {
    const next = async (ms, act) => { await wait(ms); return playing && await act() !== false }
    playing = true
    if (await next(900, () => carry(900))
      && await next(2300, () => preview('rebase'))
      && await next(2500, () => preview('merge'))
      && await next(1500, confirm)
      && await next(2800, () => idle('Your turn. Drag the blue sign onto main.'))) playing = false
  }
  if (!calm()) new IntersectionObserver(([entry], seen) => {
    if (!entry.isIntersecting) return
    seen.disconnect()
    if (!touched && !calm()) play()
  }, { threshold: phone.matches ? .3 : .55 }).observe(root)
}

/* ---------- 2. Lines that go into the commit ---------- */
{
  const sheet = $('#sheet'), commit = $('#commit'), box = $('.taken', commit), count = $('[data-count]', commit), button = $('[data-commit]', commit)
  let taken = new Set(START), done = new Set()
  const strip = $('.chain', commit)
  const chain = new Graph(strip, {
    size: () => ({ ...SIZES.wide, x0: strip.clientWidth / 6, dx: strip.clientWidth / 3, h: 0, top: 26, line: 5 }), across: true, body: label,
  })
  const place = (root, id) => $(`[data-k="${id}"]`, root).getBoundingClientRect()

  function render() {
    box.innerHTML = takenHTML(taken)
    for (const b of sheet.querySelectorAll('button')) b.setAttribute('aria-pressed', taken.has(b.dataset.k))
    button.disabled = !taken.size
    button.textContent = done.size ? 'Undo' : 'Commit'
    button.classList.toggle('main', !done.size)
    say(count, done.size ? `${lines(done.size)} committed, ${$('button:not(.done)', sheet) ? 'the rest is still here' : 'nothing left'}` : `${lines(taken.size)} taken`)
    chain.show(CHAIN, { ghosts: done.size ? [] : ['new'] })
  }
  function toggle(ids, on) {
    const before = new Map([...box.querySelectorAll('[data-k]')].map(el => [el.dataset.k, el.getBoundingClientRect()]))
    for (const id of ids) on ? taken.add(id) : taken.delete(id)
    render()
    for (const el of box.querySelectorAll('[data-k]')) {
      const id = el.dataset.k, was = before.get(id), is = el.getBoundingClientRect()
      if (was) slideFrom(el, was.top - is.top)
      else { fly(el, place(sheet, id), is); hold(el) }
    }
    if (!on) for (const id of ids) if (before.has(id)) fly($(`[data-k="${id}"]`, sheet), before.get(id), place(sheet, id))
  }
  /* The changed lines that touch this one. */
  function block(b) {
    const ids = [b.dataset.k]
    for (let el = b; (el = el.previousElementSibling)?.dataset.k;) ids.push(el.dataset.k)
    for (let el = b; (el = el.nextElementSibling)?.dataset.k;) ids.push(el.dataset.k)
    return ids
  }

  sheet.addEventListener('click', e => {
    const b = e.target.closest('button')
    if (!b) return
    if (done.size) {
      /* After a commit, the first line taken starts the next one. */
      taken = new Set()
      done = new Set()
      sheet.innerHTML = sheetHTML(taken)
      toggle([b.dataset.k], true)
      $(`[data-k="${b.dataset.k}"]`, sheet).focus({ preventScroll: true })
      return
    }
    toggle(e.shiftKey ? block(b) : [b.dataset.k], b.getAttribute('aria-pressed') !== 'true')
  })
  button.addEventListener('click', () => {
    done = new Set(done.size ? [] : taken)
    sheet.innerHTML = sheetHTML(taken, done)
    render()
  })
  render()
}

/* ---------- 3. A conflict ---------- */
{
  const root = $('#join'), net = $('.net', root), code = $('.result .code', root), knot = $('.knot', root)
  const order = $('[data-order]', root), next = $('[data-next]', root), says = $('[data-says]', root), swap = $('[data-swap]', root)
  const stacked = matchMedia('(max-width: 860px)')
  let kept = [], finished = false

  function wires() {
    const at = root.getBoundingClientRect(), k = knot.getBoundingClientRect(), end = [k.left - at.left + k.width / 2, k.top - at.top + k.height / 2]
    net.innerHTML = Object.entries(SIDES).map(([id, s], n) => {
      const h = $(`[data-side=${id}]`, root).getBoundingClientRect(), top = h.top - at.top
      const d = stacked.matches
        ? `M${h.left - at.left} ${top + 28}H${end[0] + (n ? 6 : -6)}V${end[1]}`
        : link([h.left - at.left + h.width / 2, top + h.height], end, false, 96)
      return `<path d="${d}" stroke="var(--l${s.c})" stroke-width="6" stroke-linejoin="round"${kept.includes(id) ? '' : ' stroke-dasharray="7 8" opacity=".6"'}/>`
    }).join('')
  }
  function render() {
    for (const id of Object.keys(SIDES)) {
      const half = $(`[data-side=${id}]`, root), on = kept.includes(id), b = $('.btn', half)
      half.classList.toggle('on', on)
      b.setAttribute('aria-pressed', on)
      b.textContent = on ? 'Kept' : 'Keep this'
    }
    code.innerHTML = resultHTML(kept)
    order.textContent = kept.length === 2 ? 'Both kept, in this order' : kept.length ? `Only ${SIDES[kept[0]].n}` : 'Nothing chosen yet'
    swap.style.visibility = kept.length === 2 ? '' : 'hidden'
    knot.classList.toggle('set', kept.length > 0)
    knot.classList.toggle('end', finished)
    next.disabled = !kept.length
    next.textContent = finished ? 'Start again' : 'Continue the rebase'
    say(says, finished ? 'Rebase finished, 3 commits moved' : kept.length ? 'Conflict 1 of 1, solved' : 'Conflict 1 of 1')
    wires()
  }
  root.addEventListener('click', e => {
    const half = e.target.closest('.half .btn')?.closest('.half')
    if (!half) return
    const id = half.dataset.side, on = !kept.includes(id)
    finished = false
    kept = on ? [...kept, id] : kept.filter(k => k !== id)
    render()
    if (!on) return
    const el = $(`[data-from=${id}]`, code)
    fly(el, $('.add', half).getBoundingClientRect(), el.getBoundingClientRect())
    hold(el)
  })
  swap.addEventListener('click', () => {
    const top = id => $(`[data-from=${id}]`, code).getBoundingClientRect().top, before = kept.map(id => [id, top(id)])
    kept.reverse()
    finished = false
    render()
    for (const [id, was] of before) slideFrom($(`[data-from=${id}]`, code), was - top(id))
  })
  next.addEventListener('click', () => {
    if (finished) kept = []
    finished = !finished
    render()
  })
  new ResizeObserver(wires).observe(root)
  render()
}

/* ---------- 4. The time cursor ---------- */
{
  const track = $('#track'), film = [...$('#film').children], cursor = $('.cursor', track), about = $('.moment'), play = $('[data-play]')
  const rows = [...VERSIONS].reverse(), last = VERSIONS.length - 1
  const size = () => ({ ...SIZES.large, x0: track.clientWidth * .08, dx: track.clientWidth * .168, h: 0, top: 62 })
  let at = 3, version = null, run = 0, playing = false
  const point = () => { const s = size(); cursor.style.transform = `translateX(${s.x0 + at * s.dx}px)` }
  const graph = new Graph(track, { size, across: true, body: label, onframe: point })

  function put(v) {
    at = v
    point()
    /* The change happens under the hand: halfway between two versions it is half done. */
    FILM.forEach(([, from, to], k) => {
      const rise = from ? clamp((v - from + .75) * 2, 0, 1) : 1, fall = clamp((v - to + .75) * 2, 0, 1), here = Math.min(rise, 1 - fall)
      film[k].style.height = here < 1 ? `calc(var(--line) * ${here})` : ''
      film[k].style.opacity = here < 1 ? here : ''
    })
    const n = Math.round(v)
    if (n === version) return
    version = n
    FILM.forEach((l, k) => { film[k].classList.toggle('add', isNew(l, n)); film[k].dataset.s = isNew(l, n) ? '+' : ' ' })
    $('[data-name]', about).textContent = VERSIONS[n].m
    $('[data-who]', about).innerHTML = whoHTML(n)
    $('[data-cmd]', about).textContent = restore(n)
    cursor.setAttribute('aria-valuenow', n + 1)
    cursor.setAttribute('aria-valuetext', `Version ${n + 1} of ${VERSIONS.length}, ${VERSIONS[n].t}: ${VERSIONS[n].m}`)
    graph.show(rows, { ghosts: rows.filter(c => c.i > n).map(c => c.i) })
  }
  function slide(to, ms) {
    const me = ++run, from = at, T = performance.now()
    if (calm()) { put(to); return Promise.resolve(true) }
    return new Promise(done => {
      const step = n => {
        if (me !== run) return done(false)
        const t = clamp((n - T) / ms, 0, 1)
        put(from + (to - from) * (1 - (1 - t) ** 3))
        if (t < 1) requestAnimationFrame(step)
        else done(true)
      }
      requestAnimationFrame(step)
    })
  }
  function stop() { run++; playing = false; play.textContent = 'Play all six' }
  async function start() {
    if (playing) { stop(); slide(Math.round(at), 180); return }
    playing = true
    play.textContent = 'Stop'
    if (at > last - .5 && !await slide(0, 300)) return
    while (playing && at < last) {
      await wait(560)
      if (!playing || !await slide(Math.round(at) + 1, 520)) return
    }
    if (playing) stop()
  }
  const under = e => { const s = size(); return clamp((e.clientX - track.getBoundingClientRect().left - s.x0) / s.dx, 0, last) }
  let press = null
  track.addEventListener('pointerdown', e => {
    if (e.button) return
    stop()
    press = { id: e.pointerId, x: e.clientX, held: false }
  })
  track.addEventListener('pointermove', e => {
    if (e.pointerId !== press?.id) return
    if (!press.held && Math.abs(e.clientX - press.x) > 3) { press.held = true; track.setPointerCapture(e.pointerId) }
    if (press.held) put(under(e))
  })
  const release = e => {
    if (e.pointerId !== press?.id) return
    const { held } = press
    press = null
    slide(Math.round(e.type === 'pointerup' ? under(e) : at), held ? 180 : 420)
  }
  track.addEventListener('pointerup', release)
  track.addEventListener('pointercancel', release)
  cursor.addEventListener('keydown', e => {
    if (e.key === ' ') { e.preventDefault(); start(); return }
    const n = Math.round(at), to = { ArrowRight: n + 1, ArrowUp: n + 1, ArrowLeft: n - 1, ArrowDown: n - 1, Home: 0, End: last }[e.key]
    if (to === undefined) return
    e.preventDefault()
    stop()
    slide(clamp(to, 0, last), 260)
  })
  play.addEventListener('click', start)
  put(at)
}

/* ---------- 5. A branch that comes back ---------- */
{
  const root = $('#undo'), remove = $('[data-delete]', root), undo = $('[data-undo]', root), says = $('[data-says]', root)
  const graph = new Graph($('#map'), { size: () => phone.matches ? SIZES.medium : SIZES.large, enter: 'parent', body: rowBody })
  let gone = false
  function set(next) {
    gone = next
    graph.show(gone ? TIDES.filter(c => c.l === 0) : TIDES)
    remove.disabled = gone
    undo.disabled = !gone
    say(says, gone ? 'Deleted. Those three commits were nowhere else, but GitOpen kept them.' : 'It is back, with its three commits.')
    ;(gone ? undo : remove).focus({ preventScroll: true })
  }
  graph.show(TIDES)
  remove.addEventListener('click', () => set(true))
  undo.addEventListener('click', () => set(false))
  root.addEventListener('keydown', e => { if (undoKey(e) && gone) { e.preventDefault(); set(false) } })
}

/* ---------- Copy buttons ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]')
  if (!b) return
  const code = $('code', b.parentElement), text = $('span', b)
  try {
    await navigator.clipboard.writeText(code.textContent)
    text.textContent = 'Copied'
  } catch {
    getSelection().selectAllChildren(code)
    text.textContent = 'Selected'
  }
  setTimeout(() => { text.textContent = 'Copy' }, 1600)
})

/* ---------- Direct download ----------
   The links already work. Once the visitor does something, GitHub is asked for
   the newest files; if it does not answer, the links stay as they are. */
if (document.documentElement.dataset.os !== 'other') {
  const mine = document.documentElement.dataset.os, other = mine === 'linux' ? 'windows' : 'linux'
  const NAMES = { windows: /^GitOpen-Setup-[\w.]+\.exe$/, linux: /^gitopen_[\w.]+_amd64\.deb$/ }
  const SIGNS = ['pointermove', 'pointerdown', 'keydown', 'scroll']
  const ask = async () => {
    for (const kind of SIGNS) removeEventListener(kind, ask)
    try {
      const reply = await fetch('https://api.github.com/repos/samuu98/GitOpen/releases/latest', { signal: AbortSignal.timeout(8000), credentials: 'omit' })
      if (!reply.ok) return
      const { assets } = await reply.json()
      for (const a of document.querySelectorAll('a[data-file]')) {
        const system = { mine, other }[a.dataset.file] || a.dataset.file
        const url = assets.find(file => NAMES[system].test(file.name))?.browser_download_url
        if (url?.startsWith('https://github.com/samuu98/GitOpen/releases/download/')) a.href = url
      }
    } catch { /* No answer: the page of the latest release is still the right place. */ }
  }
  for (const kind of SIGNS) addEventListener(kind, ask, { passive: true })
}
