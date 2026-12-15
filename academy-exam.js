// api/_lib/academy-exam.js
// Examen final securise de l'Academie. Fonctions pures (aucun acces base de donnees) : faciles a tester.
//
// Principes de securite :
//  - les questions viennent UNIQUEMENT des lecons que l'eleve a terminees (banque "exam" secrete de chaque lecon,
//    completee par le quiz pour les anciennes lecons) ;
//  - l'ordre des questions ET des reponses est melange par le SERVEUR, a chaque essai ;
//  - les bonnes reponses ne quittent jamais le serveur (meme apres l'examen : on indique seulement quelles lecons revoir) ;
//  - le chronometre est mesure par le serveur (heure de depart enregistree), pas par le telephone ;
//  - une session commencee consomme un essai (recharger la page ne permet pas de recommencer) ;
//  - 3 essais par periode de 24 h, avec une pause apres un echec ;
//  - une copie rendue en un temps impossible, ou apres de trop nombreux depart de l'ecran, n'est pas validee.
const crypto = require('crypto');

const EXAM = {
  passMark: 75,                 // % minimum pour reussir
  maxAttempts: 3,               // essais par fenetre
  windowMs: 24 * 3600 * 1000,   // fenetre glissante de 24 h
  cooldownMs: 10 * 60 * 1000,   // pause apres un echec
  maxQuestions: 20,
  minQuestions: 6,
  perLesson: 3,                 // questions tirees au plus par lecon (pour couvrir TOUT le cours)
  secPerQuestion: 120,
  minSeconds: 900,
  maxSeconds: 5400,
  minSecPerQuestion: 3,         // en dessous : copie impossible a lire
  graceMs: 25000,               // marge reseau
  maxLeaves: 4                  // departs de l'ecran toleres
};

const rint = (n) => crypto.randomInt(n);
function shuffle(arr, rnd) {
  const a = arr.slice(), r = rnd || rint;
  for (let i = a.length - 1; i > 0; i--) { const j = r(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
const cleanQ = (x) => x && typeof x.q === 'string' && Array.isArray(x.options) && x.options.length >= 2 && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < x.options.length;

function durationSec(n) { return Math.max(EXAM.minSeconds, Math.min(EXAM.maxSeconds, Math.round(n * EXAM.secPerQuestion))); }

// Banque : { lessonId, lessonTitle, key, q, options, answer }
function bankFrom(lessonDocs, completedIds) {
  const done = new Set(completedIds || []);
  const bank = [];
  (lessonDocs || []).forEach((d) => {
    if (!d || !done.has(d.lessonId)) return;
    const l = d.lesson || {};
    const title = String(l.title || '').slice(0, 110);
    const pool = [];
    (Array.isArray(l.exam) ? l.exam : []).forEach((x, i) => { if (cleanQ(x)) pool.push({ key: d.lessonId + ':e' + i, x }); });
    // Anciennes lecons (sans banque d'examen) : on complete avec le quiz de la lecon.
    if (pool.length < EXAM.perLesson) (Array.isArray(l.quiz) ? l.quiz : []).forEach((x, i) => { if (pool.length < 6 && cleanQ(x)) pool.push({ key: d.lessonId + ':q' + i, x }); });
    pool.forEach((p) => bank.push({ lessonId: d.lessonId, lessonTitle: title, key: p.key, q: p.x.q, options: p.x.options.slice(), answer: p.x.answer }));
  });
  return bank;
}

// Tirage equilibre : on parcourt les lecons tour a tour pour couvrir tout le cours ; on evite les questions deja vues au dernier essai.
function draw(bank, avoidKeys, rnd) {
  const avoid = new Set(avoidKeys || []);
  const by = {};
  bank.forEach((b) => { (by[b.lessonId] = by[b.lessonId] || []).push(b); });
  const lessons = shuffle(Object.keys(by), rnd);
  const pools = lessons.map((id) => {
    const fresh = shuffle(by[id].filter((b) => !avoid.has(b.key)), rnd), seen = shuffle(by[id].filter((b) => avoid.has(b.key)), rnd);
    return fresh.concat(seen).slice(0, EXAM.perLesson);
  });
  const want = Math.min(EXAM.maxQuestions, bank.length), out = [];
  for (let round = 0; out.length < want && round < EXAM.perLesson; round++) {
    pools.forEach((p) => { if (out.length < want && p[round]) out.push(p[round]); });
  }
  return shuffle(out, rnd);
}

// Une session : l'ordre des options est melange ; `correct` est l'index apres melange (reste cote serveur).
function newSession(bank, avoidKeys, nowMs, rnd) {
  const picked = draw(bank, avoidKeys, rnd);
  const items = picked.map((b) => {
    const perm = shuffle(b.options.map((_, i) => i), rnd);
    return { key: b.key, lessonId: b.lessonId, lessonTitle: b.lessonTitle, q: b.q, options: perm.map((i) => b.options[i]), correct: perm.indexOf(b.answer) };
  });
  const seconds = durationSec(items.length);
  // submittedAt: 0 écrase l'ancienne valeur quand Firestore fusionne (merge) la nouvelle session avec la précédente.
  return { id: crypto.randomBytes(9).toString('hex'), startedAt: nowMs, expiresAt: nowMs + seconds * 1000, seconds, submittedAt: 0, items };
}
const publicQuestions = (session) => session.items.map((i) => ({ q: i.q, options: i.options }));

// Etat des essais : fenetre glissante de 24 h, pause apres un echec.
function attemptState(attempts, nowMs) {
  const list = Array.isArray(attempts) ? attempts : [];
  const recent = list.filter((a) => nowMs - a.at < EXAM.windowMs).sort((a, b) => a.at - b.at);
  const used = recent.length, left = Math.max(0, EXAM.maxAttempts - used);
  let nextAt = 0, why = '';
  const last = recent[recent.length - 1];
  if (last && last.passed !== true && !last.pending && nowMs - last.at < EXAM.cooldownMs) { nextAt = last.at + EXAM.cooldownMs; why = 'cooldown'; }
  if (left === 0 && recent.length) { nextAt = Math.max(nextAt, recent[0].at + EXAM.windowMs); why = 'limit'; }
  return { used, max: EXAM.maxAttempts, left, nextAt, why, blocked: left === 0 || (why === 'cooldown' && nextAt > nowMs) };
}
function blockedMessage(st, nowMs) {
  const mins = Math.max(1, Math.ceil((st.nextAt - nowMs) / 60000));
  const wait = mins >= 90 ? Math.ceil(mins / 60) + ' heures' : mins + ' minute' + (mins > 1 ? 's' : '');
  return st.why === 'limit'
    ? `Tu as utilisé tes ${st.max} essais des dernières 24 heures. Révise tes leçons et reviens dans ${wait}.`
    : `Prends le temps de réviser tes leçons : tu pourras repasser l'examen dans ${wait}.`;
}

function grade(session, answers, nowMs, leaves) {
  const n = session.items.length, given = Array.isArray(answers) ? answers : [];
  const timedOut = nowMs > session.expiresAt + EXAM.graceMs;
  const tooFast = (nowMs - session.startedAt) / 1000 < n * EXAM.minSecPerQuestion;
  const tooManyLeaves = Number(leaves) > EXAM.maxLeaves;
  let correct = 0; const weakSet = [];
  session.items.forEach((it, i) => {
    if (Number.isInteger(given[i]) && given[i] === it.correct) correct++;
    else if (it.lessonTitle && weakSet.indexOf(it.lessonTitle) < 0) weakSet.push(it.lessonTitle);
  });
  const score = n ? Math.round(correct / n * 100) : 0;
  const reason = timedOut ? 'time' : tooFast ? 'fast' : tooManyLeaves ? 'leaves' : '';
  return { score: reason ? Math.min(score, 0) : score, rawScore: score, correct, total: n, reason, passed: !reason && score >= EXAM.passMark, weak: weakSet.slice(0, 8) };
}

const REASON_TEXT = {
  time: "Le temps était écoulé quand ta copie est arrivée : elle n'est pas validée.",
  fast: 'Ta copie a été rendue trop vite pour avoir été lue : elle n\'est pas validée.',
  leaves: "Tu as quitté l'écran de l'examen trop de fois : la copie n'est pas validée."
};

module.exports = { EXAM, shuffle, durationSec, bankFrom, draw, newSession, publicQuestions, attemptState, blockedMessage, grade, REASON_TEXT };
