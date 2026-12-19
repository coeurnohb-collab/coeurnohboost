// api/_lib/exam-library.js
// Bibliothèque d'examens : pays → examen → année → option → matière (épreuves, corrigés, explications, exercices, simulations, tests chronométrés).
// Branchée dans api/_lib/payments-core.js (actions exam_lib et exam_admin) : aucune nouvelle fonction serverless (limite de 12).
// Collections ÉCRITES PAR LE SERVEUR SEULEMENT (aucune règle Firestore à ouvrir) :
//   exam_countries/{ISO}   structure d'un pays : nom, examens, niveaux, options, matières (modifiable par l'admin, rien n'est figé dans le code)
//   exam_docs/{id}         documents. Les bonnes réponses et les explications des questions ne sortent JAMAIS avant la correction.
//   exam_results/{id_uid}  meilleur score d'un élève sur un test
//
// RÈGLES DE FIABILITÉ (jamais d'invention) : chaque document porte un niveau de confiance affiché à l'élève :
//   official  = document officiel vérifié (source ou référence OBLIGATOIRE)
//   sourced   = archive provenant d'une source identifiée (nom de la source OBLIGATOIRE)
//   training  = sujet pédagogique créé pour l'entraînement (jamais présenté comme officiel)
//   proposed  = corrigé ou explication proposé par la plateforme
//   pending   = document en attente de vérification
// Pour une année qui n'a pas encore eu lieu, seuls « training » et « pending » sont acceptés : aucun sujet officiel n'existe avant sa publication réelle.
const L = require('./academy-learning');

const TRUST = ['official', 'sourced', 'training', 'proposed', 'pending'];
const KINDS = ['epreuve', 'corrige', 'explication', 'exercices', 'simulation', 'test'];
const STATUSES = ['draft', 'published'];
const MAX_Q = 60, MAX_BODY = 20000, PAGE = 20, SCAN_MAX = 600, CACHE_MS = 60000, MAX_LIST = 80;
const ISO_RE = /^[A-Z]{2}$/;
const DOC_ID_RE = /^[A-Za-z0-9]{10,40}$/;

// Structure de DÉPART (noms d'examens nationaux réels, à adapter par l'administrateur). Elle ne contient AUCUN document :
// un pays sans documents publiés affiche « bientôt ». Dès que l'admin enregistre un pays, sa version remplace celle-ci.
const GENERAL_SUBJECTS = ['Français', 'Mathématiques', 'Physique', 'Chimie', 'Biologie', 'Anglais', 'Histoire', 'Géographie', 'Informatique'];
const STARTER = {
  CD: { name: 'République démocratique du Congo', exams: ['ENAFEP', 'TENAFEP', 'Examen d’État', 'Examens nationaux', 'Épreuves provinciales'],
    options: ['Scientifique', 'Commerciale et gestion', 'Pédagogique', 'Littéraire', 'Technique'], subjects: GENERAL_SUBJECTS.concat(['Pédagogie générale', 'Comptabilité', 'Économie', 'Éducation civique et morale']), levels: [] },
  UG: { name: 'Ouganda', exams: ['PLE', 'UCE', 'UACE'], options: [], subjects: ['English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'History', 'Geography'], levels: [] },
  CM: { name: 'Cameroun', exams: ['CEPE', 'BEPC', 'Probatoire', 'Baccalauréat', 'GCE Ordinary Level', 'GCE Advanced Level'], options: [], subjects: GENERAL_SUBJECTS, levels: [] },
  SN: { name: 'Sénégal', exams: ['CFEE', 'BFEM', 'Baccalauréat'], options: [], subjects: GENERAL_SUBJECTS, levels: [] },
  CI: { name: 'Côte d’Ivoire', exams: ['CEPE', 'BEPC', 'Baccalauréat'], options: [], subjects: GENERAL_SUBJECTS, levels: [] },
  FR: { name: 'France', exams: ['Diplôme national du brevet', 'Baccalauréat'], options: [], subjects: GENERAL_SUBJECTS, levels: [] },
  BE: { name: 'Belgique', exams: ['CEB', 'CE1D', 'CESS'], options: [], subjects: GENERAL_SUBJECTS, levels: [] },
  CA: { name: 'Canada', exams: ['Examens provinciaux'], options: [], subjects: GENERAL_SUBJECTS, levels: [] },
  US: { name: 'États-Unis', exams: ['SAT', 'ACT', 'AP Exams', 'GED'], options: [], subjects: ['English', 'Mathematics', 'Science', 'History'], levels: [] },
  GB: { name: 'Royaume-Uni', exams: ['GCSE', 'A-Level'], options: [], subjects: ['English', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'History', 'Geography'], levels: [] }
};

/* ---------------- petits outils ---------------- */
const norm = (v) => String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanBody = (v) => String(v == null ? '' : v).replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, ' ').trim().slice(0, MAX_BODY);
function slug(v) { return norm(v).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40); }
function pretty(id) { const s = String(id || '').replace(/-/g, ' ').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
function httpsUrl(v, max) { const s = String(v == null ? '' : v).trim(); return s.length <= (max || 300) && /^https:\/\/[^\s<>"']+$/i.test(s) ? s : ''; }
function cleanIso(v) { const s = String(v == null ? '' : v).trim().toUpperCase(); return ISO_RE.test(s) ? s : ''; }

// Liste de noms (tableau ou texte « un par ligne ») → [{id, name}] sans doublon.
function cleanList(raw, maxItems, maxLen) {
  const arr = Array.isArray(raw) ? raw : String(raw == null ? '' : raw).split(/\r?\n/);
  const out = [], seen = new Set();
  arr.forEach((x) => {
    const name = clean(typeof x === 'object' && x ? x.name : x, maxLen || 80); const id = slug(name);
    if (!name || !id || seen.has(id)) return; seen.add(id); out.push({ id, name });
  });
  if (out.length > (maxItems || MAX_LIST)) throw new Error('Trop d’éléments dans une liste (maximum ' + (maxItems || MAX_LIST) + ').');
  return out;
}
const nameOf = (list, id) => { const f = (list || []).find((x) => x.id === id); return f ? f.name : pretty(id); };
const orderOf = (list, id) => { const i = (list || []).findIndex((x) => x.id === id); return i < 0 ? 9999 : i; };

function configFromStarter(iso) {
  const s = STARTER[iso]; if (!s) return null;
  return { iso, name: s.name, enabled: true, starter: true, exams: cleanList(s.exams), levels: cleanList(s.levels), options: cleanList(s.options), subjects: cleanList(s.subjects) };
}

function createExamLibrary({ db, admin, ADMIN_UID }) {
  const now = () => new Date().toISOString();
  const currentYear = () => new Date().getUTCFullYear();
  const FV = () => admin.firestore.FieldValue;
  const colC = () => db.collection('exam_countries');
  const colD = () => db.collection('exam_docs');
  const colR = () => db.collection('exam_results');

  /* ---------- structure des pays (cache 60 s) ---------- */
  let cfgCache = { at: 0, map: null };
  async function loadConfigs(t) {
    if (cfgCache.map && t - cfgCache.at < CACHE_MS && t >= cfgCache.at) return cfgCache.map;
    const map = {};
    Object.keys(STARTER).forEach((iso) => { map[iso] = configFromStarter(iso); });
    const snap = await colC().limit(200).get();
    (snap.docs || []).forEach((d) => {
      const v = d.data() || {}; if (!ISO_RE.test(d.id)) return;
      map[d.id] = { iso: d.id, name: clean(v.name, 80) || (map[d.id] && map[d.id].name) || d.id, enabled: v.enabled !== false, starter: false,
        exams: Array.isArray(v.exams) ? v.exams : [], levels: Array.isArray(v.levels) ? v.levels : [], options: Array.isArray(v.options) ? v.options : [], subjects: Array.isArray(v.subjects) ? v.subjects : [] };
    });
    cfgCache = { at: t, map };
    return map;
  }

  /* ---------- documents publiés d'un pays (cache 60 s par pays) ---------- */
  const docCache = {};
  const resetCaches = () => { cfgCache = { at: 0, map: null }; Object.keys(docCache).forEach((k) => { delete docCache[k]; }); countCache = { at: 0, map: null }; };
  const row = (id, v) => Object.assign({ id }, v);
  async function loadDocs(iso, t) {
    const c = docCache[iso]; if (c && t - c.at < CACHE_MS && t >= c.at) return c.rows;
    const snap = await colD().where('country', '==', iso).where('status', '==', 'published').limit(SCAN_MAX).get();
    const rows = (snap.docs || []).map((d) => row(d.id, d.data() || {}));
    docCache[iso] = { at: t, rows };
    return rows;
  }
  let countCache = { at: 0, map: null };
  async function countsByCountry(t) {
    if (countCache.map && t - countCache.at < CACHE_MS && t >= countCache.at) return countCache.map;
    const snap = await colD().where('status', '==', 'published').limit(3000).get();
    const map = {}; (snap.docs || []).forEach((d) => { const c = (d.data() || {}).country; if (c) map[c] = (map[c] || 0) + 1; });
    countCache = { at: t, map };
    return map;
  }

  /* ---------- vue publique d'un document : jamais de bonnes réponses ---------- */
  function light(r, cfg) {
    const src = r.source || {};
    return {
      id: r.id, title: r.title || '', summary: r.summary || '', country: r.country,
      exam: r.exam || '', examName: nameOf(cfg && cfg.exams, r.exam), year: r.year | 0,
      option: r.option || '', optionName: r.option ? nameOf(cfg && cfg.options, r.option) : '',
      subject: r.subject || '', subjectName: r.subject ? nameOf(cfg && cfg.subjects, r.subject) : '',
      level: r.level || '', levelName: r.level ? nameOf(cfg && cfg.levels, r.level) : '',
      session: r.session || '', series: r.series || '', kind: r.kind, trust: r.trust,
      hasFile: !!r.fileUrl, hasBody: !!r.body, qCount: Array.isArray(r.questions) ? r.questions.length : 0, timeLimitMin: r.timeLimitMin | 0,
      source: { name: src.name || '', url: src.url || '', ref: src.ref || '' }
    };
  }

  const FILTERS = ['exam', 'year', 'option', 'subject', 'level', 'kind', 'trust'];
  function facet(rows, key, filters, cfg) {
    const subset = rows.filter((r) => FILTERS.every((k) => k === key || !filters[k] || String(r[k]) === String(filters[k])));
    const counts = {}; subset.forEach((r) => { const v = r[key]; if (v === '' || v == null) return; counts[v] = (counts[v] || 0) + 1; });
    const list = { exam: cfg && cfg.exams, option: cfg && cfg.options, subject: cfg && cfg.subjects, level: cfg && cfg.levels }[key];
    const out = Object.keys(counts).map((v) => ({ id: String(v), name: list ? nameOf(list, v) : String(v), n: counts[v] }));
    if (key === 'year') out.sort((a, b) => Number(b.id) - Number(a.id));
    else if (list) out.sort((a, b) => orderOf(list, a.id) - orderOf(list, b.id) || a.name.localeCompare(b.name));
    else out.sort((a, b) => b.n - a.n || a.id.localeCompare(b.id));
    return out;
  }

  /* ======================= ÉLÈVES ======================= */
  async function countries(t) {
    const [cfgs, counts] = await Promise.all([loadConfigs(t), countsByCountry(t)]);
    const items = Object.keys(cfgs).map((k) => cfgs[k]).filter((c) => c.enabled !== false || counts[c.iso])
      .map((c) => ({ iso: c.iso, name: c.name, n: counts[c.iso] || 0, exams: (c.exams || []).slice(0, 6).map((e) => e.name) }));
    items.sort((a, b) => (b.n - a.n) || a.name.localeCompare(b.name));
    return { success: true, countries: items, trust: TRUST, kinds: KINDS };
  }

  async function search(body, t) {
    const iso = cleanIso(body.country); if (!iso) throw new Error('Choisis un pays.');
    const cfgs = await loadConfigs(t), cfg = cfgs[iso] || { iso, name: iso, exams: [], levels: [], options: [], subjects: [] };
    const rows = await loadDocs(iso, t);
    const f = {};
    FILTERS.forEach((k) => { const v = body[k]; if (v !== undefined && v !== null && v !== '') f[k] = k === 'year' ? String(parseInt(v, 10) || '') : String(v).slice(0, 60); });
    const terms = norm(clean(body.q, 80)).split(/\s+/).filter(Boolean);
    const hay = (r) => norm([r.title, r.summary, nameOf(cfg.exams, r.exam), r.option ? nameOf(cfg.options, r.option) : '', r.subject ? nameOf(cfg.subjects, r.subject) : '', (r.source || {}).name, r.session, r.series].join(' '));
    const list = rows.filter((r) => FILTERS.every((k) => !f[k] || String(r[k]) === f[k]) && (!terms.length || terms.every((w) => hay(r).includes(w))));
    list.sort((a, b) => (b.year - a.year) || (orderOf(cfg.exams, a.exam) - orderOf(cfg.exams, b.exam)) || String(a.title).localeCompare(String(b.title)));
    const page = Math.max(0, Math.min(100, parseInt(body.page, 10) || 0));
    const facets = {}; FILTERS.forEach((k) => { facets[k] = facet(rows.filter((r) => !terms.length || terms.every((w) => hay(r).includes(w))), k, f, cfg); });
    return { success: true, country: { iso, name: cfg.name, starter: !!cfg.starter }, total: list.length, page, more: (page + 1) * PAGE < list.length,
      items: list.slice(page * PAGE, page * PAGE + PAGE).map((r) => light(r, cfg)), facets, kinds: KINDS, trust: TRUST };
  }

  async function loadDoc(id) {
    if (!DOC_ID_RE.test(String(id || ''))) throw new Error('Document invalide.');
    const snap = await colD().doc(id).get();
    if (!snap.exists) throw new Error('Ce document n’existe pas.');
    return row(id, snap.data() || {});
  }

  async function get(uid, body, t) {
    const r = await loadDoc(body.id);
    if (r.status !== 'published' && uid !== ADMIN_UID) throw new Error('Ce document n’est pas disponible.');
    const cfgs = await loadConfigs(t), cfg = cfgs[r.country];
    const out = Object.assign(light(r, cfg), { success: true, body: r.body || '', fileUrl: r.fileUrl || '', fileName: r.fileName || '', status: r.status, verifiedAt: r.verifiedAt || '',
      questions: (r.questions || []).map((q) => ({ q: q.q, options: q.options })), timeLimit: r.timeLimitMin ? r.timeLimitMin : (r.questions && r.questions.length ? Math.max(5, Math.ceil(r.questions.length * 1.5)) : 0) });
    const best = await colR().doc(`${r.id}_${uid}`).get();
    if (best.exists) { const b = best.data() || {}; out.myBest = { best: b.best | 0, attempts: b.attempts | 0 }; }
    return out;
  }

  // Correction : les réponses sont envoyées au serveur, qui renvoie le score et la correction détaillée (la bonne réponse seulement pour les erreurs).
  async function grade(uid, body) {
    const r = await loadDoc(body.id);
    if (r.status !== 'published') throw new Error('Ce document n’est pas disponible.');
    const qs = r.questions || []; if (!qs.length) throw new Error('Ce document n’a pas de questions.');
    const answers = Array.isArray(body.answers) ? body.answers.slice(0, qs.length).map((x) => (Number.isInteger(x) ? x : -1)) : [];
    const g = L.gradeQuiz(qs, answers);
    const review = L.buildReview(qs, answers);
    const ref = colR().doc(`${r.id}_${uid}`);
    const prev = await ref.get(); const p = prev.exists ? (prev.data() || {}) : {};
    const best = Math.max(p.best | 0, g.scorePct), attempts = (p.attempts | 0) + 1;
    await ref.set({ docId: r.id, uid, best, last: g.scorePct, attempts, updatedAt: now() });
    return { success: true, correct: g.correct, total: g.total, scorePct: g.scorePct, passed: g.passed, best, attempts, review, elapsedSec: Math.max(0, Math.min(86400, parseInt(body.elapsedSec, 10) || 0)) };
  }

  async function lib(uid, body, t) {
    if (!uid) throw new Error('Connecte-toi pour continuer.');
    const op = String(body && body.op || '');
    const tt = t == null ? Date.now() : t;
    if (op === 'countries') return countries(tt);
    if (op === 'search') return search(body, tt);
    if (op === 'get') return get(uid, body, tt);
    if (op === 'grade') return grade(uid, body);
    throw new Error('Action inconnue.');
  }

  /* ======================= ADMINISTRATEUR ======================= */
  function cleanSource(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    return { name: clean(s.name, 120), url: httpsUrl(s.url, 300), ref: clean(s.ref, 160) };
  }

  // Valide et nettoie un document ; renvoie l'objet prêt à enregistrer (sans id ni dates).
  function sanitizeDoc(raw) {
    const d = raw && typeof raw === 'object' ? raw : {};
    const country = cleanIso(d.country); if (!country) throw new Error('Choisis le pays (2 lettres, ex. CD).');
    const title = clean(d.title, 140); if (title.length < 3) throw new Error('Donne un titre au document (3 caractères minimum).');
    const exam = slug(clean(d.exam, 80)); if (!exam) throw new Error('Indique l’examen (ex. Examen d’État).');
    const year = parseInt(d.year, 10);
    if (!Number.isInteger(year) || year < 1950 || year > currentYear() + 10) throw new Error('Année invalide.');
    const kind = KINDS.includes(d.kind) ? d.kind : ''; if (!kind) throw new Error('Choisis le type de document.');
    const trust = TRUST.includes(d.trust) ? d.trust : ''; if (!trust) throw new Error('Choisis le niveau de fiabilité du document.');
    const source = cleanSource(d.source);
    // Honnêteté : pas d'« officiel » sans référence, pas d'archive « sourcée » sans source, pas de sujet officiel pour une année qui n'a pas eu lieu.
    if (year > currentYear() && trust !== 'training' && trust !== 'pending') throw new Error('Aucun sujet officiel n’existe pour une année qui n’a pas encore eu lieu : choisis « Sujet d’entraînement » ou « En attente de vérification ».');
    if (trust === 'official' && !(source.name || source.url || source.ref)) throw new Error('Un document officiel vérifié doit avoir sa source ou sa référence (nom, lien ou numéro).');
    if (trust === 'sourced' && !source.name) throw new Error('Une archive « source identifiée » doit indiquer le nom de la source.');
    let fileUrl = '', fileName = '';
    if (d.fileUrl) { if (!L.isCloudinaryUrl(d.fileUrl)) throw new Error('Le fichier doit être envoyé depuis l’application.'); fileUrl = String(d.fileUrl); fileName = clean(d.fileName, 120); }
    const body = cleanBody(d.body);
    let questions = [];
    if (Array.isArray(d.questions) && d.questions.length) questions = L.sanitizeQuestions(d.questions, MAX_Q);
    let timeLimitMin = parseInt(d.timeLimitMin, 10) || 0;
    if (timeLimitMin < 0 || timeLimitMin > 240) throw new Error('Durée du test : entre 1 et 240 minutes.');
    if (!questions.length) timeLimitMin = 0;
    if ((kind === 'simulation' || kind === 'test') && !questions.length) throw new Error('Un test ou une simulation doit avoir des questions.');
    return { country, title, summary: clean(d.summary, 400), exam, examName: clean(d.exam, 80), option: slug(clean(d.option, 80)), optionName: clean(d.option, 80),
      subject: slug(clean(d.subject, 80)), subjectName: clean(d.subject, 80), level: slug(clean(d.level, 80)), levelName: clean(d.level, 80), year,
      session: clean(d.session, 40), series: clean(d.series, 40), kind, trust, source, fileUrl, fileName, body, questions, timeLimitMin };
  }
  function publishable(x) {
    if (!x.fileUrl && !x.body && !(x.questions && x.questions.length)) throw new Error('Ajoute le fichier, le texte ou les questions avant de publier.');
  }

  // Les noms saisis par l'admin enrichissent la structure du pays (examens, options, matières, niveaux) : la liste se construit toute seule.
  async function learnNames(country, x, t) {
    const cfgs = await loadConfigs(t); const cur = cfgs[country] || { iso: country, name: country, enabled: true, exams: [], levels: [], options: [], subjects: [] };
    const next = { exams: cur.exams.slice(), levels: cur.levels.slice(), options: cur.options.slice(), subjects: cur.subjects.slice() };
    let changed = false;
    [['exams', x.exam, x.examName], ['options', x.option, x.optionName], ['subjects', x.subject, x.subjectName], ['levels', x.level, x.levelName]].forEach(([k, id, name]) => {
      if (id && name && !next[k].some((e) => e.id === id)) { next[k].push({ id, name }); changed = true; }
    });
    if (!changed) return;
    await colC().doc(country).set({ iso: country, name: cur.name, enabled: cur.enabled !== false, exams: next.exams.slice(0, MAX_LIST), levels: next.levels.slice(0, MAX_LIST), options: next.options.slice(0, MAX_LIST), subjects: next.subjects.slice(0, MAX_LIST), updatedAt: now() }, { merge: true });
  }
  const stored = (x) => { const o = Object.assign({}, x); delete o.examName; delete o.optionName; delete o.subjectName; delete o.levelName; return o; };

  async function adminOp(uid, body, t) {
    if (uid !== ADMIN_UID) throw new Error('Action réservée à l’administrateur.');
    const op = String(body && body.op || ''); const tt = t == null ? Date.now() : t;

    if (op === 'config_list') {
      const cfgs = await loadConfigs(tt); const counts = await countsByCountry(tt);
      return { success: true, countries: Object.keys(cfgs).map((k) => cfgs[k]).map((c) => ({ iso: c.iso, name: c.name, enabled: c.enabled !== false, starter: !!c.starter, n: counts[c.iso] || 0 })).sort((a, b) => a.name.localeCompare(b.name)) };
    }
    if (op === 'config_get') {
      const iso = cleanIso(body.country); if (!iso) throw new Error('Pays invalide.');
      const c = (await loadConfigs(tt))[iso] || { iso, name: '', enabled: true, exams: [], levels: [], options: [], subjects: [] };
      return { success: true, config: { iso, name: c.name, enabled: c.enabled !== false, starter: !!c.starter, exams: c.exams, levels: c.levels, options: c.options, subjects: c.subjects } };
    }
    if (op === 'config_save') {
      const iso = cleanIso(body.country); if (!iso) throw new Error('Pays invalide (2 lettres, ex. CD).');
      const name = clean(body.name, 80); if (name.length < 2) throw new Error('Donne le nom du pays.');
      const doc = { iso, name, enabled: body.enabled !== false, exams: cleanList(body.exams, MAX_LIST), levels: cleanList(body.levels, MAX_LIST), options: cleanList(body.options, MAX_LIST), subjects: cleanList(body.subjects, MAX_LIST), updatedAt: now() };
      await colC().doc(iso).set(doc);
      resetCaches();
      return { success: true, config: doc };
    }
    if (op === 'docs') {
      const iso = cleanIso(body.country);
      let q = colD(); if (iso) q = q.where('country', '==', iso);
      if (STATUSES.includes(body.status)) q = q.where('status', '==', body.status);
      const snap = await q.limit(SCAN_MAX).get();
      const cfgs = await loadConfigs(tt); const terms = norm(clean(body.q, 80)).split(/\s+/).filter(Boolean);
      let rows = (snap.docs || []).map((d) => row(d.id, d.data() || {}));
      if (terms.length) rows = rows.filter((r) => terms.every((w) => norm([r.title, r.examName, r.subjectName, r.optionName, (r.source || {}).name].join(' ')).includes(w)));
      rows.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      const page = Math.max(0, Math.min(100, parseInt(body.page, 10) || 0));
      return { success: true, total: rows.length, page, more: (page + 1) * PAGE < rows.length,
        items: rows.slice(page * PAGE, page * PAGE + PAGE).map((r) => Object.assign(light(r, cfgs[r.country]), { status: r.status, updatedAt: r.updatedAt || '' })) };
    }
    if (op === 'doc_get') {
      const r = await loadDoc(body.id); const cfg = (await loadConfigs(tt))[r.country] || {};
      return { success: true, doc: Object.assign({}, r, { examName: nameOf(cfg.exams, r.exam), optionName: r.option ? nameOf(cfg.options, r.option) : '', subjectName: r.subject ? nameOf(cfg.subjects, r.subject) : '', levelName: r.level ? nameOf(cfg.levels, r.level) : '' }) };
    }
    if (op === 'doc_save') {
      const x = sanitizeDoc(body.doc);
      const id = body.id ? String(body.id) : '';
      let prev = null;
      if (id) { prev = await loadDoc(id); }
      const ref = id ? colD().doc(id) : colD().doc();
      const status = prev ? prev.status : 'draft';
      if (status === 'published') publishable(x);
      const doc = Object.assign(stored(x), { status, updatedAt: now(), createdAt: prev ? (prev.createdAt || now()) : now(), createdBy: prev ? (prev.createdBy || uid) : uid });
      // « Vérifié » = l'administrateur a enregistré le document comme officiel avec sa source ; la date de vérification est posée par le serveur.
      if (x.trust === 'official') { doc.verifiedAt = (prev && prev.trust === 'official' && prev.verifiedAt) || now(); doc.verifiedBy = uid; }
      else if (prev) { doc.verifiedAt = FV().delete(); doc.verifiedBy = FV().delete(); }
      await ref.set(doc, { merge: true });
      await learnNames(x.country, x, tt);
      resetCaches();
      return { success: true, id: ref.id, status };
    }
    if (op === 'doc_status') {
      const r = await loadDoc(body.id); const status = body.status;
      if (!STATUSES.includes(status)) throw new Error('Statut invalide.');
      if (status === 'published') { const x = sanitizeDoc(r); publishable(x); }
      await colD().doc(r.id).set({ status, updatedAt: now(), publishedAt: status === 'published' ? now() : FV().delete() }, { merge: true });
      resetCaches();
      return { success: true, id: r.id, status };
    }
    if (op === 'doc_delete') {
      const r = await loadDoc(body.id);
      await colD().doc(r.id).delete();
      resetCaches();
      return { success: true, id: r.id };
    }
    throw new Error('Action inconnue.');
  }

  return { lib, adminOp, countries, search, get, grade, _t: { resetCaches } };
}

module.exports = { createExamLibrary, TRUST, KINDS, STATUSES, STARTER, slug, norm, cleanList, MAX_Q, MAX_BODY, PAGE };
