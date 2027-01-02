// api/_lib/service-care.js
// SANTÉ ET RÉPARATION AUTOMATIQUE DES SERVICES DU MENU (hors commandes MoreThanPanel, gérées par le pilote auto).
// Lancé chaque jour par le ménage (api/_lib/housekeeping.js), lui-même lancé par la tâche quotidienne déjà existante :
// aucune nouvelle fonction Vercel, aucune nouvelle tâche planifiée. Dans /_lib : ce n'est PAS une fonction serverless.
//
// CE QUE FAIT CHAQUE SERVICE (tout est réel, rien n'est simulé) :
//   pro        : ferme seule les demandes « ouvertes » sans activité depuis 60 jours (jamais une demande mise en avant) et prévient la personne.
//   jobs       : rappelle à l'auteur, une fois, qu'une offre est en ligne depuis 90 jours (il la ferme ou la garde).
//   immo       : idem à 120 jours pour une annonce « disponible ».
//   events     : la veille, rappelle l'événement à chaque détenteur de billet ; répare une date de fin absente ou avant le début.
//   booking    : la veille, rappelle le rendez-vous au client ET au professionnel.
//   invoices   : prévient l'émetteur d'une facture impayée le lendemain de l'échéance, puis 7 jours plus tard.
//   domains    : prévient l'équipe si une demande payée attend depuis plus de 24 h ; rappelle au propriétaire la fin de son domaine (30 j, 7 j).
//   contests, academy, shop, wallet, support : signale à l'équipe ce qui attend trop longtemps (jamais de décision à sa place).
//
// RÈGLES DE SÉCURITÉ : ne modifie JAMAIS un solde, ne crédite rien, ne rembourse rien, ne SUPPRIME rien, ne touche à aucune commande.
// Les seules écritures : notifications, repères « déjà rappelé » (champs care*), une date de fin corrigée, et l'état « annulée » d'une
// vieille demande de professionnel (avec le repère autoClosed, pour la retrouver). Un repère est posé AVANT chaque notification :
// au pire un rappel manque, jamais de doublon. Chaque vérification est isolée : si l'une échoue, les autres continuent.
// Limites : 200 lectures par requête, 120 écritures par passage. Interrupteur : app_config/service_care { enabled, repairs }.

'use strict';

const HOUR = 3600000;
const DAY = 86400000;
const CFG_DOC = 'service_care';
const STATE_DOC = 'service_care_state';
const DIGEST_EVERY_MS = 20 * HOUR;
const DIGEST_REPEAT_MS = 72 * HOUR;
const READ_LIMIT = 200;
const MAX_WRITES = 120;
const MAX_RUN_MS = 22000;
const DEFAULTS = { enabled: true, repairs: true, staleRequestDays: 60, jobDays: 90, immoDays: 120 };

const MODES = { auto: 'Automatique', semi: 'Semi-automatique (ta validation)', local: 'Dans le téléphone', manual: 'Manuel' };

/* Fiche de chaque service : ce qui est automatique, ce qui ne l'est pas. Affichée telle quelle dans l'administration. */
const SERVICES = [
  { id: 'pro', label: 'Trouver un professionnel', mode: 'auto', does: 'Ferme seule les demandes ouvertes sans activité depuis 60 jours (jamais les demandes mises en avant) et prévient la personne.' },
  { id: 'site', label: 'Crée ton site', mode: 'auto', does: 'Rappel avant la fin du Premium ; le site n’est servi en Premium que tant que la date n’est pas dépassée.' },
  { id: 'business', label: 'Entreprises', mode: 'auto', does: 'Rappel avant la fin du Business Pro ; la fonction Pro s’arrête d’elle-même à la date de fin.' },
  { id: 'invoices', label: 'Factures', mode: 'auto', does: 'Prévient l’émetteur d’une facture impayée le lendemain de l’échéance, puis 7 jours plus tard.' },
  { id: 'domains', label: 'Achat de domaine', mode: 'semi', does: 'Prévient l’équipe si une demande payée attend plus de 24 h ; rappelle la fin du domaine au propriétaire (30 j et 7 j). L’achat chez le registraire reste fait par l’équipe.' },
  { id: 'jobs', label: 'Emploi', mode: 'auto', does: 'Rappelle à l’auteur qu’une offre est en ligne depuis 90 jours, pour qu’il la ferme ou la garde.' },
  { id: 'academy', label: 'Académie', mode: 'semi', does: 'Signale les demandes de certificat qui attendent plus de 48 h. La validation reste la tienne.' },
  { id: 'immo', label: 'Immobilier', mode: 'auto', does: 'Rappelle à l’auteur qu’une annonce « disponible » est en ligne depuis 120 jours.' },
  { id: 'travel', label: 'Voyages', mode: 'manual', does: 'Aucun état pouvant rester bloqué côté serveur : une fiche est visible ou masquée par son auteur.' },
  { id: 'booking', label: 'Réservation', mode: 'auto', does: 'La veille, rappelle le rendez-vous au client et au professionnel. Un créneau a un identifiant unique : impossible de réserver deux fois le même.' },
  { id: 'nearby', label: 'Près de chez vous', mode: 'local', does: 'Calculé dans le téléphone à partir de la position ; rien ne reste en attente côté serveur.' },
  { id: 'events', label: 'Événements', mode: 'auto', does: 'La veille, rappelle l’événement à chaque détenteur de billet ; répare une date de fin absente ou avant le début. Les événements terminés disparaissent de la liste d’eux-mêmes.' },
  { id: 'contests', label: 'Concours', mode: 'semi', does: 'Signale les concours en attente d’approbation depuis plus de 48 h. Choisir le gagnant reste une décision humaine.' },
  { id: 'alerts', label: 'Alertes', mode: 'auto', does: 'Comparées aux nouveaux produits côté serveur à chaque publication, avec notification et alerte sur le téléphone.' },
  { id: 'wallet', label: 'Portefeuille', mode: 'semi', does: 'Signale les retraits et recharges « à vérifier » qui attendent plus de 24 h. Jamais de crédit ni de débit automatique ici.' },
  { id: 'shop', label: 'Boutique', mode: 'semi', does: 'Signale les signalements de contenu qui attendent plus de 48 h.' },
  { id: 'support', label: 'Assistance', mode: 'semi', does: 'Signale les demandes d’assistance sans réponse depuis plus de 48 h.' },
  { id: 'tools', label: 'Outils gratuits', mode: 'local', does: 'QR, liens WhatsApp, texte stylé, convertisseur, affiches, mockups, hashtags, localisation : tout se passe dans le téléphone, rien ne peut rester bloqué côté serveur.' }
];

const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const iso = (ms) => new Date(ms).toISOString();
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const ms = (v) => { const t = Date.parse(v || ''); return Number.isNaN(t) ? 0 : t; };
const frDate = (v) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }); };
const plural = (n, one, many) => n + ' ' + (n > 1 ? many : one);

function createServiceCare({ db, ADMIN_UID, push, now }) {
  const clock = typeof now === 'function' ? now : () => Date.now();

  async function settings() {
    let d = {};
    try { const s = await db.collection('app_config').doc(CFG_DOC).get(); d = (s.exists && s.data()) || {}; } catch (e) { /* valeurs par défaut */ }
    const num = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : dflt; };
    return {
      enabled: d.enabled !== false, repairs: d.repairs !== false,
      staleRequestDays: num(d.staleRequestDays, 30, 365, DEFAULTS.staleRequestDays),
      jobDays: num(d.jobDays, 30, 365, DEFAULTS.jobDays), immoDays: num(d.immoDays, 30, 365, DEFAULTS.immoDays)
    };
  }

  async function saveSettings(patch) {
    const cur = await settings();
    const next = Object.assign({}, cur);
    if (patch && typeof patch.enabled === 'boolean') next.enabled = patch.enabled;
    if (patch && typeof patch.repairs === 'boolean') next.repairs = patch.repairs;
    ['staleRequestDays', 'jobDays', 'immoDays'].forEach((k) => { if (patch && patch[k] != null && Number.isFinite(Number(patch[k]))) next[k] = Math.min(365, Math.max(30, Math.round(Number(patch[k])))); });
    await db.collection('app_config').doc(CFG_DOC).set(Object.assign({}, next, { updatedAt: iso(clock()) }));
    return next;
  }

  /* ---------- une vérification = une fonction qui renvoie { found, fixed, notified, text, level, sample, admin } ---------- */
  function makeCtx(cfg, t, maxMs) {
    const ctx = { db, cfg, t, writes: 0, deadline: Date.now() + maxMs };
    ctx.room = () => ctx.writes < MAX_WRITES && Date.now() < ctx.deadline;   // la fonction Vercel est limitée à 60 s : on s'arrête avant
    ctx.spend = () => { if (!ctx.room()) return false; ctx.writes++; return true; };
    // Repère d'abord, notification ensuite : au pire un rappel manque, jamais de doublon.
    ctx.remind = async (ref, marker, uid, title, body, url, category) => {
      if (!uid || !ctx.spend()) return false;
      await ref.update(marker);
      await db.collection('notifications').add({ uid, title, body, type: 'care', url: url || '/?openTab=notifs', read: false, createdAt: iso(t) });
      if (push) { try { await push(uid, title, body, url || '/?openTab=notifs', { category: category || 'activity' }); } catch (e) { /* la notification dans l'application existe déjà */ } }
      return true;
    };
    return ctx;
  }

  const base = (found, extra) => Object.assign({ found, fixed: 0, notified: 0, sample: [], level: 'info', admin: false, text: '', truncated: false }, extra || {});
  const ids = (docs) => docs.slice(0, 5).map((d) => d.id);
  const fetchBy = async (col, field, val) => { const s = await db.collection(col).where(field, '==', val).limit(READ_LIMIT).get(); return { docs: s.docs, truncated: s.docs.length >= READ_LIMIT }; };
  const fetchRange = async (col, field, from, to) => { const s = await db.collection(col).where(field, '>=', from).where(field, '<=', to).limit(READ_LIMIT).get(); return { docs: s.docs, truncated: s.docs.length >= READ_LIMIT }; };

  const CHECKS = [
    { id: 'pro_stale', service: 'pro', label: 'Demandes ouvertes sans activité', async run(ctx) {
      const { docs, truncated } = await fetchBy('service_requests', 'status', 'open');
      const cutoff = ctx.t - ctx.cfg.staleRequestDays * DAY;
      const old = docs.filter((d) => { const r = d.data() || {}; return r.featured !== true && ms(r.createdAt) && ms(r.createdAt) < cutoff; });
      const out = base(old.length, { truncated, sample: ids(old), text: plural(old.length, 'demande ouverte', 'demandes ouvertes') + ' sans activité depuis plus de ' + ctx.cfg.staleRequestDays + ' jours.' });
      if (!ctx.cfg.repairs) return out;
      for (const d of old) {
        if (!ctx.room()) break;
        const r = d.data() || {};
        try {
          ctx.writes++;
          await d.ref.update({ status: 'cancelled', autoClosed: true, autoClosedAt: iso(ctx.t), autoClosedReason: 'Sans activité depuis ' + ctx.cfg.staleRequestDays + ' jours' });
          out.fixed++;
          if (r.clientUid && ctx.room()) {
            ctx.writes++;
            await db.collection('notifications').add({ uid: r.clientUid, title: 'Ta demande a été clôturée', type: 'care', read: false, url: '/?openTab=notifs', createdAt: iso(ctx.t),
              body: 'Ta demande « ' + clip(r.title, 60) + ' » n’a pas bougé depuis ' + ctx.cfg.staleRequestDays + ' jours, je l’ai clôturée. Tu peux la republier quand tu veux.' });
            out.notified++;
          }
        } catch (e) { console.error('[service-care] pro ' + d.id + ' :', e.message); }
      }
      return out;
    } },

    { id: 'jobs_old', service: 'jobs', label: 'Offres en ligne depuis longtemps', async run(ctx) {
      const days = ctx.cfg.jobDays;
      const { docs, truncated } = await fetchRange('job_offers', 'createdAt', iso(ctx.t - (days + 3) * DAY), iso(ctx.t - days * DAY));
      const due = docs.filter((d) => { const o = d.data() || {}; return o.status === 'active' && o.ownerUid && !o.careRemindedAt; });
      const out = base(due.length, { truncated, sample: ids(due), text: plural(due.length, 'offre', 'offres') + ' en ligne depuis ' + days + ' jours.' });
      if (!ctx.cfg.repairs) return out;
      for (const d of due) {
        const o = d.data() || {};
        try { if (await ctx.remind(d.ref, { careRemindedAt: iso(ctx.t) }, o.ownerUid, 'Ton offre d’emploi est en ligne depuis ' + days + ' jours', 'Si « ' + clip(o.title, 60) + ' » est pourvue, ferme-la pour ne plus recevoir de candidatures. Sinon, elle reste en ligne.', '/?openTab=notifs')) out.notified++; }
        catch (e) { console.error('[service-care] jobs ' + d.id + ' :', e.message); }
      }
      return out;
    } },

    { id: 'immo_old', service: 'immo', label: 'Annonces en ligne depuis longtemps', async run(ctx) {
      const days = ctx.cfg.immoDays;
      const { docs, truncated } = await fetchRange('properties', 'createdAt', iso(ctx.t - (days + 3) * DAY), iso(ctx.t - days * DAY));
      const due = docs.filter((d) => { const o = d.data() || {}; return o.status === 'disponible' && o.ownerUid && !o.careRemindedAt; });
      const out = base(due.length, { truncated, sample: ids(due), text: plural(due.length, 'annonce', 'annonces') + ' « disponible » depuis ' + days + ' jours.' });
      if (!ctx.cfg.repairs) return out;
      for (const d of due) {
        const o = d.data() || {};
        try { if (await ctx.remind(d.ref, { careRemindedAt: iso(ctx.t) }, o.ownerUid, 'Ton annonce est en ligne depuis ' + days + ' jours', 'Si « ' + clip(o.title, 60) + ' » n’est plus disponible, change son état pour éviter les appels inutiles.', '/?openTab=notifs')) out.notified++; }
        catch (e) { console.error('[service-care] immo ' + d.id + ' :', e.message); }
      }
      return out;
    } },

    { id: 'events_tomorrow', service: 'events', label: 'Rappel des billets (veille de l’événement)', async run(ctx) {
      const { docs: evs } = await fetchRange('events', 'startDate', iso(ctx.t + 12 * HOUR), iso(ctx.t + 36 * HOUR));
      const list = evs.filter((d) => (d.data() || {}).status === 'active');
      const out = base(0, { sample: ids(list), text: plural(list.length, 'événement', 'événements') + ' dans les prochaines 24 h.' });
      for (const ev of list) {
        const e = ev.data() || {};
        const tk = await db.collection('event_tickets').where('eventId', '==', ev.id).limit(500).get();
        const all = tk.docs.filter((d) => { const x = d.data() || {}; return x.buyerUid && x.status !== 'cancelled'; });
        const seen = new Set(all.filter((d) => (d.data() || {}).careReminded).map((d) => (d.data() || {}).buyerUid));   // déjà rappelés pour cet événement
        const mine = all.filter((d) => !(d.data() || {}).careReminded);
        out.found += new Set(mine.map((d) => (d.data() || {}).buyerUid).filter((u) => !seen.has(u))).size;
        if (!ctx.cfg.repairs) continue;
        for (const d of mine) {
          const x = d.data() || {};
          if (!ctx.room()) break;
          try {
            if (seen.has(x.buyerUid)) { ctx.writes++; await d.ref.update({ careReminded: e.startDate }); continue; }   // même personne, plusieurs billets : un seul rappel
            seen.add(x.buyerUid);
            const hh = new Date(e.startDate).toISOString().slice(11, 16);
            if (await ctx.remind(d.ref, { careReminded: e.startDate }, x.buyerUid, 'Rappel : ton événement est demain', '« ' + clip(e.title, 60) + ' » commence demain' + (hh !== '00:00' ? ' (' + hh + ' UTC)' : '') + (e.location ? ' à ' + clip(e.location, 60) : '') + '. Ton billet est dans Mes billets.', '/?openTab=notifs')) out.notified++;
          } catch (err) { console.error('[service-care] billet ' + d.id + ' :', err.message); }
        }
      }
      out.text = out.found ? plural(out.found, 'billet', 'billets') + ' à rappeler pour demain.' : 'Aucun billet à rappeler pour demain.';
      return out;
    } },

    { id: 'events_dates', service: 'events', label: 'Événements à date de fin incohérente', async run(ctx) {
      const { docs, truncated } = await fetchBy('events', 'status', 'active');
      const bad = docs.filter((d) => { const e = d.data() || {}; const s = ms(e.startDate); return s && (!ms(e.endDate) || ms(e.endDate) < s); });
      const out = base(bad.length, { truncated, sample: ids(bad), level: 'attention', text: plural(bad.length, 'événement', 'événements') + ' dont la date de fin manque ou précède le début.' });
      if (!ctx.cfg.repairs) return out;
      for (const d of bad) {
        if (!ctx.spend()) break;
        try { await d.ref.update({ endDate: (d.data() || {}).startDate, careDateFixedAt: iso(ctx.t) }); out.fixed++; } catch (e) { console.error('[service-care] dates ' + d.id + ' :', e.message); }
      }
      return out;
    } },

    { id: 'booking_tomorrow', service: 'booking', label: 'Rappel des rendez-vous (la veille)', async run(ctx) {
      const { docs, truncated } = await fetchBy('bookings', 'date', dayKey(ctx.t + DAY));
      const due = docs.filter((d) => { const b = d.data() || {}; return b.status === 'confirmed' && !b.careReminded; });
      const out = base(due.length, { truncated, sample: ids(due), text: plural(due.length, 'rendez-vous', 'rendez-vous') + ' demain à rappeler.' });
      if (!ctx.cfg.repairs) return out;
      for (const d of due) {
        const b = d.data() || {};
        try {
          const when = frDate(b.date + 'T00:00:00Z') + (b.startTime ? ' à ' + clip(b.startTime, 8) : '');
          let sent = 0;
          if (await ctx.remind(d.ref, { careReminded: true }, b.clientUid, 'Rappel : rendez-vous demain', 'Ton rendez-vous avec ' + clip(b.proName, 60) + ' (' + clip(b.serviceName, 60) + ') est prévu le ' + when + '.', '/?openTab=notifs')) sent++;
          if (b.proUid && b.proUid !== b.clientUid && ctx.spend()) {
            await db.collection('notifications').add({ uid: b.proUid, title: 'Rappel : rendez-vous demain', type: 'care', read: false, url: '/?openTab=notifs', createdAt: iso(ctx.t),
              body: clip(b.clientName, 60) + ' vient pour « ' + clip(b.serviceName, 60) + ' » le ' + when + '.' });
            if (push) { try { await push(b.proUid, 'Rappel : rendez-vous demain', clip(b.clientName, 60) + ' : ' + when, '/?openTab=notifs', { category: 'activity' }); } catch (e) { /* déjà dans l'application */ } }
            sent++;
          }
          out.notified += sent;
        } catch (e) { console.error('[service-care] rdv ' + d.id + ' :', e.message); }
      }
      return out;
    } },

    { id: 'invoices_late', service: 'invoices', label: 'Factures impayées après l’échéance', async run(ctx) {
      const out = base(0, { text: '' });
      const stages = [{ days: 1, marker: 'careLate1', title: 'Facture arrivée à échéance' }, { days: 7, marker: 'careLate7', title: 'Facture en retard depuis 7 jours' }];
      for (const st of stages) {
        const { docs, truncated } = await fetchBy('invoices', 'dueDate', dayKey(ctx.t - st.days * DAY));
        if (truncated) out.truncated = true;
        const due = docs.filter((d) => {
          const i = d.data() || {}; const total = Number(i.total) || 0;
          const paid = (i.payments || []).reduce((a, p) => a + (Number(p.amount) || 0), 0);
          return i.ownerUid && i.status !== 'cancelled' && total > 0 && paid < total - 0.005 && !i[st.marker];
        });
        out.found += due.length; out.sample = out.sample.concat(ids(due)).slice(0, 5);
        if (!ctx.cfg.repairs) continue;
        for (const d of due) {
          const i = d.data() || {};
          try { if (await ctx.remind(d.ref, { [st.marker]: iso(ctx.t) }, i.ownerUid, st.title, 'La facture ' + clip(i.number, 20) + ' pour ' + clip(i.clientName, 60) + ' n’est pas encore payée. Pense à relancer ton client.', '/?openTab=notifs')) out.notified++; }
          catch (e) { console.error('[service-care] facture ' + d.id + ' :', e.message); }
        }
      }
      out.text = plural(out.found, 'facture impayée', 'factures impayées') + ' à rappeler à l’émetteur.';
      return out;
    } },

    { id: 'domains_waiting', service: 'domains', label: 'Demandes de domaine payées en attente', async run(ctx) {
      const { docs, truncated } = await fetchBy('domain_purchase_requests', 'status', 'pending');
      const wait = docs.filter((d) => ms((d.data() || {}).createdAt) && ms((d.data() || {}).createdAt) < ctx.t - 24 * HOUR);
      const urgent = wait.filter((d) => ms((d.data() || {}).createdAt) < ctx.t - 72 * HOUR).length;
      return base(wait.length, { truncated, sample: ids(wait), admin: true, level: urgent ? 'grave' : 'attention',
        text: plural(wait.length, 'demande de domaine payée attend', 'demandes de domaine payées attendent') + ' ton action depuis plus de 24 h' + (urgent ? ' (dont ' + urgent + ' depuis plus de 72 h)' : '') + '.' });
    } },

    { id: 'domains_expiring', service: 'domains', label: 'Domaines qui arrivent à échéance', async run(ctx) {
      const { docs, truncated } = await fetchRange('domain_purchase_requests', 'expiresAt', iso(ctx.t), iso(ctx.t + 30 * DAY));
      const act = docs.filter((d) => (d.data() || {}).status === 'active');
      const out = base(act.length, { truncated, sample: ids(act), text: plural(act.length, 'domaine expire', 'domaines expirent') + ' dans moins de 30 jours.' });
      if (!ctx.cfg.repairs) return out;
      for (const d of act) {
        const r = d.data() || {}; const left = ms(r.expiresAt) - ctx.t;
        const stage = left <= 7 * DAY ? 7 : 30;
        const marker = stage === 7 ? 'expiryReminded7' : 'expiryReminded30';
        if (r[marker] === r.expiresAt) continue;
        try { if (await ctx.remind(d.ref, { [marker]: r.expiresAt }, r.uid || d.id, 'Ton nom de domaine se termine bientôt', 'Ton domaine ' + clip(r.desiredDomain, 80) + ' est valable jusqu’au ' + frDate(r.expiresAt) + '. Contacte l’assistance avant cette date pour le renouveler.', '/?openTab=notifs')) out.notified++; }
        catch (e) { console.error('[service-care] domaine ' + d.id + ' :', e.message); }
      }
      return out;
    } },

    { id: 'contests_pending', service: 'contests', label: 'Concours en attente d’approbation', async run(ctx) {
      const { docs, truncated } = await fetchBy('contests', 'status', 'pending_review');
      const wait = docs.filter((d) => ms((d.data() || {}).createdAt) && ms((d.data() || {}).createdAt) < ctx.t - 48 * HOUR);
      return base(wait.length, { truncated, sample: ids(wait), admin: true, level: 'attention', text: plural(wait.length, 'concours attend', 'concours attendent') + ' ton approbation depuis plus de 48 h.' });
    } },

    { id: 'academy_cert', service: 'academy', label: 'Demandes de certificat en attente', async run(ctx) {
      const { docs, truncated } = await fetchBy('academy_cert_requests', 'status', 'pending');
      const wait = docs.filter((d) => ms((d.data() || {}).requestedAt) && ms((d.data() || {}).requestedAt) < ctx.t - 48 * HOUR);
      return base(wait.length, { truncated, sample: ids(wait), admin: true, level: 'attention', text: plural(wait.length, 'demande de certificat attend', 'demandes de certificat attendent') + ' depuis plus de 48 h.' });
    } },

    { id: 'wallet_waiting', service: 'wallet', label: 'Retraits et recharges à vérifier', async run(ctx) {
      const [w, r] = await Promise.all([fetchBy('withdrawal_requests', 'status', 'pending'), fetchBy('topup_requests', 'status', 'pending_admin_review')]);
      const old = (d) => ms((d.data() || {}).createdAt) && ms((d.data() || {}).createdAt) < ctx.t - 24 * HOUR;
      const a = w.docs.filter(old), b = r.docs.filter(old);
      const parts = []; if (a.length) parts.push(plural(a.length, 'retrait', 'retraits')); if (b.length) parts.push(plural(b.length, 'recharge à vérifier', 'recharges à vérifier'));
      // Le résumé du ménage (housekeeping.adminDigest) les annonce déjà : ici on compte seulement, pour le tableau de santé.
      return base(a.length + b.length, { truncated: w.truncated || r.truncated, sample: a.concat(b).slice(0, 5).map((d) => d.id), level: 'attention', text: (parts.join(' et ') || 'Rien') + ' en attente depuis plus de 24 h.' });
    } },

    { id: 'shop_reports', service: 'shop', label: 'Signalements de contenu en attente', async run(ctx) {
      const { docs, truncated } = await fetchBy('reports', 'status', 'pending');
      const wait = docs.filter((d) => ms((d.data() || {}).createdAt) && ms((d.data() || {}).createdAt) < ctx.t - 48 * HOUR);
      return base(wait.length, { truncated, sample: ids(wait), admin: true, level: 'attention', text: plural(wait.length, 'signalement attend', 'signalements attendent') + ' depuis plus de 48 h.' });
    } },

    { id: 'support_open', service: 'support', label: 'Demandes d’assistance sans réponse', async run(ctx) {
      const { docs, truncated } = await fetchBy('support_tickets', 'status', 'open');
      // Une demande rouverte par la personne repart de sa dernière activité (updatedAt), pas de sa création.
      const since = (d) => { const x = d.data() || {}; return ms(x.updatedAt) || ms(x.createdAt); };
      const wait = docs.filter((d) => since(d) && since(d) < ctx.t - 48 * HOUR);
      return base(wait.length, { truncated, sample: ids(wait), admin: true, level: 'attention', text: plural(wait.length, 'demande d’assistance attend', 'demandes d’assistance attendent') + ' une réponse depuis plus de 48 h.' });
    } }
  ];

  /* ---------- passage complet ---------- */
  async function run(opts) {
    opts = opts || {};
    const t = clock();
    const cfg0 = await settings();
    if (!cfg0.enabled && !opts.force) return { skipped: true, reason: 'désactivé dans les réglages' };
    const cfg = opts.dry === true ? Object.assign({}, cfg0, { repairs: false }) : cfg0;   // « vérifier sans rien changer »
    // Temps disponible : au plus 22 s, et jamais au-delà de l'heure limite donnée par la tâche quotidienne (le filet de sécurité SasPay passe après).
    const budget = Math.max(0, Math.min(opts.maxMs || MAX_RUN_MS, opts.deadline ? opts.deadline - Date.now() : Infinity));
    const ctx = makeCtx(cfg, t, budget);
    const results = [];
    for (const c of CHECKS) {
      if (Date.now() >= ctx.deadline) { results.push({ id: c.id, service: c.service, label: c.label, found: 0, fixed: 0, notified: 0, sample: [], level: 'info', admin: false, error: 'pas assez de temps : repris demain', text: '', truncated: false }); continue; }
      try {
        const r = await c.run(ctx);
        results.push(Object.assign({ id: c.id, service: c.service, label: c.label }, r));
      } catch (e) {
        console.error('[service-care] ' + c.id + ' :', e.message);
        results.push({ id: c.id, service: c.service, label: c.label, found: 0, fixed: 0, notified: 0, sample: [], level: 'info', admin: false, error: clip(e.message, 160), text: '', truncated: false });
      }
    }
    const services = SERVICES.map((s) => {
      const checks = results.filter((r) => r.service === s.id);
      const err = checks.some((c) => c.error);
      const needs = checks.filter((c) => c.found > 0 && (c.admin || (c.level === 'attention' && c.fixed < c.found)));
      const worst = needs.some((c) => c.level === 'grave') ? 'grave' : needs.length ? 'attention' : 'ok';
      return { id: s.id, label: s.label, mode: s.mode, modeLabel: MODES[s.mode], does: s.does, status: err && worst === 'ok' ? 'erreur' : worst,
        fixed: checks.reduce((a, c) => a + (c.fixed || 0), 0), notified: checks.reduce((a, c) => a + (c.notified || 0), 0),
        checks: checks.map((c) => ({ id: c.id, label: c.label, found: c.found, fixed: c.fixed, notified: c.notified, text: c.text, error: c.error || '', truncated: !!c.truncated, admin: !!c.admin, level: c.level })) };
    });
    const totals = { fixed: services.reduce((a, s) => a + s.fixed, 0), notified: services.reduce((a, s) => a + s.notified, 0), writes: ctx.writes, budgetReached: !ctx.room() };
    const state = { lastRunAt: iso(t), repairs: cfg.repairs, dry: opts.dry === true, totals, services };

    // Résumé pour l'équipe : une seule notification, seulement si quelque chose attend VRAIMENT l'administrateur.
    let digest = { sent: false };
    try { digest = await adminDigest(results, t, opts.silent === true); } catch (e) { console.error('[service-care] résumé :', e.message); }
    state.digest = digest;
    try { await db.collection('app_config').doc(STATE_DOC).set(Object.assign({}, state, digest.state || {})); } catch (e) { console.error('[service-care] état :', e.message); }
    return { success: true, at: state.lastRunAt, totals, services, digest: { sent: digest.sent, lines: digest.lines || [] } };
  }

  async function adminDigest(results, t, silent) {
    const lines = results.filter((r) => r.admin && r.found > 0).map((r) => r.text);
    if (!lines.length) return { sent: false, lines: [], state: { digestKey: '', digestAt: 0 } };
    const key = results.filter((r) => r.admin && r.found > 0).map((r) => r.id + ':' + r.found).join('|');
    let prev = {};
    try { const s = await db.collection('app_config').doc(STATE_DOC).get(); prev = (s.exists && s.data()) || {}; } catch (e) { /* premier passage */ }
    const since = t - (Number(prev.digestAt) || 0);
    const changed = prev.digestKey !== key;
    if (silent || !ADMIN_UID || (changed ? since < DIGEST_EVERY_MS : since < DIGEST_REPEAT_MS)) return { sent: false, lines, state: { digestKey: prev.digestKey || '', digestAt: Number(prev.digestAt) || 0 } };
    const title = 'Services : ' + plural(lines.length, 'point attend', 'points attendent') + ' ta décision';
    const body = lines.slice(0, 4).join(' ') + (lines.length > 4 ? ' …' : '');
    await db.collection('notifications').add({ uid: ADMIN_UID, title, body: clip(body, 400), type: 'admin', url: '/admin.html', read: false, createdAt: iso(t) });
    if (push) { try { await push(ADMIN_UID, title, clip(body, 200), '/admin.html', { category: 'admin' }); } catch (e) { /* déjà dans l'application */ } }
    return { sent: true, lines, state: { digestKey: key, digestAt: t } };
  }

  /* ---------- lecture pour l'administration ---------- */
  async function health() {
    const cfg = await settings();
    let st = null;
    try { const s = await db.collection('app_config').doc(STATE_DOC).get(); st = s.exists ? s.data() : null; } catch (e) { /* jamais lancé */ }
    const services = (st && Array.isArray(st.services)) ? st.services : SERVICES.map((s) => ({ id: s.id, label: s.label, mode: s.mode, modeLabel: MODES[s.mode], does: s.does, status: 'jamais vérifié', fixed: 0, notified: 0, checks: [] }));
    return { success: true, settings: cfg, lastRunAt: (st && st.lastRunAt) || null, totals: (st && st.totals) || null, services };
  }

  async function op(uid, body) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    body = body || {};
    if (body.op === 'sm_services_health') return health();
    if (body.op === 'sm_services_run') { const r = await run({ force: true, silent: true, dry: body.dry === true }); return Object.assign({ success: true }, r, { settings: await settings() }); }
    if (body.op === 'sm_services_settings') { const s = await saveSettings(body.settings || {}); return { success: true, settings: s }; }
    throw new Error('Opération inconnue.');
  }

  return { run, health, op, settings, saveSettings };
}

module.exports = { createServiceCare, SERVICES, MODES, DEFAULTS, OPS: ['sm_services_health', 'sm_services_run', 'sm_services_settings'] };
