const saluto = document.getElementById('saluta')
if (typeof Mascotte !== 'undefined') {
  Mascotte.dock(saluto, 'Goccio')
  Mascotte.anima(saluto, '/Carburo/assets/goccio-live.js', svg => {
    window.__plRandom = Math.random
    return GoccioLive.buildGoccio(svg)
  }, ['wave', 'cheer', 'point', 'think', 'tap'])
}
