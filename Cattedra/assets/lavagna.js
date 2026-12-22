// La lavagna che risponde: prima il conto di tutta Italia, poi i posti aperti nella provincia scelta.
// Il collegamento all'app vale sempre; dall'elenco pubblico entra nella pagina solo testo.
{
  const FEED = 'https://cattedra.pages.dev/feed/v1/index.json'
  const ATTESA = 4000
  const CANCELLINO = 240
  const SEGNI = '/Cattedra/assets/segni.svg#'

  // Classe di concorso → segno: stessa tabella di packages/core/src/subjects/groups.ts nell'app.
  const MATERIE = {
    letters: 'A011 A012 A013 A022 A023 A070 A071 A072 A073 A074 A075 A077 A078 A079 A080 A081 A082 A083 A084 A085 AM12 AM70 AM71 AS12 AS70 AS71 AT23',
    maths: 'A026 A027 A028 A047',
    science: 'A015 A020 A031 A032 A034 A050 A051 A052',
    languages: 'AA24 AB24 AC24 AD24 AE24 AF24 AG24 AH24 AI24 AJ24 AK24 AL24 AM24 AN24 AA25 AB25 AC25 AD25 AE25 AF25 AG25 ' +
      'AM2A AM2B AM2C AM2D AM2E AM2F AM2G AS2A AS2B AS2C AS2D AS2E AS2F AS2G AS2H AS2I AS2J AS2K AS2L AS2M AS2N ' +
      'BA02 BB02 BC02 BD02 BE02 BF02 BG02 BH02 BI02 BJ02 BK02 BL02 BM02 BN02 BZ003E',
    humanities: 'A018 A019',
    art: 'A001 A002 A003 A004 A005 A006 A007 A008 A009 A010 A014 A016 A017 A054 AM01 AS01',
    music: 'A029 A030 A053 A056 A059 A063 A064 AM30 AS30 AA55 AB55 AC55 AD55 AE55 AF55 AG55 AH55 AI55 AJ55 AK55 AL55 AM55 AN55 ' +
      'AO55 AP55 AQ55 AR55 AS55 AT55 AU55 AV55 AW55 AA56 AB56 AC56 AD56 AE56 AF56 AG56 AH56 AI56 AJ56 AK56 AL56 AM56 AN56',
    sport: 'A048 A049 AM48 AS48 EEEM',
    technology: 'A033 A035 A036 A037 A038 A039 A040 A042 A043 A044 A060 A061 A062',
    computing: 'A041 A066 A076 A086',
    law: 'A045 A046',
    lab: 'B001 B003 B004 B005 B006 B007 B008 B009 B010 B011 B012 B013 B014 B015 B016 B017 B018 B019 B020 B021 B022 B023 B024 B025 B026 B027 B028 B029 B032 B033',
    support: 'ADAA ADEE ADMM ADSS',
    infant: 'AAAA AAHN AALN',
    primary: 'EEEE EEHN EEIN EELN EEIL',
    educator: 'PPPP'
  }
  const materia = new Map(Object.entries(MATERIE)
    .flatMap(([segno, classi]) => classi.split(' ').map(classe => [classe, segno])))

  const ridotto = matchMedia('(prefers-reduced-motion: reduce)')
  const provincia = document.getElementById('provincia')
  const nome = document.getElementById('nome-provincia')
  const preposizione = document.getElementById('preposizione')
  const cerchio = document.getElementById('cerchio')
  const lavagna = document.getElementById('lavagna')
  const italia = document.getElementById('italia')
  const vai = document.getElementById('vai-provincia')
  const prima = { nome: nome.textContent, vai: vai.textContent, href: vai.href, lavagna: [...lavagna.children] }

  const giorno = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' })
  const orologio = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', weekday: 'short', day: 'numeric',
    month: 'short', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })
  const parti = istante => Object.fromEntries(orologio.formatToParts(istante).map(({ type, value }) => [type, value]))

  // «oggi, 13», «domani, 9:30», «mar 29, 10»; il mese compare solo se non è quello in corso.
  function scadenza(istante, adesso) {
    const { weekday, day, month, hour, minute } = parti(istante)
    const distanza = (Date.parse(giorno.format(istante)) - Date.parse(giorno.format(adesso))) / 864e5
    const data = distanza === 0 ? 'oggi' : distanza === 1 ? 'domani'
      : `${weekday} ${day}${month === parti(adesso).month ? '' : ' ' + month}`
    const ora = Number(hour)
    return `${data}, ${minute === '00' && ora ? ora : `${ora}:${minute}`}`
  }

  const testo = valore => typeof valore === 'string' && valore.trim() ? valore.trim() : null

  // Una voce dell'elenco ripulita di ciò che è già chiuso, o null se manca il conto o la lista.
  function leggiVoce(voce, adesso) {
    if (!Array.isArray(voce?.next) || !Number.isInteger(voce.open) || voce.open < 0) return null
    const prossimi = voce.next
      .filter(avviso => typeof avviso?.deadline === 'string' && !Number.isNaN(Date.parse(avviso.deadline)))
      .map(({ deadline, hours, place, code }) => ({ chiude: Date.parse(deadline),
        ore: Number.isFinite(hours) && hours > 0 ? hours : null, luogo: testo(place), classe: testo(code) }))
    const aperti = prossimi.filter(({ chiude }) => chiude > adesso).sort((a, b) => a.chiude - b.chiude)
    const quanti = Math.max(aperti.length, voce.open - (prossimi.length - aperti.length))
    return { quanti, righe: aperti.slice(0, 3) }
  }

  // I posti della provincia scelta, o null se non ci sono righe da mostrare per quelli contati.
  function posti(indice, sigla, adesso) {
    const letti = leggiVoce(indice?.provinces.find(una => una?.province === sigla), adesso)
    return letti?.quanti && !letti.righe.length ? null : letti
  }

  // Il conto di tutta Italia e le province con più posti. Se manca anche una sola voce il totale non è vero: null.
  function nazione(indice, adesso) {
    const conti = indice?.provinces.map(voce => ({ sigla: voce?.province, posti: leggiVoce(voce, adesso) }))
    if (!conti?.every(({ posti }) => posti)) return null
    const quanti = conti.reduce((somma, { posti }) => somma + posti.quanti, 0)
    const prime = conti.filter(({ sigla, posti }) => posti.quanti && opzione(sigla))
      .sort((a, b) => b.posti.quanti - a.posti.quanti).slice(0, 5)
    return quanti ? { quanti, prime } : null
  }

  let memoria
  function leggiIndice() {
    return memoria ??= (async () => {
      const annulla = new AbortController()
      const sveglia = setTimeout(() => annulla.abort(), ATTESA)
      try {
        const risposta = await fetch(FEED, { credentials: 'omit', signal: annulla.signal })
        const indice = risposta.ok ? await risposta.json() : null
        if (!Array.isArray(indice?.provinces)) throw new TypeError('elenco non leggibile')
        return indice
      } catch {
        memoria = null
        return null
      } finally {
        clearTimeout(sveglia)
      }
    })()
  }

  function elemento(tag, classe, contenuto = '') {
    const nodo = document.createElement(tag)
    nodo.className = classe
    nodo.textContent = contenuto
    return nodo
  }

  function segno(nomeSegno) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const uso = document.createElementNS('http://www.w3.org/2000/svg', 'use')
    svg.setAttribute('class', 'ic')
    svg.setAttribute('aria-hidden', 'true')
    uso.setAttribute('href', SEGNI + nomeSegno)
    svg.append(uso)
    return svg
  }

  // Una casella, un'ora: 18, o 25 e 24 dove l'orario intero è quello di infanzia e primaria.
  function caselle(ore, classe) {
    const gruppo = materia.get(classe)
    const intero = gruppo === 'infant' || classe === 'ADAA' ? 25 : gruppo === 'primary' || classe === 'ADEE' ? 24 : 18
    const fila = elemento('span', ore ? 'caselle' : 'caselle ignote')
    fila.setAttribute('aria-hidden', 'true')
    for (let i = 0; i < Math.min(40, Math.max(intero, Math.ceil(ore ?? 0))); i++) {
      const casella = elemento('i', ore > i ? 'piena' : '')
      casella.style.setProperty('--parte', Math.min(1, Math.max(0, ore - i)))
      casella.style.setProperty('--n', i)
      fila.append(casella)
    }
    return fila
  }

  function riga({ chiude, ore, luogo, classe }, indice, adesso) {
    const quante = ore && `${ore.toLocaleString('it-IT')} ${ore === 1 ? 'ora' : 'ore'}`
    const cosa = quante && luogo ? `${quante} a ${luogo}`
      : quante ? `${quante}, comune non indicato`
        : luogo ? `${luogo}, ore non indicate` : 'Ore e comune non indicati'
    const voce = elemento('li', 'scritto')
    voce.style.setProperty('--i', indice)
    const dettagli = elemento('span', 'dettagli')
    if (classe) {
      const etichetta = elemento('span', 'classe', classe)
      if (materia.has(classe)) etichetta.prepend(segno('subject-' + materia.get(classe)))
      dettagli.append(etichetta)
    }
    dettagli.append(caselle(ore, classe))
    voce.append(elemento('strong', 'quando', scadenza(chiude, adesso)), elemento('span', 'cosa', cosa), dettagli)
    return voce
  }

  const numero = quanti => quanti.toLocaleString('it-IT', { useGrouping: 'always' })

  function scriviNazione({ quanti, prime }) {
    const conto = elemento('p', 'totale scritto')
    conto.append(elemento('span', 'gesso', `Oggi in Italia ${numero(quanti)} ${quanti === 1 ? 'posto aperto' : 'posti aperti'}`))
    const elenco = elemento('ul', 'province')
    elenco.append(...prime.map(({ sigla, posti }, i) => {
      const voce = elemento('li', 'scritto')
      const tasto = elemento('button', '')
      voce.style.setProperty('--i', i)
      tasto.type = 'button'
      tasto.append(elemento('strong', '', numero(posti.quanti)), elemento('span', 'sr-only', ` posti aperti ${dove(sigla)}`),
        elemento('span', 'provincia', nomeDi(sigla)), segno('chevron'))
      tasto.children[2].setAttribute('aria-hidden', 'true')
      // Il tasto sparisce con la risposta: il fuoco passa alla scelta, in vista solo a chi usa la tastiera.
      tasto.addEventListener('click', ({ detail }) => {
        provincia.value = sigla
        provincia.focus({ preventScroll: true, focusVisible: !detail })
        scegli()
      })
      voce.append(tasto)
      return voce
    }))
    italia.replaceChildren(conto, elenco)
  }

  function risposta(indice, sigla, dove, adesso) {
    const letti = posti(indice, sigla, adesso)
    if (!letti) return [elemento('p', 'frase scritto', `I posti aperti ${dove} li trovi nell’app, con la scadenza e l’avviso della scuola.`)]
    const { quanti, righe } = letti
    if (!quanti) return [elemento('p', 'frase scritto', `Adesso non vedo posti aperti ${dove}.`)]
    const elenco = elemento('ul', 'posti')
    elenco.append(...righe.map((una, i) => riga(una, i, adesso)))
    const conto = elemento('p', 'conto scritto')
    conto.append(elemento('span', 'gesso', `${numero(quanti)} ${quanti === 1 ? 'posto aperto' : 'posti aperti'} ${dove}`),
      elemento('span', 'tratto'))
    return [elemento('p', 'intro scritto', righe.length === 1 ? 'Il primo a chiudere' : 'I primi a chiudere'), elenco, conto]
  }

  // La lavagna è alta quanto quello che c'è scritto: il banco e ciò che segue raggiungono il posto nuovo scorrendo.
  function conBanco(cambia) {
    const hero = provincia.closest('.hero')
    const banco = hero.querySelector('.mensola')
    const da = banco.getBoundingClientRect().top
    cambia()
    const salto = da - banco.getBoundingClientRect().top
    if (!salto || ridotto.matches) return
    const sotto = [banco, hero.querySelector('.fibbia-slot:has(#saluta)')]
    for (let dopo = hero.nextElementSibling; dopo; dopo = dopo.nextElementSibling) sotto.push(dopo)
    for (const nodo of sotto) {
      if (nodo && nodo.getBoundingClientRect().top < innerHeight) {
        nodo.animate([{ transform: `translateY(${salto}px)` }, { transform: 'none' }],
          { duration: 240, easing: 'cubic-bezier(.65, 0, .35, 1)' })
      }
    }
  }

  function scrivi(nodi) {
    conBanco(() => {
      lavagna.classList.remove('cancella')
      lavagna.replaceChildren(...nodi)
    })
  }

  let tratti = []
  function segnaProvincia(sigla, dove) {
    vai.href = sigla
      ? `https://cattedra.pages.dev/provincia/${sigla}?utm_source=sito&utm_medium=provincia&utm_campaign=cattedra`
      : prima.href
    vai.textContent = sigla ? `Guarda tutti i posti aperti ${dove}` : prima.vai
    preposizione.textContent = dove.split(' ')[0]
    nome.textContent = sigla ? dove.slice(dove.indexOf(' ') + 1) : prima.nome
    provincia.closest('.hero').classList.toggle('scelto', Boolean(sigla))
    tratti.forEach(tratto => tratto.cancel())
    tratti = !sigla || ridotto.matches ? [] : [
      nome.animate([{ clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% -5% -20% 0)' }],
        { duration: 320, easing: 'cubic-bezier(.65, 0, .35, 1)' }),
      cerchio.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        { duration: 440, delay: 240, fill: 'backwards', easing: 'cubic-bezier(.65, 0, .35, 1)' })
    ]
  }

  // «Milano (MI)» → «a Milano»; due province vogliono un'altra preposizione.
  const opzione = sigla => sigla && [...provincia.options].find(({ value }) => value === sigla)
  const nomeDi = sigla => opzione(sigla).textContent.replace(/(\/.*)? \([A-Z]{2}\)$/, '')
  const dove = sigla => sigla ? `${{ AO: 'in', SU: 'nel' }[sigla] ?? 'a'} ${nomeDi(sigla)}` : 'a'

  // Ogni scelta supera la precedente: chi arriva tardi trova il turno cambiato e non scrive.
  let turno = 0
  async function scegli() {
    const mio = ++turno
    const sigla = provincia.value
    const luogo = dove(sigla)
    segnaProvincia(sigla, luogo)
    lavagna.setAttribute('aria-live', 'polite')
    if (!sigla) return scrivi(prima.lavagna)
    let arrivata = false
    const lettura = leggiIndice().then(indice => { arrivata = true; return indice })
    if (!ridotto.matches) lavagna.classList.add('cancella')
    await new Promise(fine => setTimeout(fine, ridotto.matches ? 0 : CANCELLINO))
    if (mio !== turno) return
    if (!arrivata) scrivi([elemento('p', 'frase', `Leggo i posti aperti ${luogo}…`)])
    const indice = await lettura
    if (mio === turno) scrivi(risposta(indice, sigla, luogo, Date.now()))
  }
  provincia.addEventListener('change', scegli)

  // Il conto di tutta Italia si chiede dopo il primo disegno e la scelta riusa la stessa lettura.
  // Se non si legge, il suo posto si chiude.
  async function apri() {
    const letta = nazione(await leggiIndice(), Date.now())
    if (letta) scriviNazione(letta)
    else conBanco(() => { italia.hidden = true })
  }
  requestAnimationFrame(() => setTimeout(() => {
    apri()
    // Il browser può ripristinare la scelta di prima, senza un cambio che la annunci.
    if (provincia.value && !turno) scegli()
  }))
}
