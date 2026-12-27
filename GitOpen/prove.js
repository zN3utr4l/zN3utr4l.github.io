/* The five things to try on the page. All of them use the graph in grafo.js;
   the text and the markup come from esempi.js. */

import { Graph, SIZES, link } from './grafo.js'
import {
  BranchDemo, CHAIN, FILM, HISTORY, SIDES, START, TIDES, VERSIONS, isNew, label, line, lines, merged, moved, playAll,
  resultHTML, restore, rowBody, sheetHTML, takenHTML, whoHTML,
} from './esempi.js'

const $ = (at, root = document) => root.querySelector(at)
const phone = matchMedia('(max-width: 760px)')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
/* A live region speaks only when its text is really different. */
const say = (el, text) => { if (el.textContent !== text) el.textContent = text }
const undoKey = e => e.key.toLowerCase() === 'z' && !e.shiftKey && (e.ctrlKey || e.metaKey)
const reveal = el => el.scrollIntoView({ block: 'nearest', behavior: 'instant' })

/* Preserve the spaces and newlines for Copy, and wrap only between arguments. */
function command(code, text) {
  code.replaceChildren(...text.split(/(\s+)/).map(part => {
    if (!part || /^\s/.test(part)) return part
    const word = document.createElement('span')
    word.textContent = part
    return word
  }))
}
for (const code of document.querySelectorAll('.install .cmd code')) command(code, code.textContent)

function wait(ms, signal) {
  if (signal.aborted) return Promise.resolve(false)
  return new Promise(done => {
    const timer = setTimeout(() => { signal.removeEventListener('abort', stop); done(true) }, ms)
    const stop = () => { clearTimeout(timer); done(false) }
    signal.addEventListener('abort', stop, { once: true })
  })
}

function animate(ms, signal, draw) {
  if (signal.aborted) return Promise.resolve(false)
  if (reduced.matches) { draw(1); return Promise.resolve(true) }
  const start = performance.now()
  return new Promise(done => {
    let frame = requestAnimationFrame(step)
    const stop = () => { cancelAnimationFrame(frame); done(false) }
    signal.addEventListener('abort', stop, { once: true })
    function step(now) {
      const t = clamp((now - start) / ms, 0, 1)
      draw(t)
      if (t < 1) frame = requestAnimationFrame(step)
      else { signal.removeEventListener('abort', stop); done(true) }
    }
  })
}

/* ---------- 1. Drag a branch and see the future ---------- */
{
  const root = $('#try'), box = $('.graph', root), card = $('.card', root), toast = $('.toast', root), open = $('.open', root)
  const history = $('.history', box)
  const tether = $('.tether path', root), says = $('.hero [data-says]')
  const FROM = 'feature/wind-rose', TO = 'main'
  const trial = new BranchDemo()
  const renderConflict = setupConflict(trial, showResult)
  const solve = $('[data-solve]', toast), undo = $('[data-undo]', toast)
  const graph = new Graph(history, { size: () => phone.matches ? SIZES.small : SIZES.wide, body: rowBody, onframe: unfold })
  const HOW = {
    merge: { title: 'Merge into main', what: 'Adds 1 commit, keeps the 3 you made', expect: 'No conflicts expected', go: 'Merge', ghosts: ['z'], rows: merged,
      cmd: `git switch ${TO}\ngit merge ${FROM}`,
      said: 'The dashed line is the merge that would be made. Nothing has changed yet.' },
    rebase: { title: 'Move on top of main', what: 'Rewrites 3 commits, none pushed yet', expect: '1 conflict expected in src/units.ts', go: 'Rebase', ghosts: ['b', 'c', 'f'], rows: moved,
      cmd: `git rebase ${TO}`,
      said: 'The dashed stops preview your 3 commits on main. Expect one conflict.' },
  }
  let mode = 'merge', opened = null, lifted = null, playback = null, handoff = false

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

  function idle(message = '', motion = false) {
    trial.reset()
    untouched(message, motion)
  }
  function resume(message) {
    trial.cancel()
    if (trial.state === 'idle') return untouched(message)
    showResult()
    say(says, message)
  }
  function untouched(message = '', motion = false) {
    renderConflict()
    handoff = false
    close()
    show(card, false)
    show(toast, false)
    foot(FROM, 1, '3 commits to push', 3)
    say(says, message)
    if (!lifted) graph.show(trial.rows, { sel: 'b' }, motion)
  }

  function hold() {
    trial.hold()
    untouched()
  }

  function preview(next, motion = false) {
    trial.state = 'preview'
    handoff = false
    mode = next
    close()
    const how = HOW[mode], expect = $('[data-expect]', card)
    $('[data-title]', card).textContent = how.title
    $('[data-what]', card).textContent = how.what
    expect.textContent = how.expect
    expect.classList.toggle('warn', mode === 'rebase')
    command($('[data-cmd]', card), how.cmd)
    $('[data-go]', card).textContent = how.go
    $(`[value=${mode}]`, card).checked = true
    show(card, true)
    if (!playback) say(says, how.said)
    graph.show(how.rows(), { ghosts: how.ghosts, sel: how.ghosts[0] }, motion)
    history.scrollTop = 0
  }

  function confirm(motion = false) {
    trial.confirm(mode)
    showResult(motion)
  }
  function showResult(motion = false) {
    const stopped = trial.state === 'rebase', merge = trial.merged, ready = stopped && trial.kept.length > 0
    handoff = false
    close()
    show(card, false)
    graph.show(trial.rows, { ghosts: stopped ? ['b', 'c'] : [], sel: stopped ? 'c' : merge ? 'z' : 'b' }, motion)
    history.scrollTop = 0
    if (stopped) foot(FROM, 1, ready ? 'Rebasing, ready to continue' : 'Rebasing, 1 conflict to solve', 3, true)
    else if (merge) foot(TO, 0, '4 commits to push', 4)
    else foot(FROM, 1, '3 commits to push', 3)
    const text = ready ? 'The conflict in src/units.ts is solved' : stopped ? 'Stopped at a conflict in src/units.ts' : merge ? 'Merged feature/wind-rose into main' : 'Rebase finished, 3 commits moved onto main'
    $('[data-done]', toast).textContent = text
    solve.hidden = merge
    solve.hash = trial.finished || ready ? 'result' : 'conflict'
    solve.textContent = trial.finished ? 'View result' : ready ? 'Continue' : 'Solve it'
    show(toast, true)
    if (!playback) say(says, ready ? '' : stopped ? 'The rebase is waiting. Solve the conflict below or undo.' : `${text}. Undo puts everything back.`)
    renderConflict()
  }

  /* A commit opens inside the line: the rows below make room and the lines stretch. */
  function close() {
    if (!opened) return
    $(`[data-i="${opened}"] .msg`, box)?.setAttribute('aria-expanded', 'false')
    opened = null
    open.hidden = true
  }
  function toggle(id) {
    const c = HISTORY.find(c => c.i === id), was = opened
    close()
    if (was === id) return graph.show(HISTORY, { sel: 'b' })
    opened = id
    const tint = { A: 'addc', D: 'delc', M: 'ac' }
    open.innerHTML = `<ul>${c.f.map(([k, file, add, del]) => `<li><b style="color:var(--${tint[k]})">${k}</b><span class="filename">${file.replace(/^src\//, '<span class="prefix">src/</span>')}</span><span class="counts">+${add} −${del}</span></li>`).join('')}</ul><div class="code">${c.d.map(line).join('')}</div>`
    open.hidden = false
    fitDetails()
    $(`[data-i="${id}"] .msg`, box).setAttribute('aria-expanded', 'true')
  }
  function fitDetails() {
    if (!opened) return
    const gap = Math.ceil(open.getBoundingClientRect().height) + 8
    if (graph.view.open === opened && graph.view.gap === gap) return
    graph.show(HISTORY, { sel: opened, open: opened, gap })
    reveal(open)
  }
  function unfold(now, size, height) {
    history.style.setProperty('--extent', `${height}px`)
    if (opened) open.style.top = `${now.get(opened).y + size.h / 2 + 4}px`
  }
  new ResizeObserver(fitDetails).observe(open)

  function lift() {
    if (opened) { close(); graph.show(HISTORY, { sel: 'b' }) }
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
    const { el, home } = lifted, m = spot(target()), from = graph.now.get('b'), top = from.y - history.scrollTop
    Object.assign(lifted, { x, y, hot: x < m.x + m.w + 40 && x + home.w > m.x - 40 && y < m.y + m.h + 14 && y + home.h > m.y - 14 })
    el.style.transform = `translate(${x}px,${y}px)`
    target().classList.toggle('hot', lifted.hot)
    /* The line follows the hand. */
    tether.setAttribute('d', `M${from.x} ${top}Q${(from.x + x) / 2} ${top} ${x} ${y + home.h / 2}`)
  }
  function drop() {
    if (!lifted) return
    lifted.el.remove()
    lifted = null
    tether.removeAttribute('d')
    branch()?.classList.remove('gone')
    target()?.classList.remove('hot')
  }
  /* The first showing takes the branch on the same trip as a drag. */
  async function carry(signal) {
    lift()
    const m = spot(target()), { x, y } = lifted
    if (!await animate(900, signal, t => {
      const q = t * t * (3 - 2 * t)
      move(x + (m.x + 18 - x) * q + Math.sin(q * Math.PI) * 40, y + (m.y + 8 - y) * q)
    }) || !await wait(160, signal) || signal.aborted) return
    drop()
    preview('merge', true)
    return true
  }

  const gestures = ['pointerdown', 'keydown', 'focusin', 'click']
  let observer, touched = false
  /* Keep the control under the visitor's hand until it receives its gesture.
     Reading the rest of the page does not count, Escape does from anywhere. */
  function takeOver(e) {
    if (e && !root.contains(e.target) && !$('#join').contains(e.target) && !(playback && e.key === 'Escape')) return
    touched = true
    for (const kind of gestures) document.removeEventListener(kind, takeOver, true)
    observer?.disconnect()
    root.classList.remove('auto')
    if (!playback) return
    playback.abort()
    playback = null
    drop()
    handoff = trial.state !== 'idle' && history.contains(e?.target ?? null)
    if (trial.state !== 'idle' && !handoff && !e?.target?.closest?.('#try :is(.card, .toast), [data-rebase]')) idle()
    else graph.show(graph.rows, graph.view)
  }
  for (const kind of gestures) document.addEventListener(kind, takeOver, { capture: true, passive: true })

  let press = null, dragged = false
  function endDrag() {
    const id = press?.id
    press = null
    if (id !== undefined && box.hasPointerCapture(id)) box.releasePointerCapture(id)
    root.classList.remove('dragging')
    const restore = lifted && graph.rows !== HISTORY
    drop()
    if (restore) graph.show(HISTORY, { sel: 'b' })
  }
  function abandon() {
    const moved = lifted
    dragged = true
    endDrag()
    if (moved) resume('')
  }
  reduced.addEventListener('change', e => {
    if (!e.matches) return
    takeOver()
    if (press) abandon()
  })
  box.addEventListener('pointerdown', e => {
    if (e.button || press) return
    dragged = false
    if (e.target.closest('.sign')?.dataset.b !== FROM) return
    const s = spot(branch()), b = box.getBoundingClientRect()
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - b.left - s.x, dy: e.clientY - b.top - s.y }
  })
  box.addEventListener('pointermove', e => {
    if (e.pointerId !== press?.id) return
    if (!dragged) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 4) return
      dragged = true
      box.setPointerCapture(e.pointerId)
      root.classList.add('dragging')
      lift()
      // Leave main under the pointer until the drop, even after a rebase.
      if (trial.state !== 'idle' || trial.kept.length) hold()
    }
    if (!lifted) return
    const b = box.getBoundingClientRect()
    move(e.clientX - b.left - press.dx, e.clientY - b.top - press.dy)
  })
  const release = landed => e => {
    if (e.pointerId !== press?.id) return
    const wasLifted = lifted
    if (landed && wasLifted) {
      const b = box.getBoundingClientRect()
      move(e.clientX - b.left - press.dx, e.clientY - b.top - press.dy)
    }
    endDrag()
    if (landed && wasLifted?.hot) { preview('merge'); reveal(card) }
    else if (wasLifted) resume('Not there. Drop it on the green sign, main.')
  }
  document.addEventListener('pointerup', release(true))
  document.addEventListener('pointercancel', release(false))
  const cancel = release(false)
  box.addEventListener('lostpointercapture', e => { if (e.target === box) cancel(e) })

  box.addEventListener('click', e => {
    if (dragged && e.detail) { dragged = false; return }
    if (e.target.closest('.card, .toast, .open')) return
    if (e.target.closest('.sign')?.dataset.b === FROM) {
      endDrag()
      if (trial.state !== 'idle' || trial.kept.length) hold()
      preview('merge')
      reveal(card)
      $('input:checked', card).focus({ preventScroll: true })
      return
    }
    if (trial.state !== 'idle' && !handoff) return
    const row = e.target.closest('.row')
    if (!row || !HISTORY.some(c => c.i === row.dataset.i)) {
      if (handoff) idle()
      return
    }
    const msg = $('.msg', row), hadFocus = document.activeElement === msg
    endDrag()
    if (trial.state !== 'idle') idle()
    toggle(row.dataset.i)
    if (hadFocus) $('.msg', row).focus({ preventScroll: true })
  })
  const back = (put, message) => { put(message); reveal(branch()); branch().focus({ preventScroll: true }) }
  const UNDONE = 'Undone. Every commit is back where it was.', CANCELLED = 'Cancelled. Nothing was changed.'
  card.addEventListener('change', e => { if (e.target.name === 'mode') preview(e.target.value) })
  card.addEventListener('submit', e => {
    e.preventDefault()
    confirm()
    const action = solve.hidden ? undo : solve
    reveal(action)
    action.focus({ preventScroll: true })
  })
  solve.addEventListener('click', () => {
    const action = trial.kept.length ? $('#join [data-next]') : $('#join .half .btn')
    requestAnimationFrame(() => action.focus({ preventScroll: true }))
  })
  $('[data-cancel]', card).addEventListener('click', () => back(resume, CANCELLED))
  undo.addEventListener('click', () => back(idle, UNDONE))
  document.addEventListener('keydown', e => {
    const inside = root.contains(e.target)
    if (inside && undoKey(e) && !toast.inert) { e.preventDefault(); back(idle, UNDONE) }
    if (e.key !== 'Escape') return
    if (press) abandon()
    else if (inside && trial.state === 'preview') back(resume, CANCELLED)
    else if (inside && opened) toggle(opened)
  })

  idle()

  /* It plays once by itself, when it can be seen and nobody has touched it. */
  async function play() {
    playback = new AbortController()
    const { signal } = playback
    const next = async ms => await wait(ms, signal) && !signal.aborted
    if (!await next(900) || !await carry(signal)) return
    if (!await next(2300)) return
    preview('rebase', true)
    if (!await next(2500)) return
    preview('merge', true)
    if (!await next(1500)) return
    confirm(true)
    if (!await next(2800)) return
    idle('', true)
  }
  if (!reduced.matches) {
    root.classList.add('auto')
    observer = new IntersectionObserver(([entry], seen) => {
      if (!entry.isIntersecting) return
      seen.disconnect()
      if (!touched && !reduced.matches) play()
    }, { threshold: phone.matches ? .3 : .55 })
    observer.observe(root)
  }
}

/* ---------- 2. Lines that go into the commit ---------- */
{
  const sheet = $('#sheet'), commit = $('#commit'), box = $('.taken', commit), count = $('[data-count]', commit), button = $('[data-commit]', commit)
  let taken = new Set(START), done = new Set()
  const strip = $('.chain', commit)
  const chain = new Graph(strip, {
    size: () => ({ ...SIZES.wide, x0: strip.clientWidth / 6, dx: strip.clientWidth / 3, h: 0, top: 26, line: 5 }), across: true, body: label,
  })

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
    for (const id of ids) on ? taken.add(id) : taken.delete(id)
    render()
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

/* ---------- The conflict in the opening rebase ---------- */
function setupConflict(trial, showResult) {
  const root = $('#join'), net = $('.net', root), code = $('.result .code', root), knot = $('.knot', root)
  const order = $('[data-order]', root), next = $('[data-next]', root), says = $('[data-says]', root)
  const rebase = $('[data-rebase]', root), first = $('.half .btn', root)
  const title = $('#conflict-title'), intro = $('#conflict > p')
  const prompt = title.textContent, example = intro.textContent
  const stacked = matchMedia('(max-width: 860px)')

  function wires() {
    const at = root.getBoundingClientRect(), k = knot.getBoundingClientRect(), end = [k.left - at.left + k.width / 2, k.top - at.top + k.height / 2]
    net.innerHTML = Object.entries(SIDES).map(([id, s], n) => {
      const h = $(`[data-side=${id}]`, root).getBoundingClientRect(), top = h.top - at.top
      const d = stacked.matches
        ? `M${h.left - at.left} ${top + 28}H${end[0] + (n ? 6 : -6)}V${end[1]}`
        : link([h.left - at.left + h.width / 2, top + h.height], end, false, 96)
      return `<path d="${d}" stroke="var(--l${s.c})" stroke-width="6" stroke-linejoin="round"${trial.kept.includes(id) ? '' : ' stroke-dasharray="7 8" opacity=".6"'}/>`
    }).join('')
  }
  function render() {
    const { kept, finished, merged } = trial
    say(title, merged ? 'A clean merge' : prompt)
    say(intro, merged ? 'This merge had no conflicts. Rebasing the same three commits would stop here.' : example)
    for (const id of Object.keys(SIDES)) {
      const half = $(`[data-side=${id}]`, root), on = kept.includes(id), b = $('.btn', half)
      half.classList.toggle('on', on)
      b.hidden = merged
      b.setAttribute('aria-pressed', on)
      b.textContent = on ? 'Kept' : 'Keep this'
    }
    $('.result .head', root).hidden = code.hidden = next.hidden = merged
    rebase.hidden = !merged
    code.innerHTML = resultHTML(kept)
    order.textContent = kept.length === 2 ? 'In your order' : kept.length ? `Only ${SIDES[kept[0]].n}` : 'Nothing chosen yet'
    knot.classList.toggle('set', kept.length > 0)
    knot.classList.toggle('end', finished)
    next.disabled = !kept.length
    next.textContent = finished ? 'Start again' : 'Continue the rebase'
    say(says, merged ? 'Merged into main' : finished ? 'Rebase finished, 3 commits moved' : kept.length ? 'Conflict 1 of 1, solved' : 'Conflict 1 of 1')
    wires()
  }
  root.addEventListener('click', e => {
    const half = e.target.closest('.half .btn')?.closest('.half')
    if (!half) return
    trial.keep(half.dataset.side)
    if (trial.state === 'rebase') showResult()
    else render()
  })
  function focusFirst() {
    reveal(first.closest('.half'))
    first.focus({ preventScroll: true })
  }
  rebase.addEventListener('click', () => {
    if (!trial.merged) return
    trial.confirm('rebase')
    showResult()
    focusFirst()
  })
  next.addEventListener('click', () => {
    const restart = trial.finished
    trial.continue()
    showResult()
    if (restart) focusFirst()
  })
  new ResizeObserver(wires).observe(root)
  return render
}

/* ---------- 4. The time cursor ---------- */
{
  const track = $('#track'), film = [...$('#film').children], cursor = $('.cursor', track), about = $('.moment'), play = $('[data-play]')
  const rows = [...VERSIONS].reverse(), last = VERSIONS.length - 1
  const size = () => ({ ...SIZES.large, x0: track.clientWidth * .08, dx: track.clientWidth * .168, h: 0, top: 62 })
  let at = 3, version = null, playback = null, press = null
  const point = () => { const s = size(); cursor.style.transform = `translateX(${s.x0 + at * s.dx}px)` }
  const graph = new Graph(track, { size, across: true, body: label, onframe: point })

  function put(v, motion = false) {
    at = v
    point()
    /* The change happens under the hand: halfway between two versions it is half done. */
    FILM.forEach(([, from, to], k) => {
      const rise = from ? clamp((v - from + .75) * 2, 0, 1) : 1, fall = clamp((v - to + .75) * 2, 0, 1), here = Math.min(rise, 1 - fall)
      film[k].style.height = here < 1 ? `calc(var(--line) * ${here})` : ''
      film[k].style.opacity = here < 1 ? here : ''
    })
    const n = Math.round(v)
    if (n !== version || (!motion && graph.frame)) {
      graph.show(rows, { ghosts: rows.filter(c => c.i > n).map(c => c.i) }, motion)
    }
    if (n === version) return
    version = n
    FILM.forEach((l, k) => { film[k].classList.toggle('add', isNew(l, n)); film[k].dataset.s = isNew(l, n) ? '+' : ' ' })
    $('[data-name]', about).textContent = VERSIONS[n].m
    $('[data-who]', about).innerHTML = whoHTML(n)
    command($('[data-cmd]', about), restore(n))
    cursor.setAttribute('aria-valuenow', n + 1)
    cursor.setAttribute('aria-valuetext', `Version ${n + 1} of ${VERSIONS.length}, ${VERSIONS[n].t}: ${VERSIONS[n].m}`)
  }
  function stop(to) {
    playback?.abort()
    playback = null
    play.textContent = 'Play all six'
    const id = press?.id
    press = null
    if (id !== undefined && track.hasPointerCapture(id)) track.releasePointerCapture(id)
    put(to)
  }
  async function start() {
    if (playback || press) { stop(Math.round(at)); return }
    playback = new AbortController()
    const { signal } = playback
    const slide = (to, ms) => {
      const from = at
      return animate(ms, signal, t => put(from + (to - from) * (1 - (1 - t) ** 3), !reduced.matches))
    }
    play.textContent = 'Stop'
    await playAll(put, async n => await wait(560, signal) && slide(n, 520))
    if (!signal.aborted) stop(Math.round(at))
  }
  const under = e => { const s = size(); return clamp((e.clientX - track.getBoundingClientRect().left - s.x0) / s.dx, 0, last) }
  track.addEventListener('pointerdown', e => {
    if (e.button || press) return
    if (playback) stop(Math.round(at))
    press = { id: e.pointerId, x: e.clientX, held: false }
  })
  track.addEventListener('pointermove', e => {
    if (e.pointerId !== press?.id) return
    if (!press.held && Math.abs(e.clientX - press.x) > 3) { press.held = true; track.setPointerCapture(e.pointerId) }
    if (press.held) put(under(e))
  })
  const release = e => {
    if (e.pointerId !== press?.id) return
    const landed = e.type === 'pointerup' && (press.held || track.contains(e.target))
    stop(Math.round(landed ? under(e) : at))
  }
  document.addEventListener('pointerup', release)
  document.addEventListener('pointercancel', release)
  track.addEventListener('lostpointercapture', e => { if (e.target === track) release(e) })
  cursor.addEventListener('keydown', e => {
    if (e.key === ' ') { e.preventDefault(); start(); return }
    const n = Math.round(at), to = { ArrowRight: n + 1, ArrowUp: n + 1, ArrowLeft: n - 1, ArrowDown: n - 1, Home: 0, End: last }[e.key]
    if (to === undefined) return
    e.preventDefault()
    stop(clamp(to, 0, last))
  })
  play.addEventListener('click', start)
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && (playback || press)) stop(Math.round(at))
  })
  reduced.addEventListener('change', e => {
    if (e.matches && (playback || press)) stop(Math.round(at))
  })
  put(at)
}

/* ---------- 5. A branch that comes back ---------- */
{
  const root = $('#undo'), remove = $('[data-delete]', root), undo = $('[data-undo]', root), says = $('[data-says]', root)
  const graph = new Graph($('#map'), { size: () => phone.matches ? SIZES.medium : SIZES.large, body: rowBody })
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
