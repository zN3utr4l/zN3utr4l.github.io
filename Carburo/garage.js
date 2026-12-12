const preview = document.querySelector('#anteprima picture')
const descriptions = {
  garage: 'Pagina Carburo con consumo medio, costo al chilometro e ultimi movimenti',
  consumo: 'Statistiche con periodo personalizzato e consumo misurato tra pieni completi',
  spese: 'Elenco dei movimenti con rifornimenti e spese raggruppati per mese',
  mappa: 'Prezzi vicini a te: elenco dei distributori con prezzo, distanza e ora di aggiornamento'
}
for (const button of document.querySelectorAll('[data-screen]')) {
  button.addEventListener('click', () => {
    const screen = button.dataset.screen
    preview.querySelector('source').srcset = 'assets/' + screen + '-270.webp 270w, assets/' + screen + '-540.webp 540w'
    const image = preview.querySelector('img')
    image.src = 'assets/' + screen + '.png'
    image.alt = descriptions[screen]
    document.getElementById('anteprima').href = image.src
    for (const other of document.querySelectorAll('[data-screen]')) {
      other.setAttribute('aria-pressed', String(other === button))
    }
  })
}
document.querySelector('.screen-picker [role="group"]').hidden = false

// La versione interattiva entra in scena al tocco, dopo il caricamento del rig.
const saluto = document.getElementById('saluta')
const ridotto = matchMedia('(prefers-reduced-motion: reduce)')
let rig, caricamento, frame
function ferma() {
  cancelAnimationFrame(frame)
  saluto.disabled = ridotto.matches
  const film = saluto.querySelector('video')
  if (film && ridotto.matches) film.pause()
  if (rig) {
    rig.play('idle', { mix: 0 })
    rig.update(0)
  }
}
ferma()
ridotto.addEventListener('change', ferma)
saluto.addEventListener('click', async () => {
  if (!caricamento) {
    caricamento = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'assets/goccio-live.js'
      script.onload = resolve
      script.onerror = reject
      document.head.append(script)
    })
  }
  try { await caricamento } catch {
    caricamento = null
    if (!ridotto.matches) saluto.querySelector('video')?.play().catch(() => {})
    return
  }
  if (ridotto.matches) return
  if (!rig) {
    window.__plRandom = Math.random
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('aria-hidden', 'true')
    rig = GoccioLive.buildGoccio(svg)
    saluto.replaceChildren(svg)
  }
  cancelAnimationFrame(frame)
  rig.play('wave', { mix: 0 })
  let last = performance.now()
  function tick(now) {
    rig.update(Math.min((now - last) / 1000, 0.1))
    last = now
    if (rig.curName === 'wave') frame = requestAnimationFrame(tick)
    else ferma()
  }
  frame = requestAnimationFrame(tick)
})
