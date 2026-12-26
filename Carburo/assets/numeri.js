// Il solo lettore di numeri del sito. La virgola è sempre il decimale. Il punto seguito
// da tre cifre separa le migliaia nelle distanze («1.200» km) o quando segue la virgola
// («1.200,5»); altrimenti è il decimale («1.799» €/L vale 1,799). NaN se non è un numero positivo.
function leggiNumero(testo, distanza) {
  let numero = testo.replace(/\s/g, '')
  const migliaia = distanza ? /^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/ : /^[1-9]\d{0,2}(\.\d{3})+,\d*$/
  if (migliaia.test(numero)) numero = numero.replaceAll('.', '')
  if (!/^(\d+([.,]\d*)?|[.,]\d+)$/.test(numero)) return NaN
  const valore = Number(numero.replace(',', '.'))
  return Number.isFinite(valore) && valore > 0 ? valore : NaN
}

// Fuori da qui un'auto non ci sta: di solito è una cifra di troppo o i chilometri sbagliati.
const CONSUMO_MINIMO = 2, CONSUMO_MASSIMO = 40
function consumoPlausibile(l100) {
  return l100 >= CONSUMO_MINIMO && l100 <= CONSUMO_MASSIMO
}

// Durante la scrittura anche un valore impossibile può essere solo l'inizio di un numero.
document.addEventListener('focusout', ({ target: campo }) => {
  if (!campo.matches('input[inputmode]') || !campo.value.trim()) return
  const nome = campo.name
  const valore = leggiNumero(campo.value, nome === 'km')
  const consumo = nome === 'dichiarato' || nome.startsWith('consumo-')
  const pieno = campo.form?.id === 'scontrino' && (nome === 'litri' || nome === 'km')
  if (Number.isNaN(valore) || (consumo && !consumoPlausibile(valore))
    || (nome === 'persone' && !Number.isInteger(valore))
    || (pieno && !document.getElementById('esempio-avviso').hidden)) campo.setAttribute('aria-invalid', 'true')
})
document.addEventListener('input', ({ target: campo }) => {
  if (!campo.matches('input[inputmode]')) return
  campo.removeAttribute('aria-invalid')
  if (campo.form?.id === 'scontrino' && (campo.name === 'litri' || campo.name === 'km')) {
    const altro = campo.form.elements[campo.name === 'litri' ? 'km' : 'litri']
    if (Number.isFinite(leggiNumero(altro.value, altro.name === 'km'))) altro.removeAttribute('aria-invalid')
  }
})

// Chi entra in un campo numerico sostituisce quello che c'è. Il tocco, dopo il focus, rimetterebbe il cursore
// in mezzo al numero: per il solo clic che dà il focus la selezione si ripete.
let campoAppenaPreso
document.addEventListener('focusin', ({ target }) => {
  if (!target.matches('input[inputmode]')) return
  campoAppenaPreso = target
  target.select()
})
document.addEventListener('click', ({ target }) => {
  if (target === campoAppenaPreso && target.selectionStart === target.selectionEnd) target.select()
  campoAppenaPreso = null
})
