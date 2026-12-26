// api/_lib/academy-study.js
// Auto-etudes de l'Academie : parcours generes par l'IA, lecons, quiz corriges par le serveur,
// tuteur, serie d'etude, abonnement "Plus" (paye avec le portefeuille, prix regle dans l'admin).
// Branche dans api/payments-actions.js (action "academy_study") : aucune nouvelle fonction serverless.
//
// Collections ECRITES ET LUES PAR LE SERVEUR SEULEMENT (aucune regle Firestore a ouvrir) :
//   academy_ai_users/{uid}                 abonnement Plus, compteurs du jour, serie, points
//   academy_paths/{pathId}                 parcours (plan, progression, notes)
//   academy_study_lessons/{pathId_lessonId} lecons deja generees (avec les bonnes reponses du quiz)
// Reglages (prix, limites, modele) : app_config/academy_ai (lisible par tous, modifiable par l'admin).
const A = require('./academy-ai');
const L = require('./academy-learning');
const X = require('./academy-exam');
const R = require('./academy-review');
const { createAiSpend } = require('./ai-spend');
const crypto = require('crypto');

const TRIAL_TAG = '[ESSAI] ';   // le navigateur reconnait ce debut de message et affiche les formules payantes
const XP_LESSON = 10, XP_QUIZ_PASS = 20, XP_EXAM_PASS = 50;
const isLessonId = (v) => typeof v === 'string' && /^l\d{1,2}_\d{1,2}$/.test(v);

function createAcademyStudy({ db, admin, ADMIN_UID, buildWalletTxEntry, push, certAdmin }) {
  const now = () => new Date().toISOString();
  const r2 = (x) => Math.round(x * 100) / 100;
  const FV = () => admin.firestore.FieldValue;
  const spend = createAiSpend({ db, admin, ADMIN_UID });
  // Plafonds de depense + mesure de chaque appel IA (voir ai-spend.js)
  const spendHooks = (uid, kind) => ({ guard: () => spend.check(uid), onUsage: (u) => spend.record(Object.assign({ uid, kind }, u)) });

  async function getConfig() {
    try { const s = await db.collection('app_config').doc('academy_ai').get(); return A.normalizeConfig(s.exists ? s.data() : {}); }
    catch (e) { return A.normalizeConfig({}); }
  }
  const userRef = (uid) => db.collection('academy_ai_users').doc(uid);
  const revRef = (uid) => db.collection('academy_review').doc(uid);
  const isPlusNow = (u) => !!(u && Number(u.plusUntilMs) > Date.now());

  async function loadUser(uid) {
    const s = await userRef(uid).get();
    return s.exists ? s.data() : {};
  }
  async function loadPath(uid, pathId) {
    if (!L.isItemId(pathId)) throw new Error('Parcours invalide.');
    const s = await db.collection('academy_paths').doc(pathId).get();
    if (!s.exists || s.data().ownerUid !== uid) throw new Error('Parcours introuvable.');
    return Object.assign({ id: s.id }, s.data());
  }

  // Acces a une categorie : gratuit, reserve Plus, ou deblocage payant (reglages dans l'admin). L'admin du site passe toujours.
  function checkAccess(cfg, u, uid, domain) {
    if (uid === ADMIN_UID) return;
    const acc = (cfg.domainAccess || {})[domain] || { mode: 'free', enabled: true };
    if (acc.enabled === false) throw new Error('Cette catégorie est momentanément fermée.');
    if (acc.mode === 'plus' && !isPlusNow(u)) throw new Error('Cette catégorie est réservée aux membres Académie Plus.');
    if (acc.mode === 'paid' && !(Number(u && u.unlocks && u.unlocks[domain]) > Date.now())) throw new Error(`Débloque cette catégorie pour ${acc.price} $ (${acc.days} jours) pour y créer des parcours.`);
  }
  function accessInfo(cfg, u, uid) {
    const out = {};
    A.DOMAIN_IDS.forEach((id) => {
      const acc = cfg.domainAccess[id], until = Number(u && u.unlocks && u.unlocks[id]) || 0;
      const open = uid === ADMIN_UID || acc.enabled === false ? uid === ADMIN_UID : (acc.mode === 'free' || (acc.mode === 'plus' && isPlusNow(u)) || (acc.mode === 'paid' && until > Date.now()));
      out[id] = { mode: acc.mode, price: acc.price, days: acc.days, enabled: acc.enabled !== false, open, untilMs: acc.mode === 'paid' && until > Date.now() ? until : 0 };
    });
    return out;
  }

  // Prix du « cours complet » pour CET élève : gratuit pour l'administrateur et (si l'admin le décide) pour les membres Plus.
  function packPriceFor(cfg, u, uid) {
    if (uid === ADMIN_UID) return 0;
    if (cfg.coursePackPlusFree === true && isPlusNow(u)) return 0;
    return Math.max(0, r2(Number(cfg.coursePackPrice) || 0));
  }
  const packOwned = (u, pathId) => !!(u && u.packs && u.packs[pathId]);

  // Achat unique, une transaction : débit de l'élève, crédit de l'admin, ouverture du droit. Déjà acheté = aucun nouveau débit.
  async function packCharge(uid, pathId, price, title) {
    const ref = userRef(uid), meRef = db.collection('users').doc(uid), adminRef = db.collection('users').doc(ADMIN_UID);
    return db.runTransaction(async (t) => {
      const [uSnap, meSnap, adSnap] = await Promise.all([t.get(ref), t.get(meRef), uid !== ADMIN_UID ? t.get(adminRef) : Promise.resolve(null)]);
      if (!meSnap.exists) throw new Error('Compte introuvable.');
      const u = uSnap.exists ? uSnap.data() : {};
      let balance = meSnap.data().balance || 0;
      if (packOwned(u, pathId)) return { already: true, newBalance: balance };
      if (price > 0 && uid !== ADMIN_UID) {
        if (balance < price) throw new Error('Solde insuffisant. Recharge ton portefeuille pour télécharger le cours complet.');
        balance = r2(balance - price);
        t.update(meRef, { balance });
        t.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid, type: 'course_enrollment', amount: -price, balanceAfter: balance, description: `Cours complet — ${title}`, relatedId: pathId }));
        if (adSnap && adSnap.exists) {
          const nb = r2((adSnap.data().balance || 0) + price);
          t.update(adminRef, { balance: nb });
          t.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid: ADMIN_UID, type: 'course_income', amount: price, balanceAfter: nb, description: `Cours complet vendu — ${title}`, relatedId: pathId }));
        }
      }
      t.set(ref, { packs: Object.assign({}, u.packs || {}, { [pathId]: now() }), updatedAt: now() }, { merge: true });
      return { already: false, newBalance: balance, paid: uid === ADMIN_UID ? 0 : price };
    });
  }

  const examRef = (uid, pathId) => db.collection('academy_exams').doc(`${uid}_${pathId}`);
  const flatIds = (p) => { const fl = []; (p.modules || []).forEach((m) => (m.lessons || []).forEach((l) => fl.push(l.id))); return fl; };
  const missingLessons = (p) => { const done = new Set(p.completed || []); return flatIds(p).filter((id) => !done.has(id)).length; };
  // Ce que l'application a le droit de savoir de l'examen (jamais les reponses).
  function examState(p, d, nowMs) {
    const st = X.attemptState(d && d.attempts, nowMs), sess = d && d.session;
    const live = !!(sess && !sess.submittedAt && nowMs < sess.expiresAt);
    return {
      passed: !!(p.exam && p.exam.passed), best: p.exam && p.exam.score != null ? p.exam.score : (d && d.best != null ? d.best : null),
      passMark: X.EXAM.passMark, attemptsUsed: st.used, attemptsMax: st.max, attemptsLeft: st.left, nextAt: st.blocked ? st.nextAt : 0,
      inProgress: live, remainingSec: live ? Math.max(0, Math.round((sess.expiresAt - nowMs) / 1000)) : 0,
      missing: missingLessons(p), maxQuestions: X.EXAM.maxQuestions, minutes: Math.round(X.durationSec(Math.min(X.EXAM.maxQuestions, Math.max(X.EXAM.minQuestions, flatIds(p).length * X.EXAM.perLesson))) / 60)
    };
  }

  const cleanTitle = (v) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140) || 'Cours';
  const pathCard = (p) => ({
    id: p.id, title: p.title, summary: p.summary, domain: p.domain, group: p.group || '', groupLabel: p.groupLabel || '', topic: p.topic, level: p.level, style: p.style || 'balanced',
    lessonsTotal: p.lessonsTotal, done: (p.completed || []).length, updatedAt: p.updatedAt || p.createdAt || '', lastLessonId: p.lastLessonId || null
  });
  const pathFull = (p) => Object.assign(pathCard(p), {
    goal: p.goal || '', hoursPerWeek: p.hoursPerWeek, outcomes: p.outcomes || [], modules: p.modules || [],
    completed: p.completed || [], scores: p.scores || {}, generated: p.generated || []
  });

  // Reserve 1 unite de quota (transaction). Renvoie une fonction pour la rendre si l'IA echoue.
  // Gratuit : essai a VIE (2 lecons, 5 questions par defaut, reglables dans l'admin). Plus : quota par jour.
  async function reserve(uid, field, cfgIn) {
    if (uid === ADMIN_UID) return async () => {};
    const cfg = cfgIn || await getConfig();   // la config est souvent déjà lue : on évite une lecture de plus (réponse plus rapide)
    const ref = userRef(uid);
    const today = A.dayKey(Date.now());
    let mode = 'day';
    await db.runTransaction(async (t) => {
      const s = await t.get(ref);
      const u = s.exists ? s.data() : {};
      if (isPlusNow(u)) {
        mode = 'day';
        const lim = A.limitsFor(cfg, true);
        const used = A.usageToday(u.usage, today);
        if (used[field] >= lim[field]) throw new Error('Tu as atteint ta limite du jour. Elle repart à zéro demain.');
        used[field] += 1;
        t.set(ref, { usage: used, updatedAt: now() }, { merge: true });
      } else {
        mode = 'trial';
        const tr = A.trialUsed(u), max = field === 'lessons' ? cfg.freeLessonsTotal : cfg.freeTutorTotal;
        if (tr[field] >= max) {
          throw new Error(TRIAL_TAG + (field === 'lessons'
            ? `Ton essai gratuit est terminé : tu as utilisé tes ${max} leçons offertes. Choisis une formule pour continuer à étudier.`
            : `Ton essai gratuit est terminé : tu as utilisé tes ${max} questions offertes au tuteur. Choisis une formule pour continuer.`));
        }
        tr[field] += 1;
        t.set(ref, { trial: tr, updatedAt: now() }, { merge: true });
      }
    });
    const give = async () => {
      try {
        await db.runTransaction(async (t) => {
          const s = await t.get(ref);
          const u = s.exists ? s.data() : {};
          if (mode === 'trial') { const tr = A.trialUsed(u); tr[field] = Math.max(0, tr[field] - 1); t.set(ref, { trial: tr }, { merge: true }); }
          else { const used = A.usageToday(u.usage, today); used[field] = Math.max(0, used[field] - 1); t.set(ref, { usage: used }, { merge: true }); }
        });
      } catch (e) { /* secondaire */ }
    };
    give.plus = mode === 'day';
    return give;
  }

  // Quota de l'assistant des cours : N questions par eleve et par jour (essai gratuit des auto-etudes non concerne : l'eleve a deja un cours).
  async function reserveCourseTutor(uid, cfg) {
    if (uid === ADMIN_UID) return async () => {};
    const max = cfg.courseTutorPerDay;
    if (!(max > 0)) throw new Error("L'assistant des cours est momentanément fermé.");
    const ref = userRef(uid), today = A.dayKey(Date.now());
    await db.runTransaction(async (t) => {
      const s = await t.get(ref), u = s.exists ? s.data() : {};
      const c = u.courseTutor && u.courseTutor.day === today ? Number(u.courseTutor.n) || 0 : 0;
      if (c >= max) throw new Error(`Tu as posé tes ${max} questions du jour à l'assistant. Elles reviennent demain ; en attendant, pose ta question au formateur.`);
      t.set(ref, { courseTutor: { day: today, n: c + 1 }, updatedAt: now() }, { merge: true });
    });
    return async () => {
      try {
        await db.runTransaction(async (t) => {
          const s = await t.get(ref), u = s.exists ? s.data() : {};
          const c = u.courseTutor && u.courseTutor.day === today ? Number(u.courseTutor.n) || 0 : 0;
          t.set(ref, { courseTutor: { day: today, n: Math.max(0, c - 1) } }, { merge: true });
        });
      } catch (e) { /* secondaire */ }
    };
  }

  async function aiJson(cfg, isPlus, prompt, maxTokens, clean, meta) {
    const started = Date.now(), BUDGET = 52000;   // la fonction serveur est limitee a 60 s
    let lastErr, lastFinish = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = BUDGET - (Date.now() - started);
      if (attempt === 1 && left < 12000) break;
      const om = {};
      const text = await A.callAI(Object.assign({ cfg, isPlus, system: prompt.system, messages: [{ role: 'user', text: prompt.user }], maxTokens: attempt === 1 ? Math.round(maxTokens * 1.4) : maxTokens, wantJson: true, timeoutMs: attempt === 0 ? Math.min(38000, left) : left, outMeta: om }, meta ? spendHooks(meta.uid, meta.kind) : {}));
      try { return clean(A.parseJsonLoose(text)); } catch (e) { lastErr = e; lastFinish = om.finishReason || ''; }
    }
    const why = [lastFinish && lastFinish !== 'STOP' && lastFinish !== 'end_turn' ? lastFinish : '', lastErr && lastErr.message].filter(Boolean).join(' · ').slice(0, 120);
    console.error('[academy-study] reponse IA inutilisable :', why);
    throw new Error("Le tuteur a renvoyé une réponse incomplète" + (why ? ' (' + why + ')' : '') + ". Réessaie dans un instant (rien n'a été décompté).");
  }

  // Debite le portefeuille de l'eleve, credite l'admin et ecrit le droit d'acces, dans UNE transaction.
  async function charge(uid, price, descBuyer, descAdmin, makePatch) {
    const ref = userRef(uid), meRef = db.collection('users').doc(uid), adminRef = db.collection('users').doc(ADMIN_UID);
    return db.runTransaction(async (t) => {
      const [uSnap, meSnap, adSnap] = await Promise.all([t.get(ref), t.get(meRef), uid !== ADMIN_UID ? t.get(adminRef) : Promise.resolve(null)]);
      if (!meSnap.exists) throw new Error('Compte introuvable.');
      const u = uSnap.exists ? uSnap.data() : {};
      let newBalance = meSnap.data().balance || 0;
      if (uid !== ADMIN_UID) {
        if (newBalance < price) throw new Error('Solde insuffisant. Recharge ton portefeuille pour continuer.');
        newBalance = r2(newBalance - price);
        t.update(meRef, { balance: newBalance });
        t.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid, type: 'course_enrollment', amount: -price, balanceAfter: newBalance, description: descBuyer, relatedId: null }));
        if (adSnap && adSnap.exists) {
          const nb = r2((adSnap.data().balance || 0) + price);
          t.update(adminRef, { balance: nb });
          t.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid: ADMIN_UID, type: 'course_income', amount: price, balanceAfter: nb, description: descAdmin, relatedId: null }));
        }
      }
      const patch = makePatch(u);
      t.set(ref, Object.assign({ updatedAt: now() }, patch), { merge: true });
      return { patch, newBalance };
    });
  }

  /* ======================= OPERATIONS ======================= */
  async function study(uid, body, opts) {
    const op = body.op;
    const onDelta = opts && typeof opts.onDelta === 'function' ? opts.onDelta : null;

    if (op === 'config') {
      const cfg = await getConfig();
      const u = await loadUser(uid);
      const plus = isPlusNow(u);
      const lim = A.limitsFor(cfg, plus);
      const used = A.usageToday(u.usage, A.dayKey(Date.now()));
      const tr = A.trialUsed(u);
      return {
        success: true, enabled: cfg.enabled, aiReady: !!A.pickProvider(cfg, process.env),
        plus: {
          active: plus, untilMs: plus ? Number(u.plusUntilMs) : 0, offers: A.plusOffers(cfg),
          // Pour que l'espace « abonnement » reste visible APRÈS le paiement : date de fin même si l'accès est terminé, jours restants.
          lastUntilMs: Number(u.plusUntilMs) > 0 ? Number(u.plusUntilMs) : 0,
          daysLeft: plus ? Math.max(1, Math.ceil((Number(u.plusUntilMs) - Date.now()) / 86400000)) : 0
        },
        trial: { lessons: { used: tr.lessons, max: cfg.freeLessonsTotal }, tutor: { used: tr.tutor, max: cfg.freeTutorTotal }, over: tr.lessons >= cfg.freeLessonsTotal && tr.tutor >= cfg.freeTutorTotal },
        access: accessInfo(cfg, u, uid),
        pack: { enabled: cfg.coursePackEnabled !== false, price: packPriceFor(cfg, u, uid), listPrice: cfg.coursePackPrice, plusFree: cfg.coursePackPlusFree === true },
        certPrice: cfg.pathCertPrice || 0,
        limits: { lessons: lim.lessons, tutor: lim.tutor, paths: lim.paths, plansPerDay: plus ? A.PLANS_PER_DAY.plus : A.PLANS_PER_DAY.free },
        freeLimits: { lessons: cfg.freeLessonsTotal, tutor: cfg.freeTutorTotal, paths: cfg.freeMaxPaths },
        plusLimits: { lessons: cfg.plusLessonsPerDay, tutor: cfg.plusTutorPerDay, paths: cfg.plusMaxPaths },
        usage: { lessons: used.lessons, tutor: used.tutor, plans: used.plans },
        stats: { streak: A.dayKey(Date.now()) === u.lastDay || (u.lastDay && A.dayKey(Date.now() - 86400000) === u.lastDay) ? (u.streak || 0) : 0, xp: u.xp || 0, lessonsDone: u.lessonsDone || 0 }
      };
    }

    // Catalogue complet (categories > domaines > sujets) : charge une seule fois par l'application. Les consignes internes restent cote serveur.
    if (op === 'catalog') {
      const cats = A.DOMAINS.map((c) => ({ id: c.id, icon: c.icon, label: c.label, desc: c.desc, groups: c.groups.map((g) => ({ id: g.id, label: g.label, kind: g.kind || '', topics: g.topics.map((t) => ({ id: t.id, fr: t.fr, en: t.en })) })) }));
      return { success: true, categories: cats };
    }

    if (op === 'paths') {
      const snap = await db.collection('academy_paths').where('ownerUid', '==', uid).limit(A.MAX_PATHS_HARD + 5).get();
      const list = snap.docs.map((d) => pathCard(Object.assign({ id: d.id }, d.data())));
      list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
      return { success: true, paths: list };
    }

    if (op === 'get_path') {
      const gp = await loadPath(uid, body.pathId);
      const [gu, gcfg, gc, gx] = await Promise.all([loadUser(uid), getConfig(), db.collection('academy_certificates').doc('p_' + gp.id).get().catch(() => null), examRef(uid, gp.id).get().catch(() => null)]);
      return { success: true, path: Object.assign(pathFull(gp), { packOwned: packOwned(gu, gp.id), certCode: gc && gc.exists ? gc.data().code : '', exam: examState(gp, gx && gx.exists ? gx.data() : {}, Date.now()) }), pack: { enabled: gcfg.coursePackEnabled !== false, price: packPriceFor(gcfg, gu, uid) } };
    }

    if (op === 'delete_path') {
      const p = await loadPath(uid, body.pathId);
      const lessons = await db.collection('academy_study_lessons').where('pathId', '==', p.id).limit(60).get();
      const batch = db.batch();
      lessons.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(db.collection('academy_paths').doc(p.id));
      await batch.commit();
      return { success: true };
    }

    if (op === 'create_path') {
      const cfg = await getConfig();
      if (!cfg.enabled) throw new Error("Les auto-études sont momentanément fermées.");
      const inp = A.sanitizePathInput(body);
      const u = await loadUser(uid);
      checkAccess(cfg, u, uid, inp.domain);
      const plus = isPlusNow(u);
      const lim = A.limitsFor(cfg, plus);
      const mine = await db.collection('academy_paths').where('ownerUid', '==', uid).limit(A.MAX_PATHS_HARD + 1).get();
      if (mine.size >= lim.paths) {
        throw new Error(plus ? `Tu as atteint ${lim.paths} parcours. Supprime-en un pour en créer un nouveau.` : "Ta version gratuite permet " + lim.paths + " parcours. Supprime-le ou passe à Académie Plus pour en créer d'autres.");
      }
      const today = A.dayKey(Date.now());
      const ref = userRef(uid);
      const plansMax = plus ? A.PLANS_PER_DAY.plus : A.PLANS_PER_DAY.free;
      await db.runTransaction(async (t) => {
        const s = await t.get(ref);
        const used = A.usageToday(s.exists ? s.data().usage : null, today);
        if (used.plans >= plansMax) throw new Error('Tu as créé beaucoup de parcours aujourd\'hui. Reviens demain.');
        used.plans += 1;
        t.set(ref, { usage: used, updatedAt: now() }, { merge: true });
      });
      const release = async () => {
        try { await db.runTransaction(async (t) => { const s = await t.get(ref); const used = A.usageToday(s.exists ? s.data().usage : null, today); used.plans = Math.max(0, used.plans - 1); t.set(ref, { usage: used }, { merge: true }); }); } catch (e) { /* secondaire */ }
      };
      let plan;
      try { plan = await aiJson(cfg, plus, A.planPrompt(inp, lim), plus ? 6500 : 2800, (j) => A.sanitizePlan(j, lim), { uid, kind: 'plan' }); }
      catch (e) { await release(); throw e; }
      const ref2 = db.collection('academy_paths').doc();
      const doc = Object.assign({
        ownerUid: uid, domain: inp.domain, group: inp.group, groupLabel: inp.groupLabel, style: inp.style, topic: inp.topic, level: inp.level, goal: inp.goal, hoursPerWeek: inp.hoursPerWeek, lang: inp.lang,
        completed: [], scores: {}, generated: [], createdAt: now(), updatedAt: now()
      }, plan);
      await ref2.set(doc);
      return { success: true, path: pathFull(Object.assign({ id: ref2.id }, doc)) };
    }

    if (op === 'lesson') {
      const p = await loadPath(uid, body.pathId);
      if (!isLessonId(body.lessonId)) throw new Error('Leçon invalide.');
      let mod = null, meta = null;
      (p.modules || []).forEach((m) => (m.lessons || []).forEach((l) => { if (l.id === body.lessonId) { mod = m; meta = l; } }));
      if (!meta) throw new Error('Leçon introuvable.');
      const lref = db.collection('academy_study_lessons').doc(`${p.id}_${body.lessonId}`);
      const snap = await lref.get();
      let lesson, cached = true;
      if (snap.exists) lesson = snap.data().lesson;
      else {
        cached = false;
        const cfg = await getConfig();
        if (!cfg.enabled) throw new Error('Les auto-études sont momentanément fermées.');
        const uu = await loadUser(uid);
        const plus = isPlusNow(uu);
        checkAccess(cfg, uu, uid, p.domain);
        // Cours complet déjà payé : ses leçons ne consomment pas l'essai gratuit ni le quota du jour (le prix payé couvre leur génération).
        const release = body.pack === true && packOwned(uu, p.id) ? async () => {} : await reserve(uid, 'lessons');
        try {
          // Deux appels EN PARALLELE : le cours (obligatoire) et les supports didactiques (facultatifs : si cet appel echoue, la lecon reste valable).
          const [core, extras] = await Promise.all([
            aiJson(cfg, plus, A.lessonPrompt(p, mod, meta, { lang: p.lang }), 5800, A.sanitizeLesson, { uid, kind: 'lesson' }),
            aiJson(cfg, plus, A.lessonExtrasPrompt(p, mod, meta, { lang: p.lang }), 4000, A.sanitizeExtras, { uid, kind: 'lesson' }).catch((e) => { console.error('[academy-study] supports ignores :', e && e.message); return null; })
          ]);
          lesson = A.mergeLesson(core, extras);
        } catch (e) { await release(); throw e; }
        if (!lesson.title) lesson.title = meta.title;
        await lref.set({ ownerUid: uid, pathId: p.id, lessonId: body.lessonId, lesson, createdAt: now() });
        await db.collection('academy_paths').doc(p.id).update({ generated: FV().arrayUnion(body.lessonId), lastLessonId: body.lessonId, updatedAt: now() });
      }
      if (cached) await db.collection('academy_paths').doc(p.id).update({ lastLessonId: body.lessonId, updatedAt: now() }).catch(() => {});
      return { success: true, cached, lesson: A.publicLesson(lesson), done: (p.completed || []).includes(body.lessonId), best: p.scores && p.scores[body.lessonId] != null ? p.scores[body.lessonId] : null, note: (p.notes && p.notes[body.lessonId]) || '' };
    }

    if (op === 'quiz') {
      const p = await loadPath(uid, body.pathId);
      if (!isLessonId(body.lessonId)) throw new Error('Leçon invalide.');
      const snap = await db.collection('academy_study_lessons').doc(`${p.id}_${body.lessonId}`).get();
      if (!snap.exists) throw new Error('Ouvre la leçon avant de passer le quiz.');
      const quiz = snap.data().lesson.quiz || [];
      const g = A.gradeStudyQuiz(quiz, body.answers);
      const prev = Number(p.scores && p.scores[body.lessonId]);
      const firstPass = g.passed && !(prev >= L.PASS_MARK);
      await db.collection('academy_paths').doc(p.id).set({ scores: { [body.lessonId]: Math.max(Number.isFinite(prev) ? prev : 0, g.scorePct) }, updatedAt: now() }, { merge: true });
      if (firstPass) await userRef(uid).set({ xp: FV().increment(XP_QUIZ_PASS) }, { merge: true });
      return { success: true, score: g.scorePct, correct: g.correct, total: g.total, passed: g.passed, review: g.review, passMark: L.PASS_MARK, xpGained: firstPass ? XP_QUIZ_PASS : 0 };
    }

    if (op === 'complete') {
      const p = await loadPath(uid, body.pathId);
      if (!isLessonId(body.lessonId)) throw new Error('Leçon invalide.');
      if (!(p.generated || []).includes(body.lessonId)) throw new Error('Ouvre la leçon avant de la terminer.');
      const undo = body.undo === true;
      const already = (p.completed || []).includes(body.lessonId);
      const pref = db.collection('academy_paths').doc(p.id);
      if (undo) {
        if (already) await pref.update({ completed: FV().arrayRemove(body.lessonId), updatedAt: now() });
        return { success: true, done: false };
      }
      if (!already) await pref.update({ completed: FV().arrayUnion(body.lessonId), updatedAt: now() });
      let streak = 0, xpGained = 0;
      if (!already) {
        const today = A.dayKey(Date.now());
        await db.runTransaction(async (t) => {
          const s = await t.get(userRef(uid));
          const u = s.exists ? s.data() : {};
          streak = A.nextStreak(u.streak, u.lastDay, today);
          xpGained = XP_LESSON;
          t.set(userRef(uid), { streak, lastDay: today, xp: (u.xp || 0) + XP_LESSON, lessonsDone: (u.lessonsDone || 0) + 1, updatedAt: now() }, { merge: true });
        });
      }
      const total = p.lessonsTotal || 1, doneCount = (p.completed || []).length + (already ? 0 : 1);
      return { success: true, done: true, streak, xpGained, pathDone: doneCount >= total };
    }

    /* ---------- Examen final securise (voir academy-exam.js) ---------- */
    if (op === 'exam_info') {
      const p = await loadPath(uid, body.pathId);
      const s = await examRef(uid, p.id).get();
      return { success: true, exam: examState(p, s.exists ? s.data() : {}, Date.now()) };
    }

    if (op === 'exam_start') {
      const p = await loadPath(uid, body.pathId);
      if (p.exam && p.exam.passed) throw new Error("Tu as déjà réussi l'examen final de ce parcours : ton certificat t'attend.");
      const missing = missingLessons(p);
      if (!flatIds(p).length || missing > 0) throw new Error(`Termine d'abord les ${missing || flatIds(p).length} leçon(s) restante(s) : l'examen porte sur tout ce que tu as étudié.`);
      const snap = await db.collection('academy_study_lessons').where('pathId', '==', p.id).limit(80).get();
      const bank = X.bankFrom(snap.docs.map((d) => d.data()), p.completed);
      if (bank.length < X.EXAM.minQuestions) throw new Error("L'examen de ce parcours n'a pas assez de questions : rouvre quelques leçons puis réessaie.");
      const ref = examRef(uid, p.id), nowMs = Date.now();
      const out = await db.runTransaction(async (t) => {
        const s = await t.get(ref), d = s.exists ? s.data() : {};
        const sess = d.session;
        if (sess && !sess.submittedAt && nowMs < sess.expiresAt) return { session: sess, resumed: true, attempts: d.attempts || [] };
        const st = X.attemptState(d.attempts, nowMs);
        if (st.blocked) throw new Error(X.blockedMessage(st, nowMs));
        const session = X.newSession(bank, d.lastKeys, nowMs);
        const attempts = (d.attempts || []).concat([{ at: nowMs, sid: session.id, pending: true, passed: false, score: null }]).slice(-30);
        t.set(ref, { uid, pathId: p.id, session, attempts, lastKeys: session.items.map((i) => i.key), updatedAt: now() }, { merge: true });
        return { session, resumed: false, attempts };
      });
      const st2 = X.attemptState(out.attempts, nowMs);
      return { success: true, sessionId: out.session.id, questions: X.publicQuestions(out.session), seconds: out.session.seconds, remainingSec: Math.max(1, Math.round((out.session.expiresAt - nowMs) / 1000)), passMark: X.EXAM.passMark, attemptNo: st2.used, attemptsMax: st2.max, resumed: out.resumed, maxLeaves: X.EXAM.maxLeaves };
    }

    if (op === 'exam_submit') {
      const p = await loadPath(uid, body.pathId);
      if (typeof body.sessionId !== 'string' || body.sessionId.length > 40) throw new Error("Session d'examen invalide.");
      const ref = examRef(uid, p.id), pref = db.collection('academy_paths').doc(p.id), nowMs = Date.now();
      const res = await db.runTransaction(async (t) => {
        const s = await t.get(ref);
        const d = s.exists ? s.data() : {};
        const sess = d.session;
        if (!sess || sess.id !== body.sessionId) throw new Error("Cet examen n'existe plus. Relance-le depuis ton parcours.");
        if (sess.submittedAt) throw new Error('Cette copie a déjà été rendue.');
        const g = X.grade(sess, body.answers, nowMs, body.leaves);
        const attempts = (d.attempts || []).map((a) => (a.sid === sess.id ? { at: a.at, sid: a.sid, passed: g.passed, score: g.score, reason: g.reason || '' } : a));
        const best = Math.max(Number(d.best) || 0, g.passed || !g.reason ? g.rawScore : 0);
        t.set(ref, { session: Object.assign({}, sess, { submittedAt: nowMs }), attempts, best, updatedAt: now() }, { merge: true });
        if (g.passed) t.set(pref, { exam: { passed: true, score: g.score, at: now(), attempts: attempts.filter((a) => nowMs - a.at < X.EXAM.windowMs).length }, updatedAt: now() }, { merge: true });
        return { g, attempts };
      });
      if (res.g.passed) { try { await userRef(uid).set({ xp: FV().increment(XP_EXAM_PASS) }, { merge: true }); } catch (e) { /* secondaire */ } }
      const st = X.attemptState(res.attempts, nowMs);
      return { success: true, score: res.g.score, correct: res.g.correct, total: res.g.total, passed: res.g.passed, passMark: X.EXAM.passMark, weak: res.g.passed ? [] : res.g.weak, reason: res.g.reason, reasonText: res.g.reason ? X.REASON_TEXT[res.g.reason] : '', attemptsLeft: st.left, nextAt: st.blocked ? st.nextAt : 0, xpGained: res.g.passed ? XP_EXAM_PASS : 0 };
    }

    // Tuteur d'un parcours : lectures en parallele, modele rapide, reponse transmise mot a mot (onDelta).
    if (op === 'tutor') {
      if (!L.isItemId(body.pathId)) throw new Error('Parcours invalide.');
      const msg = A.cleanMultiline(body.message, 1200);
      if (msg.length < 2) throw new Error('Écris ta question.');
      const [p, cfg, lessonSnap] = await Promise.all([
        loadPath(uid, body.pathId),
        getConfig(),
        isLessonId(body.lessonId) ? db.collection('academy_study_lessons').doc(`${body.pathId}_${body.lessonId}`).get() : Promise.resolve(null)
      ]);
      const lesson = lessonSnap && lessonSnap.exists ? lessonSnap.data().lesson : null;
      if (!cfg.enabled) throw new Error('Les auto-études sont momentanément fermées.');
      if (!A.pickProvider(cfg, process.env)) throw new Error("Le tuteur de l'Académie n'est pas encore activé (clé d'API manquante côté serveur).");
      const guardP = spend.check(uid).then(() => null, (e) => e);   // le plafond se verifie pendant la reservation du quota
      const release = await reserve(uid, 'tutor', cfg);
      try {
        const messages = A.normalizeMessages(A.cleanHistory(body.history, 6).concat([{ role: 'user', text: msg }]));
        const reply = await A.callAIStream({
          cfg, isPlus: !!release.plus, system: A.tutorPrompt(p, lesson, p.lang), messages, maxTokens: 650, timeoutMs: 40000,
          guard: async () => { const g = await guardP; if (g) throw g; },
          onUsage: (u) => spend.record(Object.assign({ uid, kind: 'tutor' }, u)), onDelta
        });
        const text = A.cleanMultiline(reply, 4000);
        if (!text) throw new Error("Le tuteur n'a pas pu répondre. Réessaie dans un instant.");
        return { success: true, reply: text };
      } catch (e) { await release(); throw e; }
    }

    // Assistant d'un cours : l'eleve inscrit (ou le formateur) pose une question et recoit la reponse tout de suite.
    if (op === 'course_tutor') {
      if (!L.isItemId(body.courseId)) throw new Error('Cours invalide.');
      const msg = A.cleanMultiline(body.message, 1000);
      if (msg.length < 3) throw new Error('Écris ta question.');
      const [cs, cfg, enr] = await Promise.all([
        db.collection('courses').doc(body.courseId).get(),
        getConfig(),
        db.collection('course_enrollments').doc(`${body.courseId}_${uid}`).get()
      ]);
      if (!cs.exists) throw new Error("Ce cours n'existe plus.");
      const course = cs.data() || {};
      const isOwner = course.ownerUid === uid || uid === ADMIN_UID;
      if (!isOwner && !enr.exists) throw new Error("Inscris-toi au cours pour poser une question à l'assistant.");
      if (!cfg.enabled) throw new Error("L'assistant est momentanément fermé.");
      if (!A.pickProvider(cfg, process.env)) throw new Error("L'assistant n'est pas encore activé sur l'application (clé d'API manquante côté serveur).");
      const guardP = spend.check(uid).then(() => null, (e) => e);
      const release = await reserveCourseTutor(uid, cfg);
      try {
        const lang = A.LANGS[body.lang] ? body.lang : 'fr';
        const chapterId = typeof body.chapterId === 'string' && L.isChapterId(body.chapterId) ? body.chapterId : '';
        const messages = A.normalizeMessages(A.cleanHistory(body.history, 6).concat([{ role: 'user', text: msg }]));
        const reply = await A.callAIStream({
          cfg, isPlus: false, system: A.courseTutorPrompt(course, chapterId, lang), messages, maxTokens: 600, timeoutMs: 40000,
          guard: async () => { const g = await guardP; if (g) throw g; },
          onUsage: (u) => spend.record(Object.assign({ uid, kind: 'tutor' }, u)), onDelta
        });
        const text = A.cleanMultiline(reply, 4000);
        if (!text) throw new Error("L'assistant n'a pas pu répondre. Réessaie dans un instant.");
        return { success: true, reply: text };
      } catch (e) { await release(); throw e; }
    }

    if (op === 'subscribe') {
      const cfg = await getConfig();
      const plan = Object.prototype.hasOwnProperty.call(A.PLUS_PLANS, body.plan) ? body.plan : 'month';
      const price = cfg[A.PLAN_PRICE_KEY[plan]], days = A.PLUS_PLANS[plan];
      if (!(price > 0)) throw new Error("Cette formule Académie Plus n'est pas disponible pour le moment.");
      // Prolongation : la nouvelle durée s'AJOUTE à ce qui reste (jamais d'écrasement d'un abonnement encore valide).
      // Le calcul se fait DANS la transaction (sur la fiche relue à ce moment), donc deux paiements rapprochés s'additionnent aussi.
      let previous = 0;
      const out = await charge(uid, price, `Académie Plus — ${days} jours`, `Académie Plus vendu — ${days} jours`, (u) => {
        previous = Number(u.plusUntilMs) || 0;
        return { plusUntilMs: Math.max(Date.now(), previous) + days * 86400000 };
      });
      return { success: true, untilMs: out.patch.plusUntilMs, addedDays: days, extended: previous > Date.now(), previousUntilMs: previous > Date.now() ? previous : 0, newBalance: out.newBalance };
    }

    // Notes personnelles de l'eleve sur une lecon (aucune IA, aucun quota)
    if (op === 'note') {
      const p = await loadPath(uid, body.pathId);
      if (!isLessonId(body.lessonId)) throw new Error('Leçon invalide.');
      const text = A.cleanMultiline(body.text, 2000);
      await db.collection('academy_paths').doc(p.id).set({ notes: { [body.lessonId]: text }, updatedAt: now() }, { merge: true });
      return { success: true };
    }

    // Revision : toutes les flashcards des lecons deja ouvertes du parcours (aucune IA, aucun quota)
    if (op === 'review') {
      const p = await loadPath(uid, body.pathId);
      const snap = await db.collection('academy_study_lessons').where('pathId', '==', p.id).limit(80).get();
      const cards = [];
      snap.docs.forEach((d) => {
        const l = d.data().lesson || {};
        (l.flashcards || []).forEach((c) => cards.push({ front: c.front, back: c.back, lesson: l.title || '' }));
      });
      return { success: true, cards: cards.slice(0, 200) };
    }

    // Révisions espacées après la formation : cartes des leçons terminées (flashcards + questions du quiz), boîtes de Leitner.
    if (op === 'review_stats') {
      const sv = await revRef(uid).get();
      return Object.assign({ success: true }, R.quickStats(sv.exists ? sv.data() : {}, Date.now()));
    }
    if (op === 'review_deck') {
      const nowMs = Date.now();
      let paths;
      if (body.pathId) paths = [await loadPath(uid, body.pathId)];
      else {
        const ps = await db.collection('academy_paths').where('ownerUid', '==', uid).limit(A.MAX_PATHS_HARD + 5).get();
        paths = ps.docs.map((d) => Object.assign({ id: d.id }, d.data()));
      }
      const refs = [], meta = [];
      paths.forEach((p) => {
        (Array.isArray(p.completed) ? p.completed : []).slice(0, 80).forEach((lid) => {
          if (!isLessonId(lid) || refs.length >= 150) return;
          refs.push(db.collection('academy_study_lessons').doc(`${p.id}_${lid}`)); meta.push({ p, lid });
        });
      });
      const [docs, sv] = await Promise.all([Promise.all(refs.map((r) => r.get().catch(() => null))), revRef(uid).get()]);
      const states = sv.exists ? (sv.data().cards || {}) : {};
      let cards = [];
      docs.forEach((d, i) => { if (d && d.exists) cards = cards.concat(R.lessonCards(meta[i].p.id, meta[i].lid, d.data().lesson || {}, meta[i].p.title)); });
      cards = cards.slice(0, 1500);
      const stats = R.deckStats(cards, states, nowMs);
      const picked = body.statsOnly ? [] : R.pickDue(cards, states, nowMs, Number(body.limit) || R.REVIEW.session, body.force === true);
      return { success: true, stats, cards: picked.map((c) => ({ k: c.k, kind: c.kind, front: c.front, back: c.back, lesson: c.lesson, path: c.path })), lessons: new Set(meta.map((m) => m.p.id + m.lid)).size };
    }
    if (op === 'review_grade') {
      const res = R.cleanResults(body.results);
      if (!res.length) throw new Error('Rien à enregistrer.');
      const nowMs = Date.now(), today = A.dayKey(nowMs);
      let xpGained = 0, streak = null;
      await db.runTransaction(async (t) => {
        const rs = await t.get(revRef(uid)), d = rs.exists ? rs.data() : {};
        const upd = {};
        res.forEach((r) => { upd[r.k] = R.nextState((d.cards || {})[r.k], r.ok, nowMs); });
        const credit = res.length >= R.REVIEW.minForDayCredit && d.xpDay !== today;
        const patch = { cards: upd, lastAt: nowMs, sessions: (Number(d.sessions) || 0) + 1, reviewed: (Number(d.reviewed) || 0) + res.length, updatedAt: now() };
        if (credit) {
          const us = await t.get(userRef(uid)), u = us.exists ? us.data() : {};
          streak = A.nextStreak(u.streak, u.lastDay, today); xpGained = R.REVIEW.xpDay;
          patch.xpDay = today;
          t.set(userRef(uid), { streak, lastDay: today, xp: (u.xp || 0) + xpGained, updatedAt: now() }, { merge: true });
        }
        t.set(revRef(uid), patch, { merge: true });
      });
      return { success: true, graded: res.length, right: res.filter((r) => r.ok).length, xpGained, streak };
    }

    // Cours complet : prix et activation réglés dans l'admin (app_config/academy_ai).
    if (op === 'pack_buy') {
      const cfg = await getConfig();
      const p = await loadPath(uid, body.pathId);
      const u = await loadUser(uid);
      if (!packOwned(u, p.id) && cfg.coursePackEnabled === false) throw new Error("Le téléchargement du cours complet n'est pas disponible pour le moment.");
      const price = packOwned(u, p.id) ? 0 : packPriceFor(cfg, u, uid);
      const out = await packCharge(uid, p.id, price, cleanTitle(p.title));
      return { success: true, owned: true, already: !!out.already, paid: out.paid || 0, newBalance: out.newBalance };
    }

    // Certificat de fin de parcours : seulement quand TOUTES les leçons sont terminées. Un seul certificat par parcours (code unique, vérifiable).
    if (op === 'cert') {
      const p = await loadPath(uid, body.pathId);
      const cfg = await getConfig();
      const fl = [];
      (p.modules || []).forEach((m) => (m.lessons || []).forEach((l) => fl.push(l.id)));
      const doneSet = new Set(p.completed || []);
      const missing = fl.filter((id) => !doneSet.has(id)).length;
      const certRef = db.collection('academy_certificates').doc('p_' + p.id);
      const ex = await certRef.get();
      const view = (d) => ({ success: true, code: d.code, studentName: d.studentName, courseTitle: d.courseTitle, issuedAt: d.issuedAt, quizAvg: d.quizAvg == null ? null : d.quizAvg, examScore: d.examScore == null ? null : d.examScore, lessons: d.lessons || fl.length, level: d.level || p.level, domainLabel: d.domainLabel || '', hours: d.hours || 0, price: d.pricePaid || 0, number: d.number == null ? null : d.number });
      if (ex.exists) {
        if (ex.data().status === 'revoked') throw new Error('Ce certificat a été annulé par l’administration. Écris au support si tu penses qu’il y a une erreur.');
        return Object.assign(view(ex.data()), { already: true });
      }
      if (!fl.length || missing > 0) throw new Error(`Termine les ${missing || fl.length} leçon(s) restante(s) pour obtenir ton certificat.`);
      if (!(p.exam && p.exam.passed)) throw new Error(`Pour mériter ton certificat, réussis l'examen final (au moins ${X.EXAM.passMark} %). Il porte uniquement sur les leçons que tu as étudiées.`);
      const scores = fl.map((id) => (p.scores && Number.isFinite(Number(p.scores[id])) ? Number(p.scores[id]) : null)).filter((x) => x != null);
      const quizAvg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
      // Validation manuelle (réglée dans l'admin, désactivée par défaut) : la demande attend l'examen de l'administrateur, qui la valide ou la refuse.
      if (certAdmin && uid !== ADMIN_UID) {
        const g = await certAdmin.studentGate(uid, p);
        if (g.pending) return { success: true, pending: true, requestedAt: g.requestedAt || '' };
      }
      const price = uid === ADMIN_UID ? 0 : Math.max(0, r2(Number(cfg.pathCertPrice) || 0));
      const meRef = db.collection('users').doc(uid), adminRef = db.collection('users').doc(ADMIN_UID);
      const cat = (A.CATALOG.findCategory(p.domain) || { label: { fr: '' } }).label;
      const doc = await db.runTransaction(async (t) => {
        const [cs, meSnap, adSnap, numSnap] = await Promise.all([t.get(certRef), t.get(meRef), price > 0 ? t.get(adminRef) : Promise.resolve(null), certAdmin ? certAdmin.numbering.read(t) : Promise.resolve(null)]);
        if (cs.exists) return cs.data();
        if (!meSnap.exists) throw new Error('Compte introuvable.');
        if (price > 0) {
          const bal = meSnap.data().balance || 0;
          if (bal < price) throw new Error('Solde insuffisant. Recharge ton portefeuille pour obtenir le certificat.');
          const nb = r2(bal - price);
          t.update(meRef, { balance: nb });
          t.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid, type: 'course_enrollment', amount: -price, balanceAfter: nb, description: `Certificat — ${cleanTitle(p.title)}`, relatedId: p.id }));
          if (adSnap && adSnap.exists) {
            const ab = r2((adSnap.data().balance || 0) + price);
            t.update(adminRef, { balance: ab });
            t.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid: ADMIN_UID, type: 'course_income', amount: price, balanceAfter: ab, description: `Certificat délivré — ${cleanTitle(p.title)}`, relatedId: p.id }));
          }
        }
        const code = L.makeCertCode(crypto.randomBytes);
        const d = {
          code, kind: 'path', courseId: p.id, courseTitle: cleanTitle(p.title), studentUid: uid, studentName: String(meSnap.data().name || meSnap.data().username || 'Étudiant').slice(0, 80),
          ownerUid: null, ownerName: 'Académie Coeurnoh Universe', issuedAt: now(), quizAvg, examScore: Number(p.exam.score) || null, examAt: p.exam.at || '', pricePaid: price, lessons: fl.length, level: p.level || '', domainLabel: String(cat.fr || '').slice(0, 60), hours: Math.round((Number(p.hoursPerWeek) || 0)), lang: p.lang || 'fr',
          skills: (p.modules || []).map((m) => cleanTitle(m && m.title).slice(0, 60)).filter(Boolean).slice(0, 4)
        };
        if (certAdmin) d.number = certAdmin.numbering.take(t, numSnap);
        t.set(certRef, d);
        t.set(db.collection('academy_cert_codes').doc(code), { certId: certRef.id, createdAt: now() });
        return d;
      });
      return Object.assign(view(doc), { already: false });
    }

    if (op === 'unlock') {
      const cfg = await getConfig();
      const id = body.domain;
      if (!A.DOMAIN_IDS.includes(id)) throw new Error('Catégorie inconnue.');
      const acc = cfg.domainAccess[id];
      if (acc.enabled === false || acc.mode !== 'paid' || !(acc.price > 0)) throw new Error("Cette catégorie n'est pas à débloquer.");
      const label = (A.CATALOG.findCategory(id) || { label: { fr: id } }).label.fr;
      const out = await charge(uid, acc.price, `Académie — ${label} (${acc.days} jours)`, `Catégorie débloquée — ${label}`, (u) => {
        const cur = Number(u.unlocks && u.unlocks[id]) || 0;
        return { unlocks: Object.assign({}, u.unlocks || {}, { [id]: Math.max(Date.now(), cur) + acc.days * 86400000 }) };
      });
      return { success: true, untilMs: out.patch.unlocks[id], newBalance: out.newBalance };
    }

    throw new Error('Opération inconnue.');
  }

  return { study, getConfig, spend };
}

module.exports = { createAcademyStudy, isLessonId };
