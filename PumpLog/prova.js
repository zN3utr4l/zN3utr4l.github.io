'use strict'
// La serie da provare nella landing. Conti e consiglio seguono le regole dell’app:
// domain/plates.ts, domain/loadPanel.ts, domain/strength.ts, domain/routineProgression.ts e domain/coach.ts.
var Prova = (() => {
  const BARRA = 20
  // Peso, colore da gara, altezza e spessore nel disegno, colore della scritta.
  const DISCHI = [
    [25, '#c4332b', 112, 36, '#fff'], [20, '#2b5fa6', 112, 32, '#fff'], [15, '#dba716', 112, 28, '#1d1805'],
    [10, '#28784a', 112, 24, '#fff'], [5, '#e4e6e8', 72, 21, '#17191b'], [2.5, '#4a5057', 58, 18, '#fff'], [1.25, '#9aa2a9', 46, 15, '#17191b']
  ]
  const DISCHI_LB = [
    [45, '#2b5fa6', 112, 36, '#fff'], [35, '#dba716', 112, 32, '#1d1805'], [25, '#28784a', 112, 28, '#fff'],
    [10, '#e4e6e8', 72, 21, '#17191b'], [5, '#4a5057', 58, 18, '#fff'], [2.5, '#9aa2a9', 46, 15, '#17191b']
  ]
  const ESERCIZI = {
    bil: { nome: 'Panca piana', schema: '3 × 4-6', max: 6, kg: 102.5, rip: 6, passo: 2.5, scorsa: [[100, 6], [100, 5], [97.5, 5]],
      primari: ['chest'], secondari: ['front-deltoids', 'back-deltoids', 'triceps'], nomi: ['Pettorali', 'Spalle e tricipiti'], vista: 'a', riquadro: '22 22 56 56' },
    man: { nome: 'Lento avanti', schema: '3 × 8-10', max: 10, kg: 20, rip: 10, passo: 2.5, scorsa: [[20, 9], [20, 8], [17.5, 10]],
      primari: ['front-deltoids', 'back-deltoids'], secondari: ['triceps'], nomi: ['Spalle', 'Tricipiti'], vista: 'a', riquadro: '14 9 72 72' },
    cav: { nome: 'Pushdown', schema: '3 × 10-12', max: 12, kg: 35, rip: 12, passo: 5, scorsa: [[35, 11], [35, 10], [30, 12]],
      primari: ['triceps'], secondari: [], nomi: ['Tricipiti'], vista: 'p', riquadro: '11.5 43 46 46' },
    cor: { nome: 'Trazioni', schema: '3 × 6-8', max: 8, kg: 10, rip: 8, passo: 1.25, corpo: true, scorsa: [[7.5, 7], [7.5, 6], [5, 8]],
      primari: ['upper-back'], secondari: ['biceps'], nomi: ['Dorsali', 'Bicipiti e schiena centrale'], vista: 'p', riquadro: '22 29 56 56' }
  }
  const cifra = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })
  const it = n => cifra.format(n)
  const tondo = n => Math.round(n * 100) / 100
  const uguali = (a, b) => Math.abs(a - b) < .005

  /** I dischi più pesanti che non superano il peso da un lato, come plateBreakdown. */
  function metti(lato, tavola = DISCHI) {
    const dischi = []
    for (const [peso] of tavola) while (lato >= peso - 1e-9) { dischi.push(peso); lato -= peso }
    return dischi
  }
  const somma = dischi => dischi.reduce((a, b) => a + b, 0)
  /** Quanto resta fuori dai dischi montati. */
  function fuori(tipo, kg, dischi) {
    return Math.max(0, tondo(tipo === 'bil' ? kg - BARRA - 2 * somma(dischi) : kg - somma(dischi)))
  }

  /** Tutte le piastre dal peso della scheda e dallo scarto; un peso fuori scala si aggiunge, come stackPlates. */
  function scala(kg) {
    const { kg: da, passo } = ESERCIZI.cav
    const pesi = []
    for (let k = da % passo || passo; k <= Math.max(100, kg + 5 * passo); k += passo) pesi.push({ k })
    if (kg > 0 && !pesi.some(p => uguali(p.k, kg))) pesi.push({ k: kg, extra: true })
    return pesi.sort((a, b) => a.k - b.k)
  }

  /** Il peso che segue: la piastra dopo nelle macchine, altrimenti 2,5 kg in più (weightIncrement e roundToIncrement). */
  function aumento(tipo, kg = ESERCIZI[tipo].kg) {
    return tipo === 'cav' ? scala(kg).find(p => p.k > kg).k : Math.round((kg + 2.5) / 2.5) * 2.5
  }

  /**
   * Da dove si riparte. Come liftedProgressionPatch la scheda segue il carico sollevato davvero;
   * a pari carico proposeProgression propone l’aumento solo oltre le ripetizioni previste.
   * Il corpo libero fuori dal peso della scheda non ha una regola su una serie sola: null.
   */
  function prossima(tipo, serie) {
    const e = ESERCIZI[tipo]
    const carico = Math.max(0, ...serie.map(s => s.kg))
    const stesso = uguali(carico, e.kg)
    if (!carico || (e.corpo && !stesso)) return null
    const oltre = serie.find(s => s.rip > e.max)
    if (!stesso) return { kg: carico, perche: `La scheda diceva ${it(e.kg)} kg: ora segue i ${it(carico)} kg che hai usato. Se a ${it(carico)} kg superi ${oltre ? 'ancora ' : ''}${e.max} ripetizioni, l’app propone ${it(aumento(tipo, carico))} kg.` }
    if (oltre) return { kg: aumento(tipo), perche: `${oltre.rip} ripetizioni su ${e.max} previste: il peso sale a ${it(aumento(tipo))} kg. L’app lo propone, tu confermi.` }
    return { kg: e.kg, perche: `Stesso peso. Quando superi ${e.max} ripetizioni, l’app propone ${it(aumento(tipo))} kg.` }
  }

  const massimale = (kg, rip) => rip > 12 ? 0 : rip === 1 ? kg : kg * (1 + rip / 30)
  /** I record di peso e di massimale stimato rispetto a tutte le serie precedenti, come detectPRs. */
  function record(tipo, kg, rip, fatte = []) {
    const prima = [...ESERCIZI[tipo].scorsa, ...fatte.map(s => [s.kg, s.rip])]
    const nomi = []
    if (prima.every(p => kg > p[0] + .005)) nomi.push('peso massimo')
    if (massimale(kg, rip) && prima.every(p => massimale(kg, rip) > massimale(...p) + .005)) nomi.push('massimale stimato')
    return nomi
  }

  function serie(tipo, kg, rip) {
    if (tipo !== 'cor') return `${it(kg)} × ${rip}`
    return kg ? `+${it(kg)} × ${rip}` : `${rip} rip`
  }

  // Come per la scheda, conta la serie più pesante, non l’eventuale aumento proposto.
  function confronto(tipo, fatte) {
    const e = ESERCIZI[tipo], [peso, n] = e.scorsa[0]
    const { kg, rip } = fatte.reduce((a, b) => b.kg > a.kg ? b : a, fatte[0] ?? e)
    return { kg, prima: serie(tipo, peso, n), ora: serie(tipo, kg, rip), migliora: kg > peso || (kg === peso && rip > n) }
  }

  function suBarra(peso, dischi, vuota, unita) {
    if (peso < vuota) return `Meno della sola barra, che pesa ${vuota} ${unita}`
    return dischi.length ? dischi.map(it).join(' + ') + ' per lato' : `Solo la barra, ${vuota} ${unita}`
  }
  function descrivi(tipo, kg, dischi) {
    const resto = fuori(tipo, kg, dischi)
    const avanzo = resto ? `, +${it(resto)} kg fuori dai dischi` : ''
    if (tipo === 'bil') return suBarra(kg, dischi, BARRA, 'kg') + (kg < BARRA ? '' : avanzo)
    if (tipo === 'man') return 'Peso di ogni manubrio'
    if (tipo === 'cav') {
      const n = scala(kg).filter(p => !p.extra).findIndex(p => uguali(p.k, kg))
      return n < 0 ? 'Peso aggiunto tra le piastre' : `${n + 1}ª piastra, una ogni ${it(ESERCIZI.cav.passo)} kg`
    }
    return kg ? 'Zavorra in cintura' + avanzo : 'Solo il peso del corpo'
  }

  /* Disegni: le sfumature #d1-#d4 stanno una volta sola nella pagina. */
  const svg = (contenuto, altezza = 120) => `<svg viewBox="0 0 330 ${altezza}" aria-hidden="true" focusable="false"><g id="carico">${contenuto}</g></svg>`
  const testo = (x, y, corpo, colore, t, altro = '') => `<text x="${x}" y="${y}" font-size="${corpo}" fill="${colore}" text-anchor="middle" dominant-baseline="central"${altro}>${t}</text>`

  function bilanciere(dischi, tavola = DISCHI) {
    const pesi = dischi.map(k => tavola.find(d => d[0] === k))
    // Oltre la lunghezza del manicotto i dischi si assottigliano, senza sparire.
    const stretta = Math.min(1, 186 / (pesi.reduce((a, d) => a + d[3] + 1.5, 0) || 1))
    let x = 113
    const montati = pesi.map(([k, colore, alto, spesso, scritta], i) => {
      const largo = +(spesso * stretta).toFixed(1), y = 60 - alto / 2, cx = +(x + largo / 2).toFixed(1), vert = spesso < 22 || stretta < .8
      const g = `<g class="disco" data-k="${k}" data-togli="${i}"><rect x="${x}" y="${y}" width="${largo}" height="${alto}" rx="5" fill="${colore}"/><rect x="${x}" y="${y}" width="${largo}" height="${alto}" rx="5" fill="url(#d1)"/><path d="M${x + 2} ${y + 10}h${+(largo - 4).toFixed(1)}M${x + 2} ${y + alto - 10}h${+(largo - 4).toFixed(1)}" stroke="#000" stroke-opacity=".22" stroke-width="2"/>${vert ? testo(cx, 60, 12, scritta, it(k), ` transform="rotate(-90 ${cx} 60)"`) : testo(cx, y + 28, 17, scritta, it(k))}</g>`
      x = +(x + largo + 1.5).toFixed(1)
      return g
    }).join('')
    return svg(`<rect x="-500" y="53" width="600" height="14" fill="url(#d2)"/><rect x="-500" y="53" width="574" height="14" fill="url(#d4)"/><rect x="109" y="49.5" width="216" height="21" rx="3" fill="url(#d2)"/><rect x="97" y="37" width="15" height="46" rx="4" fill="url(#d2)"/>${montati}<g class="fermo" data-k="fermo"><rect x="${x + 1}" y="43" width="14" height="34" rx="4" fill="url(#d3)"/><rect x="${x + 5}" y="30" width="6" height="17" rx="3" fill="url(#d3)"/></g>`)
  }

  function manubri(kg) {
    const h = 52 + Math.min(56, kg * 1.3), w = +(34 + Math.min(34, kg * .7)).toFixed(1)
    const testa = (x, s) => `<path d="M${x} ${60 - h * .34}l${8 * s} ${-h * .16}h${(w - 16) * s}l${8 * s} ${h * .16}v${h * .68}l${-8 * s} ${h * .16}h${-(w - 16) * s}l${-8 * s} ${-h * .16}z" fill="url(#d3)" stroke="#5d656c" stroke-width="1.5"/><path d="M${x + (w - 8) * s} ${60 - h * .42}v${h * .84}" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>${testo(x + w / 2 * s, 61, it(kg).length > 3 ? 16 : 20, '#f0f1f2', it(kg))}`
    return svg(`<g class="manubrio" data-k="${kg}"><rect x="109" y="49" width="112" height="22" rx="10" fill="url(#d2)"/><rect x="125" y="49" width="80" height="22" fill="url(#d4)"/>${testa(114, -1)}${testa(216, 1)}</g>`)
  }

  function pacco(kg) {
    const pesi = scala(kg), sopra = pesi.findIndex(p => p.k >= kg - .005), n = 7, passo = 20
    const da = Math.max(0, Math.min(pesi.length - n, sopra - 3))
    const righe = pesi.slice(da, da + n).map((p, i) => {
      const y = i * passo + 1, su = p.k <= kg + .005, x = p.extra ? 63 : 55
      return `<g class="piastra" data-k="${p.k}" data-kg="${p.k}"><rect x="${x}" y="${y}" width="${330 - 2 * x}" height="18.4" rx="2.5" fill="url(#${su ? 'd2' : 'd3'})"/>${p.extra ? `<rect class="extra" x="${x}" y="${y}" width="6" height="18.4" rx="2"/>` : ''}<text x="${x + 13}" y="${y + 9.8}" font-size="13.5" fill="${su ? '#17191b' : '#c4c9ce'}" dominant-baseline="central">${it(p.k)}</text><circle cx="165" cy="${y + 9.2}" r="3" fill="#0c0d0f"/></g>`
    }).join('')
    const spina = kg > 0 ? `<g class="spina" transform="translate(0 ${(sopra - da) * passo})"><g data-k="spina"><path d="M165 10.2h132" stroke-width="5"/><circle cx="302" cy="10.2" r="9"/></g></g>` : ''
    return svg(`<path d="M104 0v142M226 0v142" stroke="#7f868d" stroke-width="4"/>${righe}${spina}`, 142)
  }

  function catena(x1, y1, x2, y2) {
    const n = 8, gradi = +(Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI).toFixed(1), l = Math.hypot(x2 - x1, y2 - y1) / n
    let maglie = ''
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, qui = `transform="translate(${(x1 + (x2 - x1) * t).toFixed(1)} ${(y1 + (y2 - y1) * t).toFixed(1)})rotate(${gradi})"`
      maglie += i % 2 ? `<rect x="${(-l * .62).toFixed(1)}" y="-1.6" width="${(l * 1.24).toFixed(1)}" height="3.2" rx="1.6" fill="#8d959c" ${qui}/>`
        : `<rect x="${(-l * .7).toFixed(1)}" y="-4" width="${(l * 1.4).toFixed(1)}" height="8" rx="4" fill="none" stroke="#a9b0b6" stroke-width="2.4" ${qui}/>`
    }
    return maglie
  }
  function cintura(dischi) {
    const raggi = { 5: 29, 2.5: 24, 1.25: 21 }, n = dischi.length
    const passo = Math.min(n > 2 ? 36 : 46, 210 / Math.max(1, n - 1)), x0 = +(165 - (n - 1) * passo / 2).toFixed(1), xn = +(x0 + (n - 1) * passo).toFixed(1)
    const appesi = dischi.map((k, i) => {
      const [, colore, , , scritta] = DISCHI.find(d => d[0] === k), r = raggi[k] ?? 38
      return `<g class="disco" data-k="${k}" data-togli="${i}"><g transform="translate(${+(x0 + i * passo).toFixed(1)} 79)"><circle r="${r}" fill="${colore}"/><circle r="${r - 1.2}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.8"/><circle r="${r * .7}" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="2"/><circle r="6.5" fill="#d3d8dc"/><circle r="3" fill="#1b1e21"/>${testo(0, -r * .42, r > 30 ? 17 : k === 1.25 ? 11 : 13, scritta, it(k))}</g></g>`
    }).join('')
    return svg(`<path d="M41 0C51 21 97 31 165 31S279 21 289 0H257C245 9 211 13 165 13S85 9 73 0z" fill="url(#d3)" stroke="#5d656c" stroke-width="1.2"/><path d="M49 3C65 20 109 27 165 27S265 20 281 3" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.2" stroke-dasharray="4 3"/><g fill="none" stroke="#a9b0b6" stroke-width="3.2"><circle cx="83" cy="23" r="7.5"/><circle cx="247" cy="23" r="7.5"/></g><g class="appeso">${n ? catena(88, 29, x0 - 4, 77) + catena(242, 29, xn + 4, 77) : catena(89, 28, 165, 66) + catena(241, 28, 165, 66)}${n > 1 ? `<path d="M${x0} 79H${xn}" stroke="#a9b0b6" stroke-width="6" stroke-linecap="round"/>` : ''}${appesi}</g>`)
  }

  function disegna(tipo, kg, dischi) {
    return { bil: () => bilanciere(dischi), man: () => manubri(kg), cav: () => pacco(kg), cor: () => cintura(dischi) }[tipo]()
  }
  /** Il bilanciere dello strumento del massimale, in chili o in libbre. */
  function barra(peso, unita) {
    const [vuota, tavola] = unita === 'lb' ? [45, DISCHI_LB] : [BARRA, DISCHI]
    const dischi = metti((peso - vuota) / 2, tavola)
    return { disegno: bilanciere(dischi, tavola), testo: suBarra(peso, dischi, vuota, unita) }
  }
  const perLato = (tipo, kg) => tipo === 'bil' ? metti((kg - BARRA) / 2) : tipo === 'cor' ? metti(kg) : []

  function faccia([k, colore, , , scritta]) {
    return `<svg viewBox="-50 -50 100 100" aria-hidden="true" focusable="false"><circle r="49" fill="${colore}"/><circle r="47" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2.5"/><circle r="35" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="3"/>${testo(0, -20, k === 1.25 ? 23 : 28, scritta, it(k))}<circle cy="17" r="10" fill="#d3d8dc"/><circle cy="17" r="5" fill="#1b1e21"/></svg>`
  }
  function rastrelliera(tipo, kg) {
    if (tipo === 'cav') return '<p>Tocca una piastra per spostare lo spinotto.</p>'
    if (tipo === 'man') {
      const centro = Math.max(7.5, Math.round(kg / 2.5) * 2.5)
      return [-5, -2.5, 0, 2.5, 5].map(d => centro + d).map(k => `<button class="solo-js" type="button" data-kg="${k}" aria-label="Manubri da ${it(k)} chili"${uguali(k, kg) ? ' aria-pressed="true"' : ''}><svg viewBox="-50 -50 100 100" aria-hidden="true" focusable="false"><path d="M-24-46h48L48 0 24 46h-48L-48 0z"/>${testo(0, 1, 27, 'currentColor', it(k))}</svg></button>`).join('')
    }
    return DISCHI.slice(tipo === 'cor' ? 1 : 0).map(d => `<button class="solo-js" type="button" data-metti="${d[0]}" aria-label="Aggiungi ${it(d[0])} chili${tipo === 'bil' ? ' per lato' : ''}">${faccia(d)}</button>`).join('')
  }

  /* Movimento: si anima solo ciò che cambia, con trasformazioni e opacità. */
  const EASE = 'cubic-bezier(.2, 0, 0, 1)'
  /** Da dove arriva ogni pezzo: dalla punta della barra, dall’alto sulla catena, di fianco i manubri e lo spinotto. */
  const arrivo = (el, tipo) => el.matches('.manubrio') ? 'translateX(110px)' : el.matches('.disco') && tipo === 'cor' ? 'translateY(-90px)' : 'translateX(230px)'
  const entra = (el, da, ms, delay = 0) => el.animate([{ transform: da, opacity: 0 }, { opacity: 1, offset: .35 }, { transform: 'none', opacity: 1 }], { duration: ms, delay, easing: EASE, fill: 'backwards' })
  const assesta = (svg, delay) => svg.querySelector('.appeso')?.animate([{ transform: 'none' }, { transform: 'translateY(5px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], { duration: 260, delay, easing: 'ease-out' })

  /** Il carico si monta un pezzo alla volta; restituisce i movimenti, così chi chiama può farli aspettare. */
  function monta(svg, tipo, distacco = 70) {
    const pezzi = [...svg.querySelectorAll('.disco, .manubrio')], ultimo = Math.max(0, pezzi.length - 1) * distacco
    const mosse = pezzi.map((el, i) => entra(el, arrivo(el, tipo), 260, i * distacco))
    for (const el of svg.querySelectorAll('.fermo, .spina > g')) mosse.push(entra(el, el.matches('.fermo') ? 'translateX(230px)' : 'translateX(90px)', 260, ultimo))
    if (tipo === 'cor' && pezzi.length) mosse.push(assesta(svg, ultimo + 200))
    return mosse
  }

  /**
   * Mette il disegno nuovo al posto del vecchio. Chi resta parte da dove si vede adesso, chi è nuovo entra, chi manca esce:
   * un tocco rapido non aspetta la fine del precedente.
   */
  function cambia(palco, disegno, tipo, fermo) {
    const prima = palco.querySelector('svg')
    if (fermo || !prima?.getClientRects().length) { palco.innerHTML = disegno; return }
    const vecchi = [...prima.firstElementChild.querySelectorAll('[data-k]')].map(el => {
      const { transform, opacity } = getComputedStyle(el)
      return { el, k: el.dataset.k, r: el.getBoundingClientRect(), ora: { transform, opacity } }
    })
    const escono = prima.querySelector('.escono') ?? document.createElementNS('http://www.w3.org/2000/svg', 'g')
    escono.setAttribute('class', 'escono')
    palco.innerHTML = disegno
    const svg = palco.querySelector('svg'), scala = svg.getScreenCTM().a
    const ms = tipo === 'bil' || tipo === 'cor' ? 260 : 240, nuovi = []
    let scorre = 0
    for (const el of svg.firstElementChild.querySelectorAll('[data-k]')) {
      const i = vecchi.findIndex(v => v.k === el.dataset.k)
      if (i < 0) { nuovi.push(el); continue }
      const [v] = vecchi.splice(i, 1), r = el.getBoundingClientRect(), x = (v.r.x - r.x) / scala, y = (v.r.y - r.y) / scala
      if (el.matches('.piastra')) scorre = y
      if (Math.abs(x) + Math.abs(y) > .3) el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: ms, easing: EASE })
    }
    const verso = tipo === 'man' && nuovi.length && vecchi.length ? Math.sign(nuovi[0].dataset.k - vecchi[0].k) || 1 : 1
    for (const el of nuovi) {
      const da = !el.matches('.piastra') ? tipo === 'man' ? `translateX(${110 * verso}px)` : arrivo(el, tipo)
        : el.querySelector('.extra') ? 'translateX(-60px)' : `translateY(${scorre}px)`
      entra(el, da, ms)
    }
    if (tipo === 'cor' && nuovi.length) assesta(svg, 200)
    for (const { el, ora } of vecchi) {
      const a = el.matches('.piastra') ? `translateY(${-scorre}px)` : tipo === 'man' ? `translateX(${-110 * verso}px)` : arrivo(el, tipo)
      for (const vecchia of el.getAnimations()) vecchia.cancel()
      escono.append(el)
      el.animate([ora, { transform: a, opacity: 0 }], { duration: tipo === 'man' ? 240 : 180, easing: EASE, fill: 'forwards' }).finished.then(() => el.remove(), () => {})
    }
    if (escono.childElementCount) svg.append(escono)
  }

  return { ESERCIZI, metti, fuori, scala, prossima, record, serie, confronto, descrivi, disegna, barra, monta, cambia, perLato, rastrelliera, it, tondo }
})()

if (typeof document !== 'undefined' && document.getElementById('prova')) {
  const { ESERCIZI, it, tondo } = Prova
  const $ = id => document.getElementById(id)
  const fermo = matchMedia('(prefers-reduced-motion: reduce)')
  const EASE = 'cubic-bezier(.2, 0, 0, 1)'
  const muovi = (el, da, a, ms, delay = 0) => { if (el && !fermo.matches) el.animate([da, a], { duration: ms, delay, easing: EASE, fill: 'backwards' }) }
  const SALE = { transform: 'translateY(16px)', opacity: 0 }, FERMO = { transform: 'none', opacity: 1 }

  /** Prepara i movimenti quando l’elemento si affaccia e li fa partire, una volta sola, quando si vede bene. */
  function quandoSiVede(el, soglia, prepara) {
    if (!el || fermo.matches) return
    let mosse
    new IntersectionObserver((voci, osservatore) => {
      const { isIntersecting, intersectionRatio } = voci.at(-1)
      if (!isIntersecting) return
      if (!mosse) { mosse = prepara(); for (const m of mosse) m.pause() }
      if (intersectionRatio < soglia) return
      osservatore.disconnect()
      for (const m of mosse) m.play()
    }, { threshold: [0, soglia] }).observe(el)
  }
  const icona = (nome, etichetta) => `<svg class="icona ${nome}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${nome}"/></svg><span class="sr-only">${etichetta}</span>`

  const nuovo = tipo => ({ kg: ESERCIZI[tipo].kg, rip: ESERCIZI[tipo].rip, dischi: Prova.perLato(tipo, ESERCIZI[tipo].kg), fatte: [] })
  const stati = {}
  let tipo = 'bil', s = stati.bil = nuovo('bil'), disegnato = Prova.disegna(tipo, s.kg, s.dischi)
  const peso = $('peso-serie'), rip = $('rip-serie'), palco = $('palco'), registra = $('registra')

  function tabella() {
    ESERCIZI[tipo].scorsa.forEach((scorsa, i) => {
      const riga = $('serie-' + (i + 1)), fatta = s.fatte[i], ora = i === s.fatte.length
      riga.className = fatta ? 'fatta' : ora ? 'ora' : ''
      riga.cells[1].textContent = Prova.serie(tipo, ...scorsa)
      riga.cells[2].textContent = fatta ? Prova.serie(tipo, fatta.kg, fatta.rip) : ora ? Prova.serie(tipo, s.kg, s.rip) : 'da fare'
      riga.cells[3].innerHTML = !fatta ? '' : fatta.record.length ? icona('record', 'Record') : icona('spunta', 'Registrata')
    })
  }

  /** Ridisegna solo il carico; `scritto` lascia stare il campo che si sta usando. */
  function mostra(scritto, altroAttrezzo) {
    if (scritto !== peso) peso.value = it(s.kg)
    if (scritto !== rip) rip.value = s.rip
    $('piu-zavorra').hidden = tipo !== 'cor' || !s.kg
    $('carico-testo').textContent = Prova.descrivi(tipo, s.kg, s.dischi)
    const disegno = Prova.disegna(tipo, s.kg, s.dischi)
    // Se il carico è lo stesso non si tocca: un movimento in corso arriva in fondo.
    if (altroAttrezzo || disegno !== disegnato) {
      palco.classList.add('mosso')
      Prova.cambia(palco, disegno, tipo, altroAttrezzo || fermo.matches)
      if (altroAttrezzo && !fermo.matches) Prova.monta(palco.firstElementChild, tipo)
      disegnato = disegno
    }
    const fine = s.fatte.length === 3
    registra.lastChild.textContent = fine ? 'Ricomincia la prova' : 'Registra serie ' + (s.fatte.length + 1)
    tabella()
  }

  function rastrelliera(conFuoco) {
    const qui = $('rastrelliera'), attivo = conFuoco && document.activeElement?.dataset.kg
    qui.className = 'rastrelliera r-' + tipo
    qui.innerHTML = Prova.rastrelliera(tipo, s.kg)
    if (attivo) qui.querySelector(`[data-kg="${attivo}"]`)?.focus({ preventScroll: true })
  }

  function carica(kg, dischi) {
    s.kg = Math.min(500, Math.max(0, tondo(kg)))
    s.dischi = dischi ?? Prova.perLato(tipo, s.kg)
    peso.removeAttribute('aria-invalid')
    mostra()
    if (tipo === 'man') rastrelliera(true)
    Ghisa.guarda()
  }
  function metti(k) {
    const nuovoPeso = s.kg + (tipo === 'bil' ? 2 * k : k)
    if (tipo === 'bil' && s.kg < 20) return carica(20 + 2 * k)
    if (nuovoPeso > 500) return
    carica(nuovoPeso, [...s.dischi, k].sort((a, b) => b - a))
  }
  function togli(i) {
    const k = s.dischi[i]
    carica(s.kg - (tipo === 'bil' ? 2 * k : k), s.dischi.filter((_, n) => n !== i))
  }
  function passo(verso) {
    if (tipo === 'cav') {
      const pesi = Prova.scala(s.kg).map(p => p.k)
      return carica((verso > 0 ? pesi.find(k => k > s.kg + .005) : pesi.findLast(k => k < s.kg - .005)) ?? s.kg)
    }
    const dopo = s.kg + verso * ESERCIZI[tipo].passo
    // I pulsanti partono dalla barra vuota; sotto i suoi 20 kg si scrive il numero.
    if (tipo === 'bil' && dopo < 20) return carica(verso > 0 || s.kg > 20 ? 20 : s.kg)
    carica(dopo)
  }

  function esito(serie) {
    const dopo = s.fatte.length ? Prova.prossima(tipo, s.fatte) : null
    $('prossima').classList.toggle('pronta', Boolean(dopo))
    $('prossima-peso').innerHTML = dopo ? `${tipo === 'cor' ? '+' : ''}${it(dopo.kg)}<small> kg</small>` : ''
    $('prossima-perche').textContent = dopo ? dopo.perche
      : s.fatte.length ? `Registrato: ${Prova.serie(tipo, s.fatte.at(-1).kg, s.fatte.at(-1).rip)}. Lo ritrovi qui la prossima volta.`
        : 'Registra la serie: qui leggi da che peso riparti.'
    $('annuncio').textContent = serie ? `Serie ${s.fatte.length} registrata: ${Prova.serie(tipo, serie.kg, serie.rip)}.${serie.record.length ? ` Record: ${serie.record.join(' e ')}.` : ''} ${dopo ? `La prossima volta ${it(dopo.kg)} kg. ` : ''}${$('prossima-perche').textContent}` : ''
    // La chiusura segue il peso del visitatore anche dove la scheda non ha una regola (corpo libero).
    const e = ESERCIZI[tipo], { kg, prima, ora, migliora } = Prova.confronto(tipo, s.fatte)
    const riparti = dopo?.kg ?? kg
    for (const b of document.querySelectorAll('[data-riparti]')) b.textContent = (e.corpo && riparti ? '+' : '') + it(riparti)
    $('riparti-esercizio').textContent = e.nome
    $('serie-confronto').innerHTML = `${e.nome} <span>${prima} → <b>${ora}</b></span>`
    const figura = document.querySelector('.riepilogo svg')
    figura.classList.toggle('senza-aumento', !migliora)
    figura.setAttribute('aria-label', `${migliora ? e.nomi[0] + ' e quadricipiti' : 'Quadricipiti'} migliorati in oro, gli altri muscoli allenati in arancione`)
  }

  function scegli(quale) {
    palco.style.removeProperty('--inclinazione')
    tipo = quale
    s = stati[tipo] ??= nuovo(tipo)
    const e = ESERCIZI[tipo]
    for (const r of document.getElementsByName('attrezzo')) r.checked = r.value === tipo
    for (const b of document.querySelectorAll('[data-esercizio]')) b.setAttribute('aria-pressed', String(b.dataset.esercizio === tipo))
    for (const n of document.querySelectorAll('[data-nome]')) n.textContent = e.nome
    $('es-schema').textContent = e.schema
    for (const m of document.querySelectorAll('#corpi .m')) {
      const nome = m.classList[1].slice(2)
      m.classList.toggle('primario', e.primari.includes(nome))
      m.classList.toggle('secondario', e.secondari.includes(nome))
    }
    accendi()
    muovi($('miniatura').firstElementChild, { opacity: .1 }, { opacity: 1 }, 420, 60)
    $('miniatura').setAttribute('viewBox', e.riquadro)
    for (const u of document.querySelectorAll('#miniatura use')) u.setAttribute('href', '#corpo-' + e.vista)
    $('muscoli-primari').textContent = e.nomi[0]
    $('muscoli-secondari').textContent = e.nomi[1] ?? ''
    $('riga-secondari').hidden = !e.nomi[1]
    rastrelliera()
    mostra(null, true)
    esito()
  }

  /** I muscoli si accendono uno dopo l’altro, prima quelli che lavorano di più; poi torna il disegno fermo. */
  function accendi() {
    const corpi = $('corpi'), mosse = []
    for (const g of corpi.querySelectorAll('.accesi')) g.remove()
    corpi.classList.toggle('spenti', !fermo.matches)
    if (fermo.matches) return mosse
    const gruppi = [...corpi.querySelectorAll('.corpo')].map(corpo => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      g.setAttribute('class', 'accesi')
      corpo.lastElementChild.before(g)
      return g
    })
    for (const classe of ['primario', 'secondario']) ['a', 'p'].forEach((vista, n) => {
      for (const m of document.querySelectorAll(`#corpo-${vista} .${classe}`)) {
        const luce = document.createElementNS('http://www.w3.org/2000/svg', 'g'), d = m.getAttribute('d')
        luce.innerHTML = `<path class="luce-${classe}" d="${d}"/>${classe === 'primario' ? `<path fill="url(#fibre)" d="${d}"/>` : ''}`
        gruppi[n].append(luce)
        mosse.push(luce.animate([{ opacity: .1 }, { opacity: 1 }], { duration: 420, delay: 60 + 45 * mosse.length, easing: EASE, fill: 'backwards' }))
      }
    })
    mosse.at(-1).finished.then(() => {
      if (!gruppi[0].isConnected) return
      corpi.classList.remove('spenti')
      for (const g of gruppi) g.remove()
    }, () => {})
    return mosse
  }

  function leggi(campo) {
    const testo = campo.value.trim(), n = Number(testo.replace(',', '.'))
    const valido = campo === peso ? /^\d{1,3}([.,]\d{1,2})?$/.test(testo) && n <= 500 : /^\d{1,2}$/.test(testo) && n >= 1 && n <= 50
    campo.setAttribute('aria-invalid', String(!valido))
    if (!valido) {
      $('carico-testo').textContent = campo === peso ? 'Scrivi un peso da 0 a 500 kg' : 'Scrivi da 1 a 50 ripetizioni'
      return
    }
    if (campo === rip) s.rip = n
    else { s.kg = n; s.dischi = Prova.perLato(tipo, n) }
    mostra(campo)
    if (campo === peso && tipo === 'man') rastrelliera()
  }
  for (const campo of [peso, rip]) {
    campo.addEventListener('focus', () => campo.select())
    campo.addEventListener('input', () => leggi(campo))
    campo.addEventListener('keydown', e => { if (e.key === 'Enter') campo.blur() })
    // Un valore lasciato a metà torna all’ultimo valido.
    campo.addEventListener('blur', () => { campo.removeAttribute('aria-invalid'); mostra() })
  }

  $('prova').addEventListener('click', e => {
    const dati = e.target.closest('[data-peso],[data-rip],[data-metti],[data-togli],[data-kg]')?.dataset
    if (!dati) return
    if (dati.peso) passo(+dati.peso)
    else if (dati.metti) metti(+dati.metti)
    else if (dati.togli) togli(+dati.togli)
    else if (dati.kg) carica(+dati.kg)
    else { s.rip = Math.min(50, Math.max(1, s.rip + +dati.rip)); mostra() }
  })
  $('prova').addEventListener('change', e => { if (e.target.name === 'attrezzo') scegli(e.target.value) })
  for (const b of document.querySelectorAll('[data-esercizio]')) b.addEventListener('click', () => scegli(b.dataset.esercizio))

  $('ghisa-prova').disabled = false
  registra.addEventListener('click', () => {
    if (s.fatte.length === 3) {
      s = stati[tipo] = nuovo(tipo)
      rastrelliera(); mostra(); esito()
      return
    }
    const serie = { kg: s.kg, rip: s.rip, record: Prova.record(tipo, s.kg, s.rip, s.fatte) }
    s.fatte.push(serie)
    mostra()
    esito(serie)
    const riga = $('serie-' + s.fatte.length)
    for (const cella of [riga.cells[0], riga.cells[2]]) muovi(cella, SALE, FERMO, 240)
    muovi($('prossima-peso'), SALE, FERMO, 240, 120)
    muovi($('prossima-perche'), SALE, FERMO, 240, 180)
    if (serie.record.length) coppa(riga.cells[3].firstElementChild)
    else muovi(riga.cells[3].firstElementChild, { opacity: 0 }, { opacity: 1 }, 180, 120)
    Ghisa.fai(serie.record.length ? 'cheer' : ['flex', 'curl', 'drink'][s.fatte.length - 1])
  })

  /** La coppa del record si disegna e un anello d’oro la attraversa una volta: in tutto 840 ms. */
  function coppa(svg) {
    if (fermo.matches) return
    svg.replaceChildren(...[...$('i-record').children].map(p => p.cloneNode()))
    const [massa, tratto] = svg.children
    tratto.setAttribute('pathLength', 1)
    muovi(tratto, { strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }, 420, 200)
    muovi(massa, { opacity: 0 }, { opacity: 1 }, 240, 460)
    const anello = document.createElement('i')
    anello.className = 'anello'
    svg.after(anello)
    muovi(anello, { transform: 'scale(.5)', opacity: 1 }, { transform: 'scale(1.9)', opacity: 0 }, 380, 460)
  }

  /* Ghisa guarda il carico e reagisce; il suo disegno vero arriva al primo tocco. */
  var Ghisa = (() => {
    const bottone = $('ghisa-prova'), gesti = ['wave', 'curl', 'flex', 'drink', 'cheer']
    let rig, attesa, turno = 0, frame, ultimo, visibile = false
    function passoAnimazione(ora) {
      const dt = Math.min(.1, (ora - ultimo) / 1000)
      ultimo = ora
      rig.update(dt)
      // Respira finché si vede; con il movimento ridotto fa solo i gesti.
      frame = rig.curName === 'idle' && (fermo.matches || !visibile) ? 0 : requestAnimationFrame(passoAnimazione)
    }
    function vai() {
      if (frame) return
      ultimo = performance.now()
      frame = requestAnimationFrame(passoAnimazione)
    }
    function pronto(poi) {
      if (rig) return poi()
      if (attesa) { attesa.poi = poi; return }
      attesa = document.createElement('script')
      attesa.poi = poi
      attesa.src = 'assets/ghisa-live.js'
      attesa.onload = () => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.setAttribute('aria-hidden', 'true')
        rig = GhisaLive.buildGhisa(svg)
        GhisaLive.equipGhisa(rig, 'headphones')
        rig.play('idle', { mix: 0 })
        rig.update(0)
        bottone.replaceChildren(svg)
        attesa.poi()
        new IntersectionObserver(voci => { visibile = voci.at(-1).isIntersecting; if (visibile && !fermo.matches) vai() }).observe(bottone)
      }
      document.head.append(attesa)
    }
    const fai = gesto => pronto(() => { rig.play(gesto, { mix: .1 }); vai() })
    bottone.addEventListener('click', () => fai(gesti[turno++ % gesti.length]))
    return {
      fai,
      guarda() {
        pronto(() => {
          if (fermo.matches) return
          const a = bottone.getBoundingClientRect(), b = palco.getBoundingClientRect()
          const x = b.left + b.width * .45 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2, d = Math.hypot(x, y) || 1
          rig.look.tx = x / d
          rig.look.ty = y / d
          vai()
        })
      }
    }
  })()

  /* La curva: il cursore nativo sopra il disegno dà tocco, trascinamento e tastiera. */
  const lettura = $('curva-lettura')
  if (lettura) {
    const punti = [...document.querySelectorAll('#curva-dati tbody tr')].map(r => [...r.cells].map(c => c.textContent))
    const segno = $('curva-segno')
    const leggiPunto = () => {
      const [data, serie, kg] = punti[lettura.value]
      const { x, y } = document.querySelectorAll('.curva .punto')[lettura.value].dataset
      segno.style.left = x + '%'
      segno.style.top = y + '%'
      segno.classList.toggle('record', +lettura.value === punti.length - 1)
      $('curva-valore').innerHTML = `<b>${kg}</b> <span>${data}, ${serie}</span>`
      lettura.setAttribute('aria-valuetext', `${data}: ${serie}, massimale stimato ${kg}`)
    }
    lettura.addEventListener('input', leggiPunto)
  }

  /** Una classe accende i movimenti scritti nel foglio di stile. */
  const conClasse = el => () => { el.classList.add('si-muove'); return el.getAnimations({ subtree: true }) }
  for (const el of document.querySelectorAll('.curva, .tool-link, .confronto')) quandoSiVede(el, .4, conClasse(el))
  quandoSiVede($('schermate'), .25, conClasse($('schermate')))
  quandoSiVede($('corpi'), .35, accendi)

  // Il badge di Google Play si sporge di pochi pixel verso il puntatore, solo con mouse o trackpad.
  const badge = document.querySelector('.hero .badge-link')
  if (badge && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    // Misura il palco fermo, non il disegno che si inclina.
    palco.addEventListener('pointermove', e => {
      if (tipo !== 'bil' || e.pointerType !== 'mouse' || fermo.matches) return
      const svg = palco.firstElementChild
      const x = (e.clientX - palco.getBoundingClientRect().left) / svg.clientWidth
      palco.style.setProperty('--inclinazione', `rotate(${Math.max(-3, Math.min(3, x * 6 - 3))}deg)`)
    })
    palco.addEventListener('pointerleave', () => palco.style.removeProperty('--inclinazione'))
    let r
    badge.addEventListener('pointerenter', () => { r = badge.getBoundingClientRect() })
    badge.addEventListener('pointermove', e => {
      if (fermo.matches || !r) return
      const lato = (v, inizio, misura) => Math.max(-1, Math.min(1, (v - inizio) / misura * 2 - 1)) * 5
      badge.style.translate = `${lato(e.clientX, r.left, r.width).toFixed(1)}px ${lato(e.clientY, r.top, r.height).toFixed(1)}px`
    })
    badge.addEventListener('pointerleave', () => { badge.style.translate = '' })
  }

  // La barra di chiusura si carica davanti a chi arriva, con il peso appena provato.
  const chiusura = document.querySelector('.closing-carico')
  quandoSiVede(chiusura, .5, () => {
    const copia = chiusura.firstElementChild
    chiusura.innerHTML = $('carico').innerHTML
    const mosse = Prova.monta(chiusura, tipo, 140)
    Promise.all(mosse.map(m => m.finished)).then(() => chiusura.replaceChildren(copia), () => {})
    return mosse
  })

  /* Le scene accanto alle righe: la prima è già nella pagina, le altre arrivano quando ci si avvicina. */
  const oltre = $('oltre-lista')
  if (oltre) {
    const righe = [...oltre.querySelectorAll('details')], largo = matchMedia('(min-width: 960px)')
    let altezza
    for (const riga of righe) {
      // A schermo largo una scena resta sempre aperta.
      riga.firstElementChild.addEventListener('click', e => {
        altezza = riga.getBoundingClientRect().top
        if (riga.open && largo.matches) e.preventDefault()
      })
      riga.addEventListener('toggle', () => {
        if (!riga.open) return
        for (const altra of righe) if (altra !== riga) altra.open = false
        // Sul telefono si chiude la scena sopra: la riga toccata resta sotto il dito.
        if (altezza !== undefined) scrollBy({ top: riga.getBoundingClientRect().top - altezza, behavior: 'instant' })
        altezza = undefined
        riga.dispatchEvent(new CustomEvent('scena', { bubbles: true }))
      })
    }
    new IntersectionObserver((voci, osservatore) => {
      if (!voci.at(-1).isIntersecting) return
      osservatore.disconnect()
      const script = document.createElement('script')
      script.src = 'oltre.js'
      document.head.append(script)
    }, { rootMargin: '900px 0px' }).observe(oltre)
    quandoSiVede(oltre, .25, conClasse(oltre))
  }
}
