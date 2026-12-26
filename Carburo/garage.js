const saluto = document.getElementById('saluta')
if (typeof Mascotte !== 'undefined') {
  // Sul telefono non c'è un angolo libero: Goccio resta nella scena di apertura.
  if (matchMedia('(min-width: 861px)').matches) Mascotte.dock(saluto, 'Goccio')
  Mascotte.anima(saluto, '/Carburo/assets/goccio-live.js', svg => {
    window.__plRandom = Math.random
    return GoccioLive.buildGoccio(svg)
  }, ['wave', 'cheer', 'point', 'think', 'tap'])
}
