// La lavagna risponde per provincia e, su richiesta, per materia.
// Il collegamento all'app vale sempre; dall'elenco pubblico entra nella pagina solo testo.
{
  const FEED = 'https://cattedra.pages.dev/feed/v1/'
  const ATTESA = 4000
  const FRESCO = 10 * 60e3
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

  // Le sigle dei posti senza numero dicono poco: qui si leggono a parole.
  const POSTI = { AAAA: 'infanzia', EEEE: 'primaria', PPPP: 'educatore', ADAA: 'sostegno infanzia', ADEE: 'sostegno primaria',
    ADMM: 'sostegno medie', ADSS: 'sostegno superiori' }

  // I comuni del registro sono tutti maiuscoli: «REGGIO NELL'EMILIA» diventa «Reggio nell’Emilia».
  const comune = luogo => !luogo || luogo !== luogo.toUpperCase() ? luogo : luogo.toLowerCase()
    .replace(/([aeiou])'$/, (_, vocale) => (vocale + '\u0300').normalize('NFC')).replaceAll("'", '’')
    .replace(/\p{L}+/gu, (parola, inizio) => inizio && /^(?:a|al|alla|con|d|da|dal|de|dei|del|dell|della|delle|di|e|ed|in|la|le|li|nel|nell|nella|sul|sull|sulla)$/.test(parola)
      ? parola : parola[0].toUpperCase() + parola.slice(1))

  const ridotto = matchMedia('(prefers-reduced-motion: reduce)')
  const provincia = document.getElementById('provincia')
  const sceltaMateria = document.getElementById('materia')
  const nomeMateria = document.getElementById('nome-materia')
  const cancellino = document.getElementById('cancellino')
  const nome = document.getElementById('nome-provincia')
  const preposizione = document.getElementById('preposizione')
  const cerchio = document.getElementById('cerchio')
  const lavagna = document.getElementById('lavagna')
  const italia = document.getElementById('italia')
  const vai = document.getElementById('vai-provincia')
  const prima = { nome: nome.textContent, href: vai.href, lavagna: [...lavagna.children] }

  const giorno = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' })
  const orologio = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric',
    month: 'long', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })
  const parti = istante => Object.fromEntries(orologio.formatToParts(istante).map(({ type, value }) => [type, value]))

  // «entro oggi alle 13», «entro martedì 29 alle 10»; il mese compare solo se non è quello in corso.
  function scadenza(istante, adesso) {
    const { weekday, day, month, hour, minute } = parti(istante)
    const distanza = (Date.parse(giorno.format(istante)) - Date.parse(giorno.format(adesso))) / 864e5
    const data = 'entro ' + (distanza === 0 ? 'oggi' : distanza === 1 ? 'domani'
      : `${weekday}\u00a0${day}${month === parti(adesso).month ? '' : ' ' + month}`)
    // 23:59:59 vuol dire che l'atto dà solo il giorno: un'ora sarebbe inventata.
    if (hour === '23' && minute === '59' && Math.floor(istante / 1000) % 60 === 59) return data
    const ora = Number(hour)
    return `${data} ${ora === 1 ? 'all’' : 'alle\u00a0'}${minute === '00' && ora ? ora : `${ora}:${minute}`}`
  }

  const testo = valore => typeof valore === 'string' && valore.trim() ? valore.trim() : null

  // Una voce dell'elenco ripulita di ciò che è già chiuso, o null se manca il conto o la lista.
  function leggiVoce(voce, adesso, gruppo) {
    if (!Array.isArray(voce?.next) || !Number.isSafeInteger(voce.open) || voce.open < 0) return null
    const prossimi = voce.next
      .filter(avviso => typeof avviso?.deadline === 'string' && !Number.isNaN(Date.parse(avviso.deadline)))
      .map(({ deadline, hours, place, code, id }) => ({ chiude: Date.parse(deadline), id: /^[a-f0-9]{20}$/.test(id) ? id : null,
        ore: Number.isFinite(hours) && hours > 0 ? hours : null, luogo: comune(testo(place)), classe: testo(code) }))
    const aperti = prossimi.filter(({ chiude, classe }) => chiude > adesso && (!gruppo || materia.get(classe) === gruppo)).sort((a, b) => a.chiude - b.chiude)
    const quanti = Math.max(aperti.length, voce.open - (prossimi.length - aperti.length))
    return { quanti, righe: aperti.slice(0, 3), aperti }
  }

  // L'indice porta solo gli avvisi verificati: i più vicini stanno anche negli elenchi per materia. Lo stesso
  // avviso compare in più elenchi: si tiene tante volte quante ne ha l'elenco che lo ripete di più.
  function urgenti(fonti) {
    const unite = new Map()
    for (const righe of fonti) {
      const viste = new Map()
      for (const riga of righe) {
        const chiave = uguali(riga)
        const volta = viste.get(chiave) ?? 0
        viste.set(chiave, volta + 1)
        if (!unite.has(chiave)) unite.set(chiave, [])
        if (volta === unite.get(chiave).length) unite.get(chiave).push(riga)
      }
    }
    return [...unite.values()].flat().sort((a, b) => a.chiude - b.chiude).slice(0, 3)
  }
  const uguali = ({ chiude, ore, luogo }) => [chiude, ore, luogo?.toLowerCase()].join('|')

  // Il conto di tutta Italia e le province con più interpelli. Se manca anche una sola voce il totale non è vero: null.
  function nazione(indice, adesso) {
    const conti = indice?.provinces.map(voce => ({ sigla: voce?.province, posti: leggiVoce(voce, adesso) }))
    if (!conti?.every(({ posti }) => posti)) return null
    const quanti = conti.reduce((somma, { posti }) => somma + posti.quanti, 0)
    const prime = conti.filter(({ sigla, posti }) => posti.quanti && opzione(sigla))
      .sort((a, b) => b.posti.quanti - a.posti.quanti).slice(0, 5)
    return quanti ? { quanti, prime } : null
  }

  async function leggiFeed(file) {
    const annulla = new AbortController()
    const sveglia = setTimeout(() => annulla.abort(), ATTESA)
    try {
      const risposta = await fetch(FEED + file + '.json', { credentials: 'omit', signal: annulla.signal })
      const indice = risposta.ok ? await risposta.json() : null
      if (indice?.version === 1 && typeof indice.generatedAt === 'string'
          && Number.isFinite(Date.parse(indice.generatedAt)) && Array.isArray(indice.provinces)) return indice
      return null
    } catch {
      return null
    } finally {
      clearTimeout(sveglia)
    }
  }

  let memoria, bacheca, indiceLetto, bachecaLetta, nazionale, lettoAlle
  function leggiIndice() {
    return memoria ??= leggiFeed('index').then(indice => {
      if (!indice) memoria = null
      indiceLetto = indice
      nazionale = nazione(indice, Date.now())
      if (nazionale) scriviNazione(nazionale)
      else italia.hidden = true
      lettoAlle = Date.now()
      return indice
    })
  }

  // Una lettura non riuscita non resta: la scelta seguente riprova.
  function leggiBacheca() {
    return bacheca ??= leggiFeed('bacheca').then(letta => {
      if (!letta) bacheca = null
      bachecaLetta = letta
      return letta
    })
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
      fila.append(casella)
    }
    return fila
  }

  const APP = 'https://cattedra.pages.dev'
  const UTM = '?utm_source=sito&utm_medium=provincia&utm_campaign=cattedra'

  function riga({ chiude, ore, luogo, classe, id }, adesso, sigla) {
    const quante = ore && `${ore.toLocaleString('it-IT')} ${ore === 1 ? 'ora' : 'ore'}`
    const cosa = quante && luogo ? `${quante} a ${luogo}`
      : quante ? `${quante}, comune non indicato`
        : luogo ? `${luogo}, ore non indicate` : 'Ore e comune non indicati'
    const voce = elemento('li', 'riga-posto')
    const dettagli = elemento('span', 'dettagli')
    if (classe) {
      const etichetta = elemento('span', 'classe', POSTI[classe] ?? classe)
      if (materia.has(classe)) etichetta.prepend(segno('subject-' + materia.get(classe)))
      dettagli.append(etichetta)
    }
    dettagli.append(caselle(ore, classe))
    const apri = elemento('a', 'apri-avviso')
    // Le sole pagine pubbliche leggibili da qui non sempre dicono l'identificativo: senza, l'elenco della classe.
    apri.href = id ? `${APP}/avvisi/${sigla}-${id}${UTM}`
      : `${APP}/interpelli${UTM}&provincia=${sigla}&classe=${classe ? encodeURIComponent(classe) : 'TUTTE'}`
    apri.append(elemento('strong', 'quando', scadenza(chiude, adesso)), elemento('span', 'cosa', cosa), dettagli)
    voce.append(apri)
    return voce
  }

  const numero = quanti => quanti.toLocaleString('it-IT', { useGrouping: 'always' })
  const conta = quanti => `${numero(quanti)} ${quanti === 1 ? 'interpello aperto' : 'interpelli aperti'}`

  function scriviNazione({ quanti, prime }) {
    const conto = elemento('p', 'totale')
    conto.append(elemento('span', 'gesso', `Oggi in Italia ${conta(quanti)}`))
    const elenco = elemento('ul', 'province')
    elenco.append(...prime.map(({ sigla, posti }) => {
      const voce = elemento('li', '')
      const tasto = elemento('a', '')
      tasto.href = `${APP}/provincia/${sigla}${UTM}`
      tasto.append(elemento('strong', '', numero(posti.quanti)), elemento('span', 'sr-only', ` interpelli aperti ${dove(sigla)}`),
        elemento('span', 'provincia', nomeDi(sigla)), segno('chevron'))
      tasto.children[2].setAttribute('aria-hidden', 'true')
      voce.append(tasto)
      return voce
    }))
    italia.replaceChildren(conto, elenco)
    italia.hidden = false
  }

  function risposta(indice, sigla, luogo, gruppo, descrizione, adesso) {
    // «Di lettere, a Milano, …»: la frase dice che cosa è stato cercato.
    const materiaDetta = !gruppo ? '' : /^(sul |in |all’|alla |come )/.test(descrizione)
      ? descrizione[0].toUpperCase() + descrizione.slice(1) : `Di ${descrizione}`
    if (gruppo && !sigla) return [elemento('p', 'frase', `${materiaDetta}: scegli la provincia e qui scrivo gli interpelli aperti.`)]
    const prima = materiaDetta && `${materiaDetta}, ${luogo}, `
    const voce = indice?.provinces.find(una => una?.province === sigla)
    const gruppi = voce?.groups
    // Nella bacheca compaiono solo le materie che hanno almeno un avviso.
    const dati = !gruppo ? voce : gruppi && typeof gruppi === 'object' ? (Object.hasOwn(gruppi, gruppo) ? gruppi[gruppo] : { open: 0, next: [] }) : null
    const letti = leggiVoce(dati, adesso, gruppo)
    if (!letti || (letti.quanti && !letti.righe.length)) {
      if (letti) return [elemento('p', 'frase', `${prima ? prima + conta(letti.quanti) : `${conta(letti.quanti)} ${luogo}`}. Nell’app trovi le scadenze e l’avviso di ogni scuola.`)]
      if (!gruppo) return [elemento('p', 'frase', `Gli interpelli aperti ${luogo} li trovi nell’app, con la scadenza e l’avviso della scuola.`)]
      const frase = elemento('p', 'frase', 'Adesso non riesco a leggere gli avvisi per materia. ')
      const link = elemento('a', 'testo', sigla ? `Apri gli interpelli ${luogo}` : 'Apri gli interpelli')
      link.href = vai.href
      frase.append(link)
      return [frase]
    }
    const { quanti } = letti
    if (!quanti) {
      const { institutions, hostsOk } = indiceLetto?.provinces.find(una => una?.province === sigla) ?? {}
      const lette = Number.isSafeInteger(hostsOk) && Number.isSafeInteger(institutions) && institutions > 0
        ? ` Leggo ${numero(hostsOk)} scuole su ${numero(institutions)}.` : ''
      return [elemento('p', 'frase', (prima ? `${prima}adesso non vedo interpelli aperti.` : `Adesso non vedo interpelli aperti ${luogo}.`) + lette)]
    }
    const materie = !gruppo && bachecaLetta?.provinces.find(una => una?.province === sigla)?.groups
    const righe = materie
      ? urgenti([letti, ...Object.values(materie).map(una => leggiVoce(una, adesso))].map(una => una?.aperti ?? []))
      : letti.righe
    const elenco = elemento('ul', 'posti')
    elenco.append(...righe.map(una => riga(una, adesso, sigla)))
    const conto = elemento('p', 'conto', prima ? prima + conta(quanti) : `${conta(quanti)} ${luogo}`)
    return [elenco, conto]
  }

  const durataCancellino = 235
  let movimenti = []
  let scrittaPrima
  let visibile = true
  const stop = () => {
    movimenti.forEach(animazione => animazione.cancel())
    movimenti = []
    scrittaPrima?.remove()
    scrittaPrima = null
  }
  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver(([voce]) => {
      visibile = voce.isIntersecting
      if (!visibile) stop()
    }).observe(lavagna)
  }
  ridotto.addEventListener('change', stop)

  function scrivi(nodi, conserva) {
    stop()
    const prima = conserva ? [...lavagna.children] : []
    lavagna.replaceChildren(...nodi)
    if (!visibile || ridotto.matches || !lavagna.animate) return

    const righe = nodi[0].className === 'posti' ? [...nodi[0].children] : [nodi[0]]
    if (nodi[1]) righe.push(nodi[1])
    const easing = 'cubic-bezier(.4, 0, .3, 1)'
    if (prima.length) {
      scrittaPrima = elemento('div', 'scritta-prima')
      scrittaPrima.setAttribute('aria-hidden', 'true')
      scrittaPrima.inert = true
      scrittaPrima.append(...prima)
      cancellino.before(scrittaPrima)
    }
    movimenti = [
      cancellino.animate([
        { opacity: 1, transform: 'translate(-46px, 0)' },
        { opacity: 1, offset: .77 },
        { opacity: 0, transform: 'translate(100%, 55%)' }
      ], { duration: durataCancellino, easing }),
      ...righe.flatMap((riga, i) => {
        const delay = durataCancellino + i * 340
        const duration = i === righe.length - 1 && nodi[1] ? 440 : 575
        const gessetto = elemento('span', 'punta-gesso')
        gessetto.setAttribute('aria-hidden', 'true')
        riga.append(gessetto)
        return [
          riga.animate([{ clipPath: 'inset(-4px 100% -4px 0)' }, { clipPath: 'inset(-4px 0 -4px 0)' }],
            { duration, delay, easing, fill: 'backwards' }),
          gessetto.animate([{ transform: 'translateX(0)', opacity: 1 },
            { opacity: 1, offset: .94 }, { transform: 'translateX(100%)', opacity: 0 }],
            { duration, delay, easing })
        ]
      })
    ]
    if (scrittaPrima) movimenti.push(scrittaPrima.animate(
      [{ clipPath: 'inset(-4px 0 -4px 0)' }, { clipPath: 'inset(-4px 0 -4px 100%)' }],
      { duration: durataCancellino, easing, fill: 'forwards' }))
    const corrente = movimenti
    Promise.allSettled(corrente.map(animazione => animazione.finished)).then(() => {
      if (movimenti === corrente) stop()
    })
  }

  const opzione = sigla => opzioni.get(sigla)
  const opzioni = new Map([...provincia.options].filter(({ value }) => value).map(opzione => [opzione.value, opzione]))
  const nomeDi = sigla => opzione(sigla).textContent.replace(/(\/.*)? \([A-Z]{2}\)$/, '')
  const DAVANTI = { AO: 'in', OG: 'in', OT: 'in', VS: 'nel', CI: 'nel', VB: 'nel' }
  const dove = sigla => sigla ? `${DAVANTI[sigla] ?? (/^A/.test(nomeDi(sigla)) ? 'ad' : 'a')} ${nomeDi(sigla)}` : 'nella tua provincia'

  const porte = [...document.querySelectorAll('a[href^="https://cattedra.pages.dev/"]')]
    .filter(porta => porta !== vai).map(porta => [porta, porta.href])

  // Ogni pulsante che apre l'app porta la scelta. L'app legge una classe sola: un gruppo di più classi non passa.
  function porta(sigla, gruppo) {
    const classe = gruppo && !MATERIE[gruppo].includes(' ') ? MATERIE[gruppo] : null
    for (const [collegamento, originale] of porte) {
      const url = new URL(originale)
      if (sigla) {
        if (url.pathname === '/') url.pathname = '/interpelli'
        url.searchParams.set('provincia', sigla)
      }
      if (classe) url.searchParams.set('classe', classe)
      else if (sigla && url.pathname === '/interpelli') url.searchParams.set('classe', 'TUTTE')
      collegamento.href = url.href
    }
    return classe
  }

  function segnaProvincia(sigla, luogo, gruppo) {
    const classe = porta(sigla, gruppo)
    vai.href = !sigla ? prima.href : classe ? `${APP}/interpelli${UTM}&provincia=${sigla}&classe=${classe}`
      : `${APP}/provincia/${sigla}${UTM}`
    vai.setAttribute('aria-label', sigla ? `${vai.textContent} ${luogo}` : vai.textContent)
    const parola = sigla ? luogo.split(' ')[0] : 'in'
    if (preposizione.textContent !== parola) preposizione.textContent = parola
    nome.textContent = sigla ? nomeDi(sigla) : prima.nome
    if (nome.textContent.length > 14) nome.setAttribute('data-lungo', 'true')
    else nome.removeAttribute('data-lungo')
  }

  // Il contatore nazionale è indipendente; solo l'ultima scelta può scrivere nella risposta.
  let turno = 0
  let scrittaPer
  async function scegli() {
    const mio = ++turno
    stop()
    const sigla = provincia.value
    const gruppo = sceltaMateria.value
    const descrizione = sceltaMateria.selectedOptions[0].textContent
    if (nomeMateria.textContent !== descrizione) nomeMateria.textContent = descrizione
    const luogo = dove(sigla)
    segnaProvincia(sigla, luogo, gruppo)

    if (!sigla && !gruppo) {
      lavagna.replaceChildren(...prima.lavagna)
      scrittaPer = undefined
      return
    }
    const lettura = gruppo ? leggiBacheca() : Promise.all([leggiIndice(), leggiBacheca()]).then(([indice]) => indice)
    const conserva = (scrittaPer === gruppo || (!gruppo && scrittaPer === undefined)) && !!indiceLetto
    if (!conserva && (gruppo || !indiceLetto || !bachecaLetta)) {
      lavagna.replaceChildren(elemento('p', 'frase', `Leggo gli interpelli aperti ${luogo}…`))
    }
    const indice = await lettura
    if (mio !== turno) return
    if (scrittaPer !== undefined && visibile && !ridotto.matches && lavagna.animate) {
      await new Promise(fine => setTimeout(fine, 0))
    }
    if (mio !== turno) return
    const nodi = risposta(indice, sigla, luogo, gruppo, descrizione, Date.now())
    scrittaPer = gruppo
    scrivi(nodi, conserva)
    if (movimenti.length && sigla) movimenti.push(cerchio.animate(
      [{ opacity: 1, strokeDashoffset: 1 }, { opacity: 1, strokeDashoffset: 0, offset: .72 }, { opacity: 0 }],
      { duration: 650, easing: 'ease-out' }))
  }

  // La provincia scelta resta sul dispositivo; senza memoria la pagina riparte senza provincia.
  const MEMORIA = 'cattedra-provincia'
  provincia.addEventListener('change', () => {
    try {
      if (provincia.value) localStorage.setItem(MEMORIA, provincia.value)
      else localStorage.removeItem(MEMORIA)
    } catch { /* memoria bloccata */ }
    annuncia()
    scegli()
  })
  sceltaMateria.addEventListener('change', () => {
    annuncia()
    scegli()
  })
  // La risposta d'esempio non si annuncia: parla solo a chi ha scelto.
  function annuncia() { lavagna.setAttribute('aria-live', 'polite') }

  // Una scheda lasciata aperta non mostra scadenze di ieri.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !lettoAlle || Date.now() - lettoAlle < FRESCO) return
    memoria = bacheca = null
    leggiIndice()
    if (provincia.value || sceltaMateria.value) scegli()
  })

  async function apri() {
    try {
      const salvata = localStorage.getItem(MEMORIA)
      if (!provincia.value && opzione(salvata)) provincia.value = salvata
    } catch { /* memoria bloccata */ }
    const lettura = leggiIndice()
    if (!turno && (provincia.value || sceltaMateria.value)) scegli()
    await lettura
  }
  requestAnimationFrame(() => setTimeout(apri))
}
