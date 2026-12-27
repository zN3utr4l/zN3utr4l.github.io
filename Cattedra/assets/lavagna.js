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

  const provincia = document.getElementById('provincia')
  const sceltaMateria = document.getElementById('materia')
  const nomeMateria = document.getElementById('nome-materia')
  const finale = document.getElementById('apri-finale')
  const notaMateria = document.getElementById('nota-materia')
  const nome = document.getElementById('nome-provincia')
  const preposizione = document.getElementById('preposizione')
  const cerchio = document.getElementById('cerchio')
  const lavagna = document.getElementById('lavagna')
  const italia = document.getElementById('italia')
  const vai = document.getElementById('vai-provincia')
  const prima = { nome: nome.textContent, href: vai.href, vai: vai.textContent, lavagna: [...lavagna.children] }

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
      .map(({ deadline, hours, place, code, id, verified }) => ({ chiude: Date.parse(deadline),
        id: typeof id === 'string' && /^[a-f0-9]{20}$/.test(id) ? id : null, parziale: verified === false,
        ore: Number.isFinite(hours) && hours > 0 ? hours : null, luogo: comune(testo(place)), classe: testo(code) }))
    const aperti = prossimi.filter(({ chiude, classe }) => chiude > adesso && (!gruppo || materia.get(classe) === gruppo)).sort((a, b) => a.chiude - b.chiude)
    const quanti = Math.max(aperti.length, voce.open - (prossimi.length - aperti.length))
    const senza = Number.isSafeInteger(voce.undated) && voce.undated >= 0 ? voce.undated : null
    return { quanti, senza, righe: aperti }
  }

  // Fra elenchi diversi, una riga senza id può coprire una sola occorrenza simile.
  function urgenti(fonti) {
    const unite = []
    for (const righe of fonti) {
      const disponibili = new Set(unite)
      for (const riga of righe) {
        const stessa = riga.id && unite.find(una => una.id === riga.id)
        if (stessa) {
          disponibili.delete(stessa)
          continue
        }
        const simile = [...disponibili].find(una => (!una.id || !riga.id) && uguali(una) === uguali(riga))
        if (!simile) unite.push(riga)
        else {
          disponibili.delete(simile)
          if (riga.id) simile.id = riga.id
        }
      }
    }
    return unite.sort((a, b) => a.chiude - b.chiude)
  }

  // Avvisi uguali in tutto ciò che si vede diventano una riga sola, con il loro conto.
  function raggruppa(righe, quante) {
    const gruppi = new Map()
    for (const una of righe) {
      const chiave = [una.sigla, Math.floor(una.chiude / 60e3), una.ore, una.luogo?.toLowerCase(), una.classe, una.parziale].join('|')
      if (gruppi.has(chiave)) gruppi.get(chiave).ids.push(una.id)
      else gruppi.set(chiave, { ...una, ids: [una.id] })
    }
    return [...gruppi.values()].slice(0, quante)
  }
  const uguali = ({ chiude, ore, luogo }) => [chiude, ore, luogo?.toLowerCase()].join('|')

  // Il conto di tutta Italia e le province con più interpelli. Se manca anche una sola voce il totale non è vero: null.
  function nazione(indice, adesso) {
    const conti = indice?.provinces.map(voce => ({ sigla: voce?.province, posti: leggiVoce(voce, adesso) }))
    if (!conti?.every(({ posti }) => posti)) return null
    const quanti = conti.reduce((somma, { posti }) => somma + posti.quanti, 0)
    const senza = conti.every(({ posti }) => posti.senza !== null)
      ? conti.reduce((somma, { posti }) => somma + posti.senza, 0) : null
    const note = conti.filter(({ sigla, posti }) => posti.quanti && opzione(sigla))
    const prime = note.sort((a, b) => b.posti.quanti - a.posti.quanti).slice(0, 5)
    const prossime = conti.filter(({ sigla }) => opzione(sigla))
      .flatMap(({ sigla, posti }) => posti.righe.filter(una => una.id).map(una => ({ ...una, sigla })))
      .sort((a, b) => a.chiude - b.chiude)
    return quanti || senza ? { quanti, senza, prime, prossime } : null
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
      if (!provincia.value && !sceltaMateria.value) iniziale()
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
    const fila = elemento('span', 'caselle')
    fila.setAttribute('aria-hidden', 'true')
    for (let i = 0; i < Math.min(40, Math.max(intero, Math.ceil(ore))); i++) {
      const casella = elemento('i', ore > i ? 'piena' : '')
      casella.style.setProperty('--parte', Math.min(1, Math.max(0, ore - i)))
      fila.append(casella)
    }
    return fila
  }

  const APP = 'https://cattedra.pages.dev'
  const UTM = '?utm_source=sito&utm_medium=provincia&utm_campaign=cattedra'

  function riga({ chiude, ore, luogo, classe, id, ids, parziale }, adesso, sigla) {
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
    if (ids.length > 1) dettagli.append(elemento('span', 'gemelli', `${ids.length} avvisi`))
    // La bacheca per materia può non riportare il dubbio segnalato nell'indice.
    const avverti = () => dettagli.append(elemento('span', 'verifica', 'Da verificare'))
    if (parziale) avverti()
    else if (id && sceltaMateria.value) {
      function verifica(indice) {
        const prossimi = indice?.provinces.find(voce => voce?.province === sigla)?.next
        if (Array.isArray(prossimi) && prossimi.some(una => ids.includes(una?.id) && una.verified === false)) avverti()
      }
      if (indiceLetto) verifica(indiceLetto)
      else leggiIndice().then(verifica)
    }
    if (ore) dettagli.append(caselle(ore, classe))
    const apri = elemento('a', 'apri-avviso')
    // Le sole pagine pubbliche leggibili da qui non sempre dicono l'identificativo: senza, l'elenco della classe.
    apri.href = id && ids.length === 1 ? `${APP}/avvisi/${sigla}-${id}${UTM}`
      : `${APP}/interpelli${UTM}&provincia=${sigla}&classe=${classe ? encodeURIComponent(classe) : 'TUTTE'}`
    apri.append(elemento('strong', 'quando', scadenza(chiude, adesso)), elemento('span', 'cosa', cosa), dettagli)
    voce.append(apri)
    return voce
  }

  const numero = quanti => quanti.toLocaleString('it-IT', { useGrouping: 'always' })
  const conta = ({ quanti, senza }) => senza == null
    ? `${numero(quanti)} ${quanti === 1 ? 'interpello aperto' : 'interpelli aperti'}`
    : `${numero(quanti)} ${quanti === 1 ? 'aperto' : 'aperti'} · ${numero(senza)} ${senza === 1 ? 'uscito' : 'usciti'} negli ultimi 7 giorni senza scadenza`

  const senzaRete = () => typeof navigator !== 'undefined' && navigator.onLine === false
  const DATI_LETTI = 'Senza rete: questi sono i dati già letti.'

  function scuole(sigla) {
    const { institutions, hostsOk } = indiceLetto?.provinces.find(una => una?.province === sigla) ?? {}
    return Number.isSafeInteger(hostsOk) && Number.isSafeInteger(institutions) && institutions > 0
      ? `Leggo ${numero(hostsOk)} scuole su ${numero(institutions)}.` : ''
  }

  function iniziale() {
    const adesso = Date.now()
    const righe = raggruppa(nazionale?.prossime.filter(una => una.chiude > adesso) ?? [], 2)
    if (!righe.length) return lavagna.replaceChildren(...prima.lavagna)
    const elenco = elemento('ul', 'posti')
    elenco.append(...righe.map(una => riga(una, adesso, una.sigla)))
    lavagna.replaceChildren(elemento('p', 'frase', 'Le prime a chiudere in tutta Italia'), elenco)
    if (senzaRete()) lavagna.append(elemento('p', 'nota', DATI_LETTI))
  }

  function scriviNazione(conti) {
    const { prime } = conti
    const conto = elemento('p', 'totale', 'Oggi in Italia ')
    conto.append(elemento('span', '', conta(conti)))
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
    const materiaDetta = !gruppo ? '' : preposta(descrizione)
      ? descrizione[0].toUpperCase() + descrizione.slice(1) : `Di ${descrizione}`
    const vecchi = letti => sigla && letti.senza != null
      ? [elemento('p', 'nota', 'Nell’app ci sono anche gli avvisi più vecchi da controllare.')] : []
    if (gruppo && !sigla) return [elemento('p', 'frase', `${materiaDetta}: scegli la provincia e qui scrivo gli interpelli aperti.`)]
    const prima = materiaDetta && `${materiaDetta}, ${luogo}, `
    const voce = indice?.provinces.find(una => una?.province === sigla)
    const gruppi = voce?.groups
    // Nella bacheca compaiono solo le materie che hanno almeno un avviso.
    const dati = !gruppo ? voce : gruppi && typeof gruppi === 'object' ? (Object.hasOwn(gruppi, gruppo) ? gruppi[gruppo] : { open: 0, next: [] }) : null
    const letti = leggiVoce(dati, adesso, gruppo)
    if (!letti) {
      if (!gruppo) return [elemento('p', 'frase', `Gli interpelli aperti ${luogo} li trovi nell’app, con la scadenza e l’avviso della scuola.`)]
      const frase = elemento('p', 'frase', 'Adesso non riesco a leggere gli avvisi per materia. ')
      const link = elemento('a', 'testo', sigla ? `Apri gli interpelli ${luogo}` : 'Apri gli interpelli')
      link.href = vai.href
      frase.append(link)
      return [frase]
    }
    const { quanti, senza } = letti
    const riepilogo = prima ? prima + conta(letti)
      : senza == null ? `${conta(letti)} ${luogo}` : `${nomeDi(sigla)} · ${conta(letti)}`
    if (!quanti) {
      const lette = scuole(sigla) && ' ' + scuole(sigla)
      const frase = senza != null ? riepilogo + '.'
        : prima ? `${prima}adesso non vedo interpelli aperti.` : `Adesso non vedo interpelli aperti ${luogo}.`
      const nodi = [elemento('p', 'frase', frase + lette)]
      if (gruppo) {
        const solo = elemento('a', 'testo', `Apri gli interpelli ${zona(sigla)}`)
        solo.href = `${APP}/provincia/${sigla}${UTM}`
        const altrove = elemento('p', 'frase')
        altrove.append(solo)
        nodi.push(altrove)
      }
      return [...nodi, ...vecchi(letti)]
    }
    const materie = !gruppo && bachecaLetta?.provinces.find(una => una?.province === sigla)?.groups
    const righe = raggruppa(materie
      ? urgenti([letti.righe, ...Object.values(materie).map(una => leggiVoce(una, adesso)?.righe ?? [])])
      : letti.righe, 3)
    if (!righe.length) return [elemento('p', 'frase', `${riepilogo}. Nell’app trovi le scadenze e l’avviso di ogni scuola.`), ...vecchi(letti)]
    const elenco = elemento('ul', 'posti')
    elenco.append(...righe.map(una => riga(una, adesso, sigla)))
    return [elenco, elemento('p', 'conto', riepilogo), ...vecchi(letti)]
  }

  // Quante scuole sono lette si dice sempre, con una provincia scelta; senza rete si dice che i dati sono di prima.
  function coda(nodi, sigla) {
    if (!sigla) return []
    const lette = scuole(sigla)
    const righe = [lette && !nodi.some(nodo => nodo.textContent.includes(lette)) ? lette : '',
      senzaRete() && (indiceLetto || bachecaLetta) ? DATI_LETTI : ''].filter(Boolean)
    return righe.length ? [elemento('p', 'nota', righe.join(' '))] : []
  }

  const opzione = sigla => opzioni.get(sigla)
  const opzioni = new Map([...provincia.options].filter(({ value }) => value).map(opzione => [opzione.value, opzione]))
  const nomeDi = sigla => opzione(sigla).textContent.replace(/(\/.*)? \([A-Z]{2}\)$/, '')
  const DAVANTI = { AO: 'in', OG: 'in', OT: 'in', VS: 'nel', CI: 'nel', VB: 'nel' }
  const dove = sigla => sigla ? `${DAVANTI[sigla] ?? (/^A/.test(nomeDi(sigla)) ? 'ad' : 'a')} ${nomeDi(sigla)}` : 'nella tua provincia'

  const porte = [...document.querySelectorAll('a[href^="https://cattedra.pages.dev/"]')]
    .filter(porta => porta !== vai).map(porta => [porta, porta.href])

  // Ogni pulsante che apre l'app porta la scelta, comprese tutte le classi della materia.
  function porta(sigla, gruppo) {
    const classe = gruppo && MATERIE[gruppo].replaceAll(' ', ',')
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

  function zona(sigla) {
    return DAVANTI[sigla] ? dove(sigla) : sigla === 'AQ' ? 'dell’Aquila' : 'di ' + nomeDi(sigla)
  }
  const preposta = descrizione => /^(sul |in |all’|alla |come )/.test(descrizione)

  function segnaProvincia(sigla, luogo, gruppo, descrizione) {
    const classe = porta(sigla, gruppo)
    vai.href = classe ? prima.href + (sigla ? '&provincia=' + sigla : '') + '&classe=' + classe
      : sigla ? `${APP}/provincia/${sigla}${UTM}` : prima.href
    finale.textContent = sigla ? 'Apri gli interpelli ' + zona(sigla) : 'Apri Cattedra'
    vai.textContent = !gruppo ? sigla ? 'Apri gli interpelli ' + zona(sigla) : prima.vai
      : sigla ? `Apri ${preposta(descrizione) ? 'gli interpelli ' : ''}${descrizione} ${luogo}`
        : `Apri gli interpelli ${preposta(descrizione) ? '' : 'di '}${descrizione}`
    const parola = sigla ? luogo.split(' ')[0] : 'in'
    if (preposizione.textContent !== parola) preposizione.textContent = parola
    nome.textContent = sigla ? nomeDi(sigla) : prima.nome
    if (nome.textContent.length > 14) nome.setAttribute('data-lungo', 'true')
    else nome.removeAttribute('data-lungo')
  }

  // Il contatore nazionale è indipendente; solo l'ultima scelta può scrivere nella risposta.
  let turno = 0
  let evidenziata = false
  function scegli(manuale = false) {
    const mio = ++turno
    cerchio.classList.remove('evidenzia')
    const sigla = provincia.value
    const gruppo = sceltaMateria.value
    const completa = sceltaMateria.selectedOptions[0].textContent
    // Fra parentesi la voce del menu dice che cosa comprende: la frase usa solo il nome.
    const descrizione = completa.replace(/ \(.*\)$/, '')
    if (nomeMateria.textContent !== descrizione) nomeMateria.textContent = descrizione
    const comprese = gruppo === 'languages' ? 'Lingue: inglese, francese, spagnolo… ' : ''
    notaMateria.textContent = comprese + 'La classe precisa si sceglie nell’app.'
    const luogo = dove(sigla)
    segnaProvincia(sigla, luogo, gruppo, descrizione)

    if (!sigla && !gruppo) return iniziale()

    let attesa = false
    function mostra(indice) {
      if (mio !== turno) return
      const nodi = risposta(indice, sigla, luogo, gruppo, descrizione, Date.now())
      nodi.push(...coda(nodi, sigla))
      // Se l'indice arriva dopo la bacheca, si aggiungono le scuole lette senza riscrivere le righe.
      if (gruppo && sigla && !indiceLetto && !attesa) {
        attesa = true
        leggiIndice().then(letto => { if (letto && mio === turno) lavagna.append(...coda([...lavagna.children], sigla)) })
      }
      // Quando la bacheca conferma le righe dell'indice, conserva anche il fuoco.
      if (nodi.length === lavagna.children.length && nodi.every((nodo, i) => nodo.isEqualNode(lavagna.children[i]))) return
      lavagna.replaceChildren(...nodi)
      if (manuale && !evidenziata && nodi[0].className === 'posti') {
        evidenziata = true
        if (!document.activeElement?.matches(':focus-visible')) cerchio.classList.add('evidenzia')
      }
    }

    const pronto = gruppo ? bachecaLetta : indiceLetto
    if (!sigla || pronto) mostra(pronto)
    else {
      lavagna.replaceChildren(elemento('p', 'frase', `Leggo gli interpelli aperti ${luogo}…`))
      if (!gruppo) leggiIndice().then(mostra)
    }
    if (!bachecaLetta) leggiBacheca().then(dati => {
      if (!sigla) return
      if (gruppo) mostra(dati)
      else if (indiceLetto && dati?.provinces.some(una => una?.province === sigla && una.groups)) mostra(indiceLetto)
    })
  }

  // La provincia scelta resta sul dispositivo; senza memoria la pagina riparte senza provincia.
  const MEMORIA = 'cattedra-provincia'
  provincia.addEventListener('change', () => {
    try {
      if (provincia.value) localStorage.setItem(MEMORIA, provincia.value)
      else localStorage.removeItem(MEMORIA)
    } catch { /* memoria bloccata */ }
    annuncia()
  })
  sceltaMateria.addEventListener('change', annuncia)
  // La risposta d'esempio non si annuncia: parla solo a chi ha scelto.
  function annuncia() {
    lavagna.setAttribute('aria-live', 'polite')
    scegli(true)
  }

  // Una scheda lasciata aperta non mostra scadenze di ieri.
  document.addEventListener('visibilitychange', () => {
    if (senzaRete() || document.visibilityState !== 'visible' || !lettoAlle || Date.now() - lettoAlle < FRESCO) return
    memoria = bacheca = indiceLetto = bachecaLetta = null
    leggiIndice()
    if (provincia.value || sceltaMateria.value) scegli()
  })

  // Cambia la rete: la risposta a video lo dice.
  if (typeof addEventListener === 'function') for (const evento of ['offline', 'online']) addEventListener(evento, () => scegli())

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
