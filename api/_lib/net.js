// api/_lib/net.js : appels vers les services extérieurs (Gemini, MoreThanPanel, Resend, CallMeBot…) avec un DÉLAI MAXIMAL.
// Sans délai, un service lent ou en panne bloque la fonction Vercel jusqu'à l'erreur « 504 » : l'utilisateur attend, et un paiement ou
// un remboursement peut rester en suspens. Ici, au bout de `ms` millisecondes l'appel s'arrête proprement (erreur reconnaissable).
// AbortSignal.timeout couvre toute la requête, corps de la réponse compris, et ne laisse aucun minuteur derrière lui.
function fetchTimeout(url, opts, ms) {
  const limit = Math.max(500, Math.min(Number(ms) || 8000, 55000));
  return fetch(url, Object.assign({}, opts || {}, { signal: AbortSignal.timeout(limit) }));
}

// Vrai si l'erreur vient du délai dépassé (et non d'un refus du service).
function isTimeout(e) {
  return !!e && (e.name === 'TimeoutError' || e.name === 'AbortError' || /aborted due to timeout|timed out/i.test(String(e.message || '')));
}

module.exports = { fetchTimeout, isTimeout };
