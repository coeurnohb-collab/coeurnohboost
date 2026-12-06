// api/_lib/media-seo.js
// Galerie publique de Coeurnoh Universe : photos et vidéos publiées par l'administrateur (onglet « Vitrine & médias »),
// rendues côté serveur pour Google Images, Google Vidéos et les réseaux sociaux.
//   /galerie                  liste de tous les médias publiés (données structurées CollectionPage + ItemList)
//   /galerie/<id>-<titre>     une page par média (ImageObject ou VideoObject, Open Graph, bouton Partager)
//   /sitemap-media.xml        plan du site images + vidéos (extensions image: et video: de Google)
// Les médias viennent du document Firestore pricing/media_center (lisible par tous, modifiable par l'administrateur seulement).
// Module partagé : ce n'est PAS une fonction Vercel (la limite de 12 fonctions reste respectée).
// Sécurité : chaque adresse est revalidée ici (https + res.cloudinary.com uniquement), le type (photo/vidéo) est déduit de l'adresse
// et non du champ enregistré, tous les textes sont nettoyés puis échappés. Rien de ce fichier n'écrit dans la base.
'use strict';

const pub = require('./public-pages');

const ORIGIN = pub.ORIGIN;
const MAX_ITEMS = 60;
// Page d'accueil : 2 zones, chacune limitée à 5. La 6e photo (ou vidéo) publiée fait sortir la plus ancienne de sa zone.
const HOME_PHOTOS = 5;
const HOME_VIDEOS = 5;
const MAX_HOME = HOME_PHOTOS + HOME_VIDEOS;

const CLOUD_RE = /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]{2,60}\/(image|video)\/upload\/[A-Za-z0-9_\-.,~%/:+@()]{3,400}$/;
const ID_RE = /^[a-z0-9]{4,12}$/;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const xml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const ld = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

function cleanText(v, n) {
  return String(v == null ? '' : v)
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
}

// Lien facultatif d'un panneau : chemin du site (/services), adresse https, ou mot-clé « register » / « login ».
function cleanLink(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (s === 'register' || s === 'login') return s;
  if (/^\/(?!\/)[A-Za-z0-9_\-./?=&%#:+~]{0,300}$/.test(s)) return s;
  if (/^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:[/?#][A-Za-z0-9_\-./?=&%#:+~@!$,;*()]{0,400})?$/.test(s)) return s;
  return '';
}

function int(v, max) { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 && n <= max ? n : 0; }

function isoDate(v) {
  const t = new Date(v);
  return v && !isNaN(t) ? t.toISOString() : '';
}

function slugify(s) {
  const out = String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/g, '');
  return out || 'media';
}

// --- adresses Cloudinary dérivées (miniature, affiche d'une vidéo, version légère d'une photo) ---
function splitUpload(url) {
  const m = /^(https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/(?:image|video)\/upload\/)(.+)$/.exec(String(url || ''));
  if (!m) return null;
  const first = m[2].split('/')[0];
  const hasTransform = !/^v\d+$/.test(first) && /^[a-z]{1,3}_[^/]+$/.test(first) && m[2].indexOf('/') > 0;
  return { base: m[1], rest: m[2], hasTransform };
}
function imageVariant(url, transform) {
  const p = splitUpload(url);
  if (!p || p.hasTransform || !/\/image\/upload\/$/.test(p.base)) return String(url || '');
  return p.base + transform + '/' + p.rest;
}
function videoPoster(url, w) {
  const p = splitUpload(url);
  if (!p || p.hasTransform || !/\/video\/upload\/$/.test(p.base)) return '';
  const rest = p.rest.replace(/\.[A-Za-z0-9]{2,5}$/, '') + '.jpg';
  return p.base + 'so_0,f_jpg,q_auto,w_' + (w || 1200) + '/' + rest;
}

function sanitizeItem(r) {
  if (!r || typeof r !== 'object') return null;
  const url = String(r.url || '').trim();
  const m = CLOUD_RE.exec(url);
  if (!m) return null;
  const id = String(r.id || '').toLowerCase();
  if (!ID_RE.test(id)) return null;
  const type = m[1] === 'video' ? 'video' : 'image';
  const title = cleanText(r.title, 90);
  const it = {
    id, type, url,
    poster: type === 'video' ? videoPoster(url, 1200) : '',
    title,
    desc: cleanText(r.desc, 300),
    alt: cleanText(r.alt, 125) || title,
    link: cleanLink(r.link),
    home: r.home === true,
    gallery: r.gallery === true,
    w: int(r.w, 20000), h: int(r.h, 20000),
    dur: type === 'video' ? Math.min(86400, Math.max(0, Math.round(Number(r.dur) || 0))) : 0,
    at: isoDate(r.at),
    homeAt: isoDate(r.homeAt)                         // date d'entrée sur l'accueil (sert à la règle des 5 + 5)
  };
  return it;
}

function sanitizeItems(raw) {
  const out = [], seen = new Set();
  (Array.isArray(raw) ? raw : []).slice(0, MAX_ITEMS * 2).forEach((r) => {
    const it = sanitizeItem(r);
    if (it && !seen.has(it.id)) { seen.add(it.id); out.push(it); }
  });
  return out.slice(0, MAX_ITEMS);
}

function isVideoItem(it) { return !!it && (it.type === 'video' || /\/video\/upload\//.test(String(it.url || ''))); }

// Règle des 5 + 5 de la page d'accueil. Du plus récent au plus ancien (date d'entrée sur l'accueil « homeAt », sinon « at », puis ordre de la liste : le plus haut est le plus récent),
// on garde 5 photos et 5 vidéos. Les autres sortent de l'accueil ; si elles ne sont pas non plus dans les moteurs de recherche,
// elles sont retirées de la bibliothèque (le fichier reste chez Cloudinary). Fonction pure, copiée à l'identique dans admin-media.js.
function enforceHome(items) {
  const list = (Array.isArray(items) ? items : []).filter(Boolean);
  const dropped = [], removed = [];
  [['image', HOME_PHOTOS], ['video', HOME_VIDEOS]].forEach(([t, max]) => {
    const home = list.map((x, i) => ({ x, i })).filter((o) => o.x.home === true && (isVideoItem(o.x) ? 'video' : 'image') === t);
    if (home.length <= max) return;
    home.sort((a, b) => String(b.x.homeAt || b.x.at || '').localeCompare(String(a.x.homeAt || a.x.at || '')) || a.i - b.i);
    home.slice(max).forEach((o) => dropped.push(o.x.id));
  });
  const drop = new Set(dropped);
  const out = [];
  list.forEach((x) => {
    if (!drop.has(x.id)) { out.push(x); return; }
    if (x.gallery === true) out.push(Object.assign({}, x, { home: false })); else removed.push(x.id);
  });
  return { items: out, dropped, removed };
}

// Adresse de téléchargement (Cloudinary : drapeau fl_attachment = le navigateur enregistre le fichier au lieu de l'ouvrir).
function dlName(it) { return 'coeurnoh-universe-' + slugify(it && (it.title || it.alt)); }
function dlUrl(url, name) {
  const p = splitUpload(url);
  if (!p || p.hasTransform) return String(url || '');
  const nm = String(name || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
  return p.base + 'fl_attachment' + (nm ? ':' + nm : '') + '/' + p.rest;
}

// Réglages du panneau d'accueil (lus côté navigateur) : mêmes règles, utilisables aussi en test.
function sanitizeConfig(d) {
  const c = d && typeof d === 'object' ? d : {};
  const interval = Math.min(15, Math.max(3, Math.round(Number(c.interval) || 5)));
  const items = sanitizeItems(c.items);
  // Si le document contient plus de 5 photos ou 5 vidéos sur l'accueil, seuls les plus récents restent affichés.
  return { on: c.on !== false, interval, items: enforceHome(items).items.slice(0, MAX_ITEMS) };
}

function itemPath(it) { return '/galerie/' + it.id + '-' + slugify(it.title || it.alt); }
function itemUrl(it) { return ORIGIN + itemPath(it); }
function parseItemParam(p) {
  const m = /^([a-z0-9]{4,12})(?:-[a-z0-9-]{0,60})?$/.exec(String(p || '').toLowerCase());
  return m ? m[1] : '';
}
function thumbOf(it, w, h) {
  if (it.type === 'video') return videoPoster(it.url, w || 1200);
  return imageVariant(it.url, 'c_limit,w_' + (w || 1200) + ',f_auto,q_auto');
}
// Image d'aperçu pour les réseaux (1200x630, jpg : lue partout)
function ogImageOf(it) {
  if (it.type === 'video') {
    const p = splitUpload(it.url);
    if (!p || p.hasTransform || !/\/video\/upload\/$/.test(p.base)) return ORIGIN + '/og-image.jpg';
    return p.base + 'so_0,c_fill,w_1200,h_630,f_jpg,q_auto/' + p.rest.replace(/\.[A-Za-z0-9]{2,5}$/, '') + '.jpg';
  }
  return imageVariant(it.url, 'c_fill,w_1200,h_630,f_jpg,q_auto');
}
function isoDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return 'PT' + (h ? h + 'H' : '') + (m ? m + 'M' : '') + (r || (!h && !m) ? r + 'S' : '');
}
// Sans titre ni description : « Vidéo publiée le 12 novembre 2026 sur Coeurnoh Universe » (plus clair pour la personne et pour les moteurs de recherche).
function frDay(at) { try { const d = new Date(at); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Kinshasa' }); } catch (e) { return ''; } }
function nameOf(it) { const day = frDay(it && it.at); return it.title || it.alt || ((it.type === 'video' ? 'Vidéo' : 'Photo') + ' publiée ' + (day ? 'le ' + day + ' ' : '') + 'sur Coeurnoh Universe'); }
function descOf(it) { return it.desc || it.alt || it.title || 'Média publié sur Coeurnoh Universe.'; }

// --- données structurées ---
const PUBLISHER = { '@type': 'Organization', name: 'Coeurnoh Universe', url: ORIGIN + '/', logo: { '@type': 'ImageObject', url: ORIGIN + '/icon-512-v2.png' } };

function itemJsonLd(it) {
  const url = itemUrl(it);
  const base = {
    '@context': 'https://schema.org',
    '@type': it.type === 'video' ? 'VideoObject' : 'ImageObject',
    name: nameOf(it), description: descOf(it), url,
    contentUrl: it.url,
    thumbnailUrl: thumbOf(it, 640),
    uploadDate: it.at || '2026-01-01T00:00:00.000Z',
    creditText: 'Coeurnoh Universe', creator: PUBLISHER, publisher: PUBLISHER, copyrightHolder: PUBLISHER,
    isAccessibleForFree: true,
    inLanguage: 'fr',
    mainEntityOfPage: url
  };
  if (it.type === 'image') {
    base.caption = it.alt || nameOf(it);
    base.representativeOfPage = true;
    if (it.w && it.h) { base.width = it.w; base.height = it.h; }
  } else {
    if (it.dur) base.duration = isoDuration(it.dur);
    if (it.w && it.h) { base.width = it.w; base.height = it.h; }
  }
  return base;
}
function crumbsJsonLd(it) {
  const list = [{ '@type': 'ListItem', position: 1, name: 'Accueil', item: ORIGIN + '/' }, { '@type': 'ListItem', position: 2, name: 'Galerie', item: ORIGIN + '/galerie' }];
  if (it) list.push({ '@type': 'ListItem', position: 3, name: nameOf(it), item: itemUrl(it) });
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list };
}
function galleryJsonLd(items) {
  return [{
    '@context': 'https://schema.org', '@type': 'CollectionPage',
    name: 'Galerie Coeurnoh Universe : photos et vidéos', url: ORIGIN + '/galerie', inLanguage: 'fr',
    description: 'Photos et vidéos officielles de Coeurnoh Universe, l’application congolaise pour créer son site, se former, vendre et booster ses réseaux.',
    isPartOf: { '@type': 'WebSite', name: 'Coeurnoh Universe', url: ORIGIN + '/' },
    mainEntity: {
      '@type': 'ItemList', numberOfItems: items.length,
      itemListElement: items.slice(0, 50).map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: itemUrl(it), name: nameOf(it) }))
    }
  }, crumbsJsonLd(null)];
}

// --- pages ---
const GALLERY_CSS = `
.gl-hero{padding-bottom:30px}
.gl-grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));margin:0;padding:0;list-style:none}
.gl-card{display:block;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;text-decoration:none;color:inherit;box-shadow:var(--mirror)}
.gl-card:hover{border-color:var(--line2)}
.gl-card:focus-visible{outline:3px solid var(--action);outline-offset:2px}
.gl-th{position:relative;aspect-ratio:4/3;background:var(--sand);overflow:hidden}
.gl-th img{display:block;width:100%;height:100%;object-fit:cover}
.gl-badge{position:absolute;left:10px;top:10px;display:inline-flex;align-items:center;gap:6px;background:var(--night);color:#fff;font-size:.74rem;font-weight:600;border-radius:999px;padding:4px 10px 4px 8px}
.gl-badge svg{width:13px;height:13px;fill:#fff}
.gl-txt{padding:12px 14px 14px}
.gl-txt h3{margin:0 0 4px;font-size:.98rem}
.gl-txt p{margin:0;color:var(--ink2);font-size:.86rem;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.gl-empty{background:var(--card);border:1px dashed var(--line2);border-radius:16px;padding:28px 20px;text-align:center;color:var(--ink2)}
.gl-media{background:var(--night);border-radius:18px;overflow:hidden;box-shadow:var(--mirror)}
.gl-media img,.gl-media video{display:block;width:100%;height:auto;max-height:78vh;object-fit:contain;margin:0 auto;background:var(--night)}
.gl-meta{font-size:.84rem;color:var(--ink2);margin:14px 0 0}
.gl-desc{font-size:1.02rem;color:var(--ink2);max-width:66ch;margin:16px 0 0}
.gl-cta{margin-top:20px}
.gl-more{padding-top:34px}
.gl-share{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
.gl-share .pill{min-height:40px;padding:0 14px;font-size:.88rem}
.gl-sharelbl{width:100%;margin:0;font-size:.82rem;color:var(--ink2)}
`;
const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

// --- partage (liens simples, sans script) et comptage des vues (une personne réelle, une fois par appareil et par jour) ---
function shareLinks(url, title) {
  const u = encodeURIComponent(url + (url.indexOf('?') < 0 ? '?' : '&') + 'utm_source=');
  const t = encodeURIComponent(title);
  const mk = (src, label, href) => `<a class="pill ghost" data-share="${src}" href="${esc(href)}" target="_blank" rel="noopener nofollow">${label}</a>`;
  const tag = (src) => u + src;
  return `<div class="gl-share" role="group" aria-label="Partager sur les réseaux"><p class="gl-sharelbl">Partager sur :</p>`
    + mk('whatsapp', 'WhatsApp', `https://wa.me/?text=${t}%20${tag('whatsapp')}`)
    + mk('facebook', 'Facebook', `https://www.facebook.com/sharer/sharer.php?u=${tag('facebook')}`)
    + mk('x', 'X', `https://twitter.com/intent/tweet?url=${tag('x')}&text=${t}`)
    + mk('telegram', 'Telegram', `https://t.me/share/url?url=${tag('telegram')}&text=${t}`)
    + mk('linkedin', 'LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${tag('linkedin')}`)
    + mk('email', 'E-mail', `mailto:?subject=${t}&body=${t}%0A${tag('email')}`)
    + '</div>';
}

// Balise de comptage : ignore les robots, attend que la page soit réellement visible, une seule vue par appareil et par jour.
// Envoie aussi le clic « Ouvrir l'application » et chaque partage. Aucune donnée personnelle n'est envoyée.
function beaconScript(id, kind) {
  return `<script>(function(){try{var id=${JSON.stringify(id)},ua=navigator.userAgent||'';if(navigator.webdriver||/bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp|telegram/i.test(ua))return;
function post(ev,x){try{var o={action:'media_hit',id:id,kind:${JSON.stringify(kind === 'news' ? 'news' : 'gal').replace(/"/g, "'")},ev:ev};for(var k in x)o[k]=x[k];var b=JSON.stringify(o);if(navigator.sendBeacon)navigator.sendBeacon('/api/render-site',new Blob([b],{type:'application/json'}));else fetch('/api/render-site',{method:'POST',headers:{'Content-Type':'application/json'},body:b,keepalive:true})}catch(e){}}
var ls=null;try{ls=window.localStorage}catch(e){}
var key='cnmv:'+id+':'+new Date().toISOString().slice(0,10),done=false;try{done=!!(ls&&ls.getItem(key))}catch(e){}
function view(){if(done)return;done=true;try{ls&&ls.setItem(key,'1')}catch(e){}var u='';try{u=new URLSearchParams(location.search).get('utm_source')||''}catch(e){}post('view',{ref:document.referrer||'',utm:u})}
function arm(){if(document.visibilityState==='visible')setTimeout(function(){if(document.visibilityState==='visible')view();else document.addEventListener('visibilitychange',arm,{once:true})},900);else document.addEventListener('visibilitychange',arm,{once:true})}
arm();
function dl(a){var h=a.getAttribute('href'),o=a.getAttribute('data-orig')||h,nm=a.getAttribute('data-name')||'coeurnoh-universe';fetch(h,{method:'HEAD'}).then(function(r){if(r.ok)location.href=h;else throw 0}).catch(function(){fetch(o).then(function(r){if(!r.ok)throw 0;return r.blob()}).then(function(b){var u=URL.createObjectURL(b),x=document.createElement('a');x.href=u;x.download=nm;document.body.appendChild(x);x.click();setTimeout(function(){URL.revokeObjectURL(u);x.remove()},4000)}).catch(function(){window.open(o,'_blank','noopener')})})}
document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('[data-share],[data-open],[data-dl],#cn-share'):null;if(!t)return;if(t.hasAttribute('data-dl')){e.preventDefault();post('download');dl(t)}else if(t.hasAttribute('data-open'))post('click');else post('share')},true);
}catch(e){}})();</script>`;
}

function cardHtml(it, eager) {
  const th = thumbOf(it, 600);
  const w = 600, h = 450;
  return `<li><a class="gl-card" href="${esc(itemPath(it))}"><div class="gl-th"><img src="${esc(th)}" width="${w}" height="${h}" ${eager ? '' : 'loading="lazy" '}decoding="async" alt="${esc(it.alt || nameOf(it))}">${it.type === 'video' ? `<span class="gl-badge">${PLAY_ICON}Vidéo</span>` : ''}</div><div class="gl-txt"><h3>${esc(nameOf(it))}</h3>${it.desc ? `<p>${esc(it.desc)}</p>` : ''}</div></a></li>`;
}

function galleryPage(items) {
  const list = items.length
    ? `<ul class="gl-grid">${items.map((it, i) => cardHtml(it, i < 4)).join('')}</ul>`
    : '<div class="gl-empty">La galerie arrive bientôt. Revenez nous voir.</div>';
  const body = `<style>${GALLERY_CSS}</style>
<div class="hero gl-hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › Galerie</p>
<span class="tag">Galerie</span>
<h1 class="wide">Photos et vidéos <em>Coeurnoh Universe</em></h1>
<p class="lead">Découvrez l’application congolaise qui réunit création de site, formation, boutique, emploi et croissance des réseaux sociaux, en images et en vidéos.</p>
<div class="cta"><a class="pill" href="/">Ouvrir l’application</a><button type="button" class="pill ghost" id="cn-share">Partager cette page</button></div>
${shareLinks(ORIGIN + '/galerie', 'Galerie Coeurnoh Universe : photos et vidéos')}
</div></div>
<main class="wrap"><section aria-labelledby="gl-h">
<h2 id="gl-h">Toute la galerie</h2>
${list}
</section></main>`;
  return pub.shell({
    lang: 'fr', path: '/galerie', single: true, appUrl: '/', here: 'media',
    title: 'Galerie : photos et vidéos de Coeurnoh Universe',
    desc: 'Photos et vidéos officielles de Coeurnoh Universe : site web, académie, boutique, emploi et réseaux sociaux. Une application congolaise pour l’Afrique.',
    image: items[0] ? ogImageOf(items[0]) : '', imageAlt: items[0] ? (items[0].alt || nameOf(items[0])) : 'Coeurnoh Universe',
    jsonld: ld(galleryJsonLd(items)), body
  });
}

function itemPage(it, items) {
  const url = itemUrl(it);
  const others = items.filter((x) => x.id !== it.id).slice(0, 8);
  const media = it.type === 'video'
    ? `<video controls playsinline preload="metadata" poster="${esc(thumbOf(it, 1200))}"${it.w && it.h ? ` width="${it.w}" height="${it.h}"` : ''}><source src="${esc(it.url)}">Votre navigateur ne peut pas lire cette vidéo.</video>`
    : `<img src="${esc(imageVariant(it.url, 'c_limit,w_1600,f_auto,q_auto'))}"${it.w && it.h ? ` width="${it.w}" height="${it.h}"` : ''} alt="${esc(it.alt || nameOf(it))}" decoding="async" fetchpriority="high">`;
  const date = it.at ? new Date(it.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const body = `<style>${GALLERY_CSS}</style>
<div class="hero gl-hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › <a href="/galerie">Galerie</a> › ${esc(nameOf(it))}</p>
<span class="tag">${it.type === 'video' ? 'Vidéo' : 'Photo'}</span>
<h1 class="wide">${esc(nameOf(it))}</h1>
</div></div>
<main class="wrap"><section style="padding-top:26px">
<figure class="gl-media" style="margin:0">${media}</figure>
${date || it.dur ? `<p class="gl-meta">${[date ? 'Publié le ' + esc(date) : '', it.type === 'video' && it.dur ? 'Durée : ' + esc(Math.floor(it.dur / 60) + ' min ' + String(it.dur % 60).padStart(2, '0') + ' s') : ''].filter(Boolean).join(' · ')}</p>` : ''}
${it.desc ? `<p class="gl-desc">${esc(it.desc)}</p>` : ''}
<div class="cta gl-cta"><a class="pill" data-open="1" href="${esc(it.link && it.link !== 'register' && it.link !== 'login' ? it.link : '/')}"${/^https:/.test(it.link || '') ? ' rel="noopener nofollow"' : ''}>Ouvrir l’application</a><a class="pill ghost" data-dl="1" href="${esc(dlUrl(it.url, dlName(it)))}" data-orig="${esc(it.url)}" data-name="${esc(dlName(it))}" download rel="noopener nofollow">Télécharger</a><button type="button" class="pill ghost" id="cn-share">Partager</button><a class="pill ghost" href="/galerie">Toute la galerie</a></div>
${shareLinks(url, nameOf(it))}
</section>
${others.length ? `<section class="gl-more" aria-labelledby="gl-o"><h2 id="gl-o">À découvrir aussi</h2><ul class="gl-grid">${others.map((x) => cardHtml(x, false)).join('')}</ul></section>` : ''}
</main>
${beaconScript(it.id)}`;
  const ogType = it.type === 'video' ? 'video.other' : 'website';
  let head = '';
  if (it.type === 'video') {
    head += `<meta property="og:video" content="${esc(it.url)}"><meta property="og:video:secure_url" content="${esc(it.url)}">`;
    if (it.w && it.h) head += `<meta property="og:video:width" content="${it.w}"><meta property="og:video:height" content="${it.h}">`;
  }
  return pub.shell({
    lang: 'fr', path: itemPath(it), single: true, appUrl: '/', here: 'media',
    title: nameOf(it) + ' | Galerie Coeurnoh Universe',
    desc: cleanText(descOf(it), 200),
    image: ogImageOf(it), imageAlt: it.alt || nameOf(it),
    ogType, headExtra: head,
    jsonld: ld([itemJsonLd(it), crumbsJsonLd(it)]), body
  });
}

// --- plan du site images + vidéos ---
function mediaUrlEntry(loc, lastmod, inner) {
  const lm = typeof lastmod === 'string' && /^\d{4}-\d{2}-\d{2}/.test(lastmod) ? lastmod.slice(0, 10) : '';
  return `  <url><loc>${xml(loc)}</loc>${lm ? `<lastmod>${xml(lm)}</lastmod>` : ''}${inner}</url>`;
}
function imageTag(loc, title, caption) {
  return `<image:image><image:loc>${xml(loc)}</image:loc>${title ? `<image:title>${xml(title)}</image:title>` : ''}${caption ? `<image:caption>${xml(caption)}</image:caption>` : ''}</image:image>`;
}
function videoTag(it) {
  const thumb = thumbOf(it, 1200) || ORIGIN + '/og-image.jpg';
  return `<video:video><video:thumbnail_loc>${xml(thumb)}</video:thumbnail_loc><video:title>${xml(nameOf(it))}</video:title><video:description>${xml(cleanText(descOf(it), 2000))}</video:description><video:content_loc>${xml(it.url)}</video:content_loc>${it.dur ? `<video:duration>${Math.min(28800, Math.max(1, it.dur))}</video:duration>` : ''}${it.at ? `<video:publication_date>${xml(it.at)}</video:publication_date>` : ''}<video:family_friendly>yes</video:family_friendly><video:requires_subscription>no</video:requires_subscription><video:live>no</video:live></video:video>`;
}
// extras : médias des publications publiées [{ loc, type:'image'|'video', url, title, desc, thumb, at }]
function sitemapXml(items, extras) {
  const rows = [];
  const today = new Date().toISOString().slice(0, 10);
  const imgs = items.filter((x) => x.type === 'image').slice(0, 50);
  rows.push(mediaUrlEntry(ORIGIN + '/galerie', items.map((x) => x.at).sort().pop() || today, imgs.map((x) => imageTag(x.url, nameOf(x), x.desc)).join('')));
  items.forEach((it) => {
    rows.push(mediaUrlEntry(itemUrl(it), it.at || today, it.type === 'video' ? videoTag(it) : imageTag(it.url, nameOf(it), it.desc || it.alt)));
  });
  (Array.isArray(extras) ? extras : []).slice(0, 300).forEach((x) => {
    if (!x || !/^https:\/\/coeurnohuniverse\.com\//.test(x.loc || '') || !CLOUD_RE.test(x.url || '')) return;
    if (x.type === 'video') {
      const fake = { type: 'video', url: x.url, title: cleanText(x.title, 90), desc: cleanText(x.desc, 300), alt: '', dur: 0, at: isoDate(x.at) };
      rows.push(mediaUrlEntry(x.loc, fake.at, videoTag(fake)));
    } else {
      rows.push(mediaUrlEntry(x.loc, isoDate(x.at), imageTag(x.url, cleanText(x.title, 90), cleanText(x.desc, 200))));
    }
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${rows.join('\n')}
</urlset>`;
}

module.exports = {
  ORIGIN, MAX_ITEMS, MAX_HOME, HOME_PHOTOS, HOME_VIDEOS, CLOUD_RE, ID_RE,
  enforceHome, isVideoItem, dlUrl, dlName, splitUpload, esc, xml, ld, int, isoDate, GALLERY_CSS, PUBLISHER, PLAY_ICON, descOf, nameOf,
  cleanText, cleanLink, slugify, sanitizeItem, sanitizeItems, sanitizeConfig,
  imageVariant, videoPoster, thumbOf, ogImageOf, isoDuration,
  itemPath, itemUrl, parseItemParam, itemJsonLd, galleryJsonLd, crumbsJsonLd,
  galleryPage, itemPage, sitemapXml, shareLinks, beaconScript
};
