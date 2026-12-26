// api/_lib/academy-cert-admin.js
// Académie : espace administrateur des certificats (liste, aperçu complet, validation, refus, correction, annulation).
// Branché dans api/_lib/payments-core.js (action « cert_admin ») : aucune nouvelle fonction serverless (limite de 12).
// Collections (écrites par le serveur seulement : aucune règle Firestore à ouvrir) :
//   academy_certificates/{p_<parcours> | <cours>_<élève>}   le certificat (champs ajoutés ici : number, status, edits, original, validatedBy…)
//   academy_cert_requests/p_<parcours>                       demande d'un élève quand la validation manuelle est active
//   academy_cert_codes/{code}                                code de vérification -> certificat
//   app_config/academy_cert                                  { manual: true|false } — validation manuelle (désactivée par défaut)
//   app_config/academy_cert_counter                          { n } — compteur du numéro de certificat (unique, croissant)
// Règle de base : sans validation manuelle, rien ne change pour l'élève (le certificat est délivré tout de suite, comme avant).
const crypto = require('crypto');
const L = require('./academy-learning');

const ID_RE = /^[A-Za-z0-9_-]{3,160}$/;
const MAX_NAME = 80;
const MAX_TITLE = 120;
const MAX_REASON = 200;
const LIST_MAX = 150;

function createCertAdmin({ db, admin, ADMIN_UID, buildWalletTxEntry, push }) {
  const FV = () => admin.firestore.FieldValue;
  const now = () => new Date().toISOString();
  const r2 = (x) => Math.round(x * 100) / 100;
  const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const cfgRef = () => db.collection('app_config').doc('academy_cert');
  const counterRef = () => db.collection('app_config').doc('academy_cert_counter');
  const reqRef = (pathId) => db.collection('academy_cert_requests').doc('p_' + pathId);
  const certRefOf = (pathId) => db.collection('academy_certificates').doc('p_' + pathId);
  const say = async (uid, title, body) => { if (!push || !uid) return; try { await push(uid, title, body); } catch (e) { /* secondaire */ } };

  /* ---------------------------------------------------------------- réglages */
  async function manualOn() {
    try { const s = await cfgRef().get(); return !!(s.exists && s.data().manual === true); } catch (e) { return false; }
  }
  async function certPrice() {
    try { const s = await db.collection('app_config').doc('academy_ai').get(); const n = Number(s.exists ? s.data().pathCertPrice : 0); return Number.isFinite(n) ? Math.max(0, Math.min(500, r2(n))) : 0; } catch (e) { return 0; }
  }

  // Numéro de certificat : lu et incrémenté DANS la transaction de l'appelant (lecture avant toute écriture).
  const numbering = {
    ref: counterRef,
    read: (t) => t.get(counterRef()),
    take: (t, snap) => { const n = (snap && snap.exists ? Number(snap.data().n) || 0 : 0) + 1; t.set(counterRef(), { n, updatedAt: now() }); return n; }
  };

  /* ---------------------------------------------------------------- faits d'un parcours */
  const lessonIds = (p) => { const fl = []; (p.modules || []).forEach((m) => (m.lessons || []).forEach((l) => fl.push(l.id))); return fl; };
  function facts(p) {
    const fl = lessonIds(p), done = new Set(p.completed || []);
    const missing = fl.filter((id) => !done.has(id)).length;
    const scores = fl.map((id) => (p.scores && Number.isFinite(Number(p.scores[id])) ? Number(p.scores[id]) : null)).filter((x) => x != null);
    const quizAvg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    const examOk = !!(p.exam && p.exam.passed);
    const reasons = [];
    if (!fl.length) reasons.push('Le parcours ne contient aucune leçon.');
    else if (missing > 0) reasons.push(`${missing} leçon(s) pas encore terminée(s).`);
    if (!examOk) reasons.push('L’examen final n’est pas réussi.');
    return { lessons: fl.length, missing, quizAvg, examOk, examScore: examOk ? Number(p.exam.score) || null : null, examAt: p.exam && p.exam.at || '', eligible: !reasons.length, reasons };
  }
  async function loadPathAdmin(pathId) {
    if (!L.isItemId(pathId)) throw new Error('Parcours invalide.');
    const s = await db.collection('academy_paths').doc(pathId).get();
    if (!s.exists) throw new Error('Parcours introuvable.');
    return Object.assign({ id: s.id }, s.data());
  }
  async function studentOf(uid) {
    if (!uid) return { name: 'Étudiant', balance: 0, exists: false };
    const s = await db.collection('users').doc(uid).get();
    const d = s.exists ? s.data() : {};
    return { name: clean(d.name || d.username || 'Étudiant', MAX_NAME), balance: Number(d.balance) || 0, exists: s.exists };
  }
  function domainLabelOf(p) {
    try { const A = require('./academy-ai'); const c = A.CATALOG && A.CATALOG.findCategory && A.CATALOG.findCategory(p.domain); return clean(c && c.label && c.label.fr || '', 60); } catch (e) { return ''; }
  }
  // Même présentation que chez l'élève : niveau écrit en toutes lettres et quatre compétences (titres des modules).
  const levelLabel = (level, domain) => {
    const lg = domain === 'languages';
    return level === 'advanced' ? (lg ? 'Avancé (C1–C2)' : 'Avancé') : level === 'intermediate' ? (lg ? 'Intermédiaire (B1–B2)' : 'Intermédiaire') : (lg ? 'Débutant (A1–A2)' : 'Débutant');
  };
  const skillsOf = (p) => (p.modules || []).map((m) => clean(m && m.title, 60)).filter(Boolean).slice(0, 4);
  const draftOf = (p, f, st) => ({
    code: '', number: null, kind: 'path', courseId: p.id, courseTitle: clean(p.title, MAX_TITLE), studentUid: p.ownerUid, studentName: st.name,
    ownerUid: null, ownerName: 'Académie Coeurnoh Universe', quizAvg: f.quizAvg, examScore: f.examScore, examAt: f.examAt, lessons: f.lessons,
    level: p.level || '', levelLabel: levelLabel(p.level, p.domain), skills: skillsOf(p), domainLabel: domainLabelOf(p), hours: Math.round(Number(p.hoursPerWeek) || 0), lang: p.lang || 'fr'
  });
  const view = (id, d) => ({
    id, code: d.code || '', number: d.number == null ? null : d.number, status: d.status === 'revoked' ? 'revoked' : 'issued', kind: d.kind || 'course',
    studentUid: d.studentUid || '', studentName: d.studentName || '', courseTitle: d.courseTitle || '', ownerName: d.ownerName || '', issuedAt: d.issuedAt || '',
    quizAvg: d.quizAvg == null ? null : d.quizAvg, examScore: d.examScore == null ? null : d.examScore, lessons: d.lessons || 0, level: d.level || '', levelLabel: d.levelLabel || (d.level ? levelLabel(d.level, '') : ''), skills: Array.isArray(d.skills) ? d.skills.slice(0, 4) : [], domainLabel: d.domainLabel || '',
    hours: d.hours || 0, pricePaid: d.pricePaid || 0, revokedReason: d.revokedReason || '', revokedAt: d.revokedAt || '', validatedAt: d.validatedAt || '', edited: Array.isArray(d.edits) ? d.edits.length : 0,
    original: d.original || null
  });
  const reqView = (id, d) => ({
    id, pathId: String(id).replace(/^p_/, ''), status: d.status || 'pending', studentUid: d.studentUid || '', studentName: d.studentName || '', courseTitle: d.courseTitle || '',
    requestedAt: d.requestedAt || '', examScore: d.examScore == null ? null : d.examScore, quizAvg: d.quizAvg == null ? null : d.quizAvg, lessons: d.lessons || 0, reason: d.reason || '', refusedAt: d.refusedAt || ''
  });

  /* ---------------------------------------------------------------- côté élève : validation manuelle */
  // Appelé par l'op « cert » de l'élève APRÈS ses contrôles (leçons + examen). Retourne { pending } quand la validation manuelle est active.
  async function studentGate(uid, p) {
    if (!(await manualOn())) return { manual: false };
    const ref = reqRef(p.id), s = await ref.get(), f = facts(p);
    if (s.exists) {
      const d = s.data();
      if (d.status === 'refused') throw new Error(`Ta demande de certificat n’a pas été acceptée${d.reason ? ' : ' + d.reason : '.'} Tu peux écrire au support si tu penses qu’il y a une erreur.`);
      return { manual: true, pending: true, requestedAt: d.requestedAt || '' };
    }
    const st = await studentOf(uid);
    const doc = { status: 'pending', studentUid: uid, studentName: st.name, pathId: p.id, courseTitle: clean(p.title, MAX_TITLE), requestedAt: now(), examScore: f.examScore, quizAvg: f.quizAvg, lessons: f.lessons };
    await ref.set(doc);
    await say(ADMIN_UID, 'Nouvelle demande de certificat', `${doc.studentName} — ${doc.courseTitle}`);
    return { manual: true, pending: true, requestedAt: doc.requestedAt, created: true };
  }

  /* ---------------------------------------------------------------- côté administrateur */
  async function adminOp(uid, body) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    body = body || {};
    const op = String(body.op || '');

    if (op === 'overview') {
      const [manual, price, pend, refu] = await Promise.all([
        manualOn(), certPrice(),
        db.collection('academy_cert_requests').where('status', '==', 'pending').limit(200).get(),
        db.collection('academy_cert_requests').where('status', '==', 'refused').limit(200).get()
      ]);
      return { success: true, manual, price, pending: pend.docs.length, refused: refu.docs.length };
    }

    if (op === 'config_set') {
      const manual = body.manual === true;
      await cfgRef().set({ manual, updatedAt: now(), updatedBy: uid }, { merge: true });
      await audit(uid, 'cert_manual', JSON.stringify({ manual }));
      return { success: true, manual };
    }

    if (op === 'list') {
      const kind = ['pending', 'finished', 'issued', 'revoked', 'refused'].includes(body.kind) ? body.kind : 'pending';
      const q = clean(body.q, 60).toLowerCase();
      const match = (r) => !q || [r.studentName, r.courseTitle, r.code, r.number == null ? '' : String(r.number)].some((x) => String(x || '').toLowerCase().includes(q));
      if (kind === 'pending' || kind === 'refused') {
        const s = await db.collection('academy_cert_requests').where('status', '==', kind).limit(LIST_MAX).get();
        const rows = s.docs.map((d) => reqView(d.id, d.data())).filter(match).sort((a, b) => String(b.requestedAt).localeCompare(String(a.requestedAt)));
        return { success: true, kind, rows };
      }
      if (kind === 'finished') {
        const s = await db.collection('academy_paths').where('exam.passed', '==', true).limit(100).get();
        const rows = [];
        for (const d of s.docs) {
          const p = Object.assign({ id: d.id }, d.data()), f = facts(p);
          if (!f.eligible) continue;
          const [c, r] = await Promise.all([certRefOf(p.id).get(), reqRef(p.id).get()]);
          if (c.exists || r.exists) continue;
          const st = await studentOf(p.ownerUid);
          const row = { id: 'p_' + p.id, pathId: p.id, status: 'finished', studentUid: p.ownerUid, studentName: st.name, courseTitle: clean(p.title, MAX_TITLE), requestedAt: f.examAt || p.updatedAt || '', examScore: f.examScore, quizAvg: f.quizAvg, lessons: f.lessons };
          if (match(row)) rows.push(row);
        }
        rows.sort((a, b) => String(b.requestedAt).localeCompare(String(a.requestedAt)));
        return { success: true, kind, rows };
      }
      // issued | revoked
      const s = await db.collection('academy_certificates').orderBy('issuedAt', 'desc').limit(300).get();
      const rows = s.docs.map((d) => view(d.id, d.data())).filter((r) => r.status === (kind === 'revoked' ? 'revoked' : 'issued')).filter(match).slice(0, LIST_MAX);
      return { success: true, kind, rows };
    }

    if (op === 'preview') {
      const p = await loadPathAdmin(body.pathId), f = facts(p), st = await studentOf(p.ownerUid);
      const [c, r, price] = await Promise.all([certRefOf(p.id).get(), reqRef(p.id).get(), certPrice()]);
      return { success: true, preview: draftOf(p, f, st), eligible: f.eligible, reasons: f.reasons, price, studentBalance: r2(st.balance), certificate: c.exists ? view(c.id, c.data()) : null, request: r.exists ? reqView(r.id, r.data()) : null };
    }

    if (op === 'get') {
      const id = String(body.certId || '');
      if (!ID_RE.test(id)) throw new Error('Certificat invalide.');
      const c = await db.collection('academy_certificates').doc(id).get();
      if (!c.exists) throw new Error('Certificat introuvable.');
      const out = view(c.id, c.data());
      // Anciens certificats : on retrouve niveau et compétences dans le parcours pour que l'aperçu soit identique à celui de l'élève.
      if (!out.skills.length && c.data().kind === 'path' && c.data().courseId) {
        try { const p = await loadPathAdmin(c.data().courseId); out.skills = skillsOf(p); out.levelLabel = levelLabel(p.level, p.domain); } catch (e) { /* le parcours a pu être supprimé */ }
      }
      return { success: true, certificate: out, history: (c.data().edits || []).slice(-20) };
    }

    if (op === 'issue') {
      const p = await loadPathAdmin(body.pathId), f = facts(p);
      if (!f.eligible) throw new Error('Pas encore possible : ' + f.reasons.join(' '));
      const st = await studentOf(p.ownerUid);
      if (!st.exists) throw new Error('Compte de l’élève introuvable.');
      const name = body.studentName == null ? st.name : clean(body.studentName, MAX_NAME);
      const title = body.courseTitle == null ? clean(p.title, MAX_TITLE) : clean(body.courseTitle, MAX_TITLE);
      if (name.length < 2) throw new Error('Le nom de l’élève doit avoir au moins 2 lettres.');
      if (title.length < 2) throw new Error('Le titre du cours doit avoir au moins 2 lettres.');
      const price = body.charge === false ? 0 : await certPrice();
      const cRef = certRefOf(p.id), rRef = reqRef(p.id), uRef = db.collection('users').doc(p.ownerUid), aRef = db.collection('users').doc(ADMIN_UID);
      const out = await db.runTransaction(async (t) => {
        const [cs, rs, us, as, ns] = await Promise.all([t.get(cRef), t.get(rRef), t.get(uRef), price > 0 && p.ownerUid !== ADMIN_UID ? t.get(aRef) : Promise.resolve(null), numbering.read(t)]);
        if (cs.exists) return { already: true, id: cRef.id, data: cs.data() };
        if (rs.exists && rs.data().status === 'refused' && body.override !== true) throw new Error('Cette demande a été refusée. Rouvre-la d’abord (bouton « Rouvrir »).');
        if (price > 0) {
          const bal = Number(us.data().balance) || 0;
          if (bal < price) throw new Error(`Solde insuffisant : l’élève a ${r2(bal)} $ et le certificat coûte ${price} $. Choisis « Délivrer sans frais » ou attends sa recharge.`);
          const nb = r2(bal - price);
          t.update(uRef, { balance: nb });
          t.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid: p.ownerUid, type: 'course_enrollment', amount: -price, balanceAfter: nb, description: `Certificat — ${title}`, relatedId: p.id }));
          if (as && as.exists) {
            const ab = r2((Number(as.data().balance) || 0) + price);
            t.update(aRef, { balance: ab });
            t.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid: ADMIN_UID, type: 'course_income', amount: price, balanceAfter: ab, description: `Certificat délivré — ${title}`, relatedId: p.id }));
          }
        }
        const code = L.makeCertCode(crypto.randomBytes), number = numbering.take(t, ns);
        const edited = name !== st.name || title !== clean(p.title, MAX_TITLE);
        const d = Object.assign(draftOf(p, f, st), {
          code, number, status: 'issued', studentName: name, courseTitle: title, issuedAt: now(), pricePaid: price, validatedBy: uid, validatedAt: now()
        });
        if (edited) { d.original = { studentName: st.name, courseTitle: clean(p.title, MAX_TITLE) }; d.edits = [{ at: now(), by: uid, from: d.original, to: { studentName: name, courseTitle: title }, why: 'avant délivrance' }]; }
        t.set(cRef, d);
        t.set(db.collection('academy_cert_codes').doc(code), { certId: cRef.id, createdAt: now() });
        t.set(rRef, { status: 'approved', studentUid: p.ownerUid, studentName: name, pathId: p.id, courseTitle: title, approvedAt: now(), code }, { merge: true });
        return { already: false, id: cRef.id, data: d };
      });
      if (!out.already) {
        await audit(uid, 'cert_issue', JSON.stringify({ path: p.id, student: p.ownerUid, code: out.data.code, free: price === 0 }));
        await say(p.ownerUid, 'Ton certificat est prêt', `${out.data.courseTitle} — ouvre l’Académie pour le télécharger.`);
      }
      return { success: true, already: out.already, certificate: view(out.id, out.data) };
    }

    if (op === 'refuse') {
      const p = await loadPathAdmin(body.pathId), reason = clean(body.reason, MAX_REASON);
      if (reason.length < 3) throw new Error('Écris la raison du refus : l’élève la lira.');
      if ((await certRefOf(p.id).get()).exists) throw new Error('Un certificat existe déjà pour ce parcours : annule-le plutôt.');
      const st = await studentOf(p.ownerUid), f = facts(p);
      await reqRef(p.id).set({ status: 'refused', reason, refusedAt: now(), refusedBy: uid, studentUid: p.ownerUid, studentName: st.name, pathId: p.id, courseTitle: clean(p.title, MAX_TITLE), requestedAt: now(), examScore: f.examScore, quizAvg: f.quizAvg, lessons: f.lessons }, { merge: true });
      await audit(uid, 'cert_refuse', JSON.stringify({ path: p.id, student: p.ownerUid, reason }));
      await say(p.ownerUid, 'Demande de certificat', `Ta demande n’a pas été acceptée : ${reason}`);
      return { success: true };
    }

    if (op === 'reopen') {
      const p = await loadPathAdmin(body.pathId), r = await reqRef(p.id).get();
      if (!r.exists) throw new Error('Aucune demande pour ce parcours.');
      await reqRef(p.id).set({ status: 'pending', reason: '', reopenedAt: now() }, { merge: true });
      await audit(uid, 'cert_reopen', JSON.stringify({ path: p.id }));
      return { success: true };
    }

    if (op === 'edit') {
      const id = String(body.certId || '');
      if (!ID_RE.test(id)) throw new Error('Certificat invalide.');
      const ref = db.collection('academy_certificates').doc(id), c = await ref.get();
      if (!c.exists) throw new Error('Certificat introuvable.');
      const d = c.data(), patch = {}, from = {}, to = {};
      if (body.studentName != null) { const v = clean(body.studentName, MAX_NAME); if (v.length < 2) throw new Error('Le nom doit avoir au moins 2 lettres.'); if (v !== d.studentName) { from.studentName = d.studentName; to.studentName = v; patch.studentName = v; } }
      if (body.courseTitle != null) { const v = clean(body.courseTitle, MAX_TITLE); if (v.length < 2) throw new Error('Le titre doit avoir au moins 2 lettres.'); if (v !== d.courseTitle) { from.courseTitle = d.courseTitle; to.courseTitle = v; patch.courseTitle = v; } }
      if (!Object.keys(patch).length) return { success: true, unchanged: true, certificate: view(c.id, d) };
      if (!d.original) patch.original = { studentName: d.studentName, courseTitle: d.courseTitle };
      patch.edits = FV().arrayUnion({ at: now(), by: uid, from, to });
      patch.updatedAt = now();
      await ref.set(patch, { merge: true });
      await audit(uid, 'cert_edit', JSON.stringify({ cert: id, from, to }));
      const n = await ref.get();
      return { success: true, certificate: view(n.id, n.data()) };
    }

    if (op === 'revoke' || op === 'restore') {
      const id = String(body.certId || '');
      if (!ID_RE.test(id)) throw new Error('Certificat invalide.');
      const ref = db.collection('academy_certificates').doc(id), c = await ref.get();
      if (!c.exists) throw new Error('Certificat introuvable.');
      if (op === 'revoke') {
        const reason = clean(body.reason, MAX_REASON);
        if (reason.length < 3) throw new Error('Écris la raison de l’annulation.');
        await ref.set({ status: 'revoked', revokedReason: reason, revokedAt: now(), revokedBy: uid }, { merge: true });
        await audit(uid, 'cert_revoke', JSON.stringify({ cert: id, reason }));
        await say(c.data().studentUid, 'Certificat annulé', `${c.data().courseTitle} — ${reason}`);
      } else {
        await ref.set({ status: 'issued', revokedReason: '', revokedAt: '', restoredAt: now(), restoredBy: uid }, { merge: true });
        await audit(uid, 'cert_restore', JSON.stringify({ cert: id }));
      }
      const n = await ref.get();
      return { success: true, certificate: view(n.id, n.data()) };
    }

    throw new Error('Opération inconnue.');
  }

  async function audit(adminUid, action, detail) {
    try { await db.collection('admin_audit').add({ at: now(), adminUid, action, detail: String(detail || '').slice(0, 800) }); } catch (e) { /* le journal ne doit jamais bloquer */ }
  }

  return { adminOp, studentGate, numbering, manualOn };
}

module.exports = { createCertAdmin };
