(function(root, factory) {
  const api = factory()
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.RingPolicy = api
})(globalThis, function() {
  const day = 24 * 60 * 60 * 1000
  function decide({status, consent, optedOut, duplicate, lastSentAt, now}) {
    if (!['no-answer','busy','failed'].includes(status)) return 'answered'
    if (duplicate) return 'duplicate'
    if (optedOut) return 'blocked'
    if (lastSentAt != null && (!Number.isFinite(lastSentAt) || !Number.isFinite(now) || now - lastSentAt < day)) return 'cooldown'
    if (consent !== true) return 'consent'
    return 'ready'
  }
  function compose({shop, booking, language}) {
    return language === 'es'
      ? shop + ': Perdón por no contestar. Aquí tienes el enlace que pediste para reservar: ' + booking + ' Responde STOP para no recibir más mensajes.'
      : shop + ': Sorry we missed you. Here’s the booking link you requested: ' + booking + ' Reply STOP to opt out.'
  }
  return { decide, compose }
})
