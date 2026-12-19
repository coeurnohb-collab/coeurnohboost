/* admin-exams.js — Bibliothèque internationale d'examens : espace administrateur.
   • Pays : nom, ouvert/fermé, et listes (examens, niveaux, options/sections, matières) — une ligne = un nom.
   • Documents : ajouter / modifier / publier / retirer / supprimer un sujet, un corrigé, une explication, des exercices, une simulation ou un test.
   • Honnêteté imposée par le serveur (api/_lib/exam-library.js) : chaque document porte sa fiabilité (officiel vérifié, archive avec source,
     sujet d'entraînement, correction proposée, à vérifier) ; un document « officiel » exige sa source ; aucun sujet officiel pour une année
     qui n'a pas eu lieu ; le fichier doit être envoyé depuis cette page. Rien n'est jamais inventé ni publié automatiquement.
   Fichier indépendant (comme admin-messages.js) : si le serveur n'est pas à jour, un message clair l'explique au lieu de casser l'admin. */
(function () {
  'use strict';
  if (window.__cnAdminExams) return; window.__cnAdminExams = true;

  var KINDS = [['epreuve', "Sujet d'examen (épreuve)"], ['corrige', 'Corrigé'], ['explication', 'Explication'], ['exercices', 'Exercices'], ['simulation', "Simulation d'examen (avec questions)"], ['test', 'Test (avec questions)']];
  var TRUST = [
    ['official', 'Officiel vérifié', "Document officiel que tu as vérifié. La source (nom, lien ou numéro) est obligatoire. La date de vérification est posée automatiquement."],
    ['sourced', 'Archive avec source identifiée', "Archive dont tu connais la source (nom obligatoire), sans validation officielle."],
    ['training', "Sujet d'entraînement", "Sujet écrit pour s'exercer. Les élèves voient clairement que ce n'est pas un sujet officiel."],
    ['proposed', 'Correction proposée par la plateforme', "Correction de la plateforme : peut contenir des erreurs. Les élèves en sont avertis."],
    ['pending', 'À vérifier', "En attente de vérification. Les élèves sont invités à l'utiliser avec prudence."]
  ];
  var S = { countries: [], cfgCache: {}, docs: null, filter: { country: '', status: '', q: '' }, form: null, cfgIso: '', busy: false, qt: null };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(id) { return document.getElementById(id); }
  function val(id) { var e = el(id); return e ? String(e.value) : ''; }
  function box() { return el('admin-exams-box'); }
  function msg(id, text, bad) { var m = el(id); if (!m) return; m.textContent = text || ''; m.style.color = bad ? '#b3261e' : '#17863f'; }

  async function api(op, body) {
    var u = (typeof auth !== 'undefined' && auth) ? auth.currentUser : null;
    if (!u) throw new Error('Reconnecte-toi.');
    var idToken = await u.getIdToken();
    var res = await fetch('/api/payments-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ idToken: idToken, action: 'exam_admin', op: op }, body || {})) });
    var data = null; try { data = await res.json(); } catch (e) { data = null; }
    if (!data) throw new Error('Le serveur n’est pas à jour : mets en ligne api/_lib/exam-library.js et api/_lib/payments-core.js, puis attends la fin du déploiement Vercel.');
    if (!data.success) throw new Error(data.error || 'Erreur');
    return data;
  }

  /* ---------------------------------------------------------------- pays */
  function countryOptions(sel, withAll, withNew) {
    var h = '';
    if (withAll) h += '<option value="">Tous les pays</option>';
    S.countries.forEach(function (c) { h += '<option value="' + esc(c.iso) + '"' + (c.iso === sel ? ' selected' : '') + '>' + esc(c.name) + ' (' + esc(c.iso) + ') — ' + c.n + ' publié(s)' + (c.enabled ? '' : ' — fermé') + '</option>'; });
    if (withNew) h += '<option value="__new">+ Ajouter un autre pays…</option>';
    return h;
  }
  function lines(list) { return (list || []).map(function (x) { return x.name; }).join('\n'); }

  function shell() {
    var b = box(); if (!b) return;
    b.innerHTML =
      '<div class="order-box"><h3 style="margin:0 0 4px">Comment ça marche</h3>' +
      '<p class="muted small" style="margin:0">1) Choisis un pays et règle ses listes (examens, options, matières). 2) Ajoute un document en brouillon. 3) Vérifie-le, puis publie-le : les élèves le voient tout de suite dans l’Académie. ' +
      'Les anciens sujets ne se publient jamais tout seuls et rien n’est inventé : chaque document indique sa fiabilité et sa source. Quand tu écris un nouvel examen ou une nouvelle matière dans un document, elle s’ajoute toute seule à la liste du pays.</p></div>' +
      '<div class="order-box" style="margin-top:14px"><h3 style="margin:0 0 8px">Pays et listes</h3><div id="ex-country-box"></div></div>' +
      '<div class="order-box" style="margin-top:14px"><h3 style="margin:0 0 8px">Documents</h3><div id="ex-docs-box"></div></div>' +
      '<div id="ex-form-box"></div>';
  }

  function paintCountry(cfg) {
    var host = el('ex-country-box'); if (!host) return;
    var isNew = !cfg;
    host.innerHTML =
      '<div class="field"><label>Pays</label><select id="ex-c-sel" class="text-input">' + countryOptions(isNew ? '__new' : cfg.iso, false, true) + '</select></div>' +
      '<div class="field"><label>Code du pays (2 lettres, ex. CD, UG, FR)</label><input id="ex-c-iso" class="text-input" maxlength="2" value="' + esc(isNew ? '' : cfg.iso) + '"' + (isNew ? '' : ' disabled') + ' placeholder="CD"></div>' +
      '<div class="field"><label>Nom du pays</label><input id="ex-c-name" class="text-input" maxlength="80" value="' + esc(isNew ? '' : cfg.name) + '" placeholder="RD Congo"></div>' +
      '<div class="field"><label>Visible par les élèves</label><select id="ex-c-on" class="text-input"><option value="1"' + (isNew || cfg.enabled ? ' selected' : '') + '>Oui</option><option value="0"' + (!isNew && !cfg.enabled ? ' selected' : '') + '>Non (caché tant qu’il n’a pas de document)</option></select></div>' +
      '<div class="field"><label>Examens (un par ligne)</label><textarea id="ex-c-exams" class="text-input" rows="4" placeholder="ENAFEP&#10;TENAFEP&#10;Examen d’État">' + esc(isNew ? '' : lines(cfg.exams)) + '</textarea></div>' +
      '<div class="field"><label>Niveaux (un par ligne, facultatif)</label><textarea id="ex-c-levels" class="text-input" rows="2">' + esc(isNew ? '' : lines(cfg.levels)) + '</textarea></div>' +
      '<div class="field"><label>Options / sections (une par ligne)</label><textarea id="ex-c-options" class="text-input" rows="4" placeholder="Scientifique&#10;Pédagogique">' + esc(isNew ? '' : lines(cfg.options)) + '</textarea></div>' +
      '<div class="field"><label>Matières (une par ligne)</label><textarea id="ex-c-subjects" class="text-input" rows="4" placeholder="Mathématiques&#10;Français">' + esc(isNew ? '' : lines(cfg.subjects)) + '</textarea></div>' +
      (cfg && cfg.starter ? '<p class="muted small" style="margin:0 0 10px">Ce pays vient de la liste de départ (noms d’examens réels, sans aucun document). Enregistre pour le modifier.</p>' : '') +
      '<button class="btn btn-primary btn-sm" type="button" id="ex-c-save">Enregistrer le pays</button> <span class="muted small" id="ex-c-msg"></span>';
    el('ex-c-sel').onchange = function () { var v = this.value; if (v === '__new') paintCountry(null); else loadCountry(v); };
    el('ex-c-save').onclick = saveCountry;
  }
  async function loadCountry(iso) {
    try { var r = await api('config_get', { country: iso }); S.cfgCache[iso] = r.config; S.cfgIso = iso; paintCountry(r.config); }
    catch (e) { msg('ex-c-msg', e.message, true); }
  }
  async function saveCountry() {
    var iso = (val('ex-c-iso') || '').trim().toUpperCase();
    msg('ex-c-msg', 'Enregistrement…');
    try {
      await api('config_save', { country: iso, name: val('ex-c-name'), enabled: val('ex-c-on') === '1', exams: val('ex-c-exams'), levels: val('ex-c-levels'), options: val('ex-c-options'), subjects: val('ex-c-subjects') });
      delete S.cfgCache[iso];
      await loadCountries(iso);
      msg('ex-c-msg', 'Pays enregistré.');
    } catch (e) { msg('ex-c-msg', e.message, true); }
  }
  async function loadCountries(select) {
    var r = await api('config_list');
    S.countries = r.countries || [];
    var has = function (c) { return S.countries.some(function (x) { return x.iso === c; }); };
    var iso = select || S.cfgIso || (has('CD') ? 'CD' : (S.countries[0] && S.countries[0].iso)) || '';
    if (iso) await loadCountry(iso); else paintCountry(null);
    paintDocFilters();
  }

  /* ---------------------------------------------------------------- documents */
  function paintDocFilters() {
    var host = el('ex-docs-box'); if (!host) return;
    host.innerHTML =
      '<div class="field"><label>Pays</label><select id="ex-f-c" class="text-input">' + countryOptions(S.filter.country, true, false) + '</select></div>' +
      '<div class="field"><label>État</label><select id="ex-f-s" class="text-input"><option value="">Tous</option><option value="published"' + (S.filter.status === 'published' ? ' selected' : '') + '>Publiés</option><option value="draft"' + (S.filter.status === 'draft' ? ' selected' : '') + '>Brouillons</option></select></div>' +
      '<div class="field"><label>Recherche</label><input id="ex-f-q" class="text-input" type="search" value="' + esc(S.filter.q) + '" placeholder="Titre, examen, matière, source…"></div>' +
      '<button class="btn btn-primary btn-sm" type="button" id="ex-new">Ajouter un document</button>' +
      '<div id="ex-list" style="margin-top:14px"></div>';
    el('ex-f-c').onchange = function () { S.filter.country = this.value; loadDocs(0); };
    el('ex-f-s').onchange = function () { S.filter.status = this.value; loadDocs(0); };
    el('ex-f-q').oninput = function () { S.filter.q = this.value; clearTimeout(S.qt); S.qt = setTimeout(function () { loadDocs(0); }, 350); };
    el('ex-new').onclick = function () { openForm(null); };
    loadDocs(0);
  }
  async function loadDocs(page, append) {
    var list = el('ex-list'); if (!list) return;
    if (!append) list.innerHTML = '<p class="muted small">Chargement…</p>';
    try {
      var r = await api('docs', { country: S.filter.country, status: S.filter.status, q: S.filter.q, page: page || 0 });
      var prev = append && S.docs ? S.docs.items : [];
      S.docs = { items: prev.concat(r.items || []), total: r.total || 0, page: r.page || 0, more: !!r.more };
      paintDocs();
    } catch (e) { list.innerHTML = '<p class="muted small" style="color:#b3261e">' + esc(e.message) + '</p>'; }
  }
  function trustLabel(t) { var f = TRUST.filter(function (x) { return x[0] === t; })[0]; return f ? f[1] : t; }
  function kindLabel(k) { var f = KINDS.filter(function (x) { return x[0] === k; })[0]; return f ? f[1] : k; }
  function paintDocs() {
    var list = el('ex-list'); if (!list || !S.docs) return;
    if (!S.docs.items.length) { list.innerHTML = '<p class="muted small">Aucun document pour ces critères.</p>'; return; }
    list.innerHTML = '<p class="muted small" style="margin:0 0 8px">' + S.docs.total + ' document(s)</p>' + S.docs.items.map(function (d) {
      var pub = d.status === 'published';
      var meta = [d.country, d.examName || d.exam, d.year, d.subjectName, d.optionName].filter(Boolean).map(esc).join(' · ');
      return '<div class="order-box" style="padding:12px;margin-bottom:10px"><b style="display:block">' + esc(d.title) + '</b>' +
        '<span class="muted small" style="display:block">' + meta + '</span>' +
        '<span class="muted small" style="display:block;margin:4px 0 8px">' + esc(kindLabel(d.kind)) + ' · ' + esc(trustLabel(d.trust)) + ' · <b style="color:' + (pub ? '#17863f' : '#6b7a99') + '">' + (pub ? 'Publié' : 'Brouillon') + '</b>' +
        (d.hasFile ? ' · fichier' : '') + (d.hasBody ? ' · texte' : '') + (d.qCount ? ' · ' + d.qCount + ' questions' : '') + '</span>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-outline btn-sm" type="button" data-ex="edit" data-id="' + esc(d.id) + '">Modifier</button>' +
        '<button class="btn btn-outline btn-sm" type="button" data-ex="' + (pub ? 'unpub' : 'pub') + '" data-id="' + esc(d.id) + '">' + (pub ? 'Retirer de la publication' : 'Publier') + '</button>' +
        '<button class="btn btn-outline btn-sm" type="button" data-ex="del" data-id="' + esc(d.id) + '" style="color:#b3261e;border-color:#b3261e">Supprimer</button></div></div>';
    }).join('') + (S.docs.more ? '<button class="btn btn-outline btn-sm" type="button" data-ex="more">Voir plus</button>' : '') + '<p class="muted small" id="ex-l-msg"></p>';
  }
  async function setStatus(id, status) {
    msg('ex-l-msg', 'Un instant…');
    try { await api('doc_status', { id: id, status: status }); await loadCountriesQuiet(); await loadDocs(0); msg('ex-l-msg', status === 'published' ? 'Document publié.' : 'Document retiré de la publication.'); }
    catch (e) { msg('ex-l-msg', e.message, true); alert(e.message); }
  }
  async function deleteDoc(id) {
    if (!confirm('Supprimer ce document pour toujours ? Les scores des élèves sur ce test disparaîtront aussi de la liste.')) return;
    try { await api('doc_delete', { id: id }); await loadCountriesQuiet(); await loadDocs(0); } catch (e) { alert(e.message); }
  }
  async function loadCountriesQuiet() { try { var r = await api('config_list'); S.countries = r.countries || []; } catch (e) { /* ignore */ } }

  /* ---------------------------------------------------------------- questions : texte <-> liste */
  // Format (une question par bloc, blocs séparés par une ligne vide) :
  //   Q: Combien font 1/2 + 1/4 ?
  //   A) 1/6
  //   B) 3/4 *          ← l'étoile * marque la bonne réponse
  //   C) 2/6
  //   Explication: On met au même dénominateur.
  function questionsToText(qs) {
    return (qs || []).map(function (q) {
      return 'Q: ' + q.q + '\n' + q.options.map(function (o, i) { return String.fromCharCode(65 + i) + ') ' + o + (i === q.answer ? ' *' : ''); }).join('\n') + (q.why ? '\nExplication: ' + q.why : '');
    }).join('\n\n');
  }
  function parseQuestions(text) {
    var blocks = String(text || '').replace(/\r/g, '').split(/\n\s*\n/).map(function (b) { return b.trim(); }).filter(Boolean), out = [];
    blocks.forEach(function (b, bi) {
      var n = bi + 1, q = { q: '', options: [], answer: -1, why: '' };
      b.split('\n').forEach(function (line) {
        line = line.trim(); if (!line) return;
        var m;
        if ((m = /^Q(?:uestion)?\s*\d*\s*[:.)]\s*(.+)$/i.exec(line))) q.q = m[1].trim();
        else if ((m = /^([A-D])\s*[).:]\s*(.+?)(\s*\*)?$/i.exec(line))) {
          var idx = m[1].toUpperCase().charCodeAt(0) - 65;
          if (idx !== q.options.length) throw new Error('Question ' + n + ' : les réponses doivent suivre l’ordre A, B, C, D.');
          q.options.push(m[2].trim()); if (m[3]) { if (q.answer >= 0) throw new Error('Question ' + n + ' : une seule bonne réponse (une seule étoile).'); q.answer = idx; }
        } else if ((m = /^(Explication|Pourquoi|Why)\s*:\s*(.+)$/i.exec(line))) q.why = m[2].trim();
        else throw new Error('Question ' + n + ' : ligne non comprise « ' + line.slice(0, 40) + ' ». Écris Q: …, puis A) … B) …, et Explication: …');
      });
      if (!q.q) throw new Error('Question ' + n + ' : écris la question après « Q: ».');
      if (q.options.length < 2) throw new Error('Question ' + n + ' : il faut au moins 2 réponses (A, B…).');
      if (q.answer < 0) throw new Error('Question ' + n + ' : marque la bonne réponse avec une étoile * à la fin de la ligne.');
      var o = { q: q.q, options: q.options, answer: q.answer }; if (q.why) o.why = q.why; out.push(o);
    });
    return out;
  }

  /* ---------------------------------------------------------------- formulaire document */
  async function cfgFor(iso) {
    if (!iso) return null;
    if (S.cfgCache[iso]) return S.cfgCache[iso];
    try { var r = await api('config_get', { country: iso }); S.cfgCache[iso] = r.config; return r.config; } catch (e) { return null; }
  }
  function dl(id, list) { return '<datalist id="' + id + '">' + (list || []).map(function (x) { return '<option value="' + esc(x.name) + '">'; }).join('') + '</datalist>'; }
  async function openForm(id) {
    var host = el('ex-form-box'); if (!host) return;
    var doc = { country: S.filter.country || (S.countries[0] && S.countries[0].iso) || '', year: new Date().getFullYear() - 1, kind: 'epreuve', trust: 'sourced', source: {}, questions: [] };
    if (id) {
      host.innerHTML = '<div class="order-box" style="margin-top:14px"><p class="muted small">Chargement…</p></div>';
      try { var r = await api('doc_get', { id: id }); doc = r.doc; } catch (e) { host.innerHTML = ''; alert(e.message); return; }
    }
    S.form = { id: id || '', fileUrl: doc.fileUrl || '', fileName: doc.fileName || '' };
    var cfg = await cfgFor(doc.country) || {};
    var src = doc.source || {};
    host.innerHTML =
      '<div class="order-box" style="margin-top:14px;border-color:#28374f" id="ex-form"><h3 style="margin:0 0 10px">' + (id ? 'Modifier le document' : 'Nouveau document') + (id && doc.status === 'published' ? ' (publié)' : ' (brouillon)') + '</h3>' +
      '<div class="field"><label>Pays</label><select id="ex-d-country" class="text-input">' + countryOptions(doc.country, false, false) + '</select></div>' +
      '<div class="field"><label>Titre</label><input id="ex-d-title" class="text-input" maxlength="140" value="' + esc(doc.title || '') + '" placeholder="Examen d’État 2023 — Mathématiques"></div>' +
      '<div class="field"><label>Examen</label><input id="ex-d-exam" class="text-input" list="ex-dl-exam" maxlength="80" value="' + esc(doc.examName || '') + '" placeholder="Examen d’État"></div>' +
      '<div class="field"><label>Année</label><input id="ex-d-year" class="text-input" type="number" min="1950" step="1" value="' + esc(doc.year || '') + '"></div>' +
      '<div class="field"><label>Option / section (facultatif)</label><input id="ex-d-option" class="text-input" list="ex-dl-option" maxlength="80" value="' + esc(doc.optionName || '') + '"></div>' +
      '<div class="field"><label>Matière (facultatif)</label><input id="ex-d-subject" class="text-input" list="ex-dl-subject" maxlength="80" value="' + esc(doc.subjectName || '') + '"></div>' +
      '<div class="field"><label>Niveau (facultatif)</label><input id="ex-d-level" class="text-input" list="ex-dl-level" maxlength="80" value="' + esc(doc.levelName || '') + '"></div>' +
      '<div class="field"><label>Session (facultatif, ex. Ordinaire, Rattrapage)</label><input id="ex-d-session" class="text-input" maxlength="40" value="' + esc(doc.session || '') + '"></div>' +
      '<div class="field"><label>Série (facultatif)</label><input id="ex-d-series" class="text-input" maxlength="40" value="' + esc(doc.series || '') + '"></div>' +
      '<span id="ex-dls">' + dl('ex-dl-exam', cfg.exams) + dl('ex-dl-option', cfg.options) + dl('ex-dl-subject', cfg.subjects) + dl('ex-dl-level', cfg.levels) + '</span>' +
      '<div class="field"><label>Type de document</label><select id="ex-d-kind" class="text-input">' + KINDS.map(function (k) { return '<option value="' + k[0] + '"' + (doc.kind === k[0] ? ' selected' : '') + '>' + esc(k[1]) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>Fiabilité (affichée aux élèves)</label><select id="ex-d-trust" class="text-input">' + TRUST.map(function (k) { return '<option value="' + k[0] + '"' + (doc.trust === k[0] ? ' selected' : '') + '>' + esc(k[1]) + '</option>'; }).join('') + '</select><p class="muted small" id="ex-d-trustnote"></p></div>' +
      '<div class="field"><label>Source — nom (ex. Ministère de l’EPST, EDUSTAT, site officiel)</label><input id="ex-d-sname" class="text-input" maxlength="120" value="' + esc(src.name || '') + '"></div>' +
      '<div class="field"><label>Source — lien https (facultatif)</label><input id="ex-d-surl" class="text-input" type="url" maxlength="300" value="' + esc(src.url || '') + '" placeholder="https://…"></div>' +
      '<div class="field"><label>Source — référence ou numéro (facultatif)</label><input id="ex-d-sref" class="text-input" maxlength="160" value="' + esc(src.ref || '') + '"></div>' +
      '<div class="field"><label>Résumé (une ou deux phrases, facultatif)</label><textarea id="ex-d-sum" class="text-input" rows="2" maxlength="400">' + esc(doc.summary || '') + '</textarea></div>' +
      '<div class="field"><label>Fichier (PDF ou image, 25 Mo maximum)</label><div id="ex-d-filebox"></div><input id="ex-d-file" type="file" accept="application/pdf,image/*" class="text-input"><div class="muted small" id="ex-d-fprog"></div></div>' +
      '<div class="field"><label>Texte du document (facultatif, 20 000 caractères maximum)</label><textarea id="ex-d-body" class="text-input" rows="6" maxlength="20000">' + esc(doc.body || '') + '</textarea></div>' +
      '<div class="field"><label>Questions du test (facultatif — obligatoire pour « Test » et « Simulation »)</label>' +
      '<textarea id="ex-d-qs" class="text-input" rows="10" placeholder="Q: Combien font 1/2 + 1/4 ?&#10;A) 1/6&#10;B) 3/4 *&#10;C) 2/6&#10;Explication: On met au même dénominateur.">' + esc(questionsToText(doc.questions)) + '</textarea>' +
      '<p class="muted small">Une question par bloc, séparés par une ligne vide. 2 à 4 réponses (A, B, C, D). Mets une étoile * à la fin de la bonne réponse. Les élèves ne voient jamais l’étoile : la correction se fait sur le serveur.</p></div>' +
      '<div class="field"><label>Durée du test en minutes (vide = calculée automatiquement)</label><input id="ex-d-time" class="text-input" type="number" min="0" max="240" step="1" value="' + esc(doc.timeLimitMin || '') + '"></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn btn-primary btn-sm" type="button" data-ex="save">Enregistrer</button>' +
      (doc.status === 'published' ? '' : '<button class="btn btn-outline btn-sm" type="button" data-ex="savepub">Enregistrer et publier</button>') +
      '<button class="btn btn-outline btn-sm" type="button" data-ex="cancel">Annuler</button></div><p class="muted small" id="ex-d-msg" style="margin-top:8px"></p></div>';
    var f = el('ex-form'); if (f && f.scrollIntoView) f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    paintFile(); trustNote();
    el('ex-d-trust').onchange = trustNote;
    el('ex-d-file').onchange = uploadFile;
    el('ex-d-country').onchange = async function () {
      var c = await cfgFor(this.value) || {}; var h = el('ex-dls');
      if (h) h.innerHTML = dl('ex-dl-exam', c.exams) + dl('ex-dl-option', c.options) + dl('ex-dl-subject', c.subjects) + dl('ex-dl-level', c.levels);
    };
  }
  function trustNote() { var t = val('ex-d-trust'), f = TRUST.filter(function (x) { return x[0] === t; })[0]; var n = el('ex-d-trustnote'); if (n && f) n.textContent = f[2]; }
  function paintFile() {
    var b = el('ex-d-filebox'); if (!b || !S.form) return;
    b.innerHTML = S.form.fileUrl ? '<p class="muted small" style="margin:0 0 6px">Fichier envoyé : <a href="' + esc(S.form.fileUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(S.form.fileName || 'ouvrir') + '</a> ' +
      '<button type="button" class="btn btn-outline btn-sm" data-ex="rmfile">Retirer</button></p>' : '';
  }
  async function uploadFile() {
    var inp = el('ex-d-file'), f = inp && inp.files && inp.files[0]; if (!f || !S.form) return;
    var prog = el('ex-d-fprog'); if (prog) prog.textContent = 'Envoi… 0 %';
    try {
      var r = await uploadFileToStorage(f, 'exam-docs', { maxSizeMB: 25, onProgress: function (p) { if (prog) prog.textContent = 'Envoi… ' + p + ' %'; } });
      S.form.fileUrl = r.url; S.form.fileName = f.name.slice(0, 120); if (prog) prog.textContent = 'Fichier envoyé. N’oublie pas d’enregistrer.'; paintFile();
    } catch (e) { if (prog) prog.textContent = ''; msg('ex-d-msg', e.message, true); }
    if (inp) inp.value = '';
  }
  function collect() {
    var qs = parseQuestions(val('ex-d-qs'));
    return {
      country: val('ex-d-country'), title: val('ex-d-title').trim(), exam: val('ex-d-exam').trim(), year: parseInt(val('ex-d-year'), 10), option: val('ex-d-option').trim(), subject: val('ex-d-subject').trim(),
      level: val('ex-d-level').trim(), session: val('ex-d-session').trim(), series: val('ex-d-series').trim(), kind: val('ex-d-kind'), trust: val('ex-d-trust'),
      source: { name: val('ex-d-sname').trim(), url: val('ex-d-surl').trim(), ref: val('ex-d-sref').trim() }, summary: val('ex-d-sum').trim(),
      fileUrl: S.form.fileUrl, fileName: S.form.fileName, body: val('ex-d-body'), questions: qs, timeLimitMin: parseInt(val('ex-d-time'), 10) || 0
    };
  }
  async function saveDoc(publish) {
    if (S.busy || !S.form) return; S.busy = true;
    msg('ex-d-msg', 'Enregistrement…');
    try {
      var doc = collect();
      var r = await api('doc_save', { id: S.form.id, doc: doc });
      if (publish) await api('doc_status', { id: r.id, status: 'published' });
      msg('ex-d-msg', publish ? 'Document enregistré et publié.' : 'Document enregistré.');
      await loadCountriesQuiet(); await loadDocs(0);
      if (publish || !S.form.id) { S.form = null; var h = el('ex-form-box'); if (h) h.innerHTML = ''; }
    } catch (e) { msg('ex-d-msg', e.message, true); }
    S.busy = false;
  }

  /* ---------------------------------------------------------------- clics */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#admin-exams-box [data-ex]'); if (!b) return;
    var a = b.getAttribute('data-ex'), id = b.getAttribute('data-id');
    if (a === 'edit') openForm(id);
    else if (a === 'pub') setStatus(id, 'published');
    else if (a === 'unpub') setStatus(id, 'draft');
    else if (a === 'del') deleteDoc(id);
    else if (a === 'more') loadDocs(S.docs ? S.docs.page + 1 : 0, true);
    else if (a === 'save') saveDoc(false);
    else if (a === 'savepub') saveDoc(true);
    else if (a === 'cancel') { S.form = null; var h = el('ex-form-box'); if (h) h.innerHTML = ''; }
    else if (a === 'rmfile') { if (S.form) { S.form.fileUrl = ''; S.form.fileName = ''; paintFile(); } }
  });

  window.loadExamsAdmin = async function () {
    if (!box()) return;
    shell();
    try { await loadCountries(); }
    catch (e) { var b = box(); if (b) b.innerHTML = '<div class="order-box"><p class="muted small" style="color:#b3261e;margin:0">' + esc(e.message) + '</p></div>'; }
  };
  // Pour les tests et le débogage : lecture/écriture du format des questions.
  window.__cnExamAdmin = { parseQuestions: parseQuestions, questionsToText: questionsToText };
})();
