/* The graph of GitOpen. One painter draws every line on the page: rows of
   commits, the chain under a commit, the versions of a file. No dependencies;
   the functions that return markup also run in Node, where the test compares
   them with the still image written in index.html. */

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const settle = t => 1 - (1 - t) ** 4
const round = n => Math.round(n * 10) / 10
export const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

/* x0, dx: first lane and distance between lanes. h: row height. top: space above the first row. */
export const SIZES = {
  wide: { x0: 34, dx: 42, h: 42, top: 9, bend: 36, line: 4, stop: 6.5, ring: 3.5, head: 9, headRing: 5 },
  small: { x0: 20, dx: 21, h: 52, top: 4, bend: 40, line: 4, stop: 6, ring: 3.5, head: 8, headRing: 4.5 },
  medium: { x0: 24, dx: 54, h: 66, top: 0, bend: 54, line: 7, stop: 9.5, ring: 5, head: 9.5, headRing: 5 },
  large: { x0: 28, dx: 84, h: 76, top: 0, bend: 64, line: 8, stop: 11, ring: 6, head: 11, headRing: 6 },
}

/* A line between two stops. A merge leaves its lane at once, a branch joins at the end. */
export function link(from, to, early, bend, across = false) {
  const [x1, y1] = across ? [from[1], from[0]] : from
  const [x2, y2] = across ? [to[1], to[0]] : to
  const at = (x, y) => across ? `${round(y)} ${round(x)}` : `${round(x)} ${round(y)}`
  if (Math.abs(x1 - x2) < .05) return `M${at(x1, y1)}L${at(x2, y2)}`
  const n = Math.min(bend, Math.abs(y2 - y1)) * (Math.sign(y2 - y1) || 1)
  return early
    ? `M${at(x1, y1)}C${at(x1, y1 + n * .72)} ${at(x2, y1 + n * .22)} ${at(x2, y1 + n)}L${at(x2, y2)}`
    : `M${at(x1, y1)}L${at(x1, y2 - n)}C${at(x1, y2 - n * .22)} ${at(x2, y2 - n * .72)} ${at(x2, y2)}`
}

/* g goes from 1 (only a preview, dashed) to 0 (it happened, solid). */
const dash = (g, on, off) => g > .01 ? ` stroke-dasharray="${round(on + off * (1 - g))} ${round(off * g)}"` : ''

export function paint(rows, now, size, across = false) {
  const colour = new Map(rows.map(c => [c.i, c.c ?? c.l]))
  let lines = '', stops = ''
  for (const c of rows) {
    const a = now.get(c.i), g = a.g || 0, own = colour.get(c.i), seen = a.o < 1 ? ` opacity="${round(a.o)}"` : ''
    c.p.forEach((id, n) => {
      const b = now.get(id)
      const end = b ? [b.x, b.y] : across ? [a.x - 2000, a.y] : [a.x, a.y + 900]
      lines = `<path d="${link([a.x, a.y], end, n > 0, size.bend, across)}" stroke="var(--l${n && b ? colour.get(id) : own})"${dash(g, size.line + 1, size.line + 2)}${seen}/>` + lines
    })
    stops += `<circle cx="${round(a.x)}" cy="${round(a.y)}" r="${c.h ? size.head : size.stop}" stroke="var(--l${own})" stroke-width="${c.h ? size.headRing : size.ring}"${dash(g, 3, 3)}${seen}/>`
  }
  return `<g fill="none" stroke-width="${size.line}">${lines}</g><g fill="var(--stop, var(--g0))">${stops}</g>`
}

export function layout(rows, size, { across = false, open, gap = 0, ghosts = [] } = {}) {
  const to = new Map(), after = rows.findIndex(c => c.i === open)
  rows.forEach((c, k) => to.set(c.i, across
    ? { x: size.x0 + (rows.length - 1 - k) * size.dx, y: size.top + c.l * size.h, o: 1, g: +ghosts.includes(c.i) }
    : { x: size.x0 + c.l * size.dx, y: size.top + size.h * (k + .5) + (after >= 0 && k > after ? gap : 0), o: 1, g: +ghosts.includes(c.i) }))
  return to
}

export const still = (rows, size, view) => paint(rows, layout(rows, size, view), size, view?.across)

/* Holds the position of every stop. Each change starts from where things are,
   so a new action never waits for the previous one and never jumps back. */
export class Graph {
  constructor(root, { size, across = false, enter = 'above', body, onframe }) {
    Object.assign(this, { root, size, across, enter, body, onframe })
    this.svg = root.querySelector('.net')
    this.list = root.querySelector('.rows')
    this.now = new Map()
    this.items = new Map([...this.list.children].map(li => [li.dataset.i, li]))
    this.html = new Map()
    this.frame = 0
    let width = 0
    new ResizeObserver(([entry]) => {
      if (Math.abs(entry.contentRect.width - width) < 1) return
      width = entry.contentRect.width
      if (this.rows) this.show(this.rows, this.view, true)
    }).observe(root)
  }

  show(rows, view = {}, instant = false) {
    cancelAnimationFrame(this.frame)
    const size = this.size(), to = layout(rows, size, { ...view, across: this.across }), first = !this.now.size
    const ids = new Set(rows.map(c => c.i)), before = this.drawn || []
    const leaving = before.filter(c => !ids.has(c.i))
    const parent = new Map([...rows, ...before].map(c => [c.i, c.p[0]]))
    const outside = (c, at) => {
      let id = c.p[0]
      while (id && !ids.has(id)) id = parent.get(id)
      const near = this.enter === 'parent' && to.get(id)
      return near ? { ...near, o: 0, g: at.g } : { ...at, y: at.y - (this.across ? 0 : size.h), o: 0 }
    }
    for (const c of leaving) to.set(c.i, outside(c, this.now.get(c.i)))
    for (const c of rows) if (!this.now.has(c.i)) this.now.set(c.i, first ? to.get(c.i) : outside(c, to.get(c.i)))
    Object.assign(this, { rows, view, drawn: [...rows, ...leaving] })
    this.fill(rows, view)

    const start = new Map([...this.now].map(([id, p]) => [id, { ...p }])), T = performance.now()
    return new Promise(done => {
      const step = n => {
        const t = instant || first || calm() ? 1 : Math.min(1, Math.max(0, n - T) / 460), q = settle(t)
        for (const c of this.drawn) {
          const a = start.get(c.i), b = to.get(c.i), p = {}
          for (const k of ['x', 'y', 'o', 'g']) p[k] = a[k] + (b[k] - a[k]) * q
          this.now.set(c.i, p)
        }
        if (t === 1) {
          for (const c of leaving) {
            this.now.delete(c.i)
            this.items.get(c.i)?.remove()
            this.items.delete(c.i)
            this.html.delete(c.i)
          }
          this.drawn = rows
        }
        this.draw(size)
        if (t < 1) this.frame = requestAnimationFrame(step)
        else done()
      }
      step(T)
    })
  }

  fill(rows, view) {
    /* Read in the order of the eye: down the page, or from left to right. */
    ;(this.across ? [...rows].reverse() : rows).forEach((c, k) => {
      let li = this.items.get(c.i)
      if (!li) {
        li = document.createElement('li')
        li.className = 'row'
        li.dataset.i = c.i
        this.items.set(c.i, li)
      }
      const html = this.body(c)
      if (this.html.get(c.i) !== html) {
        if (li.innerHTML !== html) li.innerHTML = html
        this.html.set(c.i, html)
      }
      li.classList.toggle('sel', view.sel === c.i)
      li.classList.toggle('ghost', !!view.ghosts?.includes(c.i))
      if (this.list.children[k] !== li) this.list.insertBefore(li, this.list.children[k] || null)
    })
  }

  draw(size) {
    this.svg.innerHTML = paint(this.drawn, this.now, size, this.across)
    for (const c of this.drawn) {
      const li = this.items.get(c.i), p = this.now.get(c.i)
      li.style.transform = this.across ? `translate(${round(p.x)}px,${round(p.y)}px)` : `translateY(${round(p.y - size.h / 2)}px)`
      li.style.opacity = p.o < 1 ? round(p.o) : ''
    }
    this.onframe?.(this.now, size)
  }
}

/* Something that goes from one place to another: a line into the commit, a side into the result. */
export function fly(el, from, to) {
  if (calm()) return
  const copy = document.createElement('div')
  copy.className = 'fly code'
  copy.setAttribute('aria-hidden', 'true')
  copy.append(el.cloneNode(true))
  Object.assign(copy.style, { left: from.left + 'px', top: from.top + 'px', width: Math.min(from.width, to.width) + 'px' })
  document.body.append(copy)
  copy.animate([{ transform: 'none' }, { transform: `translate(${to.left - from.left}px,${to.top - from.top}px)` }],
    { duration: 380, easing: 'cubic-bezier(.3,.7,.2,1)' }).finished.finally(() => copy.remove())
}
