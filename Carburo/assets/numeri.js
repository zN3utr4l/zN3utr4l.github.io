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
