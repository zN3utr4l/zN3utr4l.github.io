/* Mascotte della landing: resta nello slot del hero, scende nell’angolo in basso a destra con lo scorrimento
   e ogni tanto fa un gesto da sola. Lo slot non si muove mai, quindi il ritorno in cima è identico. */
(() => {
  const ridotto = matchMedia('(prefers-reduced-motion: reduce)')
  const lerp = (a, b, t) => a + (b - a) * t
  window.Mascotte = {
    anima(host, src, crea, gesti) {
      let rig, turno = 0, frame
      function ferma() {
        cancelAnimationFrame(frame)
        host.disabled = ridotto.matches || !rig
        if (!rig) return
        if (rig.kind === 'fibbia') rig.render(rig.sample('idle', 0))
        else {
          rig.play('idle', { mix: 0 })
          rig.update(0)
        }
      }
      host.addEventListener('click', () => {
        if (!rig || ridotto.matches) return
        cancelAnimationFrame(frame)
        const gesto = gesti[turno++ % gesti.length]
        const inizio = performance.now()
        let ultimo = inizio
        if (rig.kind !== 'fibbia') rig.play(gesto, { mix: .1 })
        function mostra(ora) {
          if (rig.kind === 'fibbia') {
            const t = Math.max(0, (ora - inizio) / 1000)
            if (t >= rig.anims[gesto].dur) return ferma()
            rig.render(rig.sample(gesto, t))
          } else {
            rig.update(Math.max(0, Math.min(.1, (ora - ultimo) / 1000)))
            ultimo = ora
            if (rig.curName === 'idle') return ferma()
          }
          frame = requestAnimationFrame(mostra)
        }
        frame = requestAnimationFrame(mostra)
      })
      const script = document.createElement('script')
      script.src = src
      script.onload = () => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.setAttribute('aria-hidden', 'true')
        rig = crea(svg)
        ferma()
        host.replaceChildren(svg)
        ridotto.addEventListener('change', ferma)
        document.addEventListener('visibilitychange', () => { if (document.hidden) ferma() })
      }
      document.head.append(script)
    },
    dock(host, nome) {
      const slot = host.parentElement
      const ancora = document.createElement('div')
      ancora.className = 'mascotte-ancora'
      ancora.setAttribute('aria-hidden', 'true')
      ancora.style.aspectRatio = getComputedStyle(slot).aspectRatio
      const chiudi = document.createElement('button')
      chiudi.type = 'button'
      chiudi.className = 'mascotte-chiudi'
      chiudi.hidden = true
      chiudi.setAttribute('aria-label', 'Nascondi ' + nome)
      chiudi.innerHTML = '<span>×</span>'
      document.body.append(ancora, host, chiudi)
      host.classList.add('vola')

      const fine = new AbortController()
      const { signal } = fine
      let frame = 0, timer
      const barra = document.querySelector('.install-bar')
      const testo = 'main :is(h1,h2,h3,p,li,label,output,time,figcaption,dt,dd), footer :is(p,span)'
      const ostacoli = document.querySelectorAll(testo + ', main a[href], main button, input, select, summary, video[controls], footer a')
      // Misura le singole righe solo quando il paragrafo entra nell'angolo.
      const compatta = 48
      const bordoChiudi = a => a.left - (a.width > compatta ? 10 : 0)
      function spazio(a) {
        let y = a.top
        const interseca = r => r.right > bordoChiudi(a) && r.left < a.right && r.bottom > y - 25 && r.top < y + a.height && r.height
        for (let i = ostacoli.length - 1; i >= 0; i--) {
          const el = ostacoli[i], r = el.getBoundingClientRect()
          if (!interseca(r)) continue
          if (!el.matches(testo)) {
            y = r.top - a.height - 6
            continue
          }
          const righe = document.createRange()
          righe.selectNodeContents(el)
          const zone = righe.getClientRects()
          for (let j = zone.length - 1; j >= 0; j--) {
            if (interseca(zone[j])) y = zone[j].top - a.height - 6
          }
        }
        return y
      }
      // In volo tra lo slot e l'angolo non può spostarsi: se passerebbe su un testo o un comando, sparisce.
      function sopraContenuto(left, top, width, height) {
        const tocca = r => r.width && r.right > left && r.left < left + width && r.bottom > top && r.top < top + height
        for (const el of ostacoli) {
          if (!tocca(el.getBoundingClientRect())) continue
          if (!el.matches(testo)) return true
          const righe = document.createRange()
          righe.selectNodeContents(el)
          if ([...righe.getClientRects()].some(tocca)) return true
        }
        return false
      }
      function aggiorna() {
        frame = 0
        const r = slot.getBoundingClientRect()
        let a = ancora.getBoundingClientRect()
        if (!r.width) { host.hidden = chiudi.hidden = true; return }
        const fermo = Math.min(innerHeight * .74, innerHeight - r.height)
        const partenza = Math.max(0, scrollY + r.top - fermo)
        let p = Math.min(1, Math.max(0, (scrollY - partenza) / Math.max(1, .9 * (scrollY + r.bottom) - partenza)))
        p = ridotto.matches ? +(p > .25) : p * p * (3 - 2 * p)
        let y = p >= .98 ? spazio(a) : a.top
        const margine = Math.min(155, innerHeight * .24)
        if (a.top - y > margine && a.width > compatta) {
          const height = compatta * a.height / a.width
          a = { width: compatta, height, left: a.right - compatta, right: a.right, top: a.bottom - height }
          y = spazio(a)
        }
        const occupato = a.top - y > margine
        const scala = lerp(1, a.width / r.width, p), x = lerp(r.left, a.left, p), alto = lerp(r.top, y, p)
        host.hidden = occupato || (p > 0 && p < .98 && sopraContenuto(x, alto, r.width * scala, r.height * scala))
        host.style.pointerEvents = p > 0 && p < .98 ? 'none' : ''
        host.style.width = r.width + 'px'
        host.style.height = r.height + 'px'
        host.style.transform = `translate(${x}px,${alto}px) scale(${scala})`
        chiudi.hidden = occupato || p < .98
        chiudi.style.transform = `translate(${bordoChiudi(a)}px,${y - 25}px)`
      }
      const pianifica = () => { frame ||= requestAnimationFrame(aggiorna) }
      addEventListener('scroll', pianifica, { passive: true, signal })
      addEventListener('resize', pianifica, { signal })
      ridotto.addEventListener('change', pianifica, { signal })
      const osserva = new ResizeObserver(pianifica)
      osserva.observe(document.documentElement)
      osserva.observe(slot)
      if (barra) {
        const riservaSpazio = () => {
          const altezza = barra.classList.contains('on') ? barra.offsetHeight : 0
          ancora.style.setProperty('--mascotte-sopra', altezza ? (altezza + 10) + 'px' : '0px')
          pianifica()
        }
        const dimensioni = new ResizeObserver(riservaSpazio)
        dimensioni.observe(barra)
        signal.addEventListener('abort', () => dimensioni.disconnect())
        const cambio = new MutationObserver(riservaSpazio)
        cambio.observe(barra, { attributes: true, attributeFilter: ['class'] })
        signal.addEventListener('abort', () => cambio.disconnect())
      }

      // Gesto irregolare e raro, solo se la mascotte si vede e la pagina è in primo piano.
      function prossimo() {
        clearTimeout(timer)
        timer = setTimeout(() => {
          const r = host.getBoundingClientRect()
          if (!document.hidden && !ridotto.matches && !host.disabled && !host.hidden && r.bottom > 0 && r.top < innerHeight &&
              !document.querySelector('dialog[open]')) host.click()
          prossimo()
        }, 12000 + Math.random() * 18000)
      }
      document.addEventListener('visibilitychange', () => document.hidden ? clearTimeout(timer) : prossimo(), { signal })

      chiudi.addEventListener('click', () => {
        // Se la chiude la pagina (finestra ristretta), chi usa la tastiera resta dov’è.
        const avevaFocus = [host, chiudi].includes(document.activeElement)
        fine.abort()
        cancelAnimationFrame(frame)
        osserva.disconnect()
        clearTimeout(timer)
        host.classList.remove('vola')
        host.removeAttribute('style')
        host.hidden = false
        slot.append(host)
        ancora.remove()
        chiudi.remove()
        if (!avevaFocus) return
        const r = slot.getBoundingClientRect()
        if (!host.disabled && r.bottom > 0 && r.top < innerHeight) return host.focus({ preventScroll: true })
        // Lo slot è lontano: il focus resta dove si sta leggendo, sul titolo o link visibile più in alto.
        let vicino, distanza = Infinity
        for (const el of document.querySelectorAll('main :is(h1,h2,h3,a[href]), footer :is(h2,h3,a[href])')) {
          const q = el.getBoundingClientRect()
          if (!q.width || !q.height || q.bottom <= 0 || q.top >= innerHeight || q.right <= 0 || q.left >= innerWidth) continue
          if (Math.abs(q.top) < distanza) { vicino = el; distanza = Math.abs(q.top) }
        }
        if (!vicino) return
        if (vicino.tabIndex < 0) vicino.setAttribute('tabindex', '-1')
        vicino.focus({ preventScroll: true })
      })
      aggiorna()
      prossimo()
    }
  }
})()
