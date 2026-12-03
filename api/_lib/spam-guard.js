'use strict';
/* spam-guard.js — protection contre le spam des formulaires des mini-sites (« Créer ton site ») et de l'application.

   Principe : on ne casse jamais l'expérience d'une vraie personne. Un message suspect reçoit la même réponse « envoyé » qu'un vrai
   (le robot ne sait pas qu'il a été arrêté), mais il n'est PAS enregistré et le propriétaire n'est PAS dérangé.
   Six barrières, de la moins chère à la plus fine :
     1. Piège invisible (champ « hp » que seul un robot remplit) — déjà dans render-site.js.
     2. Temps de remplissage : une vraie personne met plus de 1,5 seconde pour remplir un formulaire (formTooFast).
     3. Limites par adresse réseau et par site — déjà dans render-site.js (enforceRateLimit).
     4. Contenu : liens en nombre, phrases d'escroquerie / publicité connues, texte répété, écriture étrangère dominante (analyzeMessage).
     5. Adresses e-mail jetables (analyzeEmail).
     6. Doublons : le même message envoyé deux fois au même site dans l'heure n'est gardé qu'une fois (dupKey).
   Les sites eux-mêmes sont aussi contrôlés (analyzeSite) : un site qui ressemble à de l'hameçonnage ou à de la publicité massive reste en ligne
   pour son propriétaire mais n'est PAS proposé aux moteurs de recherche (balise noindex + absent du plan du site) : la réputation de
   coeurnohuniverse.com est protégée sans punir un client à tort. Seuil volontairement haut pour éviter les faux positifs.
   Aucune donnée personnelle n'est gardée ici : seulement des compteurs par jour (spam_stats/<jour>). Fichier de api/_lib. */

const crypto = require('crypto');

const DISPOSABLE = new Set(['mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamail.biz', 'sharklasers.com', 'tempmail.com', 'temp-mail.org', 'tempmailo.com', '10minutemail.com', 'yopmail.com', 'yopmail.fr', 'trashmail.com', 'getnada.com', 'throwawaymail.com', 'maildrop.cc', 'dispostable.com', 'fakeinbox.com', 'mohmal.com', 'emailondeck.com', 'mintemail.com', 'spamgourmet.com', 'burnermail.io', 'moakt.com', 'mailnesia.com', 'tmpmail.org', 'discard.email']);

// Phrases typiques de pourriel. FORTES = presque jamais écrites par un vrai client (3 points) ; FAIBLES = mots qui peuvent être légitimes
// pour un hôtel, une clinique, une agence… (1 point chacun, 2 au plus) : ils ne bloquent qu'en se cumulant avec autre chose.
const SPAM_STRONG = [
  /\bviagra\b/i, /\bcialis\b/i, /\bpayday\s+loan/i, /\bporn(o|hub)?\b/i, /\bhot\s+singles?\b/i,
  /\bbacklinks?\b/i, /\bseo\s+(services?|expert|packages?|agency)\b/i, /\brank\s+(your|ur)\s+(website|site)\b/i, /\b(guaranteed|more)\s+traffic\b/i,
  /\b(crypto|bitcoin|forex|binary\s+options?)\b.{0,40}\b(invest|profit|signals?|trading|gains?)/i, /\b(invest|profit|signals?|trading)\b.{0,40}\b(crypto|bitcoin|forex)\b/i,
  /\bmake\s+money\s+(online|fast|from\s+home)\b/i, /\bwork\s+from\s+home\b.{0,30}\$/i, /\b(online\s+casino|casino\s+en\s+ligne)\b/i, /\bcheap\s+replica\b/i,
  /\bgagnez?\s+(de\s+l.argent|\d+\s*(€|\$|usd|eur))/i, /\bargent\s+facile\b/i, /\bprêt\s+(rapide|immédiat)\s+sans\b/i,
  /\bhéritage\b.{0,60}\b(millions?|dollars|usd)\b/i, /\bloterie\b.{0,40}\b(gagn|félicit)/i, /\bt[ée]l[ée]gram\b.{0,30}@\w+.{0,60}\b(invest|crypto|gains?)\b/i, /\bwhatsapp\b.{0,30}\b(invest|crypto|gains?)\b/i
];
const SPAM_WEAK = [/\bcasino\b/i, /\bescort\b/i, /\bxxx\b/i, /\bclick\s+here\b/i, /\bweight\s+loss\b/i, /\bdiet\s+pills?\b/i, /\bessay\s+writing\b/i, /\b(earn|win)\s+\$?\d+/i];
// Hameçonnage : demander un secret (mot de passe, code reçu par SMS, PIN) ou menacer de fermer un compte.
const PHISH_PHRASES = [
  /\b(mot\s+de\s+passe|password|code\s+pin|code\s+secret|otp|code\s+de\s+v[ée]rification)\b.{0,60}\b(envoy|entre[rz]|saisi|communiqu|donne[rz]|enter|send|share)/i,
  /\b(envoy|entre[rz]|saisi|communiqu|donne[rz]|enter|send|share)\w*\b.{0,60}\b(mot\s+de\s+passe|password|code\s+pin|code\s+secret|otp)\b/i,
  /\bv[ée]rifi(ez|er)\s+(votre|ton)\s+compte\b/i, /\bvotre\s+compte\s+(sera|a\s+[ée]t[ée]|est)\s+(suspendu|bloqu[ée]|ferm[ée]|d[ée]sactiv[ée])/i,
  /\b(mobile\s+money|m-?pesa|airtel\s+money|orange\s+money)\b.{0,60}\b(pin|code\s+secret)\b/i, /\bconnectez-vous\s+[àa]\s+votre\s+compte\s+bancaire\b/i
];
const URL_RE = /(https?:\/\/|www\.)[^\s<>"']+|\b[a-z0-9][a-z0-9-]{1,40}\.(com|net|org|ru|cn|xyz|top|click|site|online|info|biz|shop|club|live|vip|buzz|icu|cc|ws|link)\b(\/[^\s]*)?/gi;

function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 4000) : ''; }

// Une adresse e-mail (jean@gmail.com) n'est pas un lien : on la retire avant de compter.
const EMAIL_RE = /[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}/gi;
function stripEmails(text) { return str(text).replace(EMAIL_RE, ' '); }
function countLinks(text) { const m = stripEmails(text).match(URL_RE); return m ? m.length : 0; }

// Part de lettres écrites en alphabets qui ne sont pas ceux des langues du service (cyrillique, chinois, arabe, hindi, thaï…).
function foreignRatio(text) {
  const t = str(text, 1200);
  let letters = 0, foreign = 0;
  for (const ch of t) {
    const c = ch.codePointAt(0);
    if (/\p{L}/u.test(ch)) { letters++; if (c > 0x024F && !(c >= 0x1E00 && c <= 0x1EFF)) foreign++; }
  }
  return letters >= 12 ? foreign / letters : 0;
}

// Note de spam d'un message : 3 points ou plus = spam.
function analyzeMessage(o) {
  o = o || {};
  const message = str(o.message, 1600), name = str(o.name, 120), contact = str(o.contact, 200);
  const all = [name, contact, message].join(' \n ');
  const reasons = []; let score = 0;
  const links = countLinks(message) + countLinks(name);
  if (links >= 3) { score += 3; reasons.push('liens'); } else if (links === 2) { score += 2; reasons.push('liens'); } else if (links === 1 && stripEmails(message).replace(URL_RE, '').trim().length < 12) { score += 3; reasons.push('lien-seul'); }
  if (countLinks(contact) >= 1) { score += 1; reasons.push('contact-lien'); }
  if (SPAM_STRONG.some((re) => re.test(all))) { score += 3; reasons.push('phrases'); }
  const weak = Math.min(2, SPAM_WEAK.filter((re) => re.test(all)).length);
  if (weak) { score += weak + (links >= 1 ? 1 : 0); reasons.push('mots-suspects'); }
  if (PHISH_PHRASES.some((re) => re.test(all))) { score += 3; reasons.push('hameconnage'); }
  const letters = message.replace(/[^\p{L}]/gu, '');
  if (letters.length > 25 && letters.replace(/[^\p{Lu}]/gu, '').length / letters.length > 0.75) { score += 1; reasons.push('majuscules'); }
  if (/(.)\1{7,}/u.test(message)) { score += 1; reasons.push('repetition'); }
  const words = message.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length >= 8) { const u = new Set(words).size / words.length; if (u < 0.2) { score += 3; reasons.push('mots-repetes'); } else if (u < 0.35) { score += 2; reasons.push('mots-repetes'); } }
  if (foreignRatio(message) > 0.5) { score += 2; reasons.push('ecriture-etrangere'); if (links >= 1) score += 1; }
  if (message && name && message.trim().toLowerCase() === name.trim().toLowerCase()) { score += 2; reasons.push('nom=message'); }
  return { spam: score >= (o.strict ? 2 : 3), score, reasons };    // « strict » : page ancienne sans minuterie → seuil plus bas
}

function analyzeEmail(email) {
  const e = str(email, 200).toLowerCase().trim();
  const m = /^[^@\s]+@([^@\s]+\.[^@\s]{2,})$/.exec(e);
  if (!m) return { spam: true, reason: 'invalide' };
  const dom = m[1];
  if (DISPOSABLE.has(dom)) return { spam: true, reason: 'jetable' };
  if (/^[^@]*\.{2,}[^@]*@/.test(e) || (e.split('@')[0].match(/\./g) || []).length > 5) return { spam: true, reason: 'forme' };
  return { spam: false, reason: '' };
}

// Une vraie personne ne remplit pas un formulaire en moins d'1,5 seconde. Valeur absente (ancienne page) = on laisse passer.
function formTooFast(ms) {
  if (typeof ms !== 'number' || !isFinite(ms)) return false;
  return ms >= 0 && ms < 1500;
}

// Clé de doublon : le même contenu envoyé au même site compte une fois.
function dupKey(parts) {
  const norm = (Array.isArray(parts) ? parts : [parts]).map((p) => str(String(p == null ? '' : p), 1600).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()).join('|');
  return crypto.createHash('sha1').update(norm).digest('hex').slice(0, 24);
}

// Texte d'un site (nom, accroche, présentation, produits et services, articles) pour le contrôle.
function siteText(site) {
  site = site || {};
  const out = [site.businessName, site.tagline, site.about, site.description];
  const add = (arr) => { (Array.isArray(arr) ? arr : []).slice(0, 80).forEach((x) => { if (x && typeof x === 'object') out.push(x.name, x.title, x.desc, x.description, x.body); }); };
  add(site.services); add(site.products); add(site.posts); add(site.blog); add(site.blogPosts);
  return out.filter((x) => typeof x === 'string').map((x) => x.slice(0, 2000)).join(' \n ').slice(0, 60000);
}
// Site suspect = il ressemble à de l'hameçonnage, ou plusieurs signaux de publicité massive se cumulent. Seuil haut (pas de faux positifs).
function analyzeSite(site) {
  const text = siteText(site);
  const signals = [];
  if (PHISH_PHRASES.some((re) => re.test(text))) signals.push('hameconnage');
  const phrases = SPAM_STRONG.filter((re) => re.test(text)).length;
  if (phrases >= 2) signals.push('publicite-massive');
  if (countLinks(text) >= 25) signals.push('liens-en-masse');
  if (foreignRatio(text) > 0.7 && text.length > 200 && /[Ѐ-ӿ一-鿿]/.test(text) && countLinks(text) >= 4) signals.push('ecriture-etrangere+liens');
  return { suspicious: signals.length >= 1 && (signals.includes('hameconnage') || signals.length >= 2 || phrases >= 3), signals };
}

const dayKey = (d) => (d || new Date()).toISOString().slice(0, 10);
// Compteur du jour (spam_stats/<jour>) : jamais bloquant, aucune donnée personnelle.
async function spamNote(db, admin, reason) {
  try {
    const key = String(reason || 'autre').replace(/[^a-z0-9=\-]/gi, '').slice(0, 30) || 'autre';
    await db.collection('spam_stats').doc(dayKey()).set({ total: admin.firestore.FieldValue.increment(1), ['r_' + key]: admin.firestore.FieldValue.increment(1), day: dayKey() }, { merge: true });
  } catch (e) { /* sans importance */ }
}
async function spamToday(db) {
  try { const s = await db.collection('spam_stats').doc(dayKey()).get(); return s.exists ? Math.max(0, +(s.data() || {}).total || 0) : 0; } catch (e) { return -1; }
}

module.exports = { analyzeMessage, analyzeEmail, analyzeSite, formTooFast, dupKey, countLinks, foreignRatio, spamNote, spamToday, DISPOSABLE };
