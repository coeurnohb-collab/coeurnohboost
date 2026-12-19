'use strict';
// Révisions espacées (Académie) : après la formation, les cartes des leçons TERMINÉES reviennent au bon moment.
// Méthode des boîtes (Leitner) : bonne réponse = la carte monte d'une boîte et revient plus tard ; mauvaise réponse = elle revient dans 10 minutes.
// Fonctions pures (aucun accès base de données) : academy-study.js lit/écrit, ce module décide.
const crypto = require('crypto');

const REVIEW = {
  boxDays: [0, 1, 3, 7, 14, 30],     // jours avant le retour, selon la boîte atteinte (0 = à revoir)
  retryMs: 10 * 60 * 1000,           // une carte ratée revient dans 10 minutes
  session: 20,                       // cartes par séance (par défaut)
  maxSession: 30,
  maxGrade: 40,                      // réponses acceptées en une fois
  masteredBox: 4,                    // boîte à partir de laquelle une carte est « maîtrisée »
  minForDayCredit: 5,                // cartes minimum pour compter la journée (série) et gagner des points
  xpDay: 5                           // points gagnés au plus une fois par jour
};
const DAY = 24 * 3600 * 1000;

const clip = (s, n) => String(s == null ? '' : s).replace(/\*\*/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

function cardKey(pathId, lessonId, kind, i) {
  return crypto.createHash('sha1').update(`${pathId}|${lessonId}|${kind}|${i}`).digest('hex').slice(0, 10);
}
const isKey = (k) => typeof k === 'string' && /^[a-f0-9]{10}$/.test(k);

// Cartes d'une leçon : ses flashcards + ses questions de quiz (question au recto, bonne réponse et explication au verso).
function lessonCards(pathId, lessonId, lesson, pathTitle) {
  const out = [];
  if (!lesson || typeof lesson !== 'object') return out;
  const title = clip(lesson.title, 120), pt = clip(pathTitle, 120);
  (Array.isArray(lesson.flashcards) ? lesson.flashcards : []).forEach((c, i) => {
    const front = clip(c && c.front, 200), back = clip(c && c.back, 320);
    if (front && back) out.push({ k: cardKey(pathId, lessonId, 'f', i), kind: 'f', front, back, lesson: title, path: pt, lessonId });
  });
  (Array.isArray(lesson.quiz) ? lesson.quiz : []).forEach((q, i) => {
    const opts = Array.isArray(q && q.options) ? q.options : [], a = Number(q && q.answer);
    if (!q || !q.q || !Number.isInteger(a) || a < 0 || a >= opts.length) return;
    const why = clip(q.why, 240);
    out.push({ k: cardKey(pathId, lessonId, 'q', i), kind: 'q', front: clip(q.q, 260), back: clip(opts[a], 200) + (why ? ' — ' + why : ''), lesson: title, path: pt, lessonId });
  });
  return out;
}

// Nouvel état d'une carte après une réponse.
function nextState(prev, ok, nowMs) {
  const b0 = prev && Number.isInteger(prev.b) ? prev.b : 0;
  const b = ok ? Math.min(5, b0 + 1) : 0;
  const due = ok ? nowMs + REVIEW.boxDays[b] * DAY : nowMs + REVIEW.retryMs;
  return { b, due, n: (prev && Number(prev.n) > 0 ? Number(prev.n) : 0) + 1, l: nowMs };
}

function cleanResults(list) {
  const seen = new Set(), out = [];
  (Array.isArray(list) ? list : []).slice(0, REVIEW.maxGrade).forEach((r) => {
    if (!r || !isKey(r.k) || seen.has(r.k)) return;
    seen.add(r.k); out.push({ k: r.k, ok: r.ok === true });
  });
  return out;
}

function shuffle(a) { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; }

// Cartes à revoir maintenant : d'abord les plus en retard, puis les nouvelles ; la séance est mélangée.
function pickDue(cards, states, nowMs, limit, force) {
  const st = states || {}, overdue = [], fresh = [], later = [];
  cards.forEach((c) => {
    const s = st[c.k];
    if (!s) fresh.push(c); else if (Number(s.due) <= nowMs) overdue.push(c); else later.push(c);
  });
  overdue.sort((a, b) => Number(st[a.k].due) - Number(st[b.k].due));
  later.sort((a, b) => Number(st[a.k].due) - Number(st[b.k].due));
  const n = Math.max(1, Math.min(REVIEW.maxSession, Math.round(limit) || REVIEW.session));
  // « Réviser quand même » : si rien n'est dû, on reprend les cartes qui reviendront le plus tôt.
  return shuffle(overdue.concat(fresh, force ? later : []).slice(0, n));
}

function deckStats(cards, states, nowMs) {
  const st = states || {};
  let due = 0, fresh = 0, mastered = 0, learning = 0, nextAt = 0;
  cards.forEach((c) => {
    const s = st[c.k];
    if (!s) { fresh++; due++; return; }
    if (Number(s.b) >= REVIEW.masteredBox) mastered++; else learning++;
    if (Number(s.due) <= nowMs) due++; else if (!nextAt || Number(s.due) < nextAt) nextAt = Number(s.due);
  });
  return { total: cards.length, due, fresh, learning, mastered, nextAt };
}

// Résumé léger pour l'accueil (sans lire les leçons) : uniquement les cartes déjà vues.
function quickStats(doc, nowMs) {
  const cards = (doc && doc.cards) || {};
  let seen = 0, dueSeen = 0, mastered = 0;
  Object.keys(cards).forEach((k) => {
    const s = cards[k]; seen++;
    if (Number(s.b) >= REVIEW.masteredBox) mastered++;
    if (Number(s.due) <= nowMs) dueSeen++;
  });
  return { seen, dueSeen, mastered, sessions: Number(doc && doc.sessions) || 0, lastAt: Number(doc && doc.lastAt) || 0 };
}

module.exports = { REVIEW, DAY, cardKey, isKey, lessonCards, nextState, cleanResults, pickDue, deckStats, quickStats, shuffle };
