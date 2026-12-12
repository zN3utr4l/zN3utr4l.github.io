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

const saluto = document.getElementById('saluta')
if (typeof Mascotte !== 'undefined') {
  Mascotte.dock(saluto, 'Goccio')
  Mascotte.anima(saluto, '/Carburo/assets/goccio-live.js', svg => {
    window.__plRandom = Math.random
    return GoccioLive.buildGoccio(svg)
  }, ['wave', 'cheer', 'point', 'think', 'tap'])
}
