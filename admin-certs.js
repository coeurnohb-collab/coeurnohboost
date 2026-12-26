/* admin-certs.js — Académie : espace administrateur des certificats.
   Liste des élèves qui ont terminé, demandes à valider, certificats délivrés / annulés ; aperçu COMPLET du certificat
   (le même dessin que celui de l'élève) avant de le délivrer ; correction du nom et du titre ; valider, délivrer sans frais, refuser ;
   télécharger, imprimer, copier le lien de vérification ; annuler / rétablir un certificat.

   Le serveur (api/_lib/academy-cert-admin.js, action « cert_admin ») reste seul juge : numéro unique, code vérifiable, débit du solde,
   journal des actions. Cet écran ne fait que présenter et envoyer les demandes. Il réutilise le dessin de academy-pack.js. */
(function () {
  'use strict';
  var S = { kind: 'pending', q: '', rows: [], overview: null, busy: false, m: null, zoom: false };
  var KINDS = [
    ['pending', 'À valider'], ['finished', 'Ont terminé (sans demande)'], ['issued', 'Délivrés'], ['revoked', 'Annulés'], ['refused', 'Refusés']
  ];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(id) { return document.getElementById(id); }
  function box() { return el('admin-certs-box'); }
  function msg(id, text, bad) { var m = el(id); if (!m) return; m.textContent = text || ''; m.style.color = bad ? '#b3261e' : '#17863f'; }
  function pad(n) { return n == null ? '' : String(n).padStart(6, '0'); }
  function dt(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('fr', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function money(n) { return (Math.round((Number(n) || 0) * 100) / 100).toFixed(2); }

  async function api(op, body) {
    var u = (typeof auth !== 'undefined' && auth) ? auth.currentUser : null;
    if (!u) throw new Error('Reconnecte-toi.');
    var idToken = await u.getIdToken();
    var res = await fetch('/api/payments-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ idToken: idToken, action: 'cert_admin', op: op }, body || {})) });
    var data = null; try { data = await res.json(); } catch (e) { data = null; }
    if (!data) throw new Error('Le serveur n’est pas à jour : mets en ligne api/_lib/academy-cert-admin.js et api/_lib/payments-core.js, puis attends la fin du déploiement Vercel.');
    if (!data.success) throw new Error(data.error || 'Erreur');
    return data;
  }

  /* ---------------------------------------------------------------- écran */
  function shell() {
    var b = box(); if (!b) return;
    b.innerHTML =
      '<div class="order-box" style="margin-bottom:14px">' +
        '<h3 style="margin:0 0 6px;font-size:1rem">Mode de délivrance</h3>' +
        '<label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="ct-manual" style="margin-top:4px">' +
        '<span><strong>Validation manuelle</strong><br><span class="muted small">Désactivée : le certificat est délivré tout de suite quand l’élève a terminé ses leçons et réussi l’examen (comportement habituel). ' +
        'Activée : sa demande arrive ici « À valider » ; tu vois le certificat en entier, tu peux corriger le nom ou le titre, puis valider ou refuser. Rien n’est débité avant ta validation.</span></span></label>' +
        '<div style="display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn btn-primary btn-sm" data-ct="savecfg">Enregistrer ce choix</button><span class="muted small" id="ct-price"></span></div>' +
        '<p class="small" id="ct-cfgmsg" style="margin:8px 0 0"></p>' +
      '</div>' +
      '<div class="order-box">' +
        '<div id="ct-tabs" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"></div>' +
        '<div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap"><input type="search" id="ct-q" class="text-input" placeholder="Chercher : nom, cours, code ou numéro" style="flex:1;min-width:180px"><button type="button" class="btn btn-outline btn-sm" data-ct="search">Chercher</button></div>' +
        '<p class="small" id="ct-msg" style="margin:0 0 8px"></p>' +
        '<div id="ct-list"></div>' +
      '</div>' +
      '<div id="ct-modal"></div>';
    paintTabs();
  }
  function paintTabs() {
    var t = el('ct-tabs'); if (!t) return;
    t.innerHTML = KINDS.map(function (k) {
      var n = '';
      if (S.overview && k[0] === 'pending') n = ' (' + S.overview.pending + ')';
      if (S.overview && k[0] === 'refused') n = ' (' + S.overview.refused + ')';
      return '<button type="button" class="btn btn-sm ' + (S.kind === k[0] ? 'btn-primary' : 'btn-outline') + '" data-ct="kind" data-kind="' + k[0] + '">' + esc(k[1]) + n + '</button>';
    }).join('');
  }
  function paintList() {
    var l = el('ct-list'); if (!l) return;
    if (!S.rows.length) { l.innerHTML = '<p class="muted small" style="margin:6px 0">' + (S.kind === 'pending' ? 'Aucune demande à valider pour le moment.' : S.kind === 'finished' ? 'Aucun élève en attente : tous ceux qui ont terminé ont déjà leur certificat ou une demande.' : 'Rien à afficher ici.') + '</p>'; return; }
    l.innerHTML = S.rows.map(function (r, i) {
      var meta = [];
      if (r.number != null) meta.push('N° ' + pad(r.number));
      if (r.code) meta.push(r.code);
      var d = r.issuedAt || r.requestedAt; if (d) meta.push(dt(d));
      if (r.examScore != null) meta.push('examen ' + r.examScore + ' %');
      if (r.quizAvg != null) meta.push('quiz ' + r.quizAvg + ' %');
      if (r.lessons) meta.push(r.lessons + ' leçons');
      if (r.reason) meta.push('raison : ' + r.reason);
      var act = (S.kind === 'refused')
        ? '<button type="button" class="btn btn-outline btn-sm" data-ct="reopen" data-i="' + i + '">Rouvrir</button> <button type="button" class="btn btn-outline btn-sm" data-ct="open" data-i="' + i + '">Aperçu</button>'
        : '<button type="button" class="btn btn-primary btn-sm" data-ct="open" data-i="' + i + '">' + (S.kind === 'pending' || S.kind === 'finished' ? 'Aperçu complet' : 'Ouvrir') + '</button>';
      return '<div class="order-box" style="margin:0 0 8px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap">' +
        '<div style="min-width:0;flex:1 1 220px"><strong>' + esc(r.studentName || '—') + '</strong><br><span class="small">' + esc(r.courseTitle || '') + '</span><br><span class="muted small">' + esc(meta.join(' · ')) + '</span></div>' +
        '<div>' + act + '</div></div>';
    }).join('');
  }

  async function loadOverview() {
    try {
      S.overview = await api('overview');
      var c = el('ct-manual'); if (c) c.checked = !!S.overview.manual;
      var p = el('ct-price'); if (p) p.textContent = 'Prix actuel du certificat : ' + (S.overview.price > 0 ? money(S.overview.price) + ' $' : 'gratuit') + ' (réglé dans « Académie »).';
      paintTabs();
    } catch (e) { msg('ct-msg', e.message, true); }
  }
  async function loadList() {
    if (S.busy) return; S.busy = true;
    msg('ct-msg', 'Chargement…');
    try {
      var r = await api('list', { kind: S.kind, q: S.q });
      S.rows = r.rows || []; msg('ct-msg', S.rows.length + ' résultat(s).'); paintList();
    } catch (e) { S.rows = []; paintList(); msg('ct-msg', e.message, true); }
    S.busy = false;
  }

  /* ---------------------------------------------------------------- fenêtre « certificat » */
  function hostPack(cb) {
    if (window.CNAcadPack && window.CNAcadPack.loadQr) window.CNAcadPack.loadQr(cb);
    else cb();
  }
  function certObj() {
    var m = S.m; if (!m) return null;
    var c = Object.assign({}, m.data);
    var n = el('ct-f-name'), t = el('ct-f-title');
    if (n) c.studentName = n.value; if (t) c.courseTitle = t.value;
    return c;
  }
  function paintCert() {
    var host = el('ct-svg'); if (!host || !S.m) return;
    var c = certObj(), pack = window.CNAcadPack;
    if (!pack || !pack.certSvg) { host.innerHTML = '<p class="muted small">Le dessin du certificat n’est pas chargé (academy-pack.js).</p>'; return; }
    host.innerHTML = pack.certSvg(c, S.m.type === 'preview' ? { mark: 'preview' } : {});
    var sv = host.firstChild; if (sv && sv.style) sv.style.width = S.zoom ? '1000px' : '100%';
    host.style.overflowX = S.zoom ? 'auto' : 'hidden';
  }
  function closeModal() { S.m = null; var m = el('ct-modal'); if (m) m.innerHTML = ''; }
  function renderModal() {
    var m = S.m, host = el('ct-modal'); if (!m || !host) return;
    var d = m.data, isPrev = m.type === 'preview', revoked = d.status === 'revoked', h = '';
    h += '<div style="position:fixed;inset:0;z-index:9999;background:rgba(10,20,40,.62);overflow:auto;padding:12px" data-ct="bg"><div style="background:#fff;max-width:980px;margin:0 auto;border-radius:14px;padding:14px">';
    h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><strong>' + (isPrev ? 'Aperçu avant délivrance' : revoked ? 'Certificat annulé' : 'Certificat délivré') + '</strong><span style="display:flex;gap:6px"><button type="button" class="btn btn-outline btn-sm" data-ct="zoom">' + (S.zoom ? 'Réduire' : 'Agrandir') + '</button><button type="button" class="btn btn-outline btn-sm" data-ct="close">Fermer</button></span></div>';
    h += '<div id="ct-svg" style="border:1px solid #d9e1ec;border-radius:8px;overflow:hidden"></div>';
    if (isPrev) {
      h += '<div style="margin-top:10px">' +
        (m.eligible ? '<p class="small" style="margin:0 0 6px;color:#17863f"><strong>Conditions remplies :</strong> toutes les leçons sont terminées et l’examen final est réussi.</p>'
          : '<p class="small" style="margin:0 0 6px;color:#b3261e"><strong>Pas encore possible :</strong> ' + esc((m.reasons || []).join(' ')) + '</p>') +
        '<p class="muted small" style="margin:0 0 6px">Prix du certificat : ' + (m.price > 0 ? money(m.price) + ' $ (solde de l’élève : ' + money(m.studentBalance) + ' $)' : 'gratuit') + '. Le numéro et le code de vérification sont créés au moment de la délivrance.</p>' +
        (m.request && m.request.status === 'refused' ? '<p class="small" style="margin:0 0 6px;color:#b3261e">Cette demande a été refusée : ' + esc(m.request.reason) + '</p>' : '') + '</div>';
    } else {
      h += '<p class="muted small" style="margin:10px 0 6px">N° ' + esc(pad(d.number) || '—') + ' · code ' + esc(d.code) + ' · délivré le ' + esc(dt(d.issuedAt)) + (d.validatedAt ? ' (validé par l’administrateur)' : '') + (d.pricePaid ? ' · payé ' + money(d.pricePaid) + ' $' : '') + (d.edited ? ' · corrigé ' + d.edited + ' fois' : '') + '</p>';
      if (revoked) h += '<p class="small" style="margin:0 0 6px;color:#b3261e"><strong>Annulé</strong>' + (d.revokedReason ? ' : ' + esc(d.revokedReason) : '') + '. La page de vérification affiche « annulé ».</p>';
    }
    h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:6px">' +
      '<div class="field"><label>Nom sur le certificat</label><input type="text" id="ct-f-name" class="text-input" maxlength="80" value="' + esc(d.studentName) + '"></div>' +
      '<div class="field"><label>Titre du cours</label><input type="text" id="ct-f-title" class="text-input" maxlength="120" value="' + esc(d.courseTitle) + '"></div></div>';
    h += '<p class="small" id="ct-mmsg" style="margin:6px 0"></p><div style="display:flex;gap:8px;flex-wrap:wrap">';
    if (isPrev) {
      if (m.eligible && !m.certificate) {
        h += '<button type="button" class="btn btn-primary" data-ct="issue">Valider et délivrer' + (m.price > 0 ? ' (' + money(m.price) + ' $ débités)' : '') + '</button>';
        if (m.price > 0) h += '<button type="button" class="btn btn-outline" data-ct="issuefree">Délivrer sans frais</button>';
      }
      if (m.certificate) h += '<span class="small muted">Un certificat existe déjà pour ce parcours.</span>';
      if (!m.certificate) h += '<button type="button" class="btn btn-outline" data-ct="askrefuse">Refuser…</button>';
    } else {
      h += '<button type="button" class="btn btn-primary" data-ct="savefix">Enregistrer la correction</button>' +
        '<button type="button" class="btn btn-outline" data-ct="png">Télécharger l’image</button>' +
        '<button type="button" class="btn btn-outline" data-ct="print">Imprimer / PDF</button>' +
        '<button type="button" class="btn btn-outline" data-ct="link">Copier le lien de vérification</button>' +
        (revoked ? '<button type="button" class="btn btn-outline" data-ct="restore">Rétablir</button>' : '<button type="button" class="btn btn-outline" data-ct="askrevoke">Annuler ce certificat…</button>');
    }
    h += '</div><div id="ct-why" style="margin-top:10px"></div></div></div>';
    host.innerHTML = h;
    hostPack(paintCert);
  }
  function askReason(kind) {
    var w = el('ct-why'); if (!w) return;
    var label = kind === 'refuse' ? 'Raison du refus (l’élève la lira)' : 'Raison de l’annulation';
    w.innerHTML = '<div class="field"><label>' + label + '</label><input type="text" id="ct-reason" class="text-input" maxlength="200"></div>' +
      '<button type="button" class="btn btn-primary btn-sm" data-ct="' + (kind === 'refuse' ? 'dorefuse' : 'dorevoke') + '">Confirmer</button>';
    var r = el('ct-reason'); if (r) r.focus();
  }

  async function openRow(i) {
    var r = S.rows[i]; if (!r) return;
    msg('ct-msg', 'Ouverture…');
    try {
      if (S.kind === 'issued' || S.kind === 'revoked') {
        var g = await api('get', { certId: r.id });
        S.m = { type: 'cert', data: g.certificate };
      } else {
        var p = await api('preview', { pathId: r.pathId });
        if (p.certificate) S.m = { type: 'cert', data: p.certificate };
        else S.m = { type: 'preview', data: Object.assign({}, p.preview, { issuedAt: new Date().toISOString() }), eligible: p.eligible, reasons: p.reasons, price: p.price, studentBalance: p.studentBalance, certificate: p.certificate, request: p.request, pathId: r.pathId };
      }
      msg('ct-msg', ''); renderModal();
    } catch (e) { msg('ct-msg', e.message, true); }
  }
  async function doIssue(free) {
    var m = S.m; if (!m || S.busy) return; S.busy = true; msg('ct-mmsg', 'Délivrance…');
    try {
      var c = certObj();
      var r = await api('issue', { pathId: m.pathId, studentName: c.studentName, courseTitle: c.courseTitle, charge: !free });
      S.m = { type: 'cert', data: r.certificate };
      msg('ct-msg', 'Certificat délivré : N° ' + pad(r.certificate.number) + '.');
      renderModal(); await loadOverview(); S.busy = false; await loadList();
    } catch (e) { msg('ct-mmsg', e.message, true); S.busy = false; }
  }
  async function doRefuse() {
    var m = S.m; if (!m || S.busy) return; S.busy = true;
    try { await api('refuse', { pathId: m.pathId, reason: (el('ct-reason') || {}).value }); closeModal(); await loadOverview(); S.busy = false; await loadList(); msg('ct-msg', 'Demande refusée : l’élève est prévenu.'); }
    catch (e) { msg('ct-mmsg', e.message, true); S.busy = false; }
  }
  async function doFix() {
    var m = S.m; if (!m || S.busy) return; S.busy = true; msg('ct-mmsg', 'Enregistrement…');
    try { var c = certObj(); var r = await api('edit', { certId: m.data.id, studentName: c.studentName, courseTitle: c.courseTitle }); S.m = { type: 'cert', data: r.certificate }; renderModal(); msg('ct-mmsg', r.unchanged ? 'Rien à corriger.' : 'Correction enregistrée (gardée dans l’historique).'); }
    catch (e) { msg('ct-mmsg', e.message, true); }
    S.busy = false;
  }
  async function doRevoke(restore) {
    var m = S.m; if (!m || S.busy) return; S.busy = true;
    try { var r = await api(restore ? 'restore' : 'revoke', { certId: m.data.id, reason: (el('ct-reason') || {}).value }); S.m = { type: 'cert', data: r.certificate }; renderModal(); S.busy = false; await loadList(); }
    catch (e) { msg('ct-mmsg', e.message, true); S.busy = false; }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#admin-certs-box [data-ct]'); if (!b) return;
    var a = b.getAttribute('data-ct');
    if (a === 'bg') { if (e.target === b) closeModal(); return; }
    if (a === 'kind') { S.kind = b.getAttribute('data-kind'); paintTabs(); loadList(); }
    else if (a === 'search') { S.q = (el('ct-q') || {}).value || ''; loadList(); }
    else if (a === 'open') openRow(parseInt(b.getAttribute('data-i'), 10));
    else if (a === 'close') closeModal();
    else if (a === 'zoom') { S.zoom = !S.zoom; b.textContent = S.zoom ? 'Réduire' : 'Agrandir'; paintCert(); }
    else if (a === 'issue') doIssue(false);
    else if (a === 'issuefree') doIssue(true);
    else if (a === 'askrefuse') askReason('refuse');
    else if (a === 'dorefuse') doRefuse();
    else if (a === 'askrevoke') askReason('revoke');
    else if (a === 'dorevoke') doRevoke(false);
    else if (a === 'restore') doRevoke(true);
    else if (a === 'savefix') doFix();
    else if (a === 'png') { var c1 = certObj(); if (window.CNAcadPack) window.CNAcadPack.pngCert(c1, function (t) { msg('ct-mmsg', t); }); }
    else if (a === 'print') { var c2 = certObj(); if (window.CNAcadPack) window.CNAcadPack.printCert(c2); }
    else if (a === 'link') {
      var c3 = certObj(), link = window.CNAcadPack ? window.CNAcadPack.verifyUrl(c3.code) : '';
      try { navigator.clipboard.writeText(link).then(function () { msg('ct-mmsg', 'Lien copié.'); }, function () { window.prompt('', link); }); } catch (x) { window.prompt('', link); }
    }
    else if (a === 'reopen') {
      var r = S.rows[parseInt(b.getAttribute('data-i'), 10)]; if (!r) return;
      api('reopen', { pathId: r.pathId }).then(function () { loadOverview(); loadList(); msg('ct-msg', 'Demande rouverte : elle est de nouveau « À valider ».'); }, function (er) { msg('ct-msg', er.message, true); });
    }
    else if (a === 'savecfg') {
      var on = !!(el('ct-manual') || {}).checked;
      api('config_set', { manual: on }).then(function () { msg('ct-cfgmsg', on ? 'Validation manuelle activée : les nouvelles demandes arrivent dans « À valider ».' : 'Validation manuelle désactivée : les certificats sont de nouveau délivrés tout de suite.'); loadOverview(); }, function (er) { msg('ct-cfgmsg', er.message, true); });
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target && (e.target.id === 'ct-f-name' || e.target.id === 'ct-f-title')) paintCert();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'ct-q') { S.q = e.target.value || ''; loadList(); }
    if (e.key === 'Escape' && S.m) closeModal();
  });

  window.loadCertsAdmin = async function () {
    if (!box()) return;
    shell();
    await loadOverview();
    await loadList();
  };
  // Pour les tests et le débogage.
  window.__cnCertAdmin = { pad: pad };
})();
