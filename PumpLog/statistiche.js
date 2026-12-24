(() => {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1' ||
    typeof navigator.sendBeacon !== 'function') return

  const collector = 'https://siti-statistiche.cattedra-raccolta.workers.dev/'
  const url = new URL(location.href)
  const page = url.pathname.replace(/\/index\.html$/, '/')
  const site = page.split('/')[1].toLowerCase()
  const utm = {}
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
    if (!url.searchParams.has(key)) continue
    const value = url.searchParams.get(key)
    utm[key] = /^[a-z0-9-]{1,32}$/.test(value) ? value : 'altro'
  }

  function provenienza() {
    if (!document.referrer) return 'diretto'
    const referrer = new URL(document.referrer)
    if (referrer.origin === url.origin && /^\/(?:index\.html$|portfolio(?:\/|$)|$)/.test(referrer.pathname)) {
      return 'portfolio'
    }
    const host = referrer.hostname
    if (host === 'play.google.com' || (referrer.protocol === 'android-app:' && host === 'com.android.vending')) return 'play'
    if (/(^|\.)google\.(?:[a-z]{2,3}\.)?[a-z]{2,3}$/.test(host)) return 'google'
    const domains = {
      'bing.com': 'bing', 'facebook.com': 'social-facebook', 'fb.com': 'social-facebook',
      'instagram.com': 'social-instagram', 'tiktok.com': 'social-tiktok', 'youtube.com': 'social-youtube',
      'youtu.be': 'social-youtube', 'reddit.com': 'social-reddit', 'x.com': 'social-x', 't.co': 'social-x',
      'twitter.com': 'social-x', 'linkedin.com': 'social-linkedin', 'lnkd.in': 'social-linkedin',
      'whatsapp.com': 'social-whatsapp', 'wa.me': 'social-whatsapp', 't.me': 'social-telegram',
      'threads.com': 'social-threads', 'threads.net': 'social-threads',
    }
    for (const [domain, source] of Object.entries(domains)) {
      if (host === domain || host.endsWith('.' + domain)) return source
    }
    return 'altro'
  }

  const source = utm.utm_source ? 'altro' : provenienza()
  function registra(event, detail) {
    try {
      navigator.sendBeacon(collector, JSON.stringify({ site, event, page, source, ...utm, detail }))
    } catch {
      // Il conteggio è facoltativo e non deve interferire con il sito.
    }
  }

  function clicApp(event) {
    const link = event.target.closest?.('a[href]')
    if (site === 'cattedra') {
      if (link?.origin === 'https://cattedra.pages.dev') registra('clic-app', new URL(link.href).searchParams.get('utm_medium'))
      return
    }
    if (!link || link.hostname !== 'play.google.com' || link.pathname !== '/store/apps/details' ||
      new URL(link.href).searchParams.get('id') !== 'io.github.zn3utr4l.' + site) return
    const position = link.dataset.playPosition || (link.closest('header') ? 'testata' : link.closest('footer') ? 'piede'
      : link.matches('.video-cta') ? 'video' : link.closest('.hero-actions') ? 'hero'
        : link.closest('.app-cta, .faq-actions, .app-link') ? 'invito' : 'testo')
    registra('clic-play', position)
  }

  const navigation = performance.getEntriesByType('navigation')[0]?.type
  if (navigation !== 'reload' && navigation !== 'back_forward') registra('visita')
  document.addEventListener('click', clicApp)
  document.addEventListener('auxclick', event => { if (event.button === 1) clicApp(event) })

  for (const video of document.querySelectorAll('video[controls][aria-labelledby]')) {
    const id = video.getAttribute('aria-labelledby').replace(/^titolo-/, '').toLowerCase()
    if (video.paused) video.addEventListener('play', () => registra('video', id), { once: true })
    else registra('video', id)
  }

  for (const detail of ['join', 'partner', 'friend', 'pt', 'auth']) {
    if (document.querySelector('#' + detail + '-notice:not([hidden])')) registra('app-link', detail)
  }

  const tool = page.match(/^\/(?:Carburo|PumpLog)\/strumenti\/([a-z-]+)\/$/)?.[1]
  function usoStrumento(event) {
    if (!event.isTrusted) return
    const input = event.target.matches('#peso, #ripetizioni, #calcolatore input, #calcolatore select')
    const result = document.querySelector('#stima, #risultato')
    const calculated = event.type === 'input' && input && result?.textContent.trim() && result.textContent.trim() !== '—'
    const started = event.type === 'click' && event.target.id === 'avvia' && document.getElementById('durata')?.disabled
    if (!calculated && !started) return
    registra('strumento', tool)
    document.removeEventListener('input', usoStrumento)
    document.removeEventListener('click', usoStrumento)
  }
  if (tool) {
    document.addEventListener('input', usoStrumento)
    document.addEventListener('click', usoStrumento)
  }
})()
