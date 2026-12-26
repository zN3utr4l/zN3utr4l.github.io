// Ordina la tabella dei prezzi dalle intestazioni. Senza script resta in ordine alfabetico.
const tabella = document.querySelector('.prices')
const testate = [...tabella.tHead.rows[0].cells]
const corpo = tabella.tBodies[0]
const alfabeto = new Intl.Collator('it')

function ordina(colonna, verso) {
  const testo = riga => riga.cells[colonna].textContent.trim()
  const numero = riga => Number(testo(riga).replace(',', '.'))
  corpo.append(...[...corpo.rows].sort((a, b) => {
    if (!colonna) return verso * alfabeto.compare(testo(a), testo(b))
    const x = numero(a), y = numero(b)
    // Un dato assente resta in fondo nei due versi.
    if (Number.isNaN(x) || Number.isNaN(y)) return Number.isNaN(x) - Number.isNaN(y)
    return verso * (x - y)
  }))
  testate.forEach((testata, n) => {
    if (n === colonna) testata.setAttribute('aria-sort', verso > 0 ? 'ascending' : 'descending')
    else testata.removeAttribute('aria-sort')
  })
}

let attiva = 0, versoAttivo = 1
testate.forEach((testata, colonna) => {
  const bottone = document.createElement('button')
  bottone.type = 'button'
  bottone.append(...testata.childNodes)
  testata.append(bottone)
  bottone.addEventListener('click', () => {
    versoAttivo = colonna === attiva ? -versoAttivo : 1
    attiva = colonna
    ordina(attiva, versoAttivo)
  })
})
testate[0].setAttribute('aria-sort', 'ascending')
tabella.caption?.append('. Tocca un’intestazione per ordinare.')
