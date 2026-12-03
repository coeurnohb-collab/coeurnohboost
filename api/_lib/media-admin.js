// api/_lib/media-admin.js
// Outils de l'administrateur pour l'onglet « Vitrine & médias » (actions réservées à l'administrateur) :
//   • media_stats  : vues et clics de chaque média (page d'accueil / moteurs de recherche), avec totaux, provenance et passages des robots ;
//   • media_index  : prévient les moteurs qui acceptent IndexNow (Bing, Yandex, Seznam, Naver, Yep…) que la galerie a changé ;
//   • media_check  : « Tester mes pages » : le serveur ouvre lui-même le plan du site, la galerie, une page de média et le fichier de clé,
//                    et dit en français ce qui répond bien et ce qui ne répond pas (404, 500…).
// Module partagé : ce n'est PAS une fonction Vercel (il est appelé par api/payments-actions.js).
'use strict';

const mediaSeo = require('./media-seo');
const mediaStats = require('./media-stats');
// Actualités : facultatif (si le fichier manque un instant, tout le reste continue de fonctionner).
let newsSeo = null;
try { newsSeo = require('./news-seo'); } catch (e) { console.error('[media-admin] news-seo indisponible:', e && e.message); }

const ORIGIN = mediaSeo.ORIGIN;

function sumInto(a, b) { Object.keys(b).forEach((k) => { if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; }); }

// Totaux de tous les médias (pure : testée sans réseau).
function totalsOf(stats, items) {
  const t = { home: { views: 0, clicks: 0, d1: 0, d7: 0, d30: 0, c7: 0 }, gallery: { views: 0, clicks: 0, shares: 0, search: 0, d1: 0, d7: 0, d30: 0, q7: 0 }, src: {}, bots: {} };
  (items || []).forEach((it) => {
    const s = stats[it.id];
    if (!s) return;
    if (it.home) sumInto(t.home, s.home);
    if (it.gallery) {
      const g = Object.assign({}, s.gallery); delete g.src; delete g.bots;
      sumInto(t.gallery, g);
      Object.keys(s.gallery.src || {}).forEach((k) => { t.src[k] = (t.src[k] || 0) + s.gallery.src[k]; });
      Object.keys(s.gallery.bots || {}).forEach((k) => {
        const b = s.gallery.bots[k];
        const cur = t.bots[k] || { n: 0, at: '' };
        cur.n += b.n; if (b.at > cur.at) cur.at = b.at; t.bots[k] = cur;
      });
    }
  });
  return t;
}

// Conseil en français pour un code de réponse.
function hintFor(status, kind) {
  if (!status) return 'Le serveur ne répond pas (délai dépassé). Réessaie dans une minute ; si ça continue, regarde Vercel › Deployments.';
  if (status === 404) return kind === 'key'
    ? 'Le fichier de clé est absent. Dépose à nouveau les fichiers .txt (clé IndexNow) à la racine du projet GitHub.'
    : 'Cette adresse n’existe pas sur le site en ligne. Dépose à nouveau vercel.json et api/render-site.js, attends 2 minutes que Vercel finisse son déploiement, puis reteste.';
  if (status === 503) return 'Le site est en cours de mise à jour (Vercel déploie). Attends 2 minutes puis reteste.';
  if (status >= 500) return 'Le serveur a rencontré une erreur. Ouvre Vercel › Logs pour lire le message, ou dépose à nouveau api/render-site.js et api/_lib/media-seo.js.';
  if (status >= 300 && status < 400) return 'Cette adresse redirige ailleurs : Google préfère l’adresse finale.';
  return 'Réponse inattendue (' + status + ').';
}

function createMediaAdmin({ db, admin, ADMIN_UID, fetchImpl, seoLib }) {
  function needAdmin(uid) { if (uid !== ADMIN_UID) throw new Error('Accès réservé à l’administrateur.'); }

  async function loadItems() {
    const d = await db.collection('pricing').doc('media_center').get();
    return mediaSeo.sanitizeConfig(d.exists ? d.data() : null).items;
  }

  async function loadNews() {
    if (!newsSeo) return [];
    try {
      const d = await db.collection('pricing').doc('news_center').get();
      return newsSeo.sanitizeConfig(d.exists ? d.data() : null).items;
    } catch (e) { return []; }
  }

  async function stats(uid) {
    needAdmin(uid);
    const items = await loadItems();
    const news = await loadNews();
    const r = await mediaStats.read(db, admin, items.map((x) => x.id).concat(news.map((x) => x.id)));
    const totals = totalsOf(r.stats, items);
    const tn = totalsOf(r.stats, news);
    totals.news = Object.assign({}, tn.gallery, { src: tn.src, bots: tn.bots });
    return { success: true, at: r.at, stats: r.stats, totals };
  }

  function galleryUrls(items, news) {
    const pub = items.filter((x) => x.gallery);
    const out = [ORIGIN + '/galerie'].concat(pub.map((x) => ORIGIN + mediaSeo.itemPath(x)));
    if (newsSeo && news && news.length) out.push(ORIGIN + '/actualites'), news.forEach((x) => out.push(newsSeo.newsUrl(x)));
    return out;
  }

  async function index(uid) {
    needAdmin(uid);
    const items = await loadItems();
    const news = await loadNews();
    const urls = galleryUrls(items, news);
    let lib = seoLib;
    if (!lib) { try { lib = require('./site-seo'); } catch (e) { lib = null; } }
    if (!lib || typeof lib.pingIndexNow !== 'function') throw new Error('Envoi aux moteurs momentanément indisponible.');
    const r = await lib.pingIndexNow(urls, { timeoutMs: 8000, fetch: fetchImpl });
    return {
      success: true, sent: r.sent, ok: r.ok, status: r.status, urls: urls.length,
      engines: ['Bing', 'Yandex', 'Seznam', 'Naver', 'Yep (DuckDuckGo utilise Bing)'],
      note: 'Google ne lit pas IndexNow : il découvre tes pages grâce au plan du site (sitemap-media.xml) envoyé dans la Search Console.'
    };
  }

  async function getText(url, ms) {
    const f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!f) return { status: 0, text: '', type: '', ms: 0 };
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), ms || 9000) : null;
    const t0 = Date.now();
    try {
      const r = await f(url, { redirect: 'manual', headers: { 'user-agent': 'CoeurnohSelfCheck/1.0', accept: '*/*' }, signal: ctl ? ctl.signal : undefined });
      const text = String(await r.text()).slice(0, 400000);
      return { status: r.status, text, type: String((r.headers && r.headers.get && r.headers.get('content-type')) || ''), ms: Date.now() - t0 };
    } catch (e) {
      return { status: 0, text: '', type: '', ms: Date.now() - t0 };
    } finally { if (timer) clearTimeout(timer); }
  }

  async function check(uid) {
    needAdmin(uid);
    let items = [];
    try { items = await loadItems(); } catch (e) { items = []; }
    const pub = items.filter((x) => x.gallery);
    let key = '';
    try { key = require('./site-seo').INDEXNOW_KEY; } catch (e) { key = '7c2e9a41d05b4f68a3e17b5c90d2f6e8'; }
    const plan = [
      { id: 'sitemap', label: 'Plan du site des médias', url: ORIGIN + '/sitemap-media.xml', test: (r) => r.status === 200 && /xml/i.test(r.type) && /<urlset/.test(r.text), detail: (r) => { const n = (r.text.match(/<url>/g) || []).length; return n + ' adresse(s) dans le plan'; } },
      { id: 'gallery', label: 'Page « Galerie »', url: ORIGIN + '/galerie', test: (r) => r.status === 200 && /html/i.test(r.type) && /Galerie/.test(r.text), detail: (r) => (r.text.match(/class="gl-card"/g) || []).length + ' média(s) affiché(s)' }
    ];
    if (pub[0]) plan.push({ id: 'item', label: 'Page d’un média', url: ORIGIN + mediaSeo.itemPath(pub[0]), test: (r) => r.status === 200 && /html/i.test(r.type) && /application\/ld\+json/.test(r.text), detail: () => 'données structurées présentes' });
    let news = [];
    try { news = await loadNews(); } catch (e) { news = []; }
    if (newsSeo) {
      plan.push({ id: 'news', label: 'Page « Actualités »', url: ORIGIN + '/actualites', test: (r) => r.status === 200 && /html/i.test(r.type) && /Actualités/.test(r.text), detail: (r) => (r.text.match(/class="nw-card"/g) || []).length + ' article(s) affiché(s)' });
      plan.push({ id: 'newsmap', label: 'Plan du site Actualités', url: ORIGIN + '/sitemap-news.xml', test: (r) => r.status === 200 && /xml/i.test(r.type) && /<urlset/.test(r.text), detail: (r) => (r.text.match(/<news:news>/g) || []).length + ' article(s) récent(s) annoncé(s) à Google Actualités' });
      plan.push({ id: 'rss', label: 'Flux RSS des actualités', url: ORIGIN + '/flux-actualites.xml', test: (r) => r.status === 200 && /xml/i.test(r.type) && /<rss/.test(r.text), detail: (r) => (r.text.match(/<item>/g) || []).length + ' article(s) dans le flux' });
      if (news[0]) plan.push({ id: 'article', label: 'Page d’un article', url: ORIGIN + newsSeo.newsPath(news[0]), test: (r) => r.status === 200 && /html/i.test(r.type) && /NewsArticle/.test(r.text), detail: () => 'données structurées NewsArticle présentes' });
    }
    plan.push({ id: 'robots', label: 'Fichier robots.txt', url: ORIGIN + '/robots.txt', test: (r) => r.status === 200 && /sitemap-media\.xml/.test(r.text), detail: () => 'le plan des médias y est déclaré' });
    plan.push({ id: 'key', label: 'Clé IndexNow (Bing, Yandex…)', kind: 'key', url: ORIGIN + '/' + key + '.txt', test: (r) => r.status === 200 && r.text.trim() === key, detail: () => 'clé trouvée' });
    const rows = await Promise.all(plan.map(async (p) => {
      const r = await getText(p.url, 9000);
      let ok = false;
      try { ok = !!p.test(r); } catch (e) { ok = false; }
      let note;
      if (ok) note = p.detail(r);
      else if (r.status === 200) note = 'La page répond mais son contenu n’est pas celui attendu : dépose à nouveau api/render-site.js et api/_lib/media-seo.js.';
      else note = hintFor(r.status, p.kind);
      return { id: p.id, label: p.label, url: p.url, status: r.status, ok, ms: r.ms, note };
    }));
    return { success: true, at: new Date().toISOString(), ok: rows.every((x) => x.ok), published: pub.length, rows };
  }

  return { stats, index, check };
}

module.exports = { createMediaAdmin, totalsOf, hintFor };
