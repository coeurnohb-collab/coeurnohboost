// api/_lib/shop-seo.js
// Articles de la BOUTIQUE (collection Firestore « publications », type « book » = livre numérique, « product » = produit ou marchandise)
// rendus côté serveur pour Google, Bing et les réseaux sociaux, avec le prix et le bouton d'ouverture dans l'application :
//   /boutique                  la boutique publique (CollectionPage + ItemList) : livres et produits
//   /boutique/<id>-<titre>     une page par article (Product, et Book pour un livre ; prix, disponibilité, Open Graph, partage)
//   /sitemap-boutique.xml      plan du site de la boutique (avec les photos)
//   /flux-boutique.xml         flux produits (RSS 2.0 « g: ») pour le Centre Marchand Google (annonces gratuites)
// (Les livres de l'Académie, collection « academy_books », restent sur /livres : module books-seo.js.)
// Publier un article dans l'application suffit : pages, plan du site et flux se mettent à jour tout seuls (lecture à chaque demande,
// mise en mémoire de quelques minutes). Module partagé : ce n'est PAS une fonction Vercel (la limite de 12 fonctions reste respectée).
// Sécurité et vie privée :
//   - le fichier d'un livre (fileUrl) et le téléphone du vendeur (sellerPhone) ne sont JAMAIS lus ici : seules les informations publiques sortent ;
//   - tous les textes sont nettoyés (aucune balise HTML acceptée) puis échappés ; seule une photo Cloudinary https est acceptée ;
//   - un article qui ressemble à du pourriel ou à de l'hameçonnage reste en vente dans l'application mais n'est pas proposé aux moteurs
//     de recherche (noindex, absent des plans du site et du flux) ; l'administrateur peut aussi le masquer avec seoHidden: true.
// Honnêteté : ce fichier prépare tout ce que les moteurs demandent, mais c'est chaque moteur qui décide d'afficher une page et quand.
'use strict';

const pub = require('./public-pages');
const seo = require('./media-seo');
let guard = null;
try { guard = require('./spam-guard'); } catch (e) { guard = null; }

const ORIGIN = pub.ORIGIN;
const MAX_ITEMS = 800;
const ID_RE = /^[A-Za-z0-9]{10,40}$/;
const { cleanText, slugify, esc, xml, ld, isoDate } = seo;
const IMG_RE = /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]{2,60}\/image\/upload\/[A-Za-z0-9_\-.,~%/:+@()]{3,400}$/;
const KINDS = { book: { one: 'Livre numérique', many: 'Livres numériques' }, product: { one: 'Produit', many: 'Produits et marchandises' } };

function cleanDesc(v) {
  const paras = String(v == null ? '' : v).split(/\r?\n+/).map((p) => cleanText(p, 1200)).filter(Boolean).slice(0, 8);
  const out = []; let total = 0;
  for (const p of paras) { if (total + p.length > 3000) break; out.push(p); total += p.length; }
  return out.join('\n');
}
function money(v) {
  const n = Math.round(Number(v) * 100) / 100;
  return Number.isFinite(n) && n > 0 && n <= 1000000 ? n : 0;
}
// Prix réellement demandé aujourd'hui : prix de base moins la promotion encore valable.
function effectivePrice(d, now) {
  const base = money(d.price);
  const pc = Math.max(0, Math.min(90, Number(d.discountPercent) || 0));
  const until = d.promoExpiresAt ? Date.parse(d.promoExpiresAt) : NaN;
  const live = pc > 0 && (!d.promoExpiresAt || (Number.isFinite(until) && until > (now || Date.now())));
  return { base, price: live ? money(base * (1 - pc / 100)) || base : base, promo: live ? pc : 0 };
}

// Un document « publications » → un article public (ou null). Le fichier à vendre et le téléphone ne sont jamais copiés.
function sanitizeItem(id, d, now) {
  if (!d || typeof d !== 'object') return null;
  id = String(id || '');
  if (!ID_RE.test(id)) return null;
  if (d.status !== 'published' || (d.type !== 'book' && d.type !== 'product') || d.seoHidden === true) return null;
  const title = cleanText(d.title, 110);
  const p = effectivePrice(d, now);
  if (title.length < 3 || !p.price) return null;
  const image = typeof d.imageUrl === 'string' && IMG_RE.test(d.imageUrl.trim()) ? d.imageUrl.trim() : '';
  const desc = cleanDesc(d.description);
  const at = isoDate(d.createdAt) || '2026-01-01T00:00:00.000Z';
  const it = {
    id, kind: d.type, title,
    desc: desc || ((d.type === 'book' ? 'Livre numérique « ' : 'Article « ') + title + ' » disponible sur la boutique Coeurnoh Universe.'),
    category: cleanText(d.category, 60),
    price: p.price, listPrice: p.base, promo: p.promo, currency: 'USD',
    image,
    seller: cleanText(d.sellerName, 60) || 'Vendeur Coeurnoh Universe',
    verified: d.sellerVerified === true,
    likes: Math.max(0, Math.min(1e7, Math.floor(Number(d.likesCount) || 0))),
    at, updated: isoDate(d.updatedAt) || at
  };
  try { it.suspect = !!(guard && guard.analyzeSite({ businessName: it.title, tagline: it.category, about: it.desc }).suspicious); } catch (e) { it.suspect = false; }
  return it;
}
function sanitizeDocs(docs, now) {
  const out = [], seen = new Set();
  (Array.isArray(docs) ? docs : []).slice(0, MAX_ITEMS * 2).forEach((x) => {
    const it = x && sanitizeItem(x.id, x.data, now);
    if (it && !seen.has(it.id)) { seen.add(it.id); out.push(it); }
  });
  out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return out.slice(0, MAX_ITEMS);
}
function indexable(items) { return items.filter((b) => !b.suspect); }

function itemPath(b) { return '/boutique/' + b.id + '-' + slugify(b.title); }
function itemUrl(b) { return ORIGIN + itemPath(b); }
function parseParam(p) {
  let s = '';
  try { s = decodeURIComponent(String(p || '')); } catch (e) { return ''; }
  const m = /^([A-Za-z0-9]{10,40})(?:-.*)?$/.exec(s);
  return m ? m[1] : '';
}
function priceFr(b) { return b.price.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $'; }
function dateFr(iso) { return iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Kinshasa' }) : ''; }
function picOf(b, t) { return b.image ? seo.imageVariant(b.image, t || 'c_fill,w_600,h_750,f_auto,q_auto') : ''; }
function ogOf(b) { return b.image ? seo.imageVariant(b.image, 'c_fill,w_1200,h_630,f_jpg,q_auto') : ORIGIN + '/og-image.jpg'; }
function openUrl(b) { return '/?open=' + encodeURIComponent(b.id); }
function altOf(b) { return (b.kind === 'book' ? 'Couverture du livre ' : 'Photo de ') + b.title; }

// --- données structurées ---
function itemJsonLd(b) {
  const url = itemUrl(b);
  const until = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const o = {
    '@context': 'https://schema.org', '@type': b.kind === 'book' ? ['Product', 'Book'] : 'Product',
    name: b.title, description: b.desc.replace(/\n/g, ' ').slice(0, 5000), url, sku: b.id,
    brand: { '@type': 'Brand', name: b.seller },
    offers: {
      '@type': 'Offer', url, priceCurrency: b.currency, price: b.price.toFixed(2), priceValidUntil: until,
      availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: b.seller }
    }
  };
  if (b.kind === 'book') { o.inLanguage = 'fr'; o.bookFormat = 'https://schema.org/EBook'; o.author = { '@type': 'Person', name: b.seller }; o.publisher = seo.PUBLISHER; }
  if (b.image) o.image = ['c_fill,w_1200,h_1500', 'c_fill,w_1200,h_900', 'c_fill,w_1200,h_1200'].map((t) => seo.imageVariant(b.image, t + ',f_jpg,q_auto'));
  if (b.category) o[b.kind === 'book' ? 'genre' : 'category'] = b.category;
  o.datePublished = b.at;
  return o;
}
function crumbs(b) {
  const list = [{ '@type': 'ListItem', position: 1, name: 'Accueil', item: ORIGIN + '/' }, { '@type': 'ListItem', position: 2, name: 'Boutique', item: ORIGIN + '/boutique' }];
  if (b) list.push({ '@type': 'ListItem', position: 3, name: b.title, item: itemUrl(b) });
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list };
}
function listJsonLd(items) {
  return [{
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: 'Boutique en ligne : livres et produits | Coeurnoh Universe', url: ORIGIN + '/boutique', inLanguage: 'fr',
    description: 'Le marché en ligne de Coeurnoh Universe : livres numériques et produits vendus par des vendeurs du monde entier. Paiement par Mobile Money, carte ou crypto.',
    isPartOf: { '@type': 'WebSite', name: 'Coeurnoh Universe', url: ORIGIN + '/' },
    mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.slice(0, 100).map((b, i) => ({ '@type': 'ListItem', position: i + 1, url: itemUrl(b), name: b.title })) }
  }, crumbs(null)];
}

// --- pages ---
const CSS = `
.sp-grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));margin:0;padding:0;list-style:none}
.sp-card{display:flex;flex-direction:column;height:100%;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;text-decoration:none;color:inherit;box-shadow:var(--mirror)}
.sp-card:hover{border-color:var(--line2)}
.sp-card:focus-visible{outline:3px solid var(--action);outline-offset:2px}
.sp-cv{aspect-ratio:4/5;background:var(--sand);overflow:hidden;display:flex;align-items:center;justify-content:center;position:relative}
.sp-cv img{display:block;width:100%;height:100%;object-fit:cover}
.sp-cv .sp-no{width:42%;height:auto;object-fit:contain;opacity:.9}
.sp-tx{padding:10px 12px 14px;display:flex;flex-direction:column;gap:4px;flex:1}
.sp-tx h3{margin:0;font-size:.94rem;line-height:1.35}
.sp-tx small{color:var(--ink2);font-size:.8rem}
.sp-price{margin-top:auto;font-weight:700;color:var(--ink);font-size:1.02rem}
.sp-price s{font-weight:400;color:var(--ink2);font-size:.82rem;margin-left:6px}
.sp-off{position:absolute;top:8px;left:8px;background:#14263f;color:#fff;font-size:.74rem;font-weight:700;border-radius:999px;padding:3px 9px}
.sp-wrap{display:grid;gap:24px;grid-template-columns:minmax(0,1fr);padding-top:8px}
@media(min-width:760px){.sp-wrap{grid-template-columns:340px minmax(0,1fr);gap:36px}}
.sp-big{aspect-ratio:4/5;max-width:360px;width:100%;border-radius:16px;overflow:hidden;background:var(--sand);box-shadow:var(--mirror);display:flex;align-items:center;justify-content:center}
.sp-big img{display:block;width:100%;height:100%;object-fit:cover}
.sp-box{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:0;box-shadow:var(--mirror)}
.sp-box .sp-price{font-size:1.7rem;display:block}
.sp-box p{margin:6px 0 0;color:var(--ink2);font-size:.9rem;line-height:1.55}
.sp-points{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:6px;color:var(--ink2);font-size:.9rem}
.sp-points li::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--action);margin-right:9px;vertical-align:middle}
.sp-desc p{font-size:1.02rem;line-height:1.75;margin:14px 0 0;color:var(--ink2);max-width:66ch}
.sp-meta{font-size:.86rem;color:var(--ink2);margin:10px 0 0}
`;
const FOOT = '<a href="/galerie">Galerie</a><a href="/actualites">Actualités</a><a href="/livres">Livres</a><a href="/boutique">Boutique</a>';

function cardHtml(b, eager) {
  const th = picOf(b, 'c_fill,w_360,h_450,f_auto,q_auto');
  const pic = th
    ? `<img src="${esc(th)}" width="360" height="450" ${eager ? '' : 'loading="lazy" '}decoding="async" alt="${esc(altOf(b))}">`
    : `<img class="sp-no" src="${ORIGIN}/icon-192-v2.png" width="192" height="192" loading="lazy" alt="">`;
  const off = b.promo ? `<span class="sp-off">-${b.promo}%</span>` : '';
  const was = b.promo ? `<s>${esc(b.listPrice.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $')}</s>` : '';
  return `<li><a class="sp-card" href="${esc(itemPath(b))}"><div class="sp-cv">${pic}${off}</div><div class="sp-tx"><h3>${esc(b.title)}</h3><small>${esc(b.seller)}${b.verified ? ' · vendeur vérifié' : ''}</small><span class="sp-price">${esc(priceFr(b))}${was}</span></div></a></li>`;
}

function listPage(all) {
  const items = indexable(all);
  const section = (kind, id) => {
    const rows = items.filter((x) => x.kind === kind);
    if (!rows.length) return '';
    return `<section aria-labelledby="${id}" style="margin-top:26px"><h2 id="${id}">${esc(KINDS[kind].many)}</h2><ul class="sp-grid">${rows.map((b, i) => cardHtml(b, i < 4)).join('')}</ul></section>`;
  };
  const inner = items.length ? section('book', 'sp-b') + section('product', 'sp-p') : '<div class="gl-empty">Les premiers articles arrivent bientôt. Revenez nous voir.</div>';
  const body = `<style>${seo.GALLERY_CSS}${CSS}</style>
<div class="hero gl-hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › Boutique</p>
<span class="tag">Marché en ligne</span>
<h1 class="wide">La boutique <em>de tout le monde</em></h1>
<p class="lead">Livres numériques et produits vendus par des vendeurs du monde entier. Chacun peut vendre ses livres, ses produits et ses marchandises : publication gratuite dans l’application. Paiement avec votre solde Coeurnoh, rechargeable par Mobile Money, carte ou crypto.</p>
<div class="cta"><a class="pill" href="/">Ouvrir l’application</a><button type="button" class="pill ghost" id="cn-share">Partager cette page</button></div>
${seo.shareLinks(ORIGIN + '/boutique', 'Boutique en ligne Coeurnoh Universe')}
</div></div>
<main class="wrap">${inner}</main>`;
  return pub.shell({
    lang: 'fr', path: '/boutique', single: true, appUrl: '/', here: 'shop', footLinks: FOOT,
    title: 'Boutique en ligne : livres et produits | Coeurnoh Universe',
    desc: 'Achetez et vendez des livres numériques, produits et marchandises. Prix clairs, paiement par Mobile Money, carte ou crypto, vendeurs du monde entier.',
    keywords: 'boutique en ligne, acheter en ligne, vendre ses produits, livres numériques, marchandises, marché en ligne, Coeurnoh Universe, RDC, Congo, Afrique',
    image: items[0] ? ogOf(items[0]) : '', imageAlt: items[0] ? altOf(items[0]) : 'Coeurnoh Universe',
    jsonld: ld(listJsonLd(items)), body
  });
}

function itemPage(b, all) {
  const url = itemUrl(b);
  const others = indexable(all).filter((x) => x.id !== b.id && (x.kind === b.kind || x.category && x.category === b.category)).slice(0, 6);
  const big = picOf(b, 'c_fill,w_680,h_850,f_auto,q_auto');
  const pic = big
    ? `<img src="${esc(big)}" width="680" height="850" decoding="async" fetchpriority="high" alt="${esc(altOf(b))}">`
    : `<img class="sp-no" src="${ORIGIN}/icon-192-v2.png" width="192" height="192" alt="">`;
  const paras = b.desc.split('\n').map((p) => `<p>${esc(p)}</p>`).join('');
  const was = b.promo ? `<s>${esc(b.listPrice.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $')}</s>` : '';
  const points = b.kind === 'book'
    ? '<li>Livre numérique : disponible tout de suite après l’achat</li><li>Paiement avec votre solde Coeurnoh (Mobile Money, carte ou crypto)</li><li>Achat sécurisé : le prix est vérifié par le serveur</li>'
    : '<li>Vendu par ' + esc(b.seller) + ' : vous le contactez et le payez depuis l’application</li><li>Paiement avec votre solde Coeurnoh (Mobile Money, carte ou crypto)</li><li>Achat sécurisé : le prix est vérifié par le serveur</li>';
  const body = `<style>${seo.GALLERY_CSS}${CSS}</style>
<div class="hero gl-hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › <a href="/boutique">Boutique</a> › ${esc(b.title)}</p>
<span class="tag">${esc(KINDS[b.kind].one)}</span>
<h1 class="wide">${esc(b.title)}</h1>
<p class="sp-meta">Vendu par ${esc(b.seller)}${b.verified ? ' (vendeur vérifié)' : ''}${b.category ? ' · ' + esc(b.category) : ''} · Publié le <time datetime="${esc(b.at)}">${esc(dateFr(b.at))}</time></p>
</div></div>
<main class="wrap"><article class="sp-wrap">
<div><div class="sp-big">${pic}</div></div>
<div>
<div class="sp-box">
<span class="sp-price">${esc(priceFr(b))}${was}</span>
<ul class="sp-points">${points}</ul>
<div class="cta gl-cta"><a class="pill" data-open="1" href="${esc(openUrl(b))}">${b.kind === 'book' ? 'Acheter ce livre' : 'Voir et acheter'}</a><button type="button" class="pill ghost" id="cn-share">Partager</button><a class="pill ghost" href="/boutique">Toute la boutique</a></div>
</div>
<div class="sp-desc"><h2 style="margin:26px 0 0">Description</h2>${paras}</div>
${seo.shareLinks(url, b.title)}
</div>
</article>
${others.length ? `<section class="gl-more" aria-labelledby="sp-o"><h2 id="sp-o">D’autres articles</h2><ul class="sp-grid">${others.map((x) => cardHtml(x, false)).join('')}</ul></section>` : ''}
</main>`;
  const head = `<meta property="og:price:amount" content="${b.price.toFixed(2)}"><meta property="og:price:currency" content="${b.currency}"><meta property="product:price:amount" content="${b.price.toFixed(2)}"><meta property="product:price:currency" content="${b.currency}"><meta property="product:availability" content="in stock">`;
  let html = pub.shell({
    lang: 'fr', path: itemPath(b), single: true, appUrl: '/', here: 'shop', footLinks: FOOT,
    title: b.title + ' : ' + (b.kind === 'book' ? 'livre numérique' : 'en vente') + ' à ' + priceFr(b) + ' | Coeurnoh Universe',
    desc: cleanText(b.desc, 200),
    keywords: [b.title, b.kind === 'book' ? 'livre numérique' : 'acheter en ligne', 'acheter ' + b.title, b.category, b.seller, 'Coeurnoh Universe'].filter(Boolean).join(', '),
    image: ogOf(b), imageAlt: altOf(b), ogType: 'website', headExtra: head,
    jsonld: ld([itemJsonLd(b), crumbs(b)]), body
  });
  if (b.suspect) html = html.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex,nofollow">');
  return html;
}

// --- plans du site et flux ---
function sitemapXml(all) {
  const items = indexable(all);
  const rows = [`  <url><loc>${xml(ORIGIN + '/boutique')}</loc><lastmod>${xml((items[0] && items[0].updated || new Date().toISOString()).slice(0, 10))}</lastmod></url>`]
    .concat(items.map((b) => `  <url><loc>${xml(itemUrl(b))}</loc><lastmod>${xml(String(b.updated || b.at).slice(0, 10))}</lastmod>`
      + (b.image ? `<image:image><image:loc>${xml(seo.imageVariant(b.image, 'c_limit,w_1200,f_jpg,q_auto'))}</image:loc><image:title>${xml(altOf(b))}</image:title></image:image>` : '')
      + '</url>'));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${rows.join('\n')}
</urlset>`;
}
function sitemapEntries(all) {
  const items = indexable(all);
  return [{ loc: ORIGIN + '/boutique', lastmod: (items[0] && items[0].updated || '').slice(0, 10) || new Date().toISOString().slice(0, 10) }]
    .concat(items.map((b) => ({ loc: itemUrl(b), lastmod: String(b.updated || b.at).slice(0, 10) })));
}

// Flux pour le Centre Marchand Google (annonces gratuites). Seuls les articles avec une vraie photo y entrent (règle de Google).
function feedXml(all) {
  const items = indexable(all).filter((b) => b.image).slice(0, 800);
  const rows = items.map((b) => `    <item>
      <g:id>${xml(b.id)}</g:id>
      <g:title>${xml(b.title.slice(0, 150))}</g:title>
      <g:description>${xml(b.desc.replace(/\n/g, ' ').slice(0, 4900))}</g:description>
      <g:link>${xml(itemUrl(b))}</g:link>
      <g:image_link>${xml(seo.imageVariant(b.image, 'c_limit,w_1200,f_jpg,q_auto'))}</g:image_link>
      <g:availability>in_stock</g:availability>
      <g:price>${b.listPrice.toFixed(2)} ${b.currency}</g:price>${b.promo ? `\n      <g:sale_price>${b.price.toFixed(2)} ${b.currency}</g:sale_price>` : ''}
      <g:condition>new</g:condition>
      <g:brand>${xml(b.seller)}</g:brand>
      <g:identifier_exists>no</g:identifier_exists>
      <g:product_type>${xml(KINDS[b.kind].many + (b.category ? ' > ' + b.category : ''))}</g:product_type>${b.kind === 'book' ? '\n      <g:google_product_category>Media &gt; Books</g:google_product_category>' : ''}
    </item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Boutique Coeurnoh Universe</title>
    <link>${ORIGIN}/boutique</link>
    <description>Livres numériques et produits en vente sur Coeurnoh Universe.</description>
${rows.join('\n')}
  </channel>
</rss>`;
}

module.exports = {
  MAX_ITEMS, ID_RE, IMG_RE, effectivePrice, sanitizeItem, sanitizeDocs, indexable,
  itemPath, itemUrl, parseParam, priceFr, itemJsonLd, listJsonLd, listPage, itemPage, sitemapXml, sitemapEntries, feedXml
};
