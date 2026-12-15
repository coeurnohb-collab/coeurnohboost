// api/_lib/books-seo.js
// Livres en vente de l'Académie (collection Firestore « academy_books ») rendus côté serveur pour Google, Bing, les réseaux sociaux
// et le Centre Marchand Google (annonces gratuites), avec le PRIX et le bouton d'achat :
//   /livres                  la librairie (CollectionPage + ItemList)
//   /livres/<id>-<titre>     une page par livre (Product + Book, prix, disponibilité, Open Graph, partage)
//   /sitemap-livres.xml      plan du site des livres (avec la couverture)
//   /flux-livres.xml         flux produits (RSS 2.0 « g: ») à donner au Centre Marchand Google
// Publier un livre dans l'application suffit : les pages, le plan du site et le flux se mettent à jour tout seuls (lecture à chaque demande,
// mise en mémoire de quelques minutes). Module partagé : ce n'est PAS une fonction Vercel (la limite de 12 fonctions reste respectée).
// Sécurité et respect de la vie privée :
//   - le fichier du livre (fileUrl) n'est JAMAIS lu ici : seules les informations publiques (titre, description, prix, couverture, auteur) sortent ;
//   - tous les textes sont nettoyés (aucune balise HTML acceptée) puis échappés ; seule une couverture Cloudinary https est acceptée ;
//   - un livre qui ressemble à du pourriel ou à de l'hameçonnage reste en vente dans l'application mais n'est pas proposé aux moteurs de
//     recherche (balise noindex, absent des plans du site et du flux) ; l'administrateur peut aussi masquer un livre avec seoHidden: true.
// Honnêteté : ce fichier prépare tout ce que les moteurs demandent (titre, description, prix, devise, disponibilité, image, adresse propre,
// plan du site, flux), mais c'est chaque moteur qui décide d'afficher une page et quand. L'onglet « Livres » de Google (Google Livres) est
// un autre programme (Google Books Partner) qui demande un compte éditeur : il n'est pas rempli par un plan du site.
'use strict';

const pub = require('./public-pages');
const seo = require('./media-seo');
let guard = null;
try { guard = require('./spam-guard'); } catch (e) { guard = null; }

const ORIGIN = pub.ORIGIN;
const MAX_BOOKS = 500;
const BOOK_ID_RE = /^[A-Za-z0-9]{10,40}$/;
const { cleanText, slugify, esc, xml, ld, isoDate, CLOUD_RE } = seo;

const COVER_RE = /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]{2,60}\/image\/upload\/[A-Za-z0-9_\-.,~%/:+@()]{3,400}$/;

// Description : paragraphes séparés par un retour à la ligne, 8 au plus, 3000 lettres au plus, aucun HTML.
function cleanDesc(v) {
  const paras = String(v == null ? '' : v).split(/\r?\n+/).map((p) => cleanText(p, 1200)).filter(Boolean).slice(0, 8);
  const out = []; let total = 0;
  for (const p of paras) { if (total + p.length > 3000) break; out.push(p); total += p.length; }
  return out.join('\n');
}

function money(v) {
  const n = Math.round(Number(v) * 100) / 100;
  return Number.isFinite(n) && n > 0 && n <= 100000 ? n : 0;
}

// Un document « academy_books » → un livre public (ou null). Le fichier à vendre n'est jamais copié.
function sanitizeBook(id, d) {
  if (!d || typeof d !== 'object') return null;
  id = String(id || '');
  if (!BOOK_ID_RE.test(id)) return null;
  if (d.status !== 'active' || d.seoHidden === true) return null;
  const title = cleanText(d.title, 110);
  const price = money(d.price);
  if (title.length < 3 || !price) return null;
  const cover = typeof d.coverImage === 'string' && COVER_RE.test(d.coverImage.trim()) ? d.coverImage.trim() : '';
  const desc = cleanDesc(d.description);
  const at = isoDate(d.createdAt) || '2026-01-01T00:00:00.000Z';
  const b = {
    id, title,
    desc: desc || ('Livre numérique « ' + title + ' » disponible sur Coeurnoh Universe.'),
    category: cleanText(d.category, 60),
    price, currency: 'USD',
    cover,
    author: cleanText(d.ownerName, 60) || 'Coeurnoh Universe',
    sales: Math.max(0, Math.min(1e7, Math.floor(Number(d.salesCount) || 0))),
    at, updated: isoDate(d.updatedAt) || at
  };
  // Pourriel / hameçonnage : le livre reste en vente dans l'application mais ne va pas aux moteurs de recherche.
  try { b.suspect = !!(guard && guard.analyzeSite({ businessName: b.title, tagline: b.category, about: b.desc }).suspicious); } catch (e) { b.suspect = false; }
  return b;
}

// Liste de documents Firestore ({ id, data }) → livres publics, du plus récent au plus ancien.
function sanitizeDocs(docs) {
  const out = [], seen = new Set();
  (Array.isArray(docs) ? docs : []).slice(0, MAX_BOOKS * 2).forEach((x) => {
    const b = x && sanitizeBook(x.id, x.data);
    if (b && !seen.has(b.id)) { seen.add(b.id); out.push(b); }
  });
  out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return out.slice(0, MAX_BOOKS);
}
// Ce que voient les moteurs de recherche : sans les livres douteux.
function indexable(items) { return items.filter((b) => !b.suspect); }

function bookPath(b) { return '/livres/' + b.id + '-' + slugify(b.title); }
function bookUrl(b) { return ORIGIN + bookPath(b); }
function parseBookParam(p) {
  let s = '';
  try { s = decodeURIComponent(String(p || '')); } catch (e) { return ''; }
  const m = /^([A-Za-z0-9]{10,40})(?:-.*)?$/.exec(s);
  return m ? m[1] : '';
}
function priceFr(b) { return b.price.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $'; }
function dateFr(iso) { return iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Kinshasa' }) : ''; }
function coverOf(b, t) { return b.cover ? seo.imageVariant(b.cover, t || 'c_fill,w_600,h_800,f_auto,q_auto') : ''; }
function ogOf(b) { return b.cover ? seo.imageVariant(b.cover, 'c_fill,w_1200,h_630,f_jpg,q_auto') : ORIGIN + '/og-image.jpg'; }
function buyUrl(b) { return '/?livre=' + encodeURIComponent(b.id); }

// --- données structurées ---
function bookJsonLd(b) {
  const url = bookUrl(b);
  const until = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
  const o = {
    '@context': 'https://schema.org', '@type': ['Product', 'Book'],
    name: b.title, description: b.desc.replace(/\n/g, ' ').slice(0, 5000), url, sku: b.id,
    inLanguage: 'fr', bookFormat: 'https://schema.org/EBook',
    author: { '@type': 'Person', name: b.author },
    brand: { '@type': 'Brand', name: b.author },
    publisher: seo.PUBLISHER,
    offers: {
      '@type': 'Offer', url, priceCurrency: b.currency, price: b.price.toFixed(2), priceValidUntil: until,
      availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: 'Coeurnoh Universe', url: ORIGIN + '/' }
    }
  };
  if (b.cover) o.image = ['c_fill,w_1200,h_1600', 'c_fill,w_1200,h_900', 'c_fill,w_1200,h_1200'].map((t) => seo.imageVariant(b.cover, t + ',f_jpg,q_auto'));
  if (b.category) o.genre = b.category;
  o.datePublished = b.at;
  return o;
}
function crumbs(b) {
  const list = [{ '@type': 'ListItem', position: 1, name: 'Accueil', item: ORIGIN + '/' }, { '@type': 'ListItem', position: 2, name: 'Livres', item: ORIGIN + '/livres' }];
  if (b) list.push({ '@type': 'ListItem', position: 3, name: b.title, item: bookUrl(b) });
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list };
}
function listJsonLd(items) {
  return [{
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: 'Livres numériques en vente | Coeurnoh Universe', url: ORIGIN + '/livres', inLanguage: 'fr',
    description: 'Livres numériques à acheter en ligne : formation, business, développement personnel et plus. Paiement par Mobile Money, carte ou crypto.',
    isPartOf: { '@type': 'WebSite', name: 'Coeurnoh Universe', url: ORIGIN + '/' },
    mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.slice(0, 100).map((b, i) => ({ '@type': 'ListItem', position: i + 1, url: bookUrl(b), name: b.title })) }
  }, crumbs(null)];
}

// --- pages ---
const BOOK_CSS = `
.bk-grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));margin:0;padding:0;list-style:none}
.bk-card{display:flex;flex-direction:column;height:100%;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;text-decoration:none;color:inherit;box-shadow:var(--mirror)}
.bk-card:hover{border-color:var(--line2)}
.bk-card:focus-visible{outline:3px solid var(--action);outline-offset:2px}
.bk-cv{aspect-ratio:3/4;background:var(--sand);overflow:hidden;display:flex;align-items:center;justify-content:center}
.bk-cv img{display:block;width:100%;height:100%;object-fit:cover}
.bk-cv .bk-nocover{width:46%;height:auto;object-fit:contain;opacity:.9}
.bk-tx{padding:10px 12px 14px;display:flex;flex-direction:column;gap:4px;flex:1}
.bk-tx h3{margin:0;font-size:.96rem;line-height:1.35}
.bk-tx small{color:var(--ink2);font-size:.8rem}
.bk-price{margin-top:auto;font-weight:700;color:var(--ink);font-size:1.02rem}
.bk-wrap{display:grid;gap:24px;grid-template-columns:minmax(0,1fr);padding-top:8px}
@media(min-width:760px){.bk-wrap{grid-template-columns:300px minmax(0,1fr);gap:36px}}
.bk-big{aspect-ratio:3/4;max-width:320px;width:100%;border-radius:16px;overflow:hidden;background:var(--sand);box-shadow:var(--mirror);display:flex;align-items:center;justify-content:center}
.bk-big img{display:block;width:100%;height:100%;object-fit:cover}
.bk-big .bk-nocover{width:42%;height:auto;object-fit:contain}
.bk-box{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:18px 0 0;box-shadow:var(--mirror)}
.bk-box .bk-price{font-size:1.7rem;display:block}
.bk-box p{margin:6px 0 0;color:var(--ink2);font-size:.9rem;line-height:1.55}
.bk-points{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:6px;color:var(--ink2);font-size:.9rem}
.bk-points li::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--action);margin-right:9px;vertical-align:middle}
.bk-desc p{font-size:1.02rem;line-height:1.75;margin:14px 0 0;color:var(--ink2);max-width:66ch}
.bk-meta{font-size:.86rem;color:var(--ink2);margin:10px 0 0}
`;
const FOOT = '<a href="/galerie">Galerie</a><a href="/actualites">Actualités</a><a href="/livres">Livres</a><a href="/boutique">Boutique</a>';

function cardHtml(b, eager) {
  const th = coverOf(b, 'c_fill,w_360,h_480,f_auto,q_auto');
  const pic = th
    ? `<img src="${esc(th)}" width="360" height="480" ${eager ? '' : 'loading="lazy" '}decoding="async" alt="${esc('Couverture du livre ' + b.title)}">`
    : `<img class="bk-nocover" src="${ORIGIN}/icon-192-v2.png" width="192" height="192" loading="lazy" alt="">`;
  return `<li><a class="bk-card" href="${esc(bookPath(b))}"><div class="bk-cv">${pic}</div><div class="bk-tx"><h3>${esc(b.title)}</h3><small>${esc(b.author)}</small><span class="bk-price">${esc(priceFr(b))}</span></div></a></li>`;
}

function listPage(all) {
  const items = indexable(all);
  const list = items.length
    ? `<ul class="bk-grid">${items.map((b, i) => cardHtml(b, i < 4)).join('')}</ul>`
    : '<div class="gl-empty">Les premiers livres arrivent bientôt. Revenez nous voir.</div>';
  const body = `<style>${seo.GALLERY_CSS}${BOOK_CSS}</style>
<div class="hero gl-hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › Livres</p>
<span class="tag">Librairie</span>
<h1 class="wide">Livres numériques <em>en vente</em></h1>
<p class="lead">Formation, business, développement personnel : achetez un livre numérique et recevez-le tout de suite. Paiement avec votre solde Coeurnoh, rechargeable par Mobile Money, carte ou crypto.</p>
<div class="cta"><a class="pill" href="/">Ouvrir l’application</a><button type="button" class="pill ghost" id="cn-share">Partager cette page</button></div>
${seo.shareLinks(ORIGIN + '/livres', 'Livres numériques en vente sur Coeurnoh Universe')}
</div></div>
<main class="wrap"><section aria-labelledby="bk-h"><h2 id="bk-h">Tous les livres</h2>${list}</section></main>`;
  return pub.shell({
    lang: 'fr', path: '/livres', single: true, appUrl: '/', here: 'books', footLinks: FOOT,
    title: 'Livres numériques en vente | Coeurnoh Universe',
    desc: 'Achetez des livres numériques : formation, business, développement personnel. Prix clairs, paiement par Mobile Money, carte ou crypto, livre reçu immédiatement.',
    keywords: 'livres numériques, acheter un livre en ligne, ebook, formation, business, Coeurnoh Universe, RDC, Congo, Afrique',
    image: items[0] ? ogOf(items[0]) : '', imageAlt: items[0] ? 'Couverture du livre ' + items[0].title : 'Coeurnoh Universe',
    jsonld: ld(listJsonLd(items)), body
  });
}

function bookPage(b, all) {
  const url = bookUrl(b);
  const others = indexable(all).filter((x) => x.id !== b.id).slice(0, 6);
  const big = coverOf(b, 'c_fill,w_640,h_853,f_auto,q_auto');
  const pic = big
    ? `<img src="${esc(big)}" width="640" height="853" decoding="async" fetchpriority="high" alt="${esc('Couverture du livre ' + b.title)}">`
    : `<img class="bk-nocover" src="${ORIGIN}/icon-192-v2.png" width="192" height="192" alt="">`;
  const paras = b.desc.split('\n').map((p) => `<p>${esc(p)}</p>`).join('');
  const body = `<style>${seo.GALLERY_CSS}${BOOK_CSS}</style>
<div class="hero gl-hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › <a href="/livres">Livres</a> › ${esc(b.title)}</p>
<span class="tag">Livre numérique</span>
<h1 class="wide">${esc(b.title)}</h1>
<p class="bk-meta">Par ${esc(b.author)}${b.category ? ' · ' + esc(b.category) : ''} · Publié le <time datetime="${esc(b.at)}">${esc(dateFr(b.at))}</time></p>
</div></div>
<main class="wrap"><article class="bk-wrap">
<div><div class="bk-big">${pic}</div></div>
<div>
<div class="bk-box" style="margin-top:0">
<span class="bk-price">${esc(priceFr(b))}</span>
<p>Livre numérique, disponible tout de suite après l’achat.</p>
<ul class="bk-points"><li>Paiement avec votre solde Coeurnoh (Mobile Money, carte ou crypto)</li><li>Téléchargement immédiat, à relire autant de fois que vous voulez</li><li>Achat sécurisé : le prix est vérifié par le serveur</li></ul>
<div class="cta gl-cta"><a class="pill" data-open="1" href="${esc(buyUrl(b))}">Acheter ce livre</a><button type="button" class="pill ghost" id="cn-share">Partager</button><a class="pill ghost" href="/livres">Tous les livres</a></div>
</div>
<div class="bk-desc"><h2 style="margin:26px 0 0">À propos de ce livre</h2>${paras}</div>
${seo.shareLinks(url, b.title)}
</div>
</article>
${others.length ? `<section class="gl-more" aria-labelledby="bk-o"><h2 id="bk-o">D’autres livres</h2><ul class="bk-grid">${others.map((x) => cardHtml(x, false)).join('')}</ul></section>` : ''}
</main>`;
  const head = `<meta property="og:price:amount" content="${b.price.toFixed(2)}"><meta property="og:price:currency" content="${b.currency}"><meta property="product:price:amount" content="${b.price.toFixed(2)}"><meta property="product:price:currency" content="${b.currency}"><meta property="product:availability" content="in stock">`;
  let html = pub.shell({
    lang: 'fr', path: bookPath(b), single: true, appUrl: '/', here: 'books', footLinks: FOOT,
    title: b.title + ' : livre numérique à ' + priceFr(b) + ' | Coeurnoh Universe',
    desc: cleanText(b.desc, 200),
    keywords: [b.title, 'livre numérique', 'acheter ' + b.title, b.category, 'Coeurnoh Universe'].filter(Boolean).join(', '),
    image: ogOf(b), imageAlt: 'Couverture du livre ' + b.title, ogType: 'website', headExtra: head,
    jsonld: ld([bookJsonLd(b), crumbs(b)]), body
  });
  if (b.suspect) html = html.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex,nofollow">');
  return html;
}

// --- plans du site et flux ---
function sitemapXml(all) {
  const items = indexable(all);
  const rows = [`  <url><loc>${xml(ORIGIN + '/livres')}</loc><lastmod>${xml((items[0] && items[0].updated || new Date().toISOString()).slice(0, 10))}</lastmod></url>`]
    .concat(items.map((b) => `  <url><loc>${xml(bookUrl(b))}</loc><lastmod>${xml(String(b.updated || b.at).slice(0, 10))}</lastmod>`
      + (b.cover ? `<image:image><image:loc>${xml(seo.imageVariant(b.cover, 'c_limit,w_1200,f_jpg,q_auto'))}</image:loc><image:title>${xml('Couverture du livre ' + b.title)}</image:title></image:image>` : '')
      + '</url>'));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${rows.join('\n')}
</urlset>`;
}
function sitemapEntries(all) {
  const items = indexable(all);
  return [{ loc: ORIGIN + '/livres', lastmod: (items[0] && items[0].updated || '').slice(0, 10) || new Date().toISOString().slice(0, 10) }]
    .concat(items.map((b) => ({ loc: bookUrl(b), lastmod: String(b.updated || b.at).slice(0, 10) })));
}

// Flux produits pour le Centre Marchand Google (annonces gratuites). Seuls les livres avec une vraie couverture y entrent (règle de Google).
function feedXml(all) {
  const items = indexable(all).filter((b) => b.cover).slice(0, 500);
  const rows = items.map((b) => `    <item>
      <g:id>${xml(b.id)}</g:id>
      <g:title>${xml(b.title.slice(0, 150))}</g:title>
      <g:description>${xml(b.desc.replace(/\n/g, ' ').slice(0, 4900))}</g:description>
      <g:link>${xml(bookUrl(b))}</g:link>
      <g:image_link>${xml(seo.imageVariant(b.cover, 'c_limit,w_1200,f_jpg,q_auto'))}</g:image_link>
      <g:availability>in_stock</g:availability>
      <g:price>${b.price.toFixed(2)} ${b.currency}</g:price>
      <g:condition>new</g:condition>
      <g:brand>${xml(b.author)}</g:brand>
      <g:identifier_exists>no</g:identifier_exists>
      <g:product_type>${xml('Livres numériques' + (b.category ? ' > ' + b.category : ''))}</g:product_type>
      <g:google_product_category>Media &gt; Books</g:google_product_category>
    </item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Livres numériques Coeurnoh Universe</title>
    <link>${ORIGIN}/livres</link>
    <description>Livres numériques en vente sur Coeurnoh Universe.</description>
${rows.join('\n')}
  </channel>
</rss>`;
}

module.exports = {
  MAX_BOOKS, BOOK_ID_RE, COVER_RE, cleanDesc, sanitizeBook, sanitizeDocs, indexable,
  bookPath, bookUrl, parseBookParam, priceFr, bookJsonLd, listJsonLd, listPage, bookPage, sitemapXml, sitemapEntries, feedXml
};
