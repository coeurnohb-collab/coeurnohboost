/* =========================================================
   GESTION DES UTILISATEURS (admin) — recherche, fiche complète, suspension, ajustement de solde, journal.
   Tout est réservé à l'administrateur (contrôle fait par payments-core avant d'arriver ici).
   Actions SENSIBLES — chacune exige une raison écrite (3 lettres minimum) + une confirmation explicite, et laisse une
   ligne dans le journal « admin_audit » (qui, quand, quoi, avant → après) :
     - suspendre / rétablir un compte : le compte Firebase est désactivé ET ses sessions sont révoquées. Le serveur
       vérifie les jetons avec « checkRevoked » (security.js) : la personne ne peut plus rien faire côté serveur
       (commandes, paiements, retraits…) immédiatement, et ne peut plus se reconnecter ;
     - créditer / débiter un solde : une seule transaction Firestore (solde + ligne du relevé « admin_adjustment »),
       plafonné à 500 $ par opération, le solde ne passe jamais sous zéro, la personne est prévenue.
   Rien n'est jamais supprimé ici (ni compte, ni historique).
   ========================================================= */
'use strict';

const MAX_ADJUST = 500;
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const UID_RE = /^[A-Za-z0-9_-]{6,128}$/;

function createUserAdmin({ db, admin, ADMIN_UID, buildWalletTxEntry, push, typeLabels, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();
  const nowIso = () => new Date(clock()).toISOString();
  const auth = () => admin.auth();
  const say = async (uid, title, body) => { if (!push || !uid) return; try { await push(uid, title, body); } catch (e) { /* secondaire */ } };

  function brief(uid, d) {
    d = d || {};
    return {
      uid, name: clip(d.name || d.displayName || d.username, 80), username: clip(d.username, 40), email: clip(d.email, 120), phone: clip(d.phone, 40),
      country: clip(d.country || d.countryCode || (d.location && d.location.country), 60), balance: r2(d.balance), verified: !!d.verified,
      suspended: !!d.suspended, createdAt: clip(d.createdAt, 40), lastSeenAt: clip(d.lastSeenAt, 40)
    };
  }
  async function userDoc(uid) { const s = await db.collection('users').doc(uid).get(); return s.exists ? (s.data() || {}) : null; }
  function needUid(uid) { uid = clip(uid, 140); if (!UID_RE.test(uid)) throw new Error('Compte invalide.'); return uid; }
  function needReason(body) { const r = clip(body.reason, 300); if (r.length < 3) throw new Error('Écris en quelques mots la raison (3 lettres minimum) : elle est gardée dans le journal.'); return r; }
  function needConfirm(body, what) { if (body.confirm !== true) throw new Error('Confirmation manquante : ' + what); }
  async function audit(action, target, detail) {
    try { await db.collection('admin_audit').add({ at: nowIso(), adminUid: ADMIN_UID, action, kind: 'user_admin', target, detail: clip(typeof detail === 'string' ? detail : JSON.stringify(detail), 600) }); } catch (e) { /* le journal ne doit jamais bloquer */ }
  }

  async function search(body) {
    const q = clip(body && body.q, 80);
    if (q.length < 2) throw new Error('Écris au moins 2 caractères (nom, e-mail, téléphone ou identifiant).');
    const found = new Map();
    const add = (id, d) => { if (id && !found.has(id)) found.set(id, brief(id, d)); };
    const tasks = [];
    if (q.indexOf('@') > 0) {
      const mail = q.toLowerCase();
      tasks.push((async () => { try { const u = await auth().getUserByEmail(mail); const d = await userDoc(u.uid); add(u.uid, Object.assign({ email: u.email }, d || {})); } catch (e) { /* introuvable côté connexion */ } })());
      tasks.push((async () => { const s = await db.collection('users').where('email', '==', mail).limit(5).get(); s.docs.forEach((x) => add(x.id, x.data())); })().catch(() => {}));
    } else {
      if (UID_RE.test(q) && q.length >= 20) tasks.push((async () => { const d = await userDoc(q); if (d) add(q, d); })().catch(() => {}));
      const cap = q.charAt(0).toUpperCase() + q.slice(1);
      [q, cap].filter((v, i, a) => a.indexOf(v) === i).forEach((p) => {
        tasks.push((async () => { const s = await db.collection('users').where('name', '>=', p).where('name', '<=', p + '\uf8ff').limit(15).get(); s.docs.forEach((x) => add(x.id, x.data())); })().catch(() => {}));
      });
      tasks.push((async () => { const s = await db.collection('users').where('username', '>=', q.toLowerCase()).where('username', '<=', q.toLowerCase() + '\uf8ff').limit(10).get(); s.docs.forEach((x) => add(x.id, x.data())); })().catch(() => {}));
      if (/^[+0-9][0-9 +()-]{5,}$/.test(q)) tasks.push((async () => { const s = await db.collection('users').where('phone', '==', q).limit(5).get(); s.docs.forEach((x) => add(x.id, x.data())); })().catch(() => {}));
    }
    await Promise.all(tasks);
    return { success: true, q, items: Array.from(found.values()).slice(0, 20) };
  }

  async function detail(body) {
    const uid = needUid(body && body.uid);
    const d = await userDoc(uid);
    let rec = null; try { rec = await auth().getUser(uid); } catch (e) { rec = null; }
    if (!d && !rec) throw new Error('Compte introuvable.');
    const [txSnap, ordSnap, certSnap, logSnap] = await Promise.all([
      db.collection('wallet_transactions').where('uid', '==', uid).limit(300).get().catch(() => ({ docs: [] })),
      db.collection('orders').where('uid', '==', uid).limit(200).get().catch(() => ({ docs: [] })),
      db.collection('academy_certificates').where('studentUid', '==', uid).limit(100).get().catch(() => ({ docs: [] })),
      db.collection('admin_audit').where('target', '==', uid).limit(100).get().catch(() => ({ docs: [] }))
    ]);
    const labels = typeof typeLabels === 'function' ? typeLabels() : typeLabels;
    const byAt = (k) => (a, b) => String(b[k] || '').localeCompare(String(a[k] || ''));
    const txs = txSnap.docs.map((x) => x.data() || {}).sort(byAt('createdAt'));
    const ords = ordSnap.docs.map((x) => x.data() || {}).sort(byAt('createdAt'));
    const log = logSnap.docs.map((x) => x.data() || {}).filter((x) => x.kind === 'user_admin').sort(byAt('at'));
    const spent = r2(ords.reduce((t, o) => t + (o.status === 'refunded' ? 0 : Number(o.price) || 0), 0));
    return {
      success: true,
      profile: Object.assign(brief(uid, d || { email: rec && rec.email }), { suspendedAt: clip(d && d.suspendedAt, 40), suspendedReason: clip(d && d.suspendedReason, 300) }),
      account: rec ? { disabled: !!rec.disabled, lastSignIn: clip(rec.metadata && rec.metadata.lastSignInTime, 40), createdAt: clip(rec.metadata && rec.metadata.creationTime, 40), providers: (rec.providerData || []).map((p) => clip(p.providerId, 30)).slice(0, 6), emailVerified: !!rec.emailVerified } : null,
      wallet: txs.slice(0, 25).map((x) => ({ at: x.createdAt, type: x.type, label: (labels && labels[x.type]) || x.type, amount: r2(x.amount), balanceAfter: r2(x.balanceAfter), description: clip(x.description, 120) })),
      walletCount: txs.length, walletPartial: txs.length >= 300,
      orders: { count: ords.length, partial: ords.length >= 200, spent, last: ords.slice(0, 8).map((o) => ({ at: o.createdAt, platform: clip(o.platform, 40), service: clip(o.service, 80), quantity: o.quantity || null, price: r2(o.price), status: clip(o.status, 20) })) },
      certificates: certSnap.docs.length,
      log: log.slice(0, 40).map((x) => ({ at: x.at, action: x.action, detail: clip(x.detail, 300) }))
    };
  }

  async function setSuspended(body, on) {
    const uid = needUid(body.uid), reason = needReason(body);
    needConfirm(body, on ? 'suspendre un compte coupe immédiatement son accès.' : 'rétablir un compte lui rend son accès.');
    if (uid === ADMIN_UID) throw new Error('Le compte administrateur ne peut pas être suspendu.');
    const d = await userDoc(uid);
    let rec = null; try { rec = await auth().getUser(uid); } catch (e) { rec = null; }
    if (!d && !rec) throw new Error('Compte introuvable.');
    if (!rec) throw new Error('Ce compte n’a pas de connexion enregistrée : rien à suspendre.');
    if (on && d && d.suspended && rec.disabled) throw new Error('Ce compte est déjà suspendu.');
    if (!on && !(d && d.suspended) && !rec.disabled) throw new Error('Ce compte n’est pas suspendu.');
    // 1) On agit sur la connexion d'abord : si cela échoue, rien d'autre n'est écrit.
    await auth().updateUser(uid, { disabled: on });
    if (on) { try { await auth().revokeRefreshTokens(uid); } catch (e) { /* le compte est déjà désactivé : les jetons ne se renouvellent plus */ } }
    // 2) Le repère affiché dans l'application et la liste admin.
    let flag = true;
    try {
      const patch = on ? { suspended: true, suspendedAt: nowIso(), suspendedReason: reason, suspendedBy: ADMIN_UID } : { suspended: false, suspendedReason: '', restoredAt: nowIso() };
      await db.collection('users').doc(uid).set(patch, { merge: true });
    } catch (e) { flag = false; }
    await audit(on ? 'user_suspend' : 'user_unsuspend', uid, { reason, flag });
    if (!on) await say(uid, 'Compte rétabli', 'Ton compte est de nouveau accessible.');
    return { success: true, uid, suspended: on, flagSaved: flag };
  }

  async function adjust(body) {
    const uid = needUid(body.uid), reason = needReason(body);
    needConfirm(body, 'un ajustement de solde modifie de l’argent réel dans le portefeuille.');
    if (uid === ADMIN_UID) throw new Error('Le solde du compte administrateur ne s’ajuste pas ici.');
    const amount = r2(body.amount);
    if (!Number.isFinite(amount) || amount === 0) throw new Error('Montant invalide.');
    if (Math.abs(amount) > MAX_ADJUST) throw new Error('Maximum ' + MAX_ADJUST + ' $ par opération.');
    const userRef = db.collection('users').doc(uid);
    const out = await db.runTransaction(async (t) => {
      const s = await t.get(userRef);
      if (!s.exists) throw new Error('Compte introuvable.');
      const bal = r2((s.data() || {}).balance), nb = r2(bal + amount);
      if (nb < 0) throw new Error('Le solde ne peut pas devenir négatif (solde actuel : ' + bal.toFixed(2) + ' $).');
      t.update(userRef, { balance: nb });
      t.set(db.collection('wallet_transactions').doc(), buildWalletTxEntry({ uid, type: 'admin_adjustment', amount, balanceAfter: nb, description: (amount > 0 ? 'Crédit' : 'Débit') + ' administrateur — ' + reason, relatedId: null }));
      return { before: bal, after: nb };
    });
    await audit('user_balance_adjust', uid, { amount, before: out.before, after: out.after, reason });
    await say(uid, amount > 0 ? 'Ton solde a été crédité' : 'Ton solde a été ajusté', (amount > 0 ? '+' : '−') + Math.abs(amount).toFixed(2) + ' $ — ' + reason);
    return { success: true, uid, amount, before: out.before, after: out.after };
  }

  async function log(body) {
    const uid = body && body.uid ? needUid(body.uid) : '';
    let q = db.collection('admin_audit').where('kind', '==', 'user_admin');
    if (uid) q = q.where('target', '==', uid);
    const snap = await q.limit(300).get();
    const items = snap.docs.map((x) => x.data() || {}).sort((a, b) => String(b.at || '').localeCompare(String(a.at || ''))).slice(0, 60).map((x) => ({ at: x.at, action: x.action, target: x.target, detail: clip(x.detail, 300) }));
    return { success: true, items };
  }

  async function op(uid, body) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    switch (body.op) {
      case 'ua_search': return search(body);
      case 'ua_detail': return detail(body);
      case 'ua_suspend': return setSuspended(body, true);
      case 'ua_unsuspend': return setSuspended(body, false);
      case 'ua_adjust': return adjust(body);
      case 'ua_log': return log(body);
      default: throw new Error('Opération inconnue.');
    }
  }
  return { op, search, detail, adjust, setSuspended, log, MAX_ADJUST };
}

module.exports = { createUserAdmin, MAX_ADJUST };
