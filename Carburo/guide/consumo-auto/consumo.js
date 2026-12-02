{
  const chilometriAlLitro = document.getElementById('km-l')

  function aggiornaConsumo() {
    const consumo = positivo(campi.distanza) / positivo(campi.litri)
    campi.consumo.value = consumo
    aggiorna()
    if (risultato.textContent === '—') {
      risultato.textContent = ''
      chilometriAlLitro.textContent = ''
      return
    }
    chilometriAlLitro.textContent = decimali.format(consumo) + ' km/L'
  }

  form.removeEventListener('input', aggiorna)
  form.addEventListener('input', aggiornaConsumo)
  aggiornaConsumo()
}
