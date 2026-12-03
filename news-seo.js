// api/_lib/news-seo.js
// Actualités de Coeurnoh Universe : articles publiés par l'administrateur (onglet « Vitrine & médias » › Actualités),
// rendus côté serveur pour Google Actualités, Google Discover, Bing, les réseaux sociaux et les lecteurs de flux.
//   /actualites                  liste des articles (CollectionPage + ItemList), flux RSS déclaré
//   /actualites/<id>-<titre>     une page par article (NewsArticle, Open Graph « article », partage, photo ou vidéo facultative)
//   /sitemap-news.xml            plan du site « Google Actualités » (articles des 2 derniers jours, balise news:news)
//   /flux-actualites.xml         flux RSS 2.0 (20 derniers articles)
// Les articles viennent du document Firestore pricing/news_center (lisible par tous, modifiable par l'administrateur seulement).
// Module partagé : ce n'est PAS une fonction Vercel (la limite de 12 fonctions reste respectée).
// Sécurité : tous les textes sont nettoyés (aucune balise HTML acceptée) puis échappés ; seules les adresses
// https://res.cloudinary.com/… sont acceptées pour la photo ou la vidéo ; les liens externes sont revalidés.
// Honnêteté : ce fichier prépare tout ce que Google demande (dates, auteur, éditeur, plan du site Actualités, flux), mais c'est Google
// qui décide d'afficher ou non un site dans l'onglet « Actualités ».
'use strict';

const pub = require('./public-pages');
const seo = require('./media-seo');

const ORIGIN = pub.ORIGIN;
const MAX_ARTICLES = 40;
const NEWS_WINDOW_MS = 2 * 24 * 3600 * 1000;      // Google Actualités : seulement les articles des 2 derniers jours
const { cleanText, cleanLink, slugify, esc, xml, ld, isoDate, CLOUD_RE, ID_RE } = seo;

// Corps de l'article : paragraphes séparés par un retour à la ligne, 14 au plus, 8000 lettres au plus, aucun HTML.
function cleanBody(v) {
  const paras = String(v == null ? '' : v).split(/\r?\n+/).map((p) => cleanText(p, 1500)).filter(Boolean).slice(0, 14);
  const out = []; let total = 0;
  for (const p of paras) { if (total + p.length > 8000) break; out.push(p); total += p.length; }
  return out.join('\n');
}

function sanitizeArticle(r) {
  if (!r || typeof r !== 'object') return null;
  const id = String(r.id || '').toLowerCase();
  if (!ID_RE.test(id)) return null;
  const title = cleanText(r.title, 110);
  if (title.length < 3) return null;
  const url = String(r.url || '').trim();
  const m = url ? CLOUD_RE.exec(url) : null;
  const type = m ? (m[1] === 'video' ? 'video' : 'image') : '';
  const body = cleanBody(r.body);
  const summary = cleanText(r.summary, 300) || cleanText(body.split('\n')[0], 200);
  const at = isoDate(r.at) || '2026-01-01T00:00:00.000Z';
  return {
    id, title, summary, body,
    url: m ? url : '', type,
    poster: type === 'video' ? seo.videoPoster(url, 1200) : '',
    alt: cleanText(r.alt, 125) || title,
    link: cleanLink(r.link),
    w: seo.int(r.w, 20000), h: seo.int(r.h, 20000),
    at, updated: isoDate(r.updated) || at,
    gallery: true                                  // repère pour les compteurs (même règle que la galerie)
  };
}

function sanitizeItems(raw) {
  const out = [], seen = new Set();
  (Array.isArray(raw) ? raw : []).slice(0, MAX_ARTICLES * 2).forEach((r) => {
    const it = sanitizeArticle(r);
    if (it && !seen.has(it.id)) { seen.add(it.id); out.push(it); }
  });
  out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return out.slice(0, MAX_ARTICLES);
}
function sanitizeConfig(d) {
  const c = d && typeof d === 'object' ? d : {};
  return { on: c.on !== false, items: c.on === false ? [] : sanitizeItems(c.items) };
}

function newsPath(it) { return '/actualites/' + it.id + '-' + slugify(it.title); }
function newsUrl(it) { return ORIGIN + newsPath(it); }
function ogOf(it) { return it.url ? seo.ogImageOf({ type: it.type, url: it.url }) : ORIGIN + '/og-image.jpg'; }
function readMinutes(it) { return Math.max(1, Math.round((it.body.split(/\s+/).length || 1) / 200)); }
function dateFr(iso) { return iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Kinshasa' }) : ''; }

// --- données structurées ---
function articleJsonLd(it) {
  const url = newsUrl(it);
  const images = it.type === 'image'
    ? ['c_fill,w_1200,h_675', 'c_fill,w_1200,h_900', 'c_fill,w_1200,h_1200'].map((t) => seo.imageVariant(it.url, t + ',f_jpg,q_auto'))
    : [ogOf(it)];
  const o = {
    '@context': 'https://schema.org', '@type': 'NewsArticle',
    headline: it.title, description: it.summary || it.title, url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    image: images,
    datePublished: it.at, dateModified: it.updated || it.at,
    author: [{ '@type': 'Organization', name: 'Coeurnoh Universe', url: ORIGIN + '/' }],
    publisher: seo.PUBLISHER,
    articleSection: 'Actualités',
    inLanguage: 'fr', isAccessibleForFree: true
  };
  if (it.body) o.articleBody = it.body.replace(/\n/g, ' ').slice(0, 5000);
  if (it.type === 'video') {
    o.video = {
      '@type': 'VideoObject', name: it.title, description: it.summary || it.title, contentUrl: it.url,
      thumbnailUrl: it.poster || ogOf(it), uploadDate: it.at
    };
  }
  return o;
}
function crumbs(it) {
  const list = [{ '@type': 'ListItem', position: 1, name: 'Accueil', item: ORIGIN + '/' }, { '@type': 'ListItem', position: 2, name: 'Actualités', item: ORIGIN + '/actualites' }];
  if (it) list.push({ '@type': 'ListItem', position: 3, name: it.title, item: newsUrl(it) });
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list };
}
function listJsonLd(items) {
  return [{
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: 'Actualités Coeurnoh Universe', url: ORIGIN + '/actualites', inLanguage: 'fr',
    description: 'Les actualités de Coeurnoh Universe : nouveautés de l’application, conseils pour créer son site, se former, vendre et booster ses réseaux en Afrique francophone.',
    isPartOf: { '@type': 'WebSite', name: 'Coeurnoh Universe', url: ORIGIN + '/' },
    mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.slice(0, 40).map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: newsUrl(it), name: it.title })) }
  }, crumbs(null)];
}

// --- pages ---
const NEWS_CSS = `
.nw-list{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));margin:0;padding:0;list-style:none}
.nw-card{display:flex;flex-direction:column;height:100%;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;text-decoration:none;color:inherit;box-shadow:var(--mirror)}
.nw-card:hover{border-color:var(--line2)}
.nw-card:focus-visible{outline:3px solid var(--action);outline-offset:2px}
.nw-th{position:relative;aspect-ratio:16/9;background:var(--sand);overflow:hidden}
.nw-th img{display:block;width:100%;height:100%;object-fit:cover}
.nw-txt{padding:12px 14px 16px;display:flex;flex-direction:column;gap:6px;flex:1}
.nw-txt time{font-size:.78rem;color:var(--ink2)}
.nw-txt h3{margin:0;font-size:1.02rem;line-height:1.35}
.nw-txt p{margin:0;color:var(--ink2);font-size:.88rem;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.nw-art{max-width:760px}
.nw-meta{font-size:.84rem;color:var(--ink2);margin:10px 0 0}
.nw-lead{font-size:1.12rem;line-height:1.6;color:var(--ink);margin:18px 0 0;font-weight:500}
.nw-body p{font-size:1.02rem;line-height:1.75;margin:16px 0 0;color:var(--ink2);max-width:66ch}
.nw-fig{margin:22px 0 0}
.nw-more{padding-top:34px}
`;

function cardHtml(it, eager) {
  const th = it.type === 'image' ? seo.imageVariant(it.url, 'c_fill,w_640,h_360,f_auto,q_auto') : (it.type === 'video' ? seo.videoPoster(it.url, 640) : '');
  const pic = th
    ? `<img src="${esc(th)}" width="640" height="360" ${eager ? '' : 'loading="lazy" '}decoding="async" alt="${esc(it.alt)}">`
    : `<img src="${ORIGIN}/icon-192-v2.png" width="192" height="192" loading="lazy" alt="" style="object-fit:contain;padding:18%">`;
  return `<li><a class="nw-card" href="${esc(newsPath(it))}"><div class="nw-th">${pic}</div><div class="nw-txt"><time datetime="${esc(it.at)}">${esc(dateFr(it.at))}</time><h3>${esc(it.title)}</h3>${it.summary ? `<p>${esc(it.summary)}</p>` : ''}</div></a></li>`;
}

const FOOT = '<a href="/galerie">Galerie</a><a href="/actualites">Actualités</a>';
const FEED = `<link rel="alternate" type="application/rss+xml" title="Actualités Coeurnoh Universe" href="${ORIGIN}/flux-actualites.xml">`;

function listPage(items) {
  const list = items.length
    ? `<ul class="nw-list">${items.map((it, i) => cardHtml(it, i < 3)).join('')}</ul>`
    : '<div class="gl-empty">Les premières actualités arrivent bientôt. Revenez nous voir.</div>';
  const body = `<style>${seo.GALLERY_CSS}${NEWS_CSS}</style>
<div class="hero gl-hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › Actualités</p>
<span class="tag">Actualités</span>
<h1 class="wide">Actualités <em>Coeurnoh Universe</em></h1>
<p class="lead">Nouveautés de l’application, conseils pour créer son site, se former, vendre et booster ses réseaux : toute l’actualité de Coeurnoh Universe.</p>
<div class="cta"><a class="pill" href="/">Ouvrir l’application</a><button type="button" class="pill ghost" id="cn-share">Partager cette page</button><a class="pill ghost" href="/flux-actualites.xml">Flux RSS</a></div>
${seo.shareLinks(ORIGIN + '/actualites', 'Actualités Coeurnoh Universe')}
</div></div>
<main class="wrap"><section aria-labelledby="nw-h"><h2 id="nw-h">Dernières actualités</h2>${list}</section></main>`;
  return pub.shell({
    lang: 'fr', path: '/actualites', single: true, appUrl: '/', here: 'news', footLinks: FOOT,
    title: 'Actualités Coeurnoh Universe : nouveautés et conseils',
    desc: 'Les actualités de Coeurnoh Universe : nouveautés de l’application, conseils pour créer son site, se former, vendre et booster ses réseaux en Afrique francophone.',
    keywords: 'actualités Coeurnoh Universe, nouveautés application, créer son site, Afrique francophone, RDC, Congo',
    image: items[0] ? ogOf(items[0]) : '', imageAlt: items[0] ? items[0].alt : 'Coeurnoh Universe',
    headExtra: FEED, jsonld: ld(listJsonLd(items)), body
  });
}

function articlePage(it, items) {
  const url = newsUrl(it);
  const others = items.filter((x) => x.id !== it.id).slice(0, 6);
  const media = it.type === 'video'
    ? `<figure class="gl-media nw-fig"><video controls playsinline preload="metadata" poster="${esc(it.poster)}"><source src="${esc(it.url)}">Votre navigateur ne peut pas lire cette vidéo.</video></figure>`
    : it.type === 'image'
      ? `<figure class="gl-media nw-fig"><img src="${esc(seo.imageVariant(it.url, 'c_limit,w_1600,f_auto,q_auto'))}"${it.w && it.h ? ` width="${it.w}" height="${it.h}"` : ''} alt="${esc(it.alt)}" decoding="async" fetchpriority="high"></figure>`
      : '';
  const paras = it.body ? it.body.split('\n').map((p) => `<p>${esc(p)}</p>`).join('') : '';
  const cta = it.link && it.link !== 'register' && it.link !== 'login' ? it.link : '/';
  const dl = it.url
    ? `<a class="pill ghost" data-dl="1" href="${esc(seo.dlUrl(it.url, seo.dlName(it)))}" data-orig="${esc(it.url)}" data-name="${esc(seo.dlName(it))}" download rel="noopener nofollow">Télécharger ${it.type === 'video' ? 'la vidéo' : 'la photo'}</a>`
    : '';
  const body = `<style>${seo.GALLERY_CSS}${NEWS_CSS}</style>
<div class="hero gl-hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › <a href="/actualites">Actualités</a> › ${esc(it.title)}</p>
<span class="tag">Actualité</span>
<h1 class="wide">${esc(it.title)}</h1>
<p class="nw-meta">Publié le <time datetime="${esc(it.at)}">${esc(dateFr(it.at))}</time> par Coeurnoh Universe · ${readMinutes(it)} min de lecture</p>
</div></div>
<main class="wrap"><article class="nw-art" style="padding-top:8px">
${it.summary ? `<p class="nw-lead">${esc(it.summary)}</p>` : ''}
${media}
<div class="nw-body">${paras}</div>
<div class="cta gl-cta"><a class="pill" data-open="1" href="${esc(cta)}"${/^https:/.test(cta) ? ' rel="noopener nofollow"' : ''}>Ouvrir l’application</a>${dl}<button type="button" class="pill ghost" id="cn-share">Partager</button><a class="pill ghost" href="/actualites">Toutes les actualités</a></div>
${seo.shareLinks(url, it.title)}
</article>
${others.length ? `<section class="gl-more" aria-labelledby="nw-o"><h2 id="nw-o">À lire aussi</h2><ul class="nw-list">${others.map((x) => cardHtml(x, false)).join('')}</ul></section>` : ''}
</main>
${seo.beaconScript(it.id, 'news')}`;
  const head = `${FEED}<meta property="article:published_time" content="${esc(it.at)}"><meta property="article:modified_time" content="${esc(it.updated || it.at)}"><meta property="article:section" content="Actualités"><meta property="article:author" content="${ORIGIN}/about">`
    + (it.type === 'video' ? `<meta property="og:video" content="${esc(it.url)}"><meta property="og:video:secure_url" content="${esc(it.url)}">` : '');
  return pub.shell({
    lang: 'fr', path: newsPath(it), single: true, appUrl: '/', here: 'news', footLinks: FOOT,
    title: it.title + ' | Actualités Coeurnoh Universe',
    desc: cleanText(it.summary || it.body || it.title, 200),
    image: ogOf(it), imageAlt: it.alt, ogType: 'article', headExtra: head,
    jsonld: ld([articleJsonLd(it), crumbs(it)]), body
  });
}

// --- plans du site et flux ---
// Plan « Google Actualités » : seulement les articles des 2 derniers jours (règle de Google). Jamais vide : sinon la page de liste.
function newsSitemapXml(items, now) {
  now = now || Date.now();
  const recent = items.filter((it) => now - new Date(it.at).getTime() <= NEWS_WINDOW_MS && new Date(it.at).getTime() <= now + 3600000).slice(0, 1000);
  const rows = recent.map((it) => `  <url><loc>${xml(newsUrl(it))}</loc><news:news><news:publication><news:name>Coeurnoh Universe</news:name><news:language>fr</news:language></news:publication><news:publication_date>${xml(it.at)}</news:publication_date><news:title>${xml(it.title)}</news:title></news:news></url>`);
  if (!rows.length) rows.push(`  <url><loc>${xml(ORIGIN + '/actualites')}</loc><lastmod>${new Date(now).toISOString().slice(0, 10)}</lastmod></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${rows.join('\n')}
</urlset>`;
}

// Adresses des articles pour le plan général des pages.
function sitemapEntries(items) {
  return [{ loc: ORIGIN + '/actualites', lastmod: (items[0] && items[0].updated || '').slice(0, 10) || new Date().toISOString().slice(0, 10) }]
    .concat(items.map((it) => ({ loc: newsUrl(it), lastmod: String(it.updated || it.at).slice(0, 10) })));
}

function rssDate(iso) { return new Date(iso).toUTCString(); }
function rssXml(items) {
  const list = items.slice(0, 20);
  const last = list[0] ? rssDate(list[0].updated || list[0].at) : new Date().toUTCString();
  const rows = list.map((it) => {
    const enc = it.type === 'image' ? `<enclosure url="${xml(seo.imageVariant(it.url, 'c_limit,w_1200,f_jpg,q_auto'))}" type="image/jpeg" length="0"/>` : '';
    const html = (it.body ? it.body.split('\n').map((p) => `<p>${esc(p)}</p>`).join('') : '') + `<p><a href="${esc(newsUrl(it))}">Lire sur Coeurnoh Universe</a></p>`;
    return `    <item><title>${xml(it.title)}</title><link>${xml(newsUrl(it))}</link><guid isPermaLink="true">${xml(newsUrl(it))}</guid><pubDate>${rssDate(it.at)}</pubDate><dc:creator>Coeurnoh Universe</dc:creator><category>Actualités</category><description>${xml(it.summary || it.title)}</description><content:encoded><![CDATA[${html.replace(/\]\]>/g, ']]&gt;')}]]></content:encoded>${enc}</item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>Actualités Coeurnoh Universe</title>
    <link>${ORIGIN}/actualites</link>
    <atom:link href="${ORIGIN}/flux-actualites.xml" rel="self" type="application/rss+xml"/>
    <description>Nouveautés de l’application, conseils pour créer son site, se former, vendre et booster ses réseaux.</description>
    <language>fr</language>
    <lastBuildDate>${last}</lastBuildDate>
    <image><url>${ORIGIN}/icon-512-v2.png</url><title>Coeurnoh Universe</title><link>${ORIGIN}/</link></image>
${rows.join('\n')}
  </channel>
</rss>`;
}

module.exports = {
  MAX_ARTICLES, NEWS_WINDOW_MS, cleanBody, sanitizeArticle, sanitizeItems, sanitizeConfig,
  newsPath, newsUrl, articleJsonLd, listJsonLd, listPage, articlePage, newsSitemapXml, sitemapEntries, rssXml, readMinutes
};
