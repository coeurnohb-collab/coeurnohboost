// api/render-site.js
//
// Sert deux choses en UN SEUL fichier (pour rester sous la limite de 12
// fonctions serverless du plan Vercel Hobby -- meme logique que
// payments-actions.js qui regroupe deja plusieurs actions) :
//
//   1) La VRAIE page publique d'un mini-site ("Crée ton site"), a l'adresse
//      /s/<slug> (voir la regle "rewrites" dans vercel.json). Contrairement
//      a l'ancienne adresse "/?site=<slug>" (uniquement cote client, page
//      blanche tant que le JavaScript n'a pas fini de charger et d'interroger
//      Firestore), cette page est entierement generee CoTE SERVEUR : elle
//      repond meme si le visiteur a une connexion lente, un vieux telephone,
//      ou si un bloqueur de script est actif -- exactement ce qu'attendent
//      Google, Bing et les autres moteurs de recherche pour indexer une
//      page (ils ne referencent fiablement que du contenu present dans le
//      HTML initial, pas ce qui n'apparait qu'apres execution de JS).
//      Balises title/description/Open Graph uniques par site, donnees
//      structurees JSON-LD (LocalBusiness), contenu FAQ en <details> (donc
//      lisible sans JavaScript), liens tel:/mailto:/wa.me reels.
//
//   2) Le plan du site dynamique (/sitemap-sites.xml -> voir vercel.json)
//      qui liste TOUS les mini-sites publies, pour aider les moteurs de
//      recherche a les decouvrir. Genere a la demande (jamais stocke), donc
//      toujours a jour des qu'un site est publie ou depublie.
//
// Aucune ecriture cote client n'est necessaire pour que cette page existe :
// elle lit simplement, en lecture seule, exactement les memes documents
// Firestore ("mini_sites") que le reste de l'application.

const crypto = require('crypto');
const admin = require('firebase-admin');
const { initFirebaseAdmin, verifyCaller, enforceRateLimit, cleanText, getBody, getClientIp } = require('./_lib/security');
const { sendPushToUser } = require('./_lib/push');

// ---------------------------------------------------------------------------------------------------------------
// Chargement tolérant (v48) : si UN fichier de api/_lib manque ou est mal placé au dépôt GitHub, seules les pages qui en ont
// besoin répondent « 503 revient dans un instant » ; le guide, les services, les plans du site, la galerie et les actualités
// continuent de répondre. La page /sante dit exactement quel fichier manque. (Les require restent écrits en toutes lettres :
// c'est ce qui permet à Vercel d'embarquer les fichiers dans la fonction.)
// ---------------------------------------------------------------------------------------------------------------
const MODULE_STATE = [];
let BOOTING = true;                                   // vrai pendant le chargement du fichier, faux dès qu'il est prêt
function poison(name) {
  const msg = 'module manquant : api/_lib/' + name + '.js';
  return new Proxy(() => {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => '' : (k === 'then' ? undefined : (k === 'toJSON' ? undefined : poison(name)))),
    apply: () => { if (BOOTING) return poison(name); throw new Error(msg); },
    construct: () => { throw new Error(msg); },
    has: () => false, ownKeys: () => [], getOwnPropertyDescriptor: () => undefined
  });
}
function soft(name, load) {
  try { const m = load(); MODULE_STATE.push({ name, ok: true }); return m; }
  catch (e) {
    const why = String((e && e.message) || e).split('\n')[0].slice(0, 200);
    console.error('[render-site] module indisponible ' + name + ':', why);
    MODULE_STATE.push({ name, ok: false, error: why });
    return poison(name);
  }
}
MODULE_STATE.push({ name: 'security', ok: true, core: true }, { name: 'push', ok: true, core: true });
const { normalizeExtras, parsePrice, openStatus } = soft('site-extras', () => require('./_lib/site-extras'));
const { formationHtml, courseNodes, FORMATION_CSS } = soft('site-formation', () => require('./_lib/site-formation'));
const { recordHit, siteStats } = soft('site-stats', () => require('./_lib/site-stats'));
const { createSitePanel } = soft('site-panel', () => require('./_lib/site-panel'));
const { createManagedPanel } = soft('managed-panel', () => require('./_lib/managed-panel'));
const resellerLib = soft('reseller', () => require('./_lib/reseller'));
const { panelEnabled, panelHtml, panelCss, panelJs } = soft('site-panel-ui', () => require('./_lib/site-panel-ui'));
const { typeTexts } = soft('site-chrome', () => require('./_lib/site-chrome'));
const { sampleSite, artSet, starterSite, SAMPLE_TYPES } = soft('site-samples', () => require('./_lib/site-samples'));
const { createSiteSupport } = soft('site-support', () => require('./_lib/site-support'));
const { PACK_CSS, packClasses, packOrder } = soft('site-packs', () => require('./_lib/site-packs'));
// Catalogue de 200 modèles (10 par activité) : même forme que SITE_TEMPLATES, jamais bloquant (sans lui, les 43 modèles d'origine restent là).
let siteCatalog = null;
try { siteCatalog = require('./_lib/site-catalog'); MODULE_STATE.push({ name: 'site-catalog', ok: true }); } catch (e) { console.error('[render-site] site-catalog indisponible:', e && e.message); MODULE_STATE.push({ name: 'site-catalog', ok: false, error: String((e && e.message) || e).split('\n')[0].slice(0, 200) }); }
const { siteImg, imgAttrs } = soft('site-img', () => require('./_lib/site-img'));
const { siteColors } = soft('site-color', () => require('./_lib/site-color'));
const { DESIGN_CSS, DETAIL_CSS, A11Y_CSS, detailItemHtml, detailPostHtml, shopCss, shopVariantCss, SHOP_VARIANTS, legalHtml, LEGAL_CSS, shopHtml, shopHeaderTools, SHOP_JS, footerHtml } = soft('site-design', () => require('./_lib/site-design'));
const seoLib = soft('site-seo', () => require('./_lib/site-seo'));
const siteIconLib = soft('site-icon', () => require('./_lib/site-icon'));
const { createSiteDomain } = soft('site-domain', () => require('./_lib/site-domain'));
const { createClientSites } = soft('client-sites', () => require('./_lib/client-sites'));
const { createSiteTransfer } = soft('site-transfer', () => require('./_lib/site-transfer'));
const pub = require('./_lib/public-pages');
MODULE_STATE.push({ name: 'public-pages', ok: true, core: true });
// Galerie publique et compteurs : si un de ces fichiers manquait un instant (envoi GitHub en cours), SEULES les pages concernées
// répondent « 503 temporairement indisponible » (les moteurs réessaient plus tard) ; le reste du site ne plante jamais.
let mediaSeo;
try { mediaSeo = require('./_lib/media-seo'); MODULE_STATE.push({ name: 'media-seo', ok: true }); } catch (e) {
  console.error('[render-site] media-seo indisponible:', e && e.message);
  MODULE_STATE.push({ name: 'media-seo', ok: false, error: String((e && e.message) || e).split('\n')[0].slice(0, 200) });
  mediaSeo = { unavailable: true, CLOUD_RE: /(?!)/, videoPoster: () => '', galleryPage: () => '', itemPage: () => '', itemPath: () => '', parseItemParam: () => '', sanitizeConfig: () => ({ items: [] }), sitemapXml: () => '' };
}
let mediaStats = null;
try { mediaStats = require('./_lib/media-stats'); MODULE_STATE.push({ name: 'media-stats', ok: true }); } catch (e) { console.error('[render-site] media-stats indisponible:', e && e.message); MODULE_STATE.push({ name: 'media-stats', ok: false, error: String((e && e.message) || e).split('\n')[0].slice(0, 200) }); }
let postSocialLib = null;
try { postSocialLib = require('./_lib/post-social'); MODULE_STATE.push({ name: 'post-social', ok: true }); } catch (e) { console.error('[render-site] post-social indisponible:', e && e.message); MODULE_STATE.push({ name: 'post-social', ok: false, error: String((e && e.message) || e).split('\n')[0].slice(0, 200) }); }
// Actualités (/actualites, plan du site Google Actualités, flux RSS) : même règle, jamais bloquant pour le reste du site.
let newsSeo = null;
try { newsSeo = require('./_lib/news-seo'); MODULE_STATE.push({ name: 'news-seo', ok: true }); } catch (e) { console.error('[render-site] news-seo indisponible:', e && e.message); MODULE_STATE.push({ name: 'news-seo', ok: false, error: String((e && e.message) || e).split('\n')[0].slice(0, 200) }); }
// Livres en vente (/livres, plan du site, flux pour Google Merchant) : même règle, jamais bloquant pour le reste du site.
let booksSeo = null;
try { booksSeo = require('./_lib/books-seo'); MODULE_STATE.push({ name: 'books-seo', ok: true }); } catch (e) { console.error('[render-site] books-seo indisponible:', e && e.message); MODULE_STATE.push({ name: 'books-seo', ok: false, error: String((e && e.message) || e).split('\n')[0].slice(0, 200) }); }
// Boutique publique (/boutique, plan du site, flux) : articles « livre » et « produit » de la collection publications.
let shopSeo = null;
try { shopSeo = require('./_lib/shop-seo'); MODULE_STATE.push({ name: 'shop-seo', ok: true }); } catch (e) { console.error('[render-site] shop-seo indisponible:', e && e.message); MODULE_STATE.push({ name: 'shop-seo', ok: false, error: String((e && e.message) || e).slice(0, 160) }); }
const access = soft('site-access', () => require('./_lib/site-access'));
const shopLib = soft('site-shop', () => require('./_lib/site-shop'));
// Anti-spam (formulaires des mini-sites, signalements, sites suspects) : même règle que les autres, jamais bloquant.
let spamGuard = null;
try { spamGuard = require('./_lib/spam-guard'); MODULE_STATE.push({ name: 'spam-guard', ok: true }); } catch (e) { console.error('[render-site] spam-guard indisponible:', e && e.message); MODULE_STATE.push({ name: 'spam-guard', ok: false, error: String((e && e.message) || e).split('\n')[0].slice(0, 200) }); }
// Vérification « humain » invisible (preuve de travail, sans clé à obtenir) : même règle, jamais bloquant.
let humanCheck = null;
try { humanCheck = require('./_lib/human-check'); MODULE_STATE.push({ name: 'human-check', ok: true }); } catch (e) { console.error('[render-site] human-check indisponible:', e && e.message); MODULE_STATE.push({ name: 'human-check', ok: false, error: String((e && e.message) || e).split('\n')[0].slice(0, 200) }); }
// Équipe et rôles (modérateur, support, comptable) : même règle, jamais bloquant.
let staffRoles = null;
try { staffRoles = require('./_lib/staff-roles'); MODULE_STATE.push({ name: 'staff-roles', ok: true }); } catch (e) { console.error('[render-site] staff-roles indisponible:', e && e.message); MODULE_STATE.push({ name: 'staff-roles', ok: false, error: String((e && e.message) || e).split('\n')[0].slice(0, 200) }); }
const RUNTIME_V = '20261210a';

function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c');
}

initFirebaseAdmin();
const db = admin.firestore();

const SITE_ORIGIN = 'https://coeurnohuniverse.com';
const ADMIN_UID_RS = '8BqWONj07hVZePHe2DrkHWYRjse2';
// Modeles de sites. Chaque modele = palette + disposition (layout) + style du bandeau d'accueil.
//   layout : glass (carte en verre, par defaut) | split (texte a gauche, photo a droite) | center (tout centre)
//            | banner (grande photo pleine largeur, texte en bas) | minimal (sobre, typographique) | magazine (editorial, serif)
//   hero   : 'light' = bandeau clair ; sinon bandeau sombre. dark = site entier en mode sombre.
const SITE_TEMPLATES = {
  classique: { accent: '#2563eb', shop: 'cat', layout: 'glass' },
  sombre: { accent: '#111827', shop: 'cat', layout: 'glass', pk: { hr: 's', tb: 'l', st: 'n', ab: 's', sv: 'r', gl: 'e', hd: 'r', ts: 'q' } },
  chaleureux: { accent: '#d97706', shop: 'list', layout: 'glass', pk: { hr: 'c', ab: 'f', sv: 't', gl: 'f', hd: 'b', ts: 'b', ft: 'm', st: 't' } },
  doux: { accent: '#db2777', shop: 'edit', layout: 'glass', pk: { ab: 'c', sv: 't', gl: 'c', hd: 'c', ts: 'b', ft: 'm', tb: 'f' } },
  nature: { accent: '#15803d', shop: 'luxe', layout: 'glass', pk: { hr: 's', ab: 'k', sv: 'f', gl: 's', hd: 'b', ts: 'q', ft: 'd', st: 't' } },
  ardoise: { accent: '#334155', shop: 'list', layout: 'split', hero: 'light', hbg: '#e9eef5', pk: { tb: 'l', st: 'l', ab: 'f', sv: 'r', gl: 'e', hd: 'n', ts: 'q' } },
  ocean: { accent: '#0369a1', shop: 'cat', layout: 'banner', h1: '#04263d', h2: '#073a5c', pk: { hr: 'f', ab: 'k', sv: 't', hd: 'c', ft: 'd', st: 't', ord: 'aig' } },
  minimal: { accent: '#111827', shop: 'edit', layout: 'minimal', hero: 'light', hbg: '#ffffff', pk: { hr: 's', st: 'n', ab: 'p', sv: 'i', gl: 'e', hd: 'r', ts: 'q', ft: 'c' } },
  savane: { accent: '#a16207', shop: 'list', layout: 'center', bg: '#fbf6ec', h1: '#2b1d07', h2: '#4a3410', pk: { hr: 'c', tb: 'l', st: 't', ab: 'c', sv: 'r', gl: 'f', hd: 'c', ts: 'b', ft: 'm' } },
  royal: { accent: '#c9a227', shop: 'luxe', layout: 'split', dark: true, h1: '#0a1230', h2: '#111d52', pk: { st: 'n', ab: 'p', sv: 'f', gl: 's', hd: 'c', ts: 'q', ft: 'd' } },
  corail: { accent: '#e8590c', shop: 'edit', layout: 'center', bg: '#fff7f1', h1: '#3a1403', h2: '#5c2307', pk: { tb: 'f', st: 't', ab: 'f', sv: 't', gl: 'c', hd: 'b', ts: 'b', ft: 'm' } },
  emeraude: { accent: '#047857', shop: 'cat', layout: 'banner', h1: '#052e22', h2: '#064e3b', pk: { hr: 'f', st: 'l', ab: 'k', sv: 'f', hd: 'r', ts: 'c', ft: 'd', ord: 'iag' } },
  magazine: { accent: '#be123c', shop: 'edit', layout: 'magazine', hero: 'light', hbg: '#f5efe6', bg: '#fbf8f3', pk: { st: 'n', ab: 'p', sv: 'r', gl: 'e', hd: 'n', ts: 'q', ft: 'c', ord: 'aig' } },
  violet: { accent: '#6d28d9', shop: 'list', layout: 'split', hero: 'light', hbg: '#efeafb', pk: { tb: 'f', ab: 'c', sv: 'r', gl: 'c', hd: 'c', ts: 'b', ft: 'm' } },
  sable: { accent: '#b45309', shop: 'luxe', layout: 'center', hero: 'light', hbg: '#f3e9d8', bg: '#faf5ec', pk: { hr: 'c', st: 't', ab: 'k', sv: 't', gl: 'f', hd: 'c', ts: 'q', ft: 'm' } },
  nuit: { accent: '#22d3ee', shop: 'list', layout: 'banner', dark: true, h1: '#060b16', h2: '#0b1426', pk: { hr: 'f', st: 'n', ab: 'f', sv: 'r', gl: 's', hd: 'r', ts: 'c', ft: 'c', ord: 'iag' } },
  congo: { accent: '#007fff', shop: 'luxe', layout: 'minimal', hero: 'light', hbg: '#fff9db', pk: { tb: 'l', st: 't', ab: 's', sv: 'f', hd: 'b', ts: 'b', ft: 'd' } },
  aurora: { accent: '#8b5cf6', shop: 'cat', layout: 'aurora', dark: true, h1: '#0b0720', h2: '#1a1040', pk: { ab: 'c', sv: 't', gl: 'c', hd: 'c', ts: 'c', ft: 'm' } },
  cyber: { accent: '#10b981', shop: 'list', layout: 'aurora', dark: true, h1: '#03140f', h2: '#06261d', pk: { tb: 'l', st: 'l', ab: 'p', sv: 'i', gl: 'e', hd: 'b', ts: 'c', ft: 'c' } },
  studio: { accent: '#0f172a', shop: 'edit', layout: 'studio', hero: 'light', hbg: '#f4f1ec', bg: '#fbfaf8', pk: { st: 'n', ab: 'p', sv: 'i', gl: 'c', hd: 'r', ts: 'q', ft: 'c', ord: 'gai' } },
  atelier: { accent: '#b45309', shop: 'edit', layout: 'studio', hero: 'light', hbg: '#efe7da', bg: '#faf6ef', pk: { st: 't', ab: 'f', sv: 'r', gl: 'f', hd: 'r', ts: 'q', ft: 'm' } },
  poster: { accent: '#ef4444', shop: 'bold', layout: 'poster', h1: '#1a0505', h2: '#3b0a0a', pk: { st: 'l', ab: 'p', sv: 'f', gl: 'e', hd: 'b', ts: 'c', ft: 'd', ord: 'iag' } },
  festival: { accent: '#f59e0b', shop: 'bold', layout: 'poster', dark: true, h1: '#1a1005', h2: '#3a2307', pk: { st: 't', ab: 'k', sv: 't', gl: 's', hd: 'b', ts: 'b', ft: 'd', ord: 'gai' } },
  lagon: { accent: '#0891b2', shop: 'list', layout: 'split', hero: 'light', hbg: '#e0f4f8', bg: '#f3fbfd', pk: { tb: 'f', ab: 'c', sv: 'f', hd: 'c', ts: 's', ft: 'm' } },
  or: { accent: '#c9a227', shop: 'luxe', layout: 'center', dark: true, h1: '#120d03', h2: '#2a1f08', pk: { st: 'n', ab: 'p', sv: 'f', gl: 'e', hd: 'c', ts: 'q', ft: 'm' } },
  corporate: { accent: '#1d4ed8', shop: 'cat', layout: 'banner', h1: '#081633', h2: '#0f2a63', pk: { hr: 's', tb: 'l', st: 'l', ab: 's', sv: 'r', hd: 'b', ts: 'c', ft: 'd' } },
  foret: { accent: '#166534', shop: 'luxe', layout: 'studio', hero: 'light', hbg: '#e5f0e6', bg: '#f5faf5', pk: { st: 't', ab: 'f', sv: 'f', gl: 'c', hd: 'r', ts: 'q', ft: 'c' } },
  rubis: { accent: '#be123c', shop: 'bold', layout: 'poster', dark: true, h1: '#1c0610', h2: '#3d0b1f', pk: { st: 'n', ab: 'k', sv: 'i', gl: 's', hd: 'b', ts: 'q', ft: 'd' } },
  // Modèles « caractère » : en plus des couleurs et de la disposition, ils règlent la forme des boutons, des cartes et la police des titres (fx).
  // fx.r : arrondi des cartes (px) · fx.b : boutons (sq carré, md doux, pill rond) · fx.hf : titres (serif, inter) · fx.cd : cartes (flat sobres, lift avec ombre, line trait net) · fx.tt : titres en capitales
  kinshasa: { accent: '#f5b400', shop: 'bold', layout: 'banner', dark: true, h1: '#0b0b0f', h2: '#1b1b24', fx: { r: 10, b: 'md', cd: 'flat' }, pk: { hr: 'f', tb: 'l', st: 'l', ab: 'c', sv: 'f', hd: 'b', ts: 'c', ft: 'd', ord: 'iag' } },
  goma: { accent: '#ea580c', shop: 'bold', layout: 'poster', dark: true, h1: '#1c0a02', h2: '#3a1505', fx: { r: 2, b: 'sq', cd: 'line', tt: 'upper' }, pk: { tb: 'l', st: 'n', ab: 'p', sv: 'i', gl: 'e', hd: 'b', ts: 'c', ft: 'd' } },
  kivu: { accent: '#0e7490', shop: 'edit', layout: 'split', hero: 'light', hbg: '#e6f3f6', bg: '#f4fafb', fx: { r: 26, b: 'pill', cd: 'lift' }, pk: { hr: 's', tb: 'f', ab: 'f', sv: 't', gl: 'c', hd: 'c', ts: 'b', ft: 'm' } },
  katanga: { accent: '#b45f06', shop: 'luxe', layout: 'center', hero: 'light', hbg: '#f1e3d0', bg: '#fbf5ee', fx: { r: 10, b: 'md', hf: 'serif', cd: 'flat' }, pk: { hr: 'c', st: 't', ab: 'k', sv: 'r', gl: 'f', hd: 'r', ts: 'q', ft: 'c' } },
  virunga: { accent: '#16a34a', shop: 'cat', layout: 'aurora', dark: true, h1: '#04140a', h2: '#082a15', fx: { r: 20, b: 'pill', cd: 'lift' }, pk: { hr: 'c', tb: 'f', ab: 'c', sv: 't', gl: 's', hd: 'c', ts: 'b', ft: 'm' } },
  okapi: { accent: '#7c3f1d', shop: 'luxe', layout: 'magazine', hero: 'light', hbg: '#f4ece4', bg: '#fbf7f2', fx: { r: 4, b: 'sq', hf: 'serif', cd: 'line' }, pk: { st: 'n', ab: 's', sv: 'i', gl: 'e', hd: 'r', ts: 'q', ft: 'c', ord: 'aig' } },
  ebene: { accent: '#d6b88a', shop: 'luxe', layout: 'center', dark: true, h1: '#0c0a09', h2: '#1c1917', fx: { r: 2, b: 'sq', hf: 'serif', cd: 'line' }, pk: { tb: 'l', st: 'n', ab: 'p', sv: 'f', hd: 'c', ts: 'q', ft: 'm' } },
  ivoire: { accent: '#9a7b4f', shop: 'luxe', layout: 'minimal', hero: 'light', hbg: '#ffffff', bg: '#fdfcf9', fx: { r: 2, b: 'sq', hf: 'serif', cd: 'flat' }, pk: { st: 'l', ab: 'k', sv: 'i', gl: 'f', hd: 'r', ts: 'q', ft: 'm' } },
  saphir: { accent: '#3b82f6', shop: 'cat', layout: 'split', dark: true, h1: '#050d2b', h2: '#0b1a4f', fx: { r: 14, b: 'md', cd: 'lift' }, pk: { hr: 'c', st: 't', ab: 'f', sv: 'r', gl: 'e', hd: 'b', ts: 'c', ft: 'd', ord: 'iag' } },
  amethyste: { accent: '#a21caf', shop: 'edit', layout: 'center', hero: 'light', hbg: '#f6e8f8', bg: '#fcf5fd', fx: { r: 24, b: 'pill', cd: 'lift' }, pk: { tb: 'f', st: 't', ab: 'c', sv: 'r', gl: 'c', hd: 'c', ts: 's', ft: 'm' } },
  tanganyika: { accent: '#0f766e', shop: 'cat', layout: 'banner', h1: '#042f2c', h2: '#064e49', fx: { r: 12, b: 'md', cd: 'flat' }, pk: { hr: 's', st: 'l', ab: 's', sv: 'f', hd: 'r', ts: 'c', ft: 'd', ord: 'aig' } },
  leopard: { accent: '#ca8a04', shop: 'bold', layout: 'studio', hero: 'light', hbg: '#f3efe3', bg: '#faf8f2', fx: { r: 2, b: 'sq', cd: 'line', tt: 'upper' }, pk: { st: 'n', ab: 'f', sv: 'i', gl: 'e', hd: 'r', ts: 'q', ft: 'c' } },
  equateur: { accent: '#2f855a', shop: 'edit', layout: 'center', hero: 'light', hbg: '#e7f3e8', bg: '#f4faf4', fx: { r: 18, b: 'md', cd: 'lift' }, pk: { hr: 'c', ab: 'k', sv: 'r', gl: 's', hd: 'b', ts: 'b', ft: 'm', st: 't' } },
  lualaba: { accent: '#4338ca', shop: 'cat', layout: 'glass', fx: { r: 16, b: 'md', cd: 'flat' }, pk: { hr: 's', st: 'l', ab: 'f', sv: 'c', gl: 'e', hd: 'r', ts: 's', ft: 'd', ord: 'iag' } },
  kasai: { accent: '#be185d', shop: 'bold', layout: 'split', hero: 'light', hbg: '#fce7f3', bg: '#fdf2f8', fx: { r: 22, b: 'pill', cd: 'lift' }, pk: { ab: 'c', sv: 't', gl: 'c', hd: 'b', ts: 'b', ft: 'm', st: 't' } }
};
if (siteCatalog) Object.keys(siteCatalog.MODELS).forEach((id) => { if (!SITE_TEMPLATES[id]) SITE_TEMPLATES[id] = siteCatalog.MODELS[id]; });
// Réglages « caractère » d'un modèle (voir fx ci-dessus), appliqués après la disposition. Chaque valeur est choisie dans une liste fermée : jamais de texte libre dans le CSS.
function flavorCss(TPL) {
  const f = TPL && TPL.fx; if (!f) return '';
  const R = [0, 2, 4, 10, 12, 14, 16, 18, 20, 22, 24, 26];
  const r = R.indexOf(f.r) >= 0 ? f.r : 18;
  const B = { sq: '2px', md: '10px', pill: '999px' };
  const CARDS = '.item-card,.menu,.pf-card,.plan,.member,.vid,.job,.post-card,.testi,.stat,.about-img';
  let c = `:root{--radius:${r}px}`;
  if (B[f.b]) c += `body[class] .btn,body[class] .hero-install,body[class] #cn-install,body[class] .footer-actions button{border-radius:${B[f.b]}}`;
  if (f.hf === 'serif') c += `body[class] h1,body[class] h2,body[class] h3{font-family:'CN Serif','Lora',Georgia,'Times New Roman',serif;letter-spacing:-.01em;font-weight:600}`;
  if (f.tt === 'upper') c += `body[class] h1,body[class] h2{text-transform:uppercase;letter-spacing:.02em}`;
  if (f.cd === 'flat') c += `:root{--shadow:none}body[class] :is(${CARDS}){box-shadow:none}`;
  if (f.cd === 'lift') c += `:root{--shadow:0 22px 44px -24px rgba(15,23,42,.38)}body[class] :is(${CARDS}){border-color:transparent;box-shadow:0 22px 44px -24px rgba(15,23,42,.38)}`;
  if (f.cd === 'line') c += `:root{--shadow:none}body[class] :is(${CARDS}){border:2px solid var(--ink);box-shadow:none}body[class].tpl-dark :is(${CARDS}){border-color:var(--border)}`;
  return c;
}
// Feuilles de style propres a chaque disposition (ajoutees apres la feuille principale).
// Dispositions qui composent elles-mêmes le haut de page (photo à côté, dessous ou en carte) : pas de variante de hauteur « pack ».
const STRUCT_LAYOUTS = new Set(['split', 'minimal', 'studio', 'magazine', 'banner']);
const LAYOUT_CSS = {
  // Tous les modèles ont le même bandeau : couverture pleine largeur en arrière-plan, profil et boutons par-dessus.
  // Chaque disposition ne change que l'alignement, la hauteur et le caractère des titres.
  glass: '',
  // split : la photo n'est plus un fond sombre. Téléphone : photo en haut, texte sur panneau uni dessous.
  // Ordinateur : deux colonnes, texte à gauche et photo à droite.
  split: `
  .lay-split .hero.has-cover{display:flex;flex-direction:column;min-height:0;background:var(--hero1)}
  .lay-split .hero.has-cover .hero-bg{position:relative;inset:auto;order:0;height:clamp(230px,40svh,380px);filter:none}
  .lay-split .hero.has-cover .container{order:1;width:100%}
  .lay-split .hero.has-cover .hero-inner{margin:0;padding:28px 0 38px;max-width:640px}
  .lay-split .hero h1{font-weight:800;letter-spacing:-.025em}
  @media(min-width:860px){
    .lay-split .hero.has-cover{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:stretch;min-height:clamp(520px,78svh,720px)}
    .lay-split .hero.has-cover .hero-bg{grid-column:2;grid-row:1;height:100%;min-height:100%}
    .lay-split .hero.has-cover .container{grid-column:1;grid-row:1;display:flex;align-items:center;max-width:none;margin:0;padding:0 48px 0 max(24px,calc((100vw - 1120px) / 2))}
    .lay-split .hero.has-cover .hero-inner{padding:56px 0}
  }`,
  center: `
  .lay-center .hero{align-items:center}
  .lay-center .hero-inner{text-align:center;margin-left:auto;margin-right:auto}
  .lay-center .hero.has-cover .hero-inner{padding-top:90px;padding-bottom:90px}
  .lay-center .hero-logo{margin-left:auto;margin-right:auto}
  .lay-center .hero-tag{margin-left:auto;margin-right:auto}
  .lay-center .hero-actions,.lay-center .hero-chips{justify-content:center}
  .lay-center .topbar-row{justify-content:center}
  .lay-center .topbar .nav{margin-left:0}`,
  banner: `
  .lay-banner .hero h1{font-size:clamp(1.7rem,6.2vw,3rem);font-weight:800}
  /* Avec photo : panneau uni et photo encadrée, décalée d'un aplat de couleur (allure « agence / cabinet »). */
  .lay-banner .hero.has-cover{display:flex;flex-direction:column;min-height:0;background:var(--hero1)}
  .lay-banner .hero.has-cover .container{order:0;width:100%}
  .lay-banner .hero.has-cover .hero-inner{margin:0;padding:40px 0 34px;max-width:680px}
  .lay-banner .hero.has-cover .hero-bg{position:relative;inset:auto;order:1;width:calc(100% - 52px);max-width:1120px;height:clamp(210px,36svh,400px);margin:0 auto 44px;filter:none;box-shadow:10px 10px 0 var(--accent)}
  @media(min-width:860px){
    .lay-banner .hero.has-cover{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);align-items:center;min-height:clamp(520px,76svh,700px);column-gap:56px;padding:0 max(24px,calc((100vw - 1120px) / 2))}
    .lay-banner .hero.has-cover .container{grid-column:1;grid-row:1;max-width:none;margin:0;padding:0}
    .lay-banner .hero.has-cover .hero-bg{grid-column:2;grid-row:1;width:100%;height:clamp(340px,52svh,460px);margin:0}
  }`,
  minimal: `
  .lay-minimal .hero:not(.has-cover) .hero-inner{padding:40px 0 44px}
  .lay-minimal .hero-logo{border-radius:10px;width:50px;height:50px}
  .lay-minimal .hero h1{font-weight:800;position:relative;padding-bottom:14px}
  .lay-minimal .hero h1::after{content:"";position:absolute;left:0;bottom:0;width:48px;height:4px;border-radius:2px;background:var(--accent)}
  .lay-minimal .btn-primary{background:var(--accent);color:var(--on-accent);box-shadow:none}
  /* Avec photo : grand titre sur fond clair, photo posée dessous (plus de voile sombre). */
  .lay-minimal .hero.has-cover{display:flex;flex-direction:column;min-height:0;background:var(--hbg,#fff);color:var(--ink)}
  .lay-minimal .hero.has-cover .container{order:0;width:100%}
  .lay-minimal .hero.has-cover .hero-inner{margin:0;padding:44px 0 30px;max-width:900px}
  .lay-minimal .hero.has-cover h1{font-size:clamp(2.1rem,9vw,4.4rem);line-height:1.02;letter-spacing:-.04em}
  .lay-minimal .hero.has-cover .hero-bg{position:relative;inset:auto;order:1;width:calc(100% - 32px);max-width:1180px;height:clamp(210px,36svh,420px);margin:0 auto 34px;filter:none;border-radius:4px}`,
  aurora: `
  .lay-aurora .hero{background:var(--hero1);align-items:center}
  .lay-aurora .hero-inner{text-align:center;margin-left:auto;margin-right:auto;max-width:760px}
  .lay-aurora .hero.has-cover .hero-inner{padding-top:90px;padding-bottom:90px}
  .lay-aurora .hero-logo,.lay-aurora .hero-tag{margin-left:auto;margin-right:auto}
  .lay-aurora .hero-actions,.lay-aurora .hero-chips{justify-content:center}
  .lay-aurora .hero h1{font-weight:800;color:#fff}
  .lay-aurora .hero-bg{opacity:.28;mix-blend-mode:luminosity;filter:none}
  .lay-aurora .item-card,.lay-aurora .stat,.lay-aurora .plan,.lay-aurora .testi,.lay-aurora .member{border:1px solid color-mix(in srgb,var(--accent) 28%,var(--border));background:color-mix(in srgb,var(--accent) 8%,var(--card))}
  .lay-aurora .stats{background:color-mix(in srgb,var(--accent) 8%,var(--card))}
  .lay-aurora .topbar{background:rgba(11,7,32,.9);color:#fff;border-bottom-color:rgba(255,255,255,.1)}
  .lay-aurora .topbar .nav a,.lay-aurora .topbar .navscroll a{color:#cbd5e1}`,
  studio: `
  .lay-studio .hero h1{font-size:clamp(1.7rem,6.2vw,3.1rem);font-weight:300;letter-spacing:-.035em;line-height:1.05}
  .lay-studio .hero-tag{font-size:1rem;max-width:560px}
  .lay-studio .hero-logo{border-radius:0;border:0;width:48px;height:48px}
  .lay-studio .btn{border-radius:2px;text-transform:uppercase;letter-spacing:.08em;font-size:.72rem}
  .lay-studio .item-card,.lay-studio .stat,.lay-studio .plan,.lay-studio .testi,.lay-studio .member,.lay-studio .pf-card,.lay-studio .book-card{border-radius:2px;box-shadow:none;border:1px solid var(--ink)}
  .lay-studio .stats{border-radius:2px;border-color:var(--ink)}
  .lay-studio .section-head h2{font-weight:300;font-size:clamp(1.4rem,4.2vw,2.2rem)}
  .lay-studio .eyebrow{letter-spacing:.2em;font-size:.62rem}
  .lay-studio .gallery{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
  /* Avec photo : photo pleine largeur, titre dans une carte nette posée à cheval dessus. */
  .lay-studio .hero.has-cover{display:flex;flex-direction:column;min-height:0;background:var(--hbg,#f4f1ec);color:var(--ink)}
  .lay-studio .hero.has-cover .hero-bg{position:relative;inset:auto;order:0;height:clamp(300px,56svh,560px);filter:none}
  .lay-studio .hero.has-cover .container{order:1;position:relative;z-index:3;width:100%}
  .lay-studio .hero.has-cover .hero-inner{margin:-72px 0 38px;max-width:640px;background:var(--bg,#fff);padding:26px 22px;border:1px solid var(--ink)}
  @media(min-width:860px){.lay-studio .hero.has-cover .hero-inner{margin:-110px 0 60px;padding:40px 44px}}`,
  poster: `
  .lay-poster .hero{align-items:center}
  .lay-poster .hero-bg{filter:brightness(.42)}
  .lay-poster .hero-inner{max-width:720px;border-left:6px solid var(--accent);padding-left:18px}
  .lay-poster .hero.has-cover .hero-inner{padding-top:56px;padding-bottom:56px}
  .lay-poster .hero h1{font-size:clamp(1.8rem,7.4vw,3.6rem);font-weight:900;text-transform:uppercase;letter-spacing:-.03em;line-height:1}
  .lay-poster .hero-tag{font-size:1rem;font-weight:600}
  .lay-poster .hero-logo{display:none}
  .lay-poster .btn{border-radius:0;text-transform:uppercase;letter-spacing:.06em;font-weight:800;font-size:.76rem}
  .lay-poster .section-head h2{text-transform:uppercase;font-weight:900;letter-spacing:-.02em}
  .lay-poster .item-card,.lay-poster .plan,.lay-poster .stat{border-radius:0;border-width:2px;border-color:var(--ink)}
  .lay-poster .stats{border-radius:0;border-width:2px;border-color:var(--ink)}
  .lay-poster .stat b{color:var(--accent-ink)}`,
  magazine: `
  @font-face{font-family:'CN Serif';font-style:normal;font-weight:400 700;font-display:swap;src:url(/cn-serif.woff2) format('woff2')}
  @font-face{font-family:'CN Serif';font-style:italic;font-weight:400 700;font-display:swap;src:url(/cn-serif-italic.woff2) format('woff2')}
  .lay-magazine h1,.lay-magazine h2,.lay-magazine h3{font-family:'CN Serif','Lora',Georgia,'Times New Roman',serif;letter-spacing:-.01em}
  .lay-magazine .hero h1{font-size:clamp(1.7rem,6vw,3rem);font-weight:700;border-top:3px solid currentColor;padding-top:14px}
  .lay-magazine .hero-tag{font-family:'CN Serif','Lora',Georgia,serif;font-style:italic;font-size:1.02rem}
  .lay-magazine .btn{border-radius:4px}
  .lay-magazine .items-grid{grid-template-columns:1fr}
  .lay-magazine .stat,.lay-magazine .items-grid>*{border-radius:6px}
  /* Avec photo : titre centré façon une de journal, photo pleine largeur dessous. */
  .lay-magazine .hero.has-cover{display:flex;flex-direction:column;min-height:0;background:var(--hbg,#f5efe6);color:var(--ink)}
  .lay-magazine .hero.has-cover .container{order:0;width:100%}
  .lay-magazine .hero.has-cover .hero-inner{margin:0 auto;padding:30px 0 26px;max-width:820px;text-align:center}
  .lay-magazine .hero.has-cover .hero-logo{margin-left:auto;margin-right:auto}
  .lay-magazine .hero.has-cover .hero-tag{margin-left:auto;margin-right:auto}
  .lay-magazine .hero.has-cover .hero-actions,.lay-magazine .hero.has-cover .hero-chips{justify-content:center}
  .lay-magazine .hero.has-cover h1{font-size:clamp(2rem,8vw,3.8rem);line-height:1.04}
  .lay-magazine .hero.has-cover .hero-bg{position:relative;inset:auto;order:1;height:clamp(220px,40svh,460px);filter:none}`
};
// Modèles à bandeau clair : sans photo de couverture, texte sombre sur fond clair. Avec photo : texte blanc sur la couverture.
const LIGHT_HERO_CSS = `
  .hero-light .hero:not(.has-cover){background:var(--hbg,#eef2f7);color:var(--ink)}
  .hero-light .hero:not(.has-cover) .hero-logo{border-color:var(--border)}
  .hero-light .hero:not(.has-cover) .btn-ghost{background:transparent;color:var(--ink);border:1px solid color-mix(in srgb,var(--ink) 28%,transparent)}
  .hero-light .hero:not(.has-cover) .chip{color:var(--ink)}
  .hero-light .hero:not(.has-cover) .hero-tag{opacity:.8}
  :is(.lay-split,.lay-minimal,.lay-studio,.lay-magazine).hero-light .hero.has-cover .hero-logo{border-color:var(--border)}
  :is(.lay-split,.lay-minimal,.lay-studio,.lay-magazine).hero-light .hero.has-cover .btn-ghost{background:transparent;color:var(--ink);border:1px solid color-mix(in srgb,var(--ink) 28%,transparent)}
  :is(.lay-split,.lay-minimal,.lay-studio,.lay-magazine).hero-light .hero.has-cover .chip{color:var(--ink)}
  :is(.lay-split,.lay-minimal,.lay-studio,.lay-magazine).hero-light .hero.has-cover .hero-tag{opacity:.8}
  .lay-split.hero-light .hero.has-cover{background:var(--hbg,#eef2f7);color:var(--ink)}`;
function escapeHtml(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
function escapeAttr(str) { return escapeHtml(str); }
// Texte sûr entre apostrophes dans un onclick="fn('...')" : \ ' " & < > deviennent \uXXXX.
// (escapeAttr + replace(/'/g) ne suffisait pas : &#39; redevient une apostrophe dans l'attribut.)
function jsStr(str) {
  return String(str == null ? '' : str).replace(/[\\'"&<>\r\n\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
}
// Lien externe : seulement http(s) (refuse javascript:, data: ...).
function safeHttpUrl(raw) {
  const u = String(raw == null ? '' : raw).trim();
  return /^https?:\/\//i.test(u) ? u : '#';
}
function escapeXml(str) { return escapeHtml(str); }
function waLinkFrom(raw) {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : null;
}
function siteIsPremiumActive(site, key) {
  if (site && site.premium && site.premiumUntil && new Date(site.premiumUntil).getTime() > Date.now()) return true;
  const g = key && site && site.featureGrants && site.featureGrants[key];
  return !!(g && new Date(g).getTime() > Date.now());
}

// Réponse « temporairement indisponible » : les moteurs de recherche réessaient plus tard et ne retirent PAS la page de leur index.
function unavailablePage(res, plain) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Retry-After', '120');
  return res.status(503).send(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Page momentanément indisponible${plain ? '' : ' — Coeurnoh Universe'}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#f4f6fa;color:#14263f;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center}
.card{max-width:420px}h1{font-size:1.3rem;margin-bottom:8px}p{color:#4a586b;line-height:1.5}
a{display:inline-block;margin-top:16px;background:#1d4f91;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:700}</style>
</head><body><div class="card"><h1>Cette page revient dans un instant.</h1><p>Une mise à jour est en cours. Réessayez dans une ou deux minutes.</p>${plain ? '' : `<a href="${SITE_ORIGIN}/">Ouvrir Coeurnoh Universe</a>`}</div></body></html>`);
}

// Page « site introuvable » d'un site d'utilisateur : neutre, sans logo ni lien de la plateforme (la personne qui arrive ici cherche un site, pas Coeurnoh).
function siteNotFoundPage(res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=30');
  return res.status(404).send(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Site introuvable</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#f6f7f9;color:#1c2330;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center}
.card{max-width:420px}h1{font-size:1.3rem;margin:0 0 8px}p{color:#5b6574;line-height:1.55;margin:0}</style>
</head><body><div class="card"><h1>Ce site n’est pas disponible pour le moment.</h1><p>Le lien est peut-être incorrect ou le site n’est pas publié. Vérifiez l’adresse ou revenez plus tard.</p></div></body></html>`);
}

function notFoundPage(res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=30');
  return res.status(404).send(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Site introuvable — Coeurnoh Universe</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#f3ede1;color:#1c1a17;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center}
.card{max-width:420px}h1{font-size:1.3rem;margin-bottom:8px}p{color:#6b675f;line-height:1.5}
a{display:inline-block;margin-top:16px;background:#1c1a17;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:700}</style>
</head><body><div class="card">
<h1>Ce site n'existe pas ou n'est plus disponible.</h1>
<p>Le lien est peut-être incorrect, le site n'est pas publié, ou son Pack Pro de publication n'est plus actif.</p>
<a href="${SITE_ORIGIN}/">Découvrir Coeurnoh Universe</a>
</div></body></html>`);
}

const SOCIAL_KEYS = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['linkedin', 'LinkedIn'], ['x', 'X'], ['website', 'Site web']];

// Données d'un site : jamais de plantage, quelle que soit la forme des champs (ancienne version, import, saisie bizarre).
// Les textes deviennent des textes, les blocs des objets, les listes des listes sans éléments vides. Rien n'est modifié chez l'appelant.
// Type d'activité en toutes lettres (titre Google d'un site sans titre personnalisé).
const SITE_TYPE_SEO = {
  entreprise: 'Entreprise et services', boutique: 'Boutique en ligne', restaurant: 'Restaurant et menu', portfolio: 'Portfolio et services',
  smm: 'Services réseaux sociaux', musique: 'Musique et artistes', education: 'Formations et cours', sante: 'Santé et bien-être',
  immobilier: 'Immobilier', evenement: 'Événements', association: 'Association', beaute: 'Beauté et bien-être', media: 'Média et actualités',
  agence: 'Agence', hotel: 'Hôtel et hébergement', voyage: 'Voyages et tourisme', auto: 'Automobile et garage', sport: 'Sport et loisirs',
  juridique: 'Cabinet juridique', tech: 'Technologie'
};
const SITE_TEXT_FIELDS = ['businessName', 'tagline', 'aboutText', 'seoTitle', 'seoDescription', 'address', 'hours', 'contactPhone', 'contactEmail', 'contactWhatsapp', 'announcement', 'logoUrl', 'coverImageUrl', 'accentColor', 'template', 'siteType'];
const SITE_BLOCK_FIELDS = ['socialLinks', 'booking', 'newsletter', 'proOptions', 'payment', 'extras', 'seo', 'art'];
const SITE_LIST_FIELDS = ['services', 'portfolio', 'jobs', 'partners', 'timeline', 'plans', 'team', 'faq', 'testimonials', 'blogPosts', 'customSections', 'stats', 'media', 'gallery'];
function cleanSiteInput(site) {
  const o = Object.assign({}, site);
  SITE_TEXT_FIELDS.forEach((k) => { const v = o[k]; if (v != null && typeof v !== 'string') o[k] = (typeof v === 'number' || typeof v === 'boolean') ? String(v) : ''; });
  SITE_BLOCK_FIELDS.forEach((k) => { const v = o[k]; if (v != null && (typeof v !== 'object' || Array.isArray(v))) o[k] = {}; });
  SITE_LIST_FIELDS.forEach((k) => { const v = o[k]; if (v != null) o[k] = Array.isArray(v) ? v.filter((x) => x != null && x !== '').slice(0, 500) : []; });
  return o;
}

function buildSiteHtml(site, slug, opts) {
  opts = opts || {};
  site = cleanSiteInput(site || {});
  const siteUrl = opts.preview ? `${SITE_ORIGIN}/` : (opts.canonical ? String(opts.canonical) : (opts.pagePath ? `${SITE_ORIGIN}${opts.pagePath}` : `${SITE_ORIGIN}/s/${encodeURIComponent(slug)}`));
  let pageUrl = siteUrl;
  const basePath = opts.basePath != null ? String(opts.basePath) : (opts.pagePath || '/s/' + encodeURIComponent(slug));
  const isPremium = !!opts.forcePremium || siteIsPremiumActive(site, 'look');
  const fContent = !!opts.forcePremium || siteIsPremiumActive(site, 'content');
  const customAccent = (isPremium && /^#[0-9a-fA-F]{6}$/.test(String(site.accentColor || ''))) ? site.accentColor : null;
  let accent = customAccent || (SITE_TEMPLATES[site.template] || SITE_TEMPLATES.classique).accent;
  // Titre et description pour Google : ceux du propriétaire s'ils existent ; sinon un titre « Nom — type d'activité » et une description complétée.
  // Le titre est raccourci proprement (≈ 60 caractères) en abandonnant d'abord la marque ; la description ne dépasse jamais 160 caractères ni ne coupe un mot.
  const nameSeo = String(site.businessName || '').trim() || 'Site professionnel';
  const typeSeo = SITE_TYPE_SEO[site.siteType] || '';
  const titleRaw = site.seoTitle || ((typeSeo && nameSeo.length + typeSeo.length < 46) ? `${nameSeo} — ${typeSeo}` : nameSeo);
  let title = escapeHtml(pub.clampTitle(titleRaw, site.seoTitle ? 70 : 60));
  let descText = pub.snippet(site.seoDescription || site.tagline || site.aboutText || '', 160);
  if (!site.seoDescription && descText.length < 70) descText = pub.snippet(`${nameSeo}${typeSeo ? ' — ' + typeSeo : ''}. ${descText}`.trim(), 160);
  let description = escapeAttr(descText.length > nameSeo.length + 4 ? descText
    : `Découvrez ${site.businessName || 'ce professionnel'}.`);
  const waLink = waLinkFrom(site.contactWhatsapp);
  const httpsUrl = (u) => ((opts.sample ? /^(https:\/\/|blob:|data:image\/svg\+xml)/i : (opts.preview ? /^(https:\/\/|blob:|data:image\/(png|jpe?g|webp|gif);)/i : /^https:\/\//i)).test(String(u || '')) ? String(u) : '');
  // Illustrations du modèle : tant que le propriétaire n'a pas ses propres photos, le site garde l'allure du modèle choisi (images générées par le serveur, jamais envoyées par un utilisateur).
  const ART = (!opts.sample && site.art && site.art.on) ? artSet(String(site.siteType)) : null;
  const artItems = !!(ART && site.art.items);
  const coverUrl = httpsUrl(site.coverImageUrl) || (ART ? ART.cover : '');
  const logoUrl = httpsUrl(site.logoUrl);
  let ogImage = (!coverUrl || /^(data:|blob:)/i.test(coverUrl)) ? (logoUrl && !/^(data:|blob:)/i.test(logoUrl) ? logoUrl : '') : coverUrl;
  // Mediatheque : images / videos / fichiers. Gratuit = 3 images, 1 video,
  // 2 fichiers ; Premium/Pro = illimite (plafond applique ici aussi).
  const mediaAll = (Array.isArray(site.media) ? site.media : []).filter((m) => m && httpsUrl(m.url) && ['image', 'video', 'file'].includes(m.type));
  const capMedia = (type, free) => { const l = mediaAll.filter((m) => m.type === type); return fContent ? l : l.slice(0, free); };
  const mediaImages = capMedia('image', 3);
  const mediaVideos = capMedia('video', 1);
  const mediaFiles = capMedia('file', 2);
  // Galerie : mêmes règles que les autres images (https ; en aperçu aussi blob: et images locales ; illustrations SVG générées seulement pour les exemples).
  const galleryOk = (u) => typeof u === 'string' && u.length < 2000000 && (/^(https:\/\/|blob:)/i.test(u) || (opts.preview && /^data:image\/(png|jpe?g|webp|gif);/i.test(u)) || (opts.sample && /^data:image\/svg\+xml/i.test(u)));
  const realGallery = (Array.isArray(site.gallery) ? site.gallery.filter(galleryOk) : []).concat(mediaImages.map((m) => m.url));
  const gallery = realGallery.length ? realGallery : (ART ? ART.gallery : []);
  const portfolio = (Array.isArray(site.portfolio) ? site.portfolio : []).filter((x) => x && x.title).slice(0, fContent ? 60 : 3);
  const jobs = (Array.isArray(site.jobs) ? site.jobs : []).filter((x) => x && x.title).slice(0, 20);
  const partners = (Array.isArray(site.partners) ? site.partners : []).filter(Boolean).slice(0, fContent ? 40 : 6);
  const timeline = (Array.isArray(site.timeline) ? site.timeline : []).filter((x) => x && x.year && x.text).slice(0, fContent ? 30 : 5);
  const plans = (Array.isArray(site.plans) ? site.plans : []).filter((x) => x && x.name).slice(0, fContent ? 12 : 3);
  const team = (Array.isArray(site.team) ? site.team : []).filter((x) => x && x.name).slice(0, fContent ? 30 : 4);
  // Panel de croissance gere : le catalogue vient de la plateforme (prix a jour), les boutons ouvrent la boutique dans l'application.
  const pStore = opts.panelStore && Array.isArray(opts.panelStore.items) ? opts.panelStore : null;
  const panelHref = pStore ? (opts.preview ? '#' : '/?panel=' + encodeURIComponent(slug)) : '';
  const fmtP = (n) => '$' + (Math.round(n * 1000) / 1000).toFixed(n < 1 ? 3 : 2) + ' / 1000';
  const services = pStore
    ? pStore.items.filter((x) => x.tier === 'standard').slice(0, 60).map((x) => ({ name: x.group + ' — ' + x.label, price: 'dès ' + fmtP(x.per1000), desc: 'Min ' + x.min + ' · Max ' + Number(x.max).toLocaleString('fr-FR') }))
    : shopLib.catalog(site);
  const faq = Array.isArray(site.faq) ? site.faq.filter((f) => f && f.question && f.answer) : [];
  const testimonials = Array.isArray(site.testimonials) ? site.testimonials.filter((x) => x && x.name && x.text) : [];
  const blogPosts = Array.isArray(site.blogPosts) ? site.blogPosts.filter((x) => x && x.title && x.body).slice().reverse() : [];
  // Chaque produit / service / article a son adresse : « /produit/nom », « /service/nom », « /article/titre » (lisibles par Google et Bing).
  const linkable = !opts.preview && !opts.sample && !pStore && !!(opts.lead && opts.lead.kind === 'site');
  const itemSlugList = seoLib.uniqueSlugs(services.map((x) => x.name), 'produit');
  const postSlugList = seoLib.uniqueSlugs(blogPosts.map((x) => x.title), 'article');
  const itemSeg = site.siteType === 'boutique' ? 'produit' : 'service';
  const itemHref = (i) => (linkable ? `${basePath}/${itemSeg}/${itemSlugList[i]}` : '');
  const postHref = (i) => (linkable ? `${basePath}/article/${postSlugList[i]}` : '');
  const absBase = siteUrl.replace(/\/$/, '');
  const detail = opts.detail || null;
  let D = null;
  if (detail) {
    if (!linkable) return null;
    if (detail.kind === 'article') { const di = postSlugList.indexOf(String(detail.slug)); if (di < 0) return null; D = { kind: 'article', i: di, post: blogPosts[di] }; pageUrl = `${absBase}/article/${postSlugList[di]}`; }
    else { const di = itemSlugList.indexOf(String(detail.slug)); if (di < 0 || detail.kind !== itemSeg) return null; D = { kind: 'item', i: di, sv: services[di] }; pageUrl = `${absBase}/${itemSeg}/${itemSlugList[di]}`; }
  }
  const homeHref = basePath || '/';
  const navHref = (id) => (D ? `${homeHref}#${id}` : `#${id}`);
  const customSections = Array.isArray(site.customSections) ? site.customSections.filter((x) => x && x.title && x.body) : [];
  // Chiffres clés : jamais deux fois le même libellé (ni le même chiffre) — un doublon fait « faux » et nuit à la confiance.
  const statSeen = new Set();
  const stats = Array.isArray(site.stats) ? site.stats.filter((x) => {
    if (!x || !x.value || !x.label) return false;
    const k = String(x.label).trim().toLowerCase();
    if (statSeen.has(k)) return false;
    statSeen.add(k); return true;
  }).slice(0, 4) : [];
  const announcement = String(site.announcement || '').trim().slice(0, 140);
  // Options avancees : horaires d'ouverture (badge « Ouvert maintenant ») et panier WhatsApp.
  const ex = normalizeExtras(site.extras);
  const payCfg = shopLib.normalizePayment(site.payment);
  // Commande en ligne : le visiteur valide sa commande sur le site (elle arrive dans l'espace du vendeur). Jamais pour une fiche d'entreprise du répertoire.
  const hasPriced = services.some((sv) => parsePrice(sv.price));
  let cartOn = ex.cart.on && !!waLink && hasPriced;
  const cartData = services.map((sv) => { const pp = parsePrice(sv.price); return { n: String(sv.name).slice(0, 80), p: String(sv.price || '').slice(0, 40), a: pp ? pp.amount : 0, c: pp ? pp.cur : '' }; });
  const initial = (site.businessName || '?').trim().charAt(0).toUpperCase();

  // Donnees structurees (schema.org) : aide Google a comprendre qu'il
  // s'agit d'une vraie fiche d'entreprise (nom, contact, adresse, avis).
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: site.businessName || undefined,
    description: site.aboutText || site.tagline || undefined,
    image: ogImage || undefined,
    url: pageUrl,
    telephone: site.contactPhone || undefined,
    email: site.contactEmail || undefined,
    address: site.address ? { '@type': 'PostalAddress', streetAddress: site.address } : undefined,
    sameAs: SOCIAL_KEYS.map(([k]) => site.socialLinks && site.socialLinks[k]).filter(Boolean)
  };
  Object.keys(jsonLd).forEach((k) => jsonLd[k] === undefined && delete jsonLd[k]);

  const faqJsonLd = faq.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({
      '@type': 'Question', name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer }
    }))
  } : null;

  // ---- Type de site : adapte les textes, l'ordre des sections et les boutons ----
  // "siteType" est optionnel (anciens sites = "entreprise").
  const TYPES = {
    entreprise: { cta: 'Demander un devis', waVerb: 'un devis pour', itemsTitle: 'Nos services', itemsSub: 'Ce que nous faisons pour vous', itemBtn: 'Demander', aboutTitle: 'Qui sommes-nous', galleryTitle: 'En images', order: ['about', 'items', 'gallery'] },
    boutique: { cta: 'Commander sur WhatsApp', waVerb: 'commander', itemsTitle: 'Nos produits', itemsSub: 'Disponibles maintenant', itemBtn: 'Commander', aboutTitle: 'Notre boutique', galleryTitle: 'Galerie', order: ['items', 'gallery', 'about'] },
    restaurant: { cta: 'Réserver une table', waVerb: 'réserver / commander', itemsTitle: 'Notre menu', itemsSub: 'Cuisine préparée avec soin', itemBtn: 'Commander', aboutTitle: 'Notre histoire', galleryTitle: 'L’ambiance', order: ['about', 'items', 'gallery'], menu: true },
    portfolio: { cta: 'Me contacter', waVerb: 'travailler avec vous sur', itemsTitle: 'Mes services', itemsSub: 'Comment je peux vous aider', itemBtn: 'Me contacter', aboutTitle: 'À propos de moi', galleryTitle: 'Mes réalisations', order: ['gallery', 'about', 'items'] },
    smm: { cta: 'Commander maintenant', waVerb: 'commander', itemsTitle: 'Nos services', itemsSub: 'Prix pour 1000 · livraison rapide', itemBtn: 'Commander', aboutTitle: 'Pourquoi nous choisir', galleryTitle: 'Résultats', order: ['items', 'about', 'gallery'], menu: true },
    musique: { cta: 'Réserver l’artiste', waVerb: 'réserver', itemsTitle: 'Nos offres', itemsSub: 'Concerts, studio et collaborations', itemBtn: 'Réserver', aboutTitle: 'L’artiste', galleryTitle: 'En images', order: ['about', 'gallery', 'items'] },
    education: { cta: 'S’inscrire', waVerb: 'm’inscrire à', itemsTitle: 'Nos formations', itemsSub: 'Des programmes pour progresser', itemBtn: 'S’inscrire', aboutTitle: 'Notre établissement', galleryTitle: 'La vie du centre', order: ['items', 'about', 'gallery'], teamTitle: 'Nos formateurs', teamSub: 'Des experts à vos côtés', teamNav: 'Formateurs', testiTitle: 'Avis des apprenants', testiSub: 'Ils ont suivi nos formations' },
    sante: { cta: 'Prendre rendez-vous', waVerb: 'prendre rendez-vous pour', itemsTitle: 'Nos soins', itemsSub: 'Une équipe à votre écoute', itemBtn: 'Rendez-vous', aboutTitle: 'Notre structure', galleryTitle: 'Nos locaux', order: ['about', 'items', 'gallery'], teamTitle: 'Notre équipe soignante', teamSub: 'Des professionnels à votre écoute', testiTitle: 'Avis des patients' },
    immobilier: { cta: 'Visiter un bien', waVerb: 'visiter', itemsTitle: 'Nos biens', itemsSub: 'À vendre ou à louer', itemBtn: 'Je suis intéressé', aboutTitle: 'Notre agence', galleryTitle: 'Photos des biens', order: ['items', 'gallery', 'about'] },
    evenement: { cta: 'Réserver la date', waVerb: 'réserver', itemsTitle: 'Nos formules', itemsSub: 'Pour des moments inoubliables', itemBtn: 'Réserver', aboutTitle: 'Notre savoir-faire', galleryTitle: 'Nos événements', order: ['gallery', 'items', 'about'] },
    association: { cta: 'Nous rejoindre', waVerb: 'rejoindre', itemsTitle: 'Nos activités', itemsSub: 'Rejoignez-nous', itemBtn: 'En savoir plus', aboutTitle: 'Notre mission', galleryTitle: 'En images', order: ['about', 'items', 'gallery'] },
    beaute: { cta: 'Prendre rendez-vous', waVerb: 'prendre rendez-vous pour', itemsTitle: 'Nos prestations', itemsSub: 'Tarifs clairs, résultat soigné', itemBtn: 'Réserver', aboutTitle: 'Notre salon', galleryTitle: 'Nos réalisations', order: ['items', 'gallery', 'about'], menu: true },
    media: { cta: 'Nous contacter', waVerb: 'contacter pour', itemsTitle: 'Rubriques et offres', itemsSub: 'Ce que nous proposons', itemBtn: 'Contacter', aboutTitle: 'Notre rédaction', galleryTitle: 'À la une', order: ['about', 'items', 'gallery'] },
    agence: { cta: 'Demander un devis', waVerb: 'un devis pour', itemsTitle: 'Nos offres', itemsSub: 'Stratégie, création, résultats', itemBtn: 'Demander', aboutTitle: 'Notre agence', galleryTitle: 'Nos projets', order: ['gallery', 'items', 'about'] },
    hotel: { cta: 'Réserver une chambre', waVerb: 'réserver', itemsTitle: 'Nos chambres', itemsSub: 'Confort et vue exceptionnelle', itemBtn: 'Réserver', aboutTitle: 'Notre hôtel', galleryTitle: 'Photos', order: ['gallery', 'items', 'about'] },
    voyage: { cta: 'Planifier mon voyage', waVerb: 'réserver', itemsTitle: 'Nos circuits', itemsSub: 'Excursions et séjours sur mesure', itemBtn: 'Réserver', aboutTitle: 'Notre agence', galleryTitle: 'Nos destinations', order: ['gallery', 'items', 'about'] },
    auto: { cta: 'Demander un devis', waVerb: 'un devis pour', itemsTitle: 'Nos prestations', itemsSub: 'Entretien, réparation et vente', itemBtn: 'Demander', aboutTitle: 'Notre garage', galleryTitle: 'Notre atelier', order: ['items', 'about', 'gallery'], menu: true },
    sport: { cta: 'Essai gratuit', waVerb: 'm’inscrire à', itemsTitle: 'Nos abonnements', itemsSub: 'Des formules pour tous les objectifs', itemBtn: 'S’inscrire', aboutTitle: 'Notre salle', galleryTitle: 'La salle en images', order: ['items', 'about', 'gallery'], teamTitle: 'Nos coachs', teamSub: 'Des professionnels à vos côtés', teamNav: 'Coachs', testiTitle: 'Avis des membres' },
    juridique: { cta: 'Prendre rendez-vous', waVerb: 'prendre rendez-vous pour', itemsTitle: 'Nos domaines', itemsSub: 'Conseil, rédaction et défense', itemBtn: 'Consulter', aboutTitle: 'Le cabinet', galleryTitle: 'Le cabinet', order: ['about', 'items', 'gallery'], menu: true, teamTitle: 'Notre équipe juridique', teamSub: 'Expertise et confidentialité' },
    tech: { cta: 'Essayer gratuitement', waVerb: 'choisir', itemsTitle: 'Nos offres', itemsSub: 'Des plans pour chaque besoin', itemBtn: 'Choisir', aboutTitle: 'Notre produit', galleryTitle: 'Aperçus', order: ['items', 'gallery', 'about'] }
  };
  const siteType = TYPES[site.siteType] ? site.siteType : 'entreprise';
  // Identité visuelle de chaque marque : couleur par défaut + fond du bandeau + pastilles de confiance.
  const LOOK = {
    smm: { accent: '#0ea5a4', h1: '#04211f', h2: '#06403d', badges: ['bolt:Commande en ligne', 'tag:Tarifs clairs pour 1000', 'chat:Support WhatsApp'] },
    entreprise: { accent: '#2563eb', h1: '#0a1633', h2: '#0b1d44', badges: ['brief:Services professionnels', 'doc:Devis gratuit'] },
    boutique: { accent: '#e11d48', h1: '#2a0a14', h2: '#4a0f22', badges: ['bag:Nos produits', 'chat:Commande WhatsApp'] },
    restaurant: { accent: '#d97706', h1: '#2b1405', h2: '#4a2208', badges: ['fork:Cuisine maison', 'cal:Réservation facile'] },
    portfolio: { accent: '#7c3aed', h1: '#160a33', h2: '#26104d', badges: ['star:Travaux récents', 'chat:Contact direct'] },
    musique: { accent: '#9333ea', h1: '#14072b', h2: '#2a0f52', badges: ['note:Titres et concerts', 'cal:Booking'] },
    education: { accent: '#1d4ed8', h1: '#07163b', h2: '#0c2a6b', badges: ['cap:Formations', 'doc:Inscriptions ouvertes'] },
    sante: { accent: '#0d9488', h1: '#042622', h2: '#07403a', badges: ['heart:Soins et suivi', 'cal:Rendez-vous'] },
    immobilier: { accent: '#0f766e', h1: '#06201d', h2: '#0b3b36', badges: ['home:Biens à découvrir', 'pin:Visites sur rendez-vous'] },
    evenement: { accent: '#c026d3', h1: '#240a2b', h2: '#431050', badges: ['star:Moments uniques', 'cal:Réservez votre date'] },
    association: { accent: '#b45309', h1: '#261204', h2: '#44200a', badges: ['users:Communauté', 'heart:Dons et soutien'] },
    beaute: { accent: '#db2777', h1: '#2b0a1b', h2: '#4d1031', badges: ['spark:Soins et style', 'cal:Rendez-vous'] },
    media: { accent: '#dc2626', h1: '#240808', h2: '#401010', badges: ['news:Actualités', 'mail:Newsletter'] },
    agence: { accent: '#4f46e5', h1: '#0d0c33', h2: '#1a1856', badges: ['chart:Résultats mesurables', 'doc:Devis gratuit'] },
    hotel: { accent: '#a16207', h1: '#1f1405', h2: '#3b260a', badges: ['star:Confort 4 étoiles', 'cal:Réservation facile'] },
    voyage: { accent: '#0284c7', h1: '#04223a', h2: '#093a5e', badges: ['pin:Circuits guidés', 'chat:Devis WhatsApp'] },
    auto: { accent: '#dc2626', h1: '#180808', h2: '#2f1010', badges: ['doc:Devis gratuit', 'cal:Rendez-vous atelier'] },
    sport: { accent: '#ea580c', h1: '#1c0d04', h2: '#3a1a08', badges: ['bolt:Coachs diplômés', 'cal:Essai gratuit'] },
    juridique: { accent: '#7c2d12', h1: '#170d08', h2: '#2e1a10', badges: ['doc:Conseil confidentiel', 'cal:Rendez-vous'] },
    tech: { accent: '#6366f1', h1: '#0a0a24', h2: '#16164a', badges: ['bolt:Rapide et sécurisé', 'chart:Plans flexibles'] }
  };
  const lk = LOOK[siteType] || LOOK.entreprise;
  if (!customAccent && (!site.template || site.template === 'classique')) accent = lk.accent;

  const TY = Object.assign({}, TYPES[siteType]);
  if (opts.ctaLabel) TY.cta = String(opts.ctaLabel).slice(0, 40);
  // Options Pro (reglees dans « Paramètres du site ») : appliquées seulement si le Pack Pro est actif.
  const po = (isPremium && site.proOptions && typeof site.proOptions === 'object') ? site.proOptions : {};
  const poText = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, n);
  if (poText(po.ctaLabel, 40)) TY.cta = poText(po.ctaLabel, 40);
  const customCtaUrl = /^https:\/\/[^\s"'<>]+$/i.test(String(po.ctaUrl || '')) ? String(po.ctaUrl).slice(0, 300) : null;
  const promoText = poText(po.promoText, 120);
  const stickyOn = po.stickyBar === true;
  const promoUntil = /^\d{4}-\d{2}-\d{2}$/.test(String(po.promoUntil || '')) ? String(po.promoUntil) : '';
  const TPL = SITE_TEMPLATES[site.template] || SITE_TEMPLATES.classique;
  const dark = site.template === 'sombre' || !!TPL.dark;
  const SC = siteColors(accent, dark);   // accent, texte accent lisible, texte sur accent, vert WhatsApp accessible
  // Vitrine de vente : les sites « boutique » avec des produits prennent la disposition « boutique en ligne » (le modèle choisi ne change que les couleurs).
  const shopMode = siteType === 'boutique' && !pStore && !TY.menu && services.length > 0;
  const coPay = shopLib.paymentChoices(payCfg, !!waLink);
  const onlineOrder = !pStore && hasPriced && payCfg.orders && (shopMode || ex.cart.on) && ((opts.lead && opts.lead.kind === 'site') || !!opts.preview);
  if (shopMode && !!waLink && hasPriced) cartOn = true;
  if (onlineOrder) cartOn = true;
  const shopDark = !!(TPL.h1 || TPL.dark) && !TPL.hero;
  const layoutName = shopMode ? 'shop' : (LAYOUT_CSS[TPL.layout] !== undefined ? TPL.layout : 'glass');
  const heroLight = TPL.hero === 'light' && !dark && !shopMode;
  const shopVariant = shopMode && SHOP_VARIANTS.includes(TPL.shop) ? TPL.shop : 'cat';
  const CONTACT_TEXT = {
    restaurant: ['Une question ou une réservation ?', 'Écrivez-nous, nous répondons vite.'],
    boutique: ['Une question sur un produit ?', 'Écrivez-nous, nous répondons vite.'],
    beaute: ['Prendre rendez-vous', 'Dites-nous ce qu’il vous faut, nous vous répondons vite.'],
    sante: ['Prendre rendez-vous', 'Écrivez-nous, nous vous répondons rapidement.'],
    hotel: ['Une question sur votre séjour ?', 'Écrivez-nous, nous répondons vite.'],
    voyage: ['Préparons votre voyage', 'Dites-nous vos dates et vos envies.'],
    education: ['Une question sur nos formations ?', 'Écrivez-nous, nous répondons vite.'],
    sport: ['Une question sur nos abonnements ?', 'Écrivez-nous, nous répondons vite.'],
    association: ['Nous contacter', 'Écrivez-nous, nous vous répondons dès que possible.'],
    musique: ['Booking et collaborations', 'Écrivez-nous, nous vous répondons rapidement.'],
    media: ['Nous contacter', 'Écrivez-nous, nous vous répondons rapidement.']
  };
  const CT = CONTACT_TEXT[siteType] || ['Parlons de votre projet', 'Laissez un message, nous vous répondons rapidement.'];
  const mapsLink = site.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.address)}` : null;
  const mbarOn = (stickyOn || (!!TPL.mbar && po.stickyBar !== false)) && !pStore && !cartOn && !!(site.contactPhone || waLink || mapsLink);
  const waHref = (txt) => waLink ? `${waLink}?text=${encodeURIComponent(txt)}` : null;
  const mainCtaHref = waLink ? waHref(`Bonjour ${site.businessName || ''}, je vous contacte depuis votre site.`) : (site.contactPhone ? `tel:${site.contactPhone}` : (site.contactEmail ? `mailto:${site.contactEmail}` : '#site-sec-contact'));
  const hasContactInfo = !!(waLink || site.contactPhone || site.contactEmail || site.address || site.hours);
  const hasContact = true; // le formulaire de message est toujours là : il arrive dans l'espace propriétaire
  // Rendez-vous et newsletter : les envois passent par /api/render-site (action "lead").
  const lead = opts.lead && opts.lead.id ? { kind: opts.lead.kind === 'biz' ? 'biz' : 'site', id: String(opts.lead.id) } : null;
  const bookingOn = !!(site.booking && site.booking.enabled);
  const newsletterOn = !!(site.newsletter && site.newsletter.enabled);
  const legal = legalHtml({ escapeHtml, name: site.businessName || '', email: site.contactEmail, phone: site.contactPhone, address: site.address, booking: bookingOn, orders: !!(cartOn || onlineOrder), newsletter: newsletterOn });
  const bookingNote = site.booking && site.booking.note ? String(site.booking.note).slice(0, 200) : '';

  const IC = {
    wa: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.6-.3z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    quote: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M9.5 6C6.5 7 4.5 9.7 4.5 13v5h6v-6h-3c0-2 1-3.4 3-4zM19.5 6c-3 1-5 3.7-5 7v5h6v-6h-3c0-2 1-3.4 3-4z"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>'
  };


  // « Programme et sessions » (formations, ateliers, cours) : fiches du programme, prochaines sessions, étapes d'inscription, badges de confiance.
  const sectionFormation = formationHtml({
    f: ex.formation, escapeHtml, escapeAttr, IC, nowMs: Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now(), tz: ex.tz, limit: fContent ? 12 : 3,
    enrollHref: (txt) => (waLink ? waHref(txt) : (bookingOn ? '#site-sec-booking' : '#site-sec-contact')), enrollExternal: !!waLink
  });
  const navLinks = [
    ['site-sec-about', TY.aboutTitle === 'À propos de moi' ? 'À propos' : 'À propos'],
    services.length ? ['site-sec-services', TY.itemsTitle.replace(/^(Nos|Notre|Mes)\s+/i, '').replace(/^./, (c) => c.toUpperCase())] : null,
    gallery.length ? ['site-sec-gallery', 'Galerie'] : null,
    portfolio.length ? ['site-sec-portfolio', 'Réalisations'] : null,
    plans.length ? ['site-sec-plans', 'Forfaits'] : null,
    sectionFormation ? ['site-sec-formation', 'Inscriptions'] : null,
    team.length ? ['site-sec-team', TY.teamNav || 'Équipe'] : null,
    mediaVideos.length ? ['site-sec-videos', 'Vidéos'] : null,
    jobs.length ? ['site-sec-jobs', 'Carrières'] : null,
    mediaFiles.length ? ['site-sec-docs', 'Documents'] : null,
    blogPosts.length ? ['site-sec-blog', 'Actualités'] : null,
    testimonials.length ? ['site-sec-testimonials', 'Avis'] : null,
    faq.length ? ['site-sec-faq', 'FAQ'] : null,
    panelEnabled(site) ? ['site-sec-panel', 'Commander'] : null,
    bookingOn ? ['site-sec-booking', 'Rendez-vous'] : null,
    hasContact ? ['site-sec-contact', 'Contact'] : null
  ].filter(Boolean).filter((n) => n[0] !== 'site-sec-about' || site.aboutText);
  // Ordre des blocs principaux : celui du modèle (disposition propre), sinon celui du type de site. Le menu de navigation le suit.
  const effOrder = shopMode ? TY.order : packOrder(TPL.pk, TY.order);
  {
    const ids = effOrder.map((k) => ({ about: 'site-sec-about', items: 'site-sec-services', gallery: 'site-sec-gallery' })[k]);
    const slots = [], picked = [];
    navLinks.forEach((n, i) => { if (ids.indexOf(n[0]) >= 0) slots.push(i); });
    ids.forEach((id) => { const n = navLinks.find((x) => x[0] === id); if (n) picked.push(n); });
    slots.forEach((i, j) => { navLinks[i] = picked[j]; });
  }

  const blogCategories = [...new Set(blogPosts.map((p) => p.category).filter(Boolean))];

  const cartBtn = (sv, i) => (cartOn && cartData[i] && cartData[i].a) ? `<button type="button" class="cart-add" data-i="${i}">+ Ajouter au panier</button>` : '';
  const itemCards = services.map((sv, i) => {
    const order = pStore ? panelHref : waHref(`Bonjour, je souhaite ${TY.waVerb} : ${sv.name}${sv.price ? ' (' + sv.price + ')' : ''}.`);
    const pimg = httpsUrl(sv.image) || (artItems ? ART.item(i) : '');
    if (TY.menu) {
      return `<div class="menu-row">${pimg ? `<img class="menu-img" src="${escapeAttr(siteImg(pimg, 240))}" alt="" loading="lazy" decoding="async">` : ''}<div class="menu-main"><div class="menu-top"><div class="menu-name">${itemHref(i) ? `<a class="item-link" href="${escapeAttr(itemHref(i))}">${escapeHtml(sv.name)}</a>` : escapeHtml(sv.name)}</div><div class="menu-dots" aria-hidden="true"></div>${sv.price ? `<div class="menu-price">${escapeHtml(sv.price)}</div>` : ''}</div>${sv.desc ? `<div class="menu-desc">${escapeHtml(sv.desc)}</div>` : ''}${cartBtn(sv, i)}</div></div>`;
    }
    return `<article class="item-card reveal${pimg ? ' has-photo' : ''}">
      ${pimg ? `<img class="item-photo" ${imgAttrs(pimg, 640, [400, 800], '(min-width:900px) 360px, (min-width:520px) 45vw, 92vw', escapeAttr)} alt="${escapeAttr(sv.name)}" loading="lazy" decoding="async">` : `<div class="item-num">${String(i + 1).padStart(2, '0')}</div>`}
      <h3>${itemHref(i) ? `<a class="item-link" href="${escapeAttr(itemHref(i))}">${escapeHtml(sv.name)}</a>` : escapeHtml(sv.name)}</h3>
      ${sv.price ? `<div class="item-price">${escapeHtml(sv.price)}</div>` : ''}
      ${sv.desc ? `<p class="item-desc">${escapeHtml(sv.desc)}</p>` : ''}
      ${cartBtn(sv, i)}
      ${order ? `<a class="item-btn" href="${escapeAttr(order)}"${pStore ? ' data-panel="' + escapeAttr(slug) + '"' : ' target="_blank" rel="noopener"'}>${TY.itemBtn} ${IC.arrow}</a>` : ''}
    </article>`;
  }).join('');

  const sectionAbout = site.aboutText ? `
  <section class="section" id="site-sec-about">
    <div class="about reveal${gallery.length || coverUrl ? ' has-img' : ''}">
      ${(gallery[0] || coverUrl) ? `<img class="about-img" ${imgAttrs(gallery[0] || coverUrl, 900, [600, 1000], '(min-width:860px) 50vw, 100vw', escapeAttr)} alt="" loading="lazy" decoding="async">` : ''}
      <div class="about-text">
        <span class="eyebrow">${escapeHtml(TY.aboutTitle)}</span>
        <h2>${escapeHtml(site.businessName && String(site.businessName).length <= 38 ? 'À propos de ' + site.businessName : (site.tagline || site.businessName || 'À propos'))}</h2>
        <p>${escapeHtml(site.aboutText).replace(/\n/g, '<br>')}</p>
        ${waLink ? `<ul class="about-points"><li>${IC.check}<span>Réponse rapide sur WhatsApp</span></li></ul>` : ''}
      </div>
    </div>
  </section>` : '';
  const shopItems = shopMode ? services.map((sv, i) => {
    const pimg = httpsUrl(sv.image) || (artItems ? ART.item(i) : '');
    const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
    return {
      i, href: itemHref(i), name: clean(sv.name, 80), price: clean(sv.price, 40), oldPrice: clean(sv.oldPrice, 40), desc: clean(sv.desc, 160),
      img: pimg, cat: clean(sv.category || sv.cat, 30), badge: clean(sv.badge, 20),
      amount: cartData[i] ? cartData[i].a : 0,
      order: waHref(`Bonjour, je souhaite ${TY.waVerb} : ${sv.name}${sv.price ? ' (' + sv.price + ')' : ''}.`)
    };
  }) : [];
  const sectionItems = shopMode ? shopHtml({
    items: shopItems, cartOn, escapeHtml, escapeAttr, waIcon: IC.wa, orderLabel: 'WhatsApp',
    sub: TY.itemsSub, title: TY.itemsTitle,
    trust: [['Livraison rapide', site.hours ? 'Horaires : ' + String(site.hours).slice(0, 50) : 'Retrait ou livraison selon votre adresse'], ['Achat en confiance', 'Vous êtes accompagné jusqu\'à la réception'], ['Réponse immédiate', waLink ? 'Une question ? Écrivez-nous sur WhatsApp' : 'Une question ? Contactez-nous']]
  }) : services.length ? `
  <section class="section" id="site-sec-services">
    <div class="section-head reveal"><span class="eyebrow">${escapeHtml(TY.itemsSub)}</span><h2>${escapeHtml(TY.itemsTitle)}</h2></div>
    ${TY.menu ? `<div class="menu reveal">${itemCards}</div>` : `<div class="items-grid">${itemCards}</div>`}
  </section>` : '';
  const sectionGallery = gallery.length ? `
  <section class="section" id="site-sec-gallery">
    <div class="section-head reveal"><span class="eyebrow">${gallery.length} photo${gallery.length > 1 ? 's' : ''}</span><h2>${escapeHtml(TY.galleryTitle)}</h2></div>
    <div class="gallery">${gallery.map((g, i) => `<button type="button" class="g-item reveal" onclick="openSiteLightbox('${jsStr(siteImg(g, 1600))}')" aria-label="Agrandir la photo ${i + 1}"><img ${imgAttrs(g, 640, [400, 800], '(min-width:860px) 33vw, 50vw', escapeAttr)} decoding="async" alt="${escapeAttr(site.businessName || '')} ${i + 1}" loading="lazy"></button>`).join('')}</div>
  </section>` : '';
  const fileIcon = (name) => { const e = String(name || '').split('.').pop().toUpperCase().slice(0, 4); return escapeHtml(e || 'FILE'); };
  const sectionPortfolio = portfolio.length ? `
  <section class="section" id="site-sec-portfolio">
    <div class="section-head reveal"><span class="eyebrow">${portfolio.length} projet${portfolio.length > 1 ? 's' : ''}</span><h2>Réalisations</h2></div>
    <div class="pf-grid">${portfolio.map((p, pi) => {
      const img = httpsUrl(p.image) || (ART ? ART.port(pi) : ''); const link = httpsUrl(p.link);
      return `<article class="pf-card reveal">
        ${img ? `<button type="button" class="pf-img" onclick="openSiteLightbox('${jsStr(siteImg(img, 1600))}')" aria-label="Agrandir"><img ${imgAttrs(img, 640, [400, 800], '(min-width:860px) 33vw, 100vw', escapeAttr)} decoding="async" alt="${escapeAttr(p.title)}" loading="lazy"></button>` : `<div class="pf-img pf-ph">${escapeHtml(String(p.title).charAt(0).toUpperCase())}</div>`}
        <div class="pf-body">
          ${p.category ? `<span class="post-category">${escapeHtml(p.category)}</span>` : ''}
          <h3>${escapeHtml(p.title)}</h3>
          ${p.desc ? `<p>${escapeHtml(p.desc)}</p>` : ''}
          ${link ? `<a class="item-btn" href="${escapeAttr(link)}" target="_blank" rel="noopener nofollow">Voir le projet ${IC.arrow}</a>` : ''}
        </div>
      </article>`;
    }).join('')}</div>
  </section>` : '';
  const sectionVideos = mediaVideos.length ? `
  <section class="section" id="site-sec-videos">
    <div class="section-head reveal"><span class="eyebrow">Présentation</span><h2>Vidéos</h2></div>
    <div class="vid-grid">${mediaVideos.map((v) => `<figure class="vid reveal"><video controls preload="metadata" playsinline src="${escapeAttr(httpsUrl(v.url))}"></video>${v.title ? `<figcaption>${escapeHtml(v.title)}</figcaption>` : ''}</figure>`).join('')}</div>
  </section>` : '';
  const sectionDocs = mediaFiles.length ? `
  <section class="section" id="site-sec-docs">
    <div class="section-head reveal"><span class="eyebrow">À télécharger</span><h2>Documents</h2></div>
    <div class="doc-list">${mediaFiles.map((f) => `<a class="doc reveal" href="${escapeAttr(httpsUrl(f.url))}" target="_blank" rel="noopener" download><span class="doc-ext">${fileIcon(f.name)}</span><span class="doc-name">${escapeHtml(f.title || f.name || 'Document')}</span><span class="doc-dl">${IC.arrow}</span></a>`).join('')}</div>
  </section>` : '';
  const sectionPlans = plans.length ? `
  <section class="section" id="site-sec-plans">
    <div class="section-head reveal"><span class="eyebrow">Tarifs</span><h2>Nos forfaits</h2></div>
    <div class="plans">${plans.map((p, i) => {
      const feats = String(p.features || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 10);
      const order = waHref(`Bonjour, je suis intéressé par le forfait : ${p.name}${p.price ? ' (' + p.price + ')' : ''}.`);
      return `<article class="plan reveal${i === 1 && plans.length > 2 ? ' plan-hot' : ''}"><h3>${escapeHtml(p.name)}</h3>${p.price ? `<div class="plan-price">${escapeHtml(p.price)}</div>` : ''}${feats.length ? `<ul>${feats.map((f) => `<li>${IC.check}<span>${escapeHtml(f)}</span></li>`).join('')}</ul>` : ''}${order ? `<a class="btn btn-primary" href="${escapeAttr(order)}" target="_blank" rel="noopener">Choisir</a>` : ''}</article>`;
    }).join('')}</div>
  </section>` : '';
  const sectionTeam = team.length ? `
  <section class="section" id="site-sec-team">
    <div class="section-head reveal"><span class="eyebrow">${escapeHtml(TY.teamSub || 'Les personnes derrière le projet')}</span><h2>${escapeHtml(TY.teamTitle || 'Notre équipe')}</h2></div>
    <div class="team">${team.map((m) => `<div class="member reveal">${httpsUrl(m.image) ? `<img src="${escapeAttr(siteImg(httpsUrl(m.image), 240))}" alt="" loading="lazy" decoding="async">` : `<span>${escapeHtml(String(m.name).charAt(0).toUpperCase())}</span>`}<b>${escapeHtml(m.name)}</b>${m.role ? `<small>${escapeHtml(m.role)}</small>` : ''}</div>`).join('')}</div>
  </section>` : '';
  const sectionJobs = jobs.length ? `
  <section class="section" id="site-sec-jobs">
    <div class="section-head reveal"><span class="eyebrow">${jobs.length} poste${jobs.length > 1 ? 's' : ''} ouvert${jobs.length > 1 ? 's' : ''}</span><h2>Carrières</h2></div>
    <div class="jobs">${jobs.map((j) => {
      const apply = waHref(`Bonjour, je souhaite postuler : ${j.title}.`);
      return `<article class="job reveal">${httpsUrl(j.image) ? `<img class="job-img" src="${escapeAttr(siteImg(httpsUrl(j.image), 240))}" alt="" loading="lazy" decoding="async">` : ''}<div class="job-main"><h3>${escapeHtml(j.title)}</h3>${j.meta ? `<span class="post-category">${escapeHtml(j.meta)}</span>` : ''}${j.desc ? `<p>${escapeHtml(j.desc)}</p>` : ''}</div>${apply ? `<a class="item-btn" href="${escapeAttr(apply)}" target="_blank" rel="noopener">Postuler ${IC.arrow}</a>` : ''}</article>`;
    }).join('')}</div>
  </section>` : '';
  const sectionPartners = partners.length ? `
  <section class="section" id="site-sec-partners">
    <div class="section-head reveal"><span class="eyebrow">Ils nous font confiance</span><h2>Partenaires et clients</h2></div>
    <div class="partners reveal">${partners.map((n) => `<span class="partner">${escapeHtml(n)}</span>`).join('')}</div>
  </section>` : '';
  const sectionTimeline = timeline.length ? `
  <section class="section" id="site-sec-timeline">
    <div class="section-head reveal"><span class="eyebrow">Notre parcours</span><h2>Historique</h2></div>
    <ol class="tl">${timeline.map((x) => `<li class="reveal"><b>${escapeHtml(x.year)}</b><span>${escapeHtml(x.text)}</span></li>`).join('')}</ol>
  </section>` : '';
  const blocks = { about: sectionAbout, items: sectionItems, gallery: sectionGallery };
  const mainSections = effOrder.map((k) => blocks[k]).join('') + sectionFormation + sectionPortfolio + sectionPlans + sectionVideos + sectionTeam + sectionTimeline + sectionJobs + sectionDocs + sectionPartners;

  // ---- Fiche détaillée (produit, service, article) + données structurées + balises de référencement ----
  const dText = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f<>]/g, ' ').trim().slice(0, n);
  const dClean = (v, n) => dText(v, n).replace(/\s+/g, ' ');
  const sameAsList = SOCIAL_KEYS.map(([k]) => site.socialLinks && site.socialLinks[k]).filter((u) => /^https?:\/\//i.test(String(u || '')));
  const nameOf = site.businessName || '';
  const logoHttps = logoUrl && !/^(data:|blob:)/i.test(logoUrl) ? logoUrl : '';
  const iconVer = siteIconVersion(site);
  const ogReal = (u) => (u && !/^(data:|blob:)/i.test(u) ? u : '');
  // Sans photo de couverture ni logo : l'icône du site lui-même (sa lettre sur sa couleur), jamais une image de la plateforme.
  let ogIsIcon = false;
  if (!ogImage && linkable) { ogImage = `${absBase}/site-icon-512.png?v=${iconVer}`; ogIsIcon = true; }
  let ogType = 'website';
  let seoGraph = null;
  let detailHtml = '';
  let pubDate = '';
  if (D && D.kind === 'item') {
    const sv = D.sv;
    const pimg = httpsUrl(sv.image) || (artItems ? ART.item(D.i) : '');
    const it = {
      name: dClean(sv.name, 80), price: dClean(sv.price, 40), oldPrice: dClean(sv.oldPrice, 40), desc: dText(sv.desc, 1200),
      img: pimg, cat: dClean(sv.category || sv.cat, 30), badge: dClean(sv.badge, 20),
      order: waHref(`Bonjour, je souhaite ${TY.waVerb} : ${sv.name}${sv.price ? ' (' + sv.price + ')' : ''}.`)
    };
    const relIdx = [];
    for (let k = 1; k < services.length && relIdx.length < 4; k++) relIdx.push((D.i + k) % services.length);
    const related = relIdx.map((i) => { const x = services[i]; return { href: itemHref(i), name: dClean(x.name, 80), img: httpsUrl(x.image) || (artItems ? ART.item(i) : ''), sub: dClean(x.price, 40) }; });
    const isProduct = siteType === 'boutique';
    detailHtml = detailItemHtml({
      e: escapeHtml, a: escapeAttr, item: it, related, homeHref, waIcon: IC.wa, orderLabel: waLink ? 'Commander sur WhatsApp' : '',
      backLabel: isProduct ? 'Voir tous les produits' : 'Voir tous les services', relatedTitle: isProduct ? 'Vous aimerez aussi' : 'Autres services',
      cartIndex: (cartOn && cartData[D.i] && cartData[D.i].a) ? D.i : null,
      crumbs: [[nameOf, homeHref], [isProduct ? 'Produits' : TY.itemsTitle.replace(/^(Nos|Notre|Mes)\s+/i, '').replace(/^./, (c) => c.toUpperCase()), homeHref + '#site-sec-services'], [it.name]],
      points: [['Réponse rapide', waLink ? 'Une question ? Écrivez-nous sur WhatsApp' : 'Une question ? Contactez-nous', 'chat'], ['Achat en confiance', 'Vous êtes accompagné jusqu\'à la réception', 'shield'], site.hours ? ['Horaires', String(site.hours).slice(0, 60), 'clock'] : ['Service client', 'À votre écoute avant et après votre achat', 'phone']]
    });
    title = escapeHtml(pub.clampTitle(`${it.name} | ${nameOf}`, 65));
    description = escapeAttr(seoLib.cut(`${it.name}${it.price ? ' à ' + it.price : ''} chez ${nameOf}.${it.desc ? ' ' + it.desc : (site.tagline ? ' ' + site.tagline : '')}`, 160));
    if (ogReal(pimg)) { ogImage = pimg; ogIsIcon = false; }
    ogType = isProduct ? 'product' : 'website';
    seoGraph = seoLib.itemGraph({ site, item: { name: it.name, price: it.price, desc: it.desc, image: ogReal(pimg), category: it.cat }, pageUrl, siteUrl, isProduct });
  } else if (D && D.kind === 'article') {
    const p = D.post;
    const pimg = httpsUrl(p.imageUrl);
    const words = String(p.body || '').split(/\s+/).filter(Boolean).length;
    let dateLabel = '';
    try { dateLabel = new Date(p.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { dateLabel = ''; }
    const relIdx = [];
    for (let k = 1; k < blogPosts.length && relIdx.length < 4; k++) relIdx.push((D.i + k) % blogPosts.length);
    const related = relIdx.map((i) => ({ href: postHref(i), name: dClean(blogPosts[i].title, 110), img: httpsUrl(blogPosts[i].imageUrl), sub: blogPosts[i].category ? dClean(blogPosts[i].category, 30) : '' }));
    detailHtml = detailPostHtml({
      e: escapeHtml, a: escapeAttr, homeHref, related,
      post: { title: dClean(p.title, 110), body: dText(p.body, 20000), category: dClean(p.category, 30), img: pimg, dateLabel, minutes: Math.max(1, Math.round(words / 200)) },
      crumbs: [[nameOf, homeHref], ['Actualités', homeHref + '#site-sec-blog'], [dClean(p.title, 70)]]
    });
    title = escapeHtml(pub.clampTitle(`${dClean(p.title, 90)} | ${nameOf}`, 65));
    description = escapeAttr(seoLib.cut(p.body, 160));
    if (ogReal(pimg)) { ogImage = pimg; ogIsIcon = false; }
    ogType = 'article';
    pubDate = /^\d{4}-\d{2}-\d{2}/.test(String(p.date || '')) ? String(p.date) : '';
    seoGraph = seoLib.postGraph({ site, post: { title: p.title, body: p.body, imageUrl: ogReal(pimg), date: pubDate }, pageUrl, siteUrl, logo: ogReal(logoUrl) });
  } else {
    ogType = 'website';
    seoGraph = seoLib.siteGraph({
      site, pageUrl, image: ogReal(ogImage), logo: ogReal(logoUrl), sameAs: sameAsList,
      hours: ex.hoursOn ? { on: true, week: ex.week } : null, itemsTitle: TY.itemsTitle,
      courses: siteType === 'education' ? courseNodes({ f: ex.formation, site, url: pageUrl, courses: services.map((x) => ({ name: dClean(x.name, 110), desc: dClean(x.desc, 300) })), nowMs: Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now(), tz: ex.tz, limit: fContent ? 12 : 3 }) : [],
      items: linkable ? services.slice(0, 50).map((x, i) => ({ name: dClean(x.name, 80), url: `${absBase}/${itemSeg}/${itemSlugList[i]}` })) : []
    });
  }
  // Site qui ressemble à de l'hameçonnage ou à de la publicité massive : il reste en ligne mais n'est pas proposé aux moteurs de recherche.
  const siteSuspect = !!(spamGuard && !opts.sample && spamGuard.analyzeSite(site).suspicious);
  const robotsTag = (opts.preview || siteSuspect) ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const verifyHtml = seoLib.verifyTags(site.seo, escapeAttr);
  const pwaOn = linkable && !opts.preview && !opts.sample;

  const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="theme-color" content="${escapeAttr(accent)}">
<link rel="preload" href="/cn-inter-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/cn-display-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="canonical" href="${escapeAttr(pageUrl)}">
<meta name="robots" content="${robotsTag}">
<meta name="format-detection" content="telephone=yes">
${verifyHtml}
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${escapeAttr(nameOf)}">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${escapeAttr(pageUrl)}">
${ogImage ? `<meta property="og:image" content="${escapeAttr(ogImage)}">
<meta name="twitter:image" content="${escapeAttr(ogImage)}">
` : ''}${pubDate ? `<meta property="article:published_time" content="${escapeAttr(pubDate)}">
` : ''}<meta name="twitter:card" content="${ogImage && !ogIsIcon ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
${(linkable && !opts.preview) ? `<link rel="sitemap" type="application/xml" title="Plan du site" href="${escapeAttr(absBase + '/sitemap.xml')}">
` : ''}${(linkable && !opts.preview) ? `<link rel="icon" type="image/png" sizes="192x192" href="${escapeAttr(basePath)}/site-icon-192.png?v=${iconVer}">
<link rel="icon" type="image/png" sizes="512x512" href="${escapeAttr(basePath)}/site-icon-512.png?v=${iconVer}">
<link rel="apple-touch-icon" sizes="180x180" href="${escapeAttr(basePath)}/site-icon-180.png?v=${iconVer}">` : (logoHttps ? `<link rel="icon" href="${escapeAttr(logoHttps)}">
<link rel="apple-touch-icon" href="${escapeAttr(logoHttps)}">` : '')}
<link rel="preconnect" href="https://res.cloudinary.com">
${pwaOn ? `<link rel="manifest" href="${escapeAttr(basePath)}/manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${escapeAttr(String(nameOf).slice(0, 20))}">
<meta name="apple-mobile-web-app-status-bar-style" content="default">` : ''}
${seoGraph ? `<script type="application/ld+json">${safeJsonLd(seoGraph)}</script>` : ''}
${(!D && faqJsonLd) ? `<script type="application/ld+json">${safeJsonLd(faqJsonLd)}</script>` : ''}
<style>
  :root{--accent:${SC.accent};--accent-ink:${SC.ink};--on-accent:${SC.on};--accent-soft:color-mix(in srgb,var(--accent) 10%,#fff);--wa:${SC.wa};--ink:#0f172a;--muted:#5b6678;--bg:#f6f8fb;--card:#fff;--border:#e4e8ef;--radius:18px;--shadow:0 14px 40px -18px rgba(15,23,42,.25)}
  ${dark ? `:root{--accent-soft:color-mix(in srgb,var(--accent) 22%,#1b2332);--ink:#eef2f8;--muted:#9aa6ba;--bg:#0c111b;--card:#141b29;--border:#232d3f;--shadow:0 14px 40px -18px rgba(0,0,0,.7)}` : ''}
  ${(!dark && TPL.bg) ? `:root{--bg:${TPL.bg}}` : ''}
  ${TPL.hbg ? `:root{--hbg:${TPL.hbg}}` : ''}
  :root{--hero1:${TPL.h1 || lk.h1}}
  @font-face{font-family:'CN Inter';font-style:normal;font-weight:400;font-display:swap;src:url(/cn-inter-400.woff2) format('woff2')}
  @font-face{font-family:'CN Inter';font-style:normal;font-weight:500;font-display:swap;src:url(/cn-inter-500.woff2) format('woff2')}
  @font-face{font-family:'CN Inter';font-style:normal;font-weight:600;font-display:swap;src:url(/cn-inter-600.woff2) format('woff2')}
  @font-face{font-family:'CN Inter';font-style:normal;font-weight:700 800;font-display:swap;src:url(/cn-inter-700.woff2) format('woff2')}
  @font-face{font-family:'CN Display';font-style:normal;font-weight:400 600;font-display:swap;src:url(/cn-display-600.woff2) format('woff2')}
  @font-face{font-family:'CN Display';font-style:normal;font-weight:700 900;font-display:swap;src:url(/cn-display-700.woff2) format('woff2')}
  *{box-sizing:border-box}
  html{scroll-behavior:smooth;scroll-padding-top:76px}
  body{margin:0;font-family:'CN Inter',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:var(--bg);color:var(--ink);line-height:1.6;-webkit-font-smoothing:antialiased}
  a{color:inherit}
  img{max-width:100%}
  h1,h2,h3{font-family:'CN Display','CN Inter',Inter,-apple-system,'Segoe UI',Roboto,sans-serif;line-height:1.15;letter-spacing:-.02em;margin:0}
  .container{max-width:1080px;margin:0 auto;padding:0 20px}

  /* Barre de navigation */
  .topbar{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.86);color:var(--ink);backdrop-filter:saturate(180%) blur(18px);-webkit-backdrop-filter:saturate(180%) blur(18px);border-bottom:1px solid rgba(15,23,42,.08)}
  .topbar .nav a,.topbar .navscroll a{color:#475569}
  .topbar .nav a:hover{color:var(--ink);background:rgba(15,23,42,.05)}
  .topbar .navscroll a{background:transparent;border:0;border-radius:0;padding:10px 4px;margin-right:14px;border-bottom:2px solid transparent}
  .topbar .navscroll a.on,.topbar .nav a.on{color:var(--accent-ink);border-bottom-color:var(--accent)}
  ${dark ? `.topbar{background:rgba(12,17,27,.84);border-bottom-color:rgba(255,255,255,.1)}.topbar .nav a,.topbar .navscroll a{color:#cbd5e1}.topbar .nav a:hover{color:#fff;background:rgba(255,255,255,.08)}.back-btn{border-color:rgba(255,255,255,.28)}` : ''}
  .progress{position:fixed;top:0;left:0;height:3px;width:0;background:var(--accent);z-index:60;transition:width .1s}
  .announce{background:#0f172a;color:#e8efff;font-size:.82rem;font-weight:600;text-align:center;padding:9px 40px;position:relative;border-bottom:1px solid rgba(255,255,255,.12)}
  .announce button{position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:0;color:#c9d6f5;font-size:1.2rem;cursor:pointer;line-height:1}
  .topbar-row{display:flex;align-items:center;gap:14px;height:62px}
  .brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:inherit;font-weight:800;font-size:1.02rem;letter-spacing:-.01em;min-width:0}
  .brand-logo{width:34px;height:34px;border-radius:10px;object-fit:cover;background:var(--accent);color:var(--on-accent);display:flex;align-items:center;justify-content:center;font-weight:800;flex:0 0 auto}
  .brand-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nav{display:none;gap:2px;margin-left:auto;min-width:0;overflow-x:auto;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 94%,transparent);mask-image:linear-gradient(90deg,#000 94%,transparent)}
  .nav::-webkit-scrollbar{display:none}
  .nav a{text-decoration:none;color:var(--muted);font-weight:600;font-size:.88rem;padding:8px 10px;border-radius:10px;white-space:nowrap;flex:0 0 auto}
  .nav a:hover{color:var(--ink);background:var(--accent-soft)}
    .navscroll{display:flex;gap:6px;overflow-x:auto;padding:0 20px 10px;scrollbar-width:none}
  .navscroll::-webkit-scrollbar{display:none}
  .navscroll a{flex:0 0 auto;text-decoration:none;color:var(--muted);font-weight:700;font-size:.82rem;padding:7px 14px;border-radius:999px;background:var(--accent-soft)}
  @media(max-width:859px){.topbar-row{height:56px}}
  @media(min-width:860px){.nav{display:flex}.navscroll{display:none}}

  /* Bandeau d'accueil */
  .hero{position:relative;color:#fff;overflow:hidden;background:${TPL.h1 || lk.h1}}
  .hero::before,.hero::after{display:none}
  .hero-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.42)}
  .hero .container{position:relative;z-index:2}
  .hero-inner{position:relative;z-index:2;margin:44px 0 56px;max-width:720px;padding:0}
  @media(min-width:860px){.hero-inner{margin:84px 0 96px}}
  .hero-logo{width:64px;height:64px;border-radius:14px;object-fit:cover;background:var(--accent);color:var(--on-accent);display:flex;align-items:center;justify-content:center;font-size:1.7rem;font-weight:800;border:2px solid rgba(255,255,255,.9);margin-bottom:22px}
  .hero h1{font-size:clamp(2rem,6.4vw,3.4rem);font-weight:800}
  .hero-tag{font-size:clamp(1rem,2.6vw,1.2rem);opacity:.92;margin:14px 0 0;max-width:560px}
  .hero-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
  .btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;text-decoration:none;font-weight:700;font-size:.95rem;padding:14px 22px;border-radius:14px;border:0;cursor:pointer;transition:transform .15s,box-shadow .15s}
  .btn:active{transform:scale(.97)}
  .btn-primary{background:var(--wa);color:#fff;box-shadow:0 12px 28px -10px var(--wa)}
  .btn-accent{background:var(--accent);color:var(--on-accent);box-shadow:0 12px 28px -10px var(--accent)}
  .btn-ghost{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.4)}
  .btn-outline{background:var(--card);color:var(--ink);border:1px solid var(--border)}
  .hero-chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:26px}
  .chip{display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.28);padding:8px 13px;border-radius:999px;font-size:.82rem;font-weight:600}
  .chip svg{width:15px;height:15px}

  /* Chiffres cles (verre) */
  .stats{position:relative;z-index:3;margin-top:-46px;display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
  @media(min-width:760px){.stats{grid-template-columns:repeat(4,1fr)}}
  .stat{background:var(--card);color:var(--ink);border:1px solid var(--border);border-radius:12px;padding:18px 16px;text-align:center}
  .stat b{display:block;font-size:clamp(1.5rem,5vw,2.1rem);font-weight:800;letter-spacing:-.02em}
  .stat span{font-size:.78rem;color:var(--muted);font-weight:600}
  .item-desc{margin:0;color:var(--muted);font-size:.88rem}
  .menu-main{flex:1}
  .menu-top{display:flex;align-items:baseline;gap:10px}
  .menu-desc{color:var(--muted);font-size:.84rem;margin-top:3px}
  .cform{display:grid;gap:10px;margin-top:16px}
  .cform input,.cform textarea{width:100%;font:inherit;color:#fff;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.25);border-radius:14px;padding:13px 14px;outline:none}
  .cform input::placeholder,.cform textarea::placeholder{color:rgba(255,255,255,.6)}
  .cform input:focus,.cform textarea:focus{border-color:#fff;background:rgba(255,255,255,.16)}
  .footer-actions{display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin-bottom:16px}
  .footer-actions button{background:var(--card);border:1px solid var(--border);color:var(--ink);font:inherit;font-weight:700;font-size:.82rem;padding:10px 16px;border-radius:999px;cursor:pointer}

  /* Sections */
  .section{padding:56px 0}
  .section-head{margin-bottom:28px}
  .eyebrow{display:inline-block;color:var(--accent-ink);font-size:.74rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;margin-bottom:8px}
  .section-head h2,.about-text h2{font-size:clamp(1.55rem,4.4vw,2.2rem);font-weight:800}

  .about{display:grid;gap:26px;align-items:center}
  .about-img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:var(--radius);box-shadow:var(--shadow)}
  .about-text p{color:var(--muted);margin:14px 0 0;font-size:1.02rem}
  .about-points{list-style:none;padding:0;margin:20px 0 0;display:grid;gap:10px}
  .about-points li{display:flex;gap:10px;align-items:flex-start;font-weight:600;font-size:.92rem}
  .about-points svg{flex:0 0 auto;color:var(--on-accent);background:var(--accent);border-radius:50%;padding:3px;width:20px;height:20px;margin-top:2px}
  @media(min-width:860px){.about.has-img{grid-template-columns:1fr 1fr;gap:48px}}

  .items-grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}
  .item-card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:22px;box-shadow:0 1px 2px rgba(15,23,42,.04);display:flex;flex-direction:column;gap:8px;transition:transform .2s,box-shadow .2s,border-color .2s}
  .item-card:hover{transform:translateY(-4px);box-shadow:var(--shadow);border-color:color-mix(in srgb,var(--accent) 40%,var(--border))}
  .item-card.has-photo{padding:0;overflow:hidden;gap:0}
  .item-card.has-photo>:not(.item-photo){margin-left:18px;margin-right:18px}
  .item-card.has-photo h3{margin-top:14px}
  .item-card.has-photo .item-btn{padding:10px 0 18px}
  .item-card.has-photo .item-desc{margin-top:6px}
  .item-photo{width:100%;aspect-ratio:4/3;object-fit:cover;display:block;background:var(--accent-soft)}
  .menu-img{width:64px;height:64px;border-radius:12px;object-fit:cover;flex:0 0 64px;margin-right:12px}
  .item-num{width:38px;height:38px;border-radius:12px;background:var(--accent-soft);color:var(--accent-ink);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:.85rem}
  .item-card h3{font-size:1.08rem;font-weight:700;margin-top:6px}
  .item-price{color:var(--accent-ink);font-weight:800;font-size:1.05rem}
  .item-btn{margin-top:auto;padding-top:10px;display:inline-flex;align-items:center;gap:7px;color:var(--accent-ink);font-weight:700;font-size:.88rem;text-decoration:none}
  .item-btn:hover{gap:11px}
  .menu{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:10px 22px;box-shadow:var(--shadow);max-width:720px}
  .menu-row{display:flex;align-items:center;gap:10px;padding:14px 0;border-bottom:1px dashed var(--border)}
  .menu-row:last-child{border-bottom:0}
  .menu-name{font-weight:700}
  .menu-dots{flex:1;border-bottom:2px dotted var(--border);transform:translateY(-4px)}
  .menu-price{font-weight:800;color:var(--accent-ink);white-space:nowrap}

  .gallery{display:grid;gap:12px;grid-template-columns:repeat(2,1fr)}
  @media(min-width:700px){.gallery{grid-template-columns:repeat(3,1fr)}}
  .g-item{padding:0;border:0;background:var(--card);border-radius:16px;overflow:hidden;cursor:zoom-in;aspect-ratio:1;position:relative}
  .g-item img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .5s}
  .g-item:hover img{transform:scale(1.07)}
  .g-item:first-child{grid-column:span 2;grid-row:span 2}

  .pf-grid{display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
  .pf-card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;display:flex;flex-direction:column}
  .pf-img{display:block;width:100%;aspect-ratio:4/3;border:0;padding:0;background:var(--accent-soft);cursor:zoom-in;overflow:hidden}
  .pf-img img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .5s}
  .pf-card:hover .pf-img img{transform:scale(1.05)}
  .pf-ph{display:flex;align-items:center;justify-content:center;font-size:2.6rem;font-weight:800;color:var(--accent-ink);cursor:default}
  .pf-body{padding:18px;display:flex;flex-direction:column;gap:6px}
  .pf-body .post-category{align-self:flex-start;margin-bottom:2px}
  .pf-body h3{margin:0;font-size:1.05rem}.pf-body p{margin:0;color:var(--muted);font-size:.92rem}
  .plans{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
  .plan{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:24px;display:flex;flex-direction:column;gap:12px}
  .plan-hot{border-color:var(--accent);box-shadow:0 12px 40px rgba(0,0,0,.18)}
  .plan h3{margin:0;font-size:1.05rem}.plan-price{font-size:1.7rem;font-weight:800;color:var(--accent-ink)}
  .plan ul{list-style:none;margin:0;padding:0;display:grid;gap:8px;color:var(--muted);font-size:.92rem}
  .plan li{display:flex;gap:8px;align-items:flex-start}.plan li svg{flex:none;color:var(--accent-ink);margin-top:3px}
  .plan .btn{margin-top:auto;justify-content:center}
  .team{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
  .member{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:20px 12px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:4px}
  .member span{width:56px;height:56px;border-radius:50%;background:var(--accent-soft);color:var(--accent-ink);font-weight:800;font-size:1.4rem;display:flex;align-items:center;justify-content:center;margin-bottom:6px}
  .member small{color:var(--muted)}
  .vid-grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}
  .vid{margin:0;background:var(--card);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden}
  .vid video{width:100%;display:block;background:#000;max-height:420px}
  .vid figcaption{padding:12px 16px;font-weight:700;font-size:.92rem}
  .doc-list{display:grid;gap:10px;max-width:640px}
  .doc{display:flex;align-items:center;gap:14px;padding:14px 16px;background:var(--card);border:1px solid var(--border);border-radius:14px;color:inherit;text-decoration:none}
  .doc:hover{border-color:var(--accent)}
  .doc-ext{min-width:46px;height:46px;border-radius:12px;background:var(--accent-soft);color:var(--accent-ink);font-weight:800;font-size:.72rem;display:flex;align-items:center;justify-content:center}
  .doc-name{flex:1;font-weight:700;overflow:hidden;text-overflow:ellipsis}
  .doc-dl{color:var(--accent-ink);display:flex}
  .jobs{display:grid;gap:12px;max-width:760px}
  .job{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:18px;background:var(--card);border:1px solid var(--border);border-radius:var(--radius)}
  .job h3{margin:0 0 6px;font-size:1.02rem}.job p{margin:8px 0 0;color:var(--muted);font-size:.9rem}
  .partners{display:flex;flex-wrap:wrap;gap:10px}
  .partner{padding:10px 18px;border:1px solid var(--border);background:var(--card);border-radius:999px;font-weight:700;font-size:.88rem}
  .tl{list-style:none;margin:0;padding:0 0 0 18px;border-left:2px solid var(--border);max-width:680px}
  .tl li{position:relative;padding:0 0 22px 22px;display:flex;flex-direction:column;gap:2px}
  .tl li::before{content:"";position:absolute;left:-26px;top:5px;width:12px;height:12px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}
  .tl b{color:var(--accent-ink)}.tl span{color:var(--muted)}
${FORMATION_CSS}
  .filters{display:flex;gap:8px;overflow-x:auto;margin-bottom:18px;scrollbar-width:none}
  .filters::-webkit-scrollbar{display:none}
  .filter-chip{border:1px solid var(--border);background:var(--card);color:var(--muted);border-radius:999px;padding:8px 16px;font-size:.82rem;font-weight:700;white-space:nowrap;cursor:pointer}
  .filter-chip.active{background:var(--accent);color:var(--on-accent);border-color:var(--accent)}
  .posts{display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(280px,1fr))}
  .post-card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;display:flex;flex-direction:column}
  .post-card img{width:100%;height:190px;object-fit:cover;display:block;cursor:zoom-in}
  .post-body{padding:20px}
  .post-category{display:inline-block;background:var(--accent-soft);color:var(--accent-ink);font-size:.7rem;font-weight:800;text-transform:uppercase;letter-spacing:.05em;padding:4px 10px;border-radius:999px;margin-bottom:10px}
  .post-body h3{font-size:1.1rem;font-weight:700}
  .post-date{font-size:.78rem;color:var(--muted);margin:6px 0 10px}
  .post-body p{margin:0;color:var(--muted);font-size:.93rem}

  .testis{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(270px,1fr))}
  .testi{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:24px;position:relative}
  .testi svg{color:var(--accent-ink);opacity:.25}
  .testi p{margin:10px 0 18px;color:var(--ink)}
  .testi-who{display:flex;align-items:center;gap:12px;font-weight:700;font-size:.9rem}
  .testi-av{width:38px;height:38px;border-radius:50%;background:var(--accent);color:var(--on-accent);display:flex;align-items:center;justify-content:center;font-weight:800}

  .faq{max-width:760px}
  details{border:1px solid var(--border);border-radius:14px;padding:16px 18px;margin-bottom:10px;background:var(--card)}
  details[open]{border-color:color-mix(in srgb,var(--accent) 45%,var(--border))}
  summary{font-weight:700;cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:12px;align-items:center}
  summary::-webkit-details-marker{display:none}
  summary::after{content:"+";color:var(--accent-ink);font-size:1.4rem;line-height:1;font-weight:500}
  details[open] summary::after{content:"–"}
  details p{margin:12px 0 0;color:var(--muted)}

  .contact-card{display:grid;gap:26px;background:${TPL.h1 || lk.h1};color:#fff;border-radius:16px;padding:30px 24px}
  .contact-card h2{font-size:clamp(1.5rem,4.4vw,2.1rem)}
  .contact-card p{margin:10px 0 0;opacity:.9}
  .contact-list{display:grid;gap:12px;margin-top:6px}
  .contact-item{display:flex;gap:12px;align-items:center;text-decoration:none;font-weight:600;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);padding:13px 16px;border-radius:14px}
  .contact-item svg{flex:0 0 auto}
  .contact-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
  .socials{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
  .socials a{font-size:.82rem;font-weight:700;text-decoration:none;background:rgba(255,255,255,.16);padding:8px 14px;border-radius:999px}
  @media(min-width:860px){.contact-card{grid-template-columns:1.1fr 1fr;padding:44px 48px;align-items:center}}

  .footer{padding:34px 0 40px;text-align:center;color:var(--muted);font-size:.85rem}
  .footer a{color:var(--accent-ink);font-weight:700;text-decoration:none}

  .promo-bar{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px;padding:9px 14px;background:var(--accent);color:var(--on-accent);font-weight:700;font-size:.84rem;text-align:center}
  .promo-bar b{background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.35);padding:3px 10px;border-radius:999px;font-variant-numeric:tabular-nums;font-size:.8rem}
  body.cart-on{padding-bottom:84px}
  .mbar{display:none}
  @media(max-width:859px){
    body.has-mbar{padding-bottom:calc(72px + env(safe-area-inset-bottom))}
    body.has-mbar .fab{bottom:calc(84px + env(safe-area-inset-bottom))}
    .mbar{position:fixed;left:0;right:0;bottom:0;z-index:36;display:flex;gap:8px;padding:8px 12px calc(8px + env(safe-area-inset-bottom));background:var(--card);border-top:1px solid var(--border)}
    .mbar a{flex:1;min-height:46px;display:flex;align-items:center;justify-content:center;gap:7px;border-radius:12px;font-weight:700;font-size:.88rem;text-decoration:none;border:1px solid var(--border);color:var(--ink);background:var(--card)}
    .mbar a.mb-main{background:var(--wa);border-color:var(--wa);color:#fff}
  }
  body.cart-on .fab{bottom:calc(84px + env(safe-area-inset-bottom))}
  .fab{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:30;display:flex;flex-direction:column;gap:10px;align-items:flex-end}
  .fab-up{width:42px;height:42px;border-radius:50%;border:1px solid var(--border);background:var(--card);color:var(--ink);display:none;align-items:center;justify-content:center;cursor:pointer;box-shadow:var(--shadow)}
  .fab-up.show{display:flex}
  .open-badge{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;font-weight:700;font-size:.82rem;background:rgba(255,255,255,.92);color:#14263f;border:1px solid var(--border)}
  .open-badge:before{content:"";width:9px;height:9px;border-radius:50%;background:#868e96}.open-badge.on:before{background:#2f9e44}.open-badge.off:before{background:#d62839}
  .cart-add{margin-top:10px;border:1px solid var(--accent);background:transparent;color:var(--accent-ink);border-radius:12px;padding:9px 14px;font:inherit;font-weight:700;font-size:.85rem;cursor:pointer;align-self:flex-start}.cart-add:active{transform:scale(.97)}
  #cart-bar{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:40;display:none;align-items:center;justify-content:space-between;gap:10px;background:var(--ink);color:#fff;border:0;border-radius:16px;padding:14px 16px;font:inherit;font-weight:700;box-shadow:0 8px 28px rgba(0,0,0,.3);cursor:pointer}#cart-bar.show{display:flex}
  #cart-sheet{position:fixed;inset:0;z-index:60;display:none;background:rgba(10,18,30,.55)}#cart-sheet.open{display:block}
  #cart-sheet .cs{position:absolute;left:0;right:0;bottom:0;max-height:88%;overflow:auto;background:var(--card,#fff);color:var(--ink);border-radius:22px 22px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}
  .cs h3{margin:0 0 10px;font-size:1.1rem}.cs-x{position:absolute;right:12px;top:12px;border:0;background:var(--border);width:34px;height:34px;border-radius:50%;font-size:1.2rem;cursor:pointer;color:inherit}
  .cs-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--border)}.cs-row b{display:block;font-size:.92rem}.cs-row small{opacity:.7}
  .cs-q{display:flex;align-items:center;gap:8px}.cs-q button{width:32px;height:32px;border-radius:50%;border:1px solid var(--border);background:transparent;color:inherit;font-size:1.1rem;cursor:pointer}
  .cs-tot{display:flex;justify-content:space-between;font-weight:800;margin:12px 0;font-size:1.05rem}.cs input,.cs textarea{width:100%;box-sizing:border-box;margin:5px 0;border:1px solid var(--border);border-radius:12px;padding:11px 12px;font:inherit;background:transparent;color:inherit}
  .cs-go{display:flex;justify-content:center;width:100%;margin-top:8px;border:0;border-radius:14px;padding:14px;background:var(--wa,#25d366);color:#fff;font:inherit;font-weight:800;cursor:pointer}

  .lightbox{position:fixed;inset:0;z-index:50;background:rgba(8,10,16,.95);display:none;align-items:center;justify-content:center;padding:24px;cursor:zoom-out}
  .lightbox.open{display:flex}
  .lightbox img{max-width:100%;max-height:100%;border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
  .lightbox-close{position:absolute;top:16px;right:18px;background:rgba(255,255,255,.14);color:#fff;border:none;width:42px;height:42px;border-radius:50%;font-size:1.4rem;cursor:pointer;line-height:1}

  .js .reveal{opacity:0;transform:translateY(18px);transition:opacity .6s ease,transform .6s ease}
  .js .reveal.in{opacity:1;transform:none}
  @media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}.js .reveal{opacity:1;transform:none;transition:none}}

  /* v-pro19 : typographie et espacements plus sobres */
  .hero h1{font-size:clamp(1.6rem,5vw,2.5rem);letter-spacing:-.02em}
  .hero-tag{font-size:clamp(.92rem,2.2vw,1.05rem);margin-top:10px}
  .hero-inner{margin:22px 0 40px;padding:22px 20px;border-radius:22px}
  @media(min-width:860px){.hero-inner{padding:32px 34px;margin:44px 0 60px}}
  .hero-logo{width:58px;height:58px;border-radius:16px;font-size:1.5rem;margin-bottom:16px}
  .hero-actions{gap:10px;margin-top:20px}
  .btn{font-size:.86rem;padding:11px 18px;border-radius:12px;gap:7px}
  .hero-chips{margin-top:18px;gap:8px}
  .chip{font-size:.76rem;padding:6px 11px}
  .stats{margin-top:-26px;gap:8px;grid-template-columns:repeat(auto-fit,minmax(110px,1fr))}
  .stat{border-radius:14px;padding:11px 10px}
  .stat b{font-size:clamp(1.05rem,3.6vw,1.45rem)}
  .stat span{font-size:.7rem}
  .section{padding:38px 0}
  .section-head{margin-bottom:20px}
  .eyebrow{font-size:.68rem;margin-bottom:6px}
  .section-head h2,.about-text h2{font-size:clamp(1.25rem,3.6vw,1.7rem)}
  .cform{gap:8px;margin-top:12px}
  .cform input,.cform textarea{font-size:.9rem;padding:10px 12px;border-radius:11px}
  .navscroll a{font-size:.76rem;padding:6px 12px}
  .brand{font-size:.92rem}
  .back-btn{flex:0 0 auto;width:36px;height:36px;border-radius:50%;border:1px solid rgba(15,23,42,.12);background:transparent;color:inherit;font-size:1.05rem;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}
  .back-btn:active{transform:scale(.94)}

  /* v-pro20 : contact, rendez-vous, newsletter (sobres, lisibles) */
  .hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
  .sec-sub{margin:6px 0 0;color:var(--muted);font-size:.86rem}
  .contact-card{background:var(--card);color:var(--ink);border:1px solid var(--border);border-radius:18px;padding:20px 18px;gap:18px;box-shadow:var(--shadow)}
  .contact-card h2{font-size:clamp(1.2rem,3.4vw,1.55rem)}
  .contact-card p{font-size:.86rem;color:var(--muted);opacity:1;margin:6px 0 0}
  .contact-card .eyebrow{color:var(--accent-ink)!important;opacity:1!important}
  .contact-list{gap:8px}
  .contact-item{background:transparent;border:1px solid var(--border);color:var(--ink);padding:10px 12px;border-radius:12px;font-size:.84rem;font-weight:600;gap:10px;word-break:break-word}
  .contact-item svg{width:17px;height:17px;color:var(--accent-ink)}
  .contact-card .cform input,.contact-card .cform textarea{color:var(--ink);background:var(--bg);border:1px solid var(--border)}
  .contact-card .cform input::placeholder,.contact-card .cform textarea::placeholder{color:var(--muted)}
  .contact-card .cform input:focus,.contact-card .cform textarea:focus{border-color:var(--accent);background:var(--card)}
  .contact-card .socials a{color:var(--ink);border-color:var(--border);background:transparent}
  @media(min-width:860px){.contact-card{padding:28px 32px}}
  .fab-up{width:38px;height:38px}
  .book-card,.news-card{background:var(--card);border:1px solid var(--border);border-radius:18px;padding:18px;box-shadow:var(--shadow);max-width:560px}
  .bk-form{display:grid;gap:10px}
  .bk-form label{display:grid;gap:5px;font-size:.74rem;font-weight:700;color:var(--muted);letter-spacing:.02em}
  .bk-form input,.bk-form select,.bk-form textarea,.nl-form input{width:100%;font:inherit;font-size:.9rem;font-weight:500;color:var(--ink);background:var(--bg);border:1px solid var(--border);border-radius:11px;padding:10px 12px;outline:none}
  .bk-form input:focus,.bk-form select:focus,.bk-form textarea:focus,.nl-form input:focus{border-color:var(--accent);background:var(--card)}
  .bk-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .bk-note{margin:0;font-size:.74rem;color:var(--muted);text-align:center}
  .bk-done{text-align:center;display:grid;gap:8px;justify-items:center;padding:8px 0}
  .bk-done[hidden],.nl-ok[hidden],.bk-form[hidden],.nl-form[hidden]{display:none}
  .bk-ok{width:44px;height:44px;border-radius:50%;background:color-mix(in srgb,var(--wa) 16%,transparent);color:var(--wa);display:flex;align-items:center;justify-content:center}
  .bk-done h3{margin:0;font-size:1.05rem}.bk-done p{margin:0;font-size:.86rem;color:var(--muted)}
  .news-card{display:grid;gap:12px;max-width:none}
  ${panelCss}
  .news-card h3{margin:0;font-size:1.05rem}.news-card p{margin:4px 0 0;font-size:.82rem;color:var(--muted)}
  .nl-form{display:flex;gap:8px;flex-wrap:wrap}.nl-form input[type=email]{flex:1 1 180px;width:auto}
  .nl-ok{margin:0!important;display:flex;gap:6px;align-items:center;color:var(--wa)!important;font-weight:700}
  @media(min-width:760px){.news-card{grid-template-columns:1fr 1fr;align-items:center;padding:22px 26px}}
  #cn-toast{position:fixed;left:50%;bottom:84px;transform:translate(-50%,12px);background:#0f172a;color:#fff;font-size:.82rem;font-weight:600;padding:10px 16px;border-radius:12px;opacity:0;pointer-events:none;transition:.25s;z-index:80;max-width:88vw;text-align:center}
  #cn-toast.show{opacity:1;transform:translate(-50%,0)}

  /* v-pro21 : page plus compacte et plus sobre */
  .topbar-row{height:52px}
  .brand-logo{width:30px;height:30px;border-radius:9px}
  .brand{font-size:.88rem}
  .hero-inner{margin:14px 0 26px;padding:16px 16px;border-radius:18px;max-width:640px}
  @media(min-width:860px){.hero-inner{padding:26px 30px;margin:34px 0 46px}}
  .hero-logo{width:46px;height:46px;border-radius:13px;font-size:1.2rem;margin-bottom:12px;border-width:2px}
  .hero h1{font-size:clamp(1.25rem,4.4vw,1.9rem);line-height:1.2}
  .hero-tag{font-size:.88rem;margin-top:6px}
  .hero-actions{margin-top:14px;gap:8px}
  .btn{font-size:.8rem;padding:9px 15px;border-radius:10px}
  .hero-chips{margin-top:12px;gap:6px}
  .chip{font-size:.72rem;padding:5px 10px}
  .stats{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:-14px}
  .stat{flex:0 1 auto;min-width:104px;padding:8px 16px;border-radius:12px;display:flex;align-items:baseline;justify-content:center;gap:7px}
  .stat b{display:inline;font-size:1.05rem}
  .stat span{font-size:.7rem}
  .section{padding:30px 0}
  .section-head{margin-bottom:16px}
  .section-head h2,.about-text h2{font-size:clamp(1.1rem,3.2vw,1.45rem)}
  .contact-card{padding:16px 14px;gap:14px;border-radius:16px}
  .contact-card h2{font-size:1.15rem}
  .contact-card p{font-size:.8rem}
  .contact-item{padding:8px 11px;font-size:.8rem;border-radius:10px}
  .job{padding:12px;gap:12px;align-items:center}
  .job-img{width:64px;height:64px;border-radius:12px;object-fit:cover;flex:0 0 auto}
  .job-main{flex:1;min-width:0}
  .job h3{font-size:.95rem}
  .member img{width:56px;height:56px;border-radius:50%;object-fit:cover;margin-bottom:6px}
  ${DESIGN_CSS}
  ${shopMode ? shopCss(shopDark) + shopVariantCss(shopVariant) : LAYOUT_CSS[layoutName]}
  ${heroLight ? LIGHT_HERO_CSS : ''}
  ${flavorCss(TPL)}${siteCatalog && TPL.fp ? siteCatalog.fontCss(TPL.fp) : ''}
  ${TPL.pk ? PACK_CSS : ''}
  ${LEGAL_CSS}
  ${DETAIL_CSS}
  ${A11Y_CSS}
</style>
</head>
<body class="t-${siteType} lay-${layoutName}${mbarOn ? ' has-mbar' : ''}${shopMode ? ' shopv-' + shopVariant : ''}${heroLight ? ' hero-light' : ''}${dark ? ' tpl-dark' : ''}${packClasses(STRUCT_LAYOUTS.has(layoutName) && TPL.pk ? Object.assign({}, TPL.pk, { hr: 'n' }) : TPL.pk, shopMode)}">
${promoText ? `<div class="promo-bar" id="promo-bar"${promoUntil ? ` data-until="${escapeAttr(promoUntil)}"` : ''}><span>${escapeHtml(promoText)}</span>${promoUntil ? '<b id="promo-count"></b>' : ''}</div>` : ''}
<div class="progress" id="site-progress"></div>
${announcement ? `<div class="announce" id="site-announce">${escapeHtml(announcement)}<button type="button" onclick="document.getElementById('site-announce').remove()" aria-label="Fermer">×</button></div>` : ''}
<header class="topbar">
  <div class="container topbar-row">
    ${(opts.preview || opts.sample) ? `<button type="button" class="back-btn" id="site-back" aria-label="Retour"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg></button>` : ''}
    <a class="brand" href="${D ? escapeAttr(homeHref) : '#top'}">
      ${logoUrl ? `<img class="brand-logo" src="${escapeAttr(siteImg(logoUrl, 160))}" alt="">` : `<span class="brand-logo">${escapeHtml(initial)}</span>`}
      <span class="brand-name">${escapeHtml(site.businessName || '')}</span>
    </a>
    ${shopMode ? shopHeaderTools({ action: homeHref }) : ''}
    ${navLinks.length ? `<nav class="nav" aria-label="Navigation">${navLinks.map(([id, label]) => `<a href="${escapeAttr(navHref(id))}">${escapeHtml(label)}</a>`).join('')}</nav>` : ''}
  </div>
  ${navLinks.length ? `<nav class="navscroll" aria-label="Sections">${navLinks.map(([id, label]) => `<a href="${escapeAttr(navHref(id))}">${escapeHtml(label)}</a>`).join('')}</nav>` : ''}
</header>

<main id="top">
  ${D ? detailHtml : `<section class="hero${coverUrl ? ' has-cover' : ''}">
    ${coverUrl ? `<img class="hero-bg" ${imgAttrs(coverUrl, 1400, [800, 1400], '100vw', escapeAttr)} alt="" fetchpriority="high" decoding="async">` : ''}
    <div class="container">
      <div class="hero-inner">
        ${logoUrl ? `<img class="hero-logo" src="${escapeAttr(siteImg(logoUrl, 320))}" alt="${escapeAttr(site.businessName || '')}">` : ''}
        <h1>${escapeHtml(site.businessName || '')}</h1>
        ${site.tagline ? `<p class="hero-tag">${escapeHtml(site.tagline)}</p>` : ''}
        <div class="hero-actions">
          <a class="btn btn-primary" href="${escapeAttr(pStore ? panelHref : (customCtaUrl || mainCtaHref))}"${pStore ? ' data-panel="' + escapeAttr(slug) + '"' : ((customCtaUrl || waLink) ? ' target="_blank" rel="noopener"' : '')}>${(!pStore && waLink && !customCtaUrl) ? IC.wa : ''}${escapeHtml(pStore ? 'Commander maintenant' : TY.cta)}</a>
          ${bookingOn ? `<a class="btn btn-ghost" href="#site-sec-booking">Prendre rendez-vous ${IC.arrow}</a>` : (services.length ? `<a class="btn btn-ghost" href="#site-sec-services">${escapeHtml(TY.itemsTitle)} ${IC.arrow}</a>` : '')}
        </div>
        ${(pwaOn || opts.preview || opts.sample) ? '<button type="button" class="hero-install" hidden>Ajouter à l’écran d’accueil</button>' : ''}
        ${(ex.hoursOn || site.hours || site.address) ? `<div class="hero-chips">
          ${ex.hoursOn ? '<span class="open-badge" id="open-badge" hidden></span>' : ''}
          ${(site.hours && !ex.hoursOn) ? `<span class="chip">${IC.clock}${escapeHtml(site.hours)}</span>` : ''}
          ${site.address ? `<span class="chip">${IC.pin}${escapeHtml(site.address)}</span>` : ''}
        </div>` : ''}
      </div>
    </div>
  </section>

  <div class="container">
  ${stats.length ? `<div class="stats">${stats.map((x) => `<div class="stat reveal"><b data-count="${escapeAttr(x.value)}">${escapeHtml(x.value)}</b><span>${escapeHtml(x.label)}</span></div>`).join('')}</div>` : ''}
  ${mainSections}

  ${customSections.map((cs) => `
  <section class="section">
    <div class="section-head reveal"><h2>${escapeHtml(cs.title)}</h2></div>
    <div class="reveal" style="max-width:760px;color:var(--muted);font-size:1.02rem">${escapeHtml(cs.body).replace(/\n/g, '<br>')}</div>
  </section>`).join('')}

  ${blogPosts.length ? `
  <section class="section" id="site-sec-blog">
    <div class="section-head reveal"><span class="eyebrow">${blogPosts.length} publication${blogPosts.length > 1 ? 's' : ''}</span><h2>Actualités</h2></div>
    ${blogCategories.length ? `<div class="filters" id="site-blog-filters">
      <button type="button" class="filter-chip active" data-filter="all" onclick="filterSiteBlog('all',this)">Tout</button>
      ${blogCategories.map((c) => `<button type="button" class="filter-chip" data-filter="${escapeAttr(c)}" onclick="filterSiteBlog('${jsStr(c)}',this)">${escapeHtml(c)}</button>`).join('')}
    </div>` : ''}
    <div class="posts" id="site-blog-list">
    ${blogPosts.map((post, bi) => `
    <article class="post-card reveal" data-category="${escapeAttr(post.category || '')}">
      ${httpsUrl(post.imageUrl) ? `<img src="${escapeAttr(siteImg(httpsUrl(post.imageUrl), 900))}" alt="" loading="lazy" decoding="async" onclick="openSiteLightbox('${jsStr(siteImg(httpsUrl(post.imageUrl), 1600))}')">` : ''}
      <div class="post-body">
        ${post.category ? `<span class="post-category">${escapeHtml(post.category)}</span>` : ''}
        <h3>${postHref(bi) ? `<a class="item-link" href="${escapeAttr(postHref(bi))}">${escapeHtml(post.title)}</a>` : escapeHtml(post.title)}</h3>
        <p class="post-date">${new Date(post.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <p>${postHref(bi) ? escapeHtml(seoLib.cut(post.body, 220)) + ` <a class="read-more" href="${escapeAttr(postHref(bi))}">Lire la suite</a>` : escapeHtml(post.body).replace(/\n/g, '<br>')}</p>
      </div>
    </article>`).join('')}
    </div>
  </section>` : ''}

  ${testimonials.length ? `
  <section class="section" id="site-sec-testimonials">
    <div class="section-head reveal"><span class="eyebrow">${escapeHtml(TY.testiSub || 'Ils nous font confiance')}</span><h2>${escapeHtml(TY.testiTitle || 'Avis de clients')}</h2></div>
    <div class="testis">${testimonials.map((x) => `
      <figure class="testi reveal" style="margin:0">${IC.quote}
        <p>${escapeHtml(x.text)}</p>
        <figcaption class="testi-who"><span class="testi-av">${escapeHtml((x.name || '?').trim().charAt(0).toUpperCase())}</span>${escapeHtml(x.name)}</figcaption>
      </figure>`).join('')}</div>
  </section>` : ''}

  ${faq.length ? `
  <section class="section" id="site-sec-faq">
    <div class="section-head reveal"><span class="eyebrow">Besoin d'aide ?</span><h2>Questions fréquentes</h2></div>
    <div class="faq reveal">${faq.map((f) => `<details><summary>${escapeHtml(f.question)}</summary><p>${escapeHtml(f.answer).replace(/\n/g, '<br>')}</p></details>`).join('')}</div>
  </section>` : ''}

  ${bookingOn ? `
  <section class="section" id="site-sec-booking">
    <div class="section-head reveal"><span class="eyebrow">Réservation</span><h2>Prendre rendez-vous</h2>${bookingNote ? `<p class="sec-sub">${escapeHtml(bookingNote)}</p>` : ''}</div>
    <div class="book-card reveal">
      <form id="bk-form" class="bk-form" onsubmit="return cnBook(event)" novalidate>
        <input type="text" name="hp" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
        <label>Nom complet<input type="text" id="bk-name" maxlength="60" autocomplete="name" required></label>
        <label>Téléphone<input type="tel" id="bk-phone" maxlength="30" autocomplete="tel" placeholder="Avec l’indicatif du pays" aria-label="Téléphone avec l’indicatif du pays" required></label>
        ${services.length ? `<label>Service souhaité<select id="bk-service"><option value="">Choisir…</option>${services.slice(0, 40).map((sv) => `<option>${escapeHtml(sv.name)}</option>`).join('')}</select></label>` : ''}
        <div class="bk-row">
          <label>Date<input type="date" id="bk-date" required></label>
          <label>Heure<input type="time" id="bk-time" required></label>
        </div>
        <label>Précisions (facultatif)<textarea id="bk-msg" rows="2" maxlength="400"></textarea></label>
        <button class="btn btn-accent" type="submit" id="bk-btn">Demander ce rendez-vous</button>
        <p class="bk-note">Vous recevrez une confirmation de ${escapeHtml(site.businessName || 'notre équipe')}.</p>
      </form>
      <div class="bk-done" id="bk-done" hidden>
        <div class="bk-ok">${IC.check}</div>
        <h3>Demande envoyée</h3>
        <p id="bk-done-txt">Nous vous confirmons le rendez-vous très vite.</p>
        ${waLink ? `<a class="btn btn-primary" id="bk-wa" href="${escapeAttr(waLink)}" target="_blank" rel="noopener">${IC.wa} Confirmer sur WhatsApp</a>` : ''}
      </div>
    </div>
  </section>` : ''}

  ${hasContact ? `
  <section class="section" id="site-sec-contact">
    <div class="contact-card reveal">
      <div>
        <span class="eyebrow">Contact</span>
        <h2>${escapeHtml(CT[0])}</h2>
        <p>${escapeHtml(CT[1])}</p>
        <form class="cform" onsubmit="return sendSiteMessage(event)">
          <input type="text" name="hp" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true" id="cf-hp">
          <input type="text" id="cf-name" placeholder="Votre nom" aria-label="Votre nom" maxlength="60" autocomplete="name" required>
          <input type="text" id="cf-contact" placeholder="Votre téléphone ou e-mail" aria-label="Votre téléphone ou e-mail" maxlength="120" autocomplete="email">
          <textarea id="cf-msg" rows="3" placeholder="Votre message" aria-label="Votre message" maxlength="800" required></textarea>
          <button class="btn btn-primary" type="submit" id="cf-btn">${IC.mail} Envoyer le message</button>
        </form>
        ${SOCIAL_KEYS.some(([k]) => site.socialLinks && site.socialLinks[k]) ? `<div class="socials">
          ${SOCIAL_KEYS.filter(([k]) => site.socialLinks && site.socialLinks[k]).map(([k, label]) => `<a href="${escapeAttr(safeHttpUrl(site.socialLinks[k]))}" target="_blank" rel="noopener">${label}</a>`).join('')}
        </div>` : ''}
      </div>
      ${hasContactInfo ? `<div class="contact-list">
        ${site.address ? `<a class="contact-item" href="${escapeAttr(mapsLink)}" target="_blank" rel="noopener">${IC.pin}<span>${escapeHtml(site.address)}</span></a>` : ''}
        ${site.hours ? `<div class="contact-item">${IC.clock}<span>${escapeHtml(site.hours)}</span></div>` : ''}
        ${site.contactPhone ? `<a class="contact-item" href="tel:${escapeAttr(site.contactPhone)}">${IC.phone}<span>${escapeHtml(site.contactPhone)}</span></a>` : ''}
        ${site.contactEmail ? `<a class="contact-item" href="mailto:${escapeAttr(site.contactEmail)}">${IC.mail}<span>${escapeHtml(site.contactEmail)}</span></a>` : ''}
      </div>` : ''}
    </div>
  </section>` : ''}
  ${panelHtml(site)}
  ${newsletterOn ? `
  <section class="section" id="site-sec-newsletter">
    <div class="news-card reveal">
      <div><h3>${escapeHtml((site.newsletter && site.newsletter.title) ? String(site.newsletter.title).slice(0, 80) : 'Restez informé')}</h3><p>Recevez nos nouveautés et offres. Pas de spam, désinscription à tout moment.</p></div>
      <form id="nl-form" class="nl-form" onsubmit="return cnNews(event)" novalidate>
        <input type="text" name="hp" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
        <input type="email" id="nl-email" placeholder="Votre e-mail" aria-label="Votre e-mail" maxlength="120" autocomplete="email" required>
        <button class="btn btn-accent" type="submit" id="nl-btn">S'abonner</button>
      </form>
      <p class="nl-ok" id="nl-ok" hidden>${IC.check} Merci, vous êtes inscrit(e).</p>
    </div>
  </section>` : ''}
  </div>`}
</main>

<footer class="footer"><div class="container">
  ${footerHtml({ escapeHtml, escapeAttr, name: site.businessName || '', tagline: site.tagline || '', address: site.address, hours: site.hours, phone: site.contactPhone, email: site.contactEmail, navLinks, hrefBase: D ? homeHref : '' })}
  <div class="ft-bottom">
  <div class="footer-actions" style="margin:0">
    <button type="button" onclick="shareSite()">Partager ce site</button>
    <button type="button" onclick="shareSite('wa')">Envoyer sur WhatsApp</button>
    ${(pwaOn || opts.preview || opts.sample) ? '<button type="button" id="cn-install" hidden>Installer sur mon écran</button>' : ''}
    ${(site.contactPhone || site.contactEmail) ? `<button type="button" onclick="saveSiteContact()">Enregistrer le contact</button>` : ''}
  </div>
  ${opts.preview || opts.sample ? legal.links : legal.links.replace('</nav>', '<button type="button" data-lg="report">Signaler ce site</button></nav>')}
  <p>© ${new Date().getFullYear()} ${escapeHtml(site.businessName || '')}</p>
  </div>
</div></footer>
${mbarOn ? `<nav class="mbar" aria-label="Actions rapides">
  ${site.contactPhone ? `<a href="tel:${escapeAttr(site.contactPhone)}">${IC.phone}<span>Appeler</span></a>` : ''}
  ${waLink ? `<a class="mb-main" href="${escapeAttr(mainCtaHref)}" target="_blank" rel="noopener">${IC.wa}<span>WhatsApp</span></a>` : ''}
  ${mapsLink ? `<a href="${escapeAttr(mapsLink)}" target="_blank" rel="noopener">${IC.pin}<span>Itinéraire</span></a>` : ''}
</nav>` : ''}
${legal.dialogs}
${opts.preview || opts.sample ? '' : reportDialog}
${legal.js}


<div class="fab">
  <button type="button" class="fab-up" id="site-up" onclick="window.scrollTo({top:0})" aria-label="Haut de page">${IC.up}</button>
</div>
<div class="lightbox" id="site-lightbox" onclick="closeSiteLightbox()">
  <button type="button" class="lightbox-close" onclick="event.stopPropagation();closeSiteLightbox()" aria-label="Fermer">×</button>
  <img id="site-lightbox-img" src="" alt="">
</div>
${cartOn ? `<button type="button" id="cart-bar" aria-label="Ouvrir le panier"><span id="cart-bar-n"></span><span id="cart-bar-t"></span></button>
<div id="cart-sheet" role="dialog" aria-label="Mon panier"><div class="cs"><button type="button" class="cs-x" id="cart-x" aria-label="Fermer">×</button>
<div id="co-step1"><h3>Mon panier</h3><div id="cart-rows"></div><div class="cs-tot" id="cart-tot"></div>
${onlineOrder ? `<form id="co-form" novalidate autocomplete="on"><h4>Vos coordonnées</h4>
<input id="cart-name" maxlength="60" placeholder="Nom complet" aria-label="Nom complet" autocomplete="name" required>
<input id="co-phone" type="tel" maxlength="30" placeholder="Téléphone (WhatsApp de préférence)" aria-label="Téléphone (WhatsApp de préférence)" autocomplete="tel" required>
<input id="co-addr" maxlength="200" placeholder="Adresse de livraison" aria-label="Adresse de livraison" autocomplete="street-address">
<textarea id="cart-note" maxlength="300" rows="2" placeholder="Précision pour le vendeur (facultatif)" aria-label="Précision pour le vendeur (facultatif)"></textarea>
<h4>Mode de paiement</h4>
<div class="co-pay">${coPay.map((c, i) => `<label class="co-opt${i ? '' : ' on'}"><input type="radio" name="co-pay" value="${escapeAttr(c.k)}"${i ? '' : ' checked'}><span>${escapeHtml(c.label)}</span></label>`).join('')}</div>
${coPay.some((c) => c.k === 'cod') ? '<div class="co-info" data-for="cod" hidden>Vous réglez à la réception de votre commande.</div>' : ''}
${coPay.some((c) => c.k === 'momo') ? `<div class="co-info" data-for="momo" hidden><p style="margin:0 0 6px">Envoyez le montant total à l'un de ces numéros, puis indiquez la référence de la transaction.</p>${payCfg.momo.map((m) => `<div class="co-num"><div><b>${escapeHtml(m.op || 'Mobile Money')}</b>${m.name ? ` <span>${escapeHtml(m.name)}</span>` : ''}</div><button type="button" class="co-copy" data-num="${escapeAttr(m.num)}">${escapeHtml(m.num)}</button></div>`).join('')}</div>` : ''}
${coPay.filter((c) => c.url).map((c) => `<div class="co-info" data-for="${escapeAttr(c.k)}" hidden>Après validation, un bouton vous mènera vers la page de paiement sécurisée (${escapeHtml(c.label.replace(/^Payer avec /i, ''))}).</div>`).join('')}
${coPay.some((c) => c.k === 'whatsapp') ? '<div class="co-info" data-for="whatsapp" hidden>Le vendeur vous répond sur WhatsApp pour convenir du paiement.</div>' : ''}
<input id="co-ref" maxlength="40" placeholder="Référence de la transaction (facultatif)" aria-label="Référence de la transaction (facultatif)" hidden>
${payCfg.note ? `<p class="muted small" style="margin:8px 0 0">${escapeHtml(payCfg.note)}</p>` : ''}
${ex.cart.note ? `<p class="muted small" style="margin:6px 0">${escapeHtml(ex.cart.note)}</p>` : ''}
<input name="hp" class="co-hp" tabindex="-1" autocomplete="off" aria-hidden="true">
<button type="submit" class="cs-go main" id="co-btn">Valider la commande</button>
${waLink ? '<button type="button" class="cs-alt" id="cart-go">Ou commander sur WhatsApp</button>' : ''}</form>`
: `<input id="cart-name" maxlength="60" placeholder="Votre nom (facultatif)" aria-label="Votre nom (facultatif)" autocomplete="name"><textarea id="cart-note" maxlength="200" rows="2" placeholder="Adresse de livraison ou précision (facultatif)" aria-label="Adresse de livraison ou précision (facultatif)"></textarea>
${ex.cart.note ? `<p class="muted small" style="margin:6px 0">${escapeHtml(ex.cart.note)}</p>` : ''}<button type="button" class="cs-go" id="cart-go">Envoyer ma commande sur WhatsApp</button>`}</div>
${onlineOrder ? `<div id="co-done" class="co-done" hidden><div class="co-ok">${IC.check}</div><h3>Commande envoyée</h3><p class="muted" style="margin:0">Numéro de commande</p><div class="co-ref" id="co-done-ref"></div><p style="margin:4px 0 12px"><b id="co-done-tot"></b></p><div id="co-done-info"></div>
<a class="cs-go main" id="co-paylink" href="#" target="_blank" rel="noopener" hidden>Payer maintenant</a>
<a class="cs-alt" id="co-wa" href="#" target="_blank" rel="noopener" hidden>Écrire au vendeur sur WhatsApp</a>
<button type="button" class="cs-alt" id="co-close">Continuer mes achats</button></div>` : ''}
</div></div>` : ''}
<script>
document.documentElement.classList.add('js');
(function(){
  var b=document.getElementById('site-back');
  if(b)b.addEventListener('click',function(){
    if(window.parent&&window.parent!==window){try{window.parent.postMessage({cnPreviewBack:1},'*')}catch(e){}return}
    var same=false;try{same=document.referrer&&new URL(document.referrer).origin===location.origin}catch(e){}
    if(same&&history.length>1)history.back();else location.href='/';
  });
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href^="#"]');
    if(!a)return;
    var id=a.getAttribute('href').slice(1);
    var el=id?document.getElementById(id):document.getElementById('top');
    e.preventDefault();
    if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
  });
})();
function openSiteLightbox(src){var b=document.getElementById('site-lightbox');document.getElementById('site-lightbox-img').src=src;b.classList.add('open')}
function closeSiteLightbox(){document.getElementById('site-lightbox').classList.remove('open')}
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeSiteLightbox()});
function filterSiteBlog(cat,btn){
  document.querySelectorAll('#site-blog-filters .filter-chip').forEach(function(c){c.classList.remove('active')});
  btn.classList.add('active');
  document.querySelectorAll('#site-blog-list .post-card').forEach(function(card){card.style.display=(cat==='all'||card.dataset.category===cat)?'':'none'});
}
(function(){
  var els=document.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in')});}
  else{var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{threshold:0,rootMargin:'0px 0px -6% 0px'});els.forEach(function(e){io.observe(e)});}
  try{var links=[].slice.call(document.querySelectorAll('.topbar a[href^="#"]')).filter(function(a){return a.getAttribute('href').length>1});
  if(links.length&&'IntersectionObserver' in window){var sec={};links.forEach(function(a){var t=document.getElementById(a.getAttribute('href').slice(1));if(t)sec[t.id]=t});
  var ob=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){links.forEach(function(a){a.classList.toggle('on',a.getAttribute('href')==='#'+x.target.id)})}})},{rootMargin:'-30% 0px -60% 0px'});
  Object.keys(sec).forEach(function(k){ob.observe(sec[k])})}}catch(e){}
  document.addEventListener('error',function(ev){var t=ev.target;if(!t||t.tagName!=='IMG')return;if(t.srcset&&!t.getAttribute('data-retry')){t.setAttribute('data-retry','1');var u=t.getAttribute('src');t.removeAttribute('srcset');t.removeAttribute('sizes');if(u){t.src=u;return}}if(t.id!=='site-lightbox-img')t.classList.add('img-bad')},true);
  var up=document.getElementById('site-up');var pr=document.getElementById('site-progress');
  function onScroll(){var y=window.scrollY;up.classList.toggle('show',y>600);var h=document.documentElement.scrollHeight-window.innerHeight;pr.style.width=(h>0?Math.min(100,y/h*100):0)+'%'}
  window.addEventListener('scroll',onScroll,{passive:true});onScroll();
  document.querySelectorAll('[data-count]').forEach(function(el){
    var raw=el.getAttribute('data-count');var m=raw.match(/^(\\D*)(\\d{1,9})(\\D*)$/);if(!m)return;
    var num=parseInt(m[2],10);if(!isFinite(num)||num>1e9)return;
    var done=false;var run=function(){if(done)return;done=true;var t0=null;(function f(t){if(!t0)t0=t;var k=Math.min(1,(t-t0)/1400);var e=1-Math.pow(1-k,3);el.textContent=m[1]+Math.round(num*e).toLocaleString('fr-FR')+m[3];if(k<1)requestAnimationFrame(f)})(performance.now())};
    if('IntersectionObserver' in window){var o=new IntersectionObserver(function(en){if(en[0].isIntersecting){run();o.disconnect()}});o.observe(el)}else run();
  });
})();
var SITE_EX=${JSON.stringify({ hoursOn: ex.hoursOn, tz: ex.tz, week: ex.week }).replace(/</g, '\\u003c')};
${openStatus.toString()}
(function(){var b=document.getElementById('open-badge');if(!b||!SITE_EX.hoursOn)return;
function upd(){var r=openStatus(SITE_EX.week,SITE_EX.tz,Date.now());b.textContent=r.label;b.className='open-badge '+(r.open?'on':'off');b.hidden=false}upd();setInterval(upd,60000)})();
${shopMode ? SHOP_JS : ''}
${cartOn ? `var CART_ITEMS=${JSON.stringify(cartData).replace(/</g, '\\u003c')};var CO_ON=${onlineOrder ? 'true' : 'false'};var CO_GW=${JSON.stringify(coPay.reduce((o, c) => { if (c.url) o[c.k] = { u: c.url, l: c.label }; return o; }, {})).replace(/</g, '\\u003c')};
(function(){var Q={},bar=document.getElementById('cart-bar'),sh=document.getElementById('cart-sheet');if(!bar||!sh)return;
function fmt(n){return (Math.round(n*100)/100).toLocaleString('fr-FR')}
function totals(){var c='',mixed=false,sum=0,n=0;Object.keys(Q).forEach(function(i){var q=Q[i],it=CART_ITEMS[i];if(!q||!it)return;n+=q;if(it.a){if(!c)c=it.c;else if(c!==it.c)mixed=true;sum+=it.a*q}});return {n:n,sum:sum,cur:c,mixed:mixed}}
function draw(){var t=totals();bar.classList.toggle('show',t.n>0);document.body.classList.toggle('cart-on',t.n>0);var tn=document.getElementById('cart-top-n');if(tn){tn.textContent=t.n;tn.hidden=!t.n}document.getElementById('cart-bar-n').textContent='Panier · '+t.n+' article'+(t.n>1?'s':'');document.getElementById('cart-bar-t').textContent=t.mixed||!t.sum?'Voir':fmt(t.sum)+(t.cur?' '+t.cur:'');
var h='';Object.keys(Q).forEach(function(i){var q=Q[i],it=CART_ITEMS[i];if(!q||!it)return;h+='<div class="cs-row"><div><b></b><small></small></div><div class="cs-q"><button type="button" data-d="-1" data-i="'+i+'" aria-label="Retirer un">−</button><span>'+q+'</span><button type="button" data-d="1" data-i="'+i+'" aria-label="Ajouter un">+</button></div></div>'});
var rows=document.getElementById('cart-rows');rows.innerHTML=h;var k=0;Object.keys(Q).forEach(function(i){if(!Q[i]||!CART_ITEMS[i])return;var r=rows.children[k++];r.querySelector('b').textContent=CART_ITEMS[i].n;r.querySelector('small').textContent=CART_ITEMS[i].p});
document.getElementById('cart-tot').innerHTML='<span>Total</span><span></span>';document.getElementById('cart-tot').lastChild.textContent=t.mixed?'selon les articles':(t.sum?fmt(t.sum)+(t.cur?' '+t.cur:''):'')}
function showStep(done){var s1=document.getElementById('co-step1'),dn=document.getElementById('co-done');if(!dn)return;s1.hidden=!!done;dn.hidden=!done}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('.cart-add');if(a){var i=a.getAttribute('data-i');Q[i]=(Q[i]||0)+1;draw();a.textContent='Ajouté';setTimeout(function(){a.textContent='+ Ajouter au panier'},900);return}
var d=e.target.closest&&e.target.closest('[data-d]');if(d){var j=d.getAttribute('data-i');Q[j]=Math.max(0,(Q[j]||0)+parseInt(d.getAttribute('data-d'),10));draw();if(!totals().n)sh.classList.remove('open')}});
bar.addEventListener('click',function(){if(!totals().n){cnToast('Votre panier est vide.');return}showStep(false);sh.classList.add('open')});document.getElementById('cart-x').addEventListener('click',function(){sh.classList.remove('open')});sh.addEventListener('click',function(e){if(e.target===sh)sh.classList.remove('open')});
var go=document.getElementById('cart-go');
if(go)go.addEventListener('click',function(){var t=totals();if(!t.n)return;var L=['Bonjour, je souhaite commander :'];Object.keys(Q).forEach(function(i){if(Q[i]&&CART_ITEMS[i])L.push('- '+Q[i]+' × '+CART_ITEMS[i].n+(CART_ITEMS[i].p?' ('+CART_ITEMS[i].p+')':''))});
if(!t.mixed&&t.sum)L.push('Total : '+fmt(t.sum)+(t.cur?' '+t.cur:''));var nm=document.getElementById('cart-name').value.trim(),nt=document.getElementById('cart-note').value.trim();if(nm)L.push('Nom : '+nm);if(nt)L.push('Précision : '+nt);
window.open(SITE_WA+'?text='+encodeURIComponent(L.join('\\n')),'_blank','noopener')});
var ct=document.getElementById('cart-top');if(ct)ct.addEventListener('click',function(){bar.click()});
var form=document.getElementById('co-form');
if(CO_ON&&form){
var g=function(id){var e=document.getElementById(id);return e?e.value.trim():''};
function payVal(){var r=form.querySelector('input[name=co-pay]:checked');return r?r.value:''}
function syncPay(){var v=payVal();[].forEach.call(form.querySelectorAll('.co-opt'),function(l){l.classList.toggle('on',l.querySelector('input').checked)});[].forEach.call(form.querySelectorAll('.co-info'),function(x){x.hidden=x.getAttribute('data-for')!==v});var rf=document.getElementById('co-ref');if(rf)rf.hidden=v!=='momo'}
form.addEventListener('change',syncPay);syncPay();
try{var sv=JSON.parse(localStorage.getItem('cn_co')||'{}');if(sv.name)document.getElementById('cart-name').value=sv.name;if(sv.phone)document.getElementById('co-phone').value=sv.phone;if(sv.address)document.getElementById('co-addr').value=sv.address}catch(x){}
form.addEventListener('click',function(e){var c=e.target.closest&&e.target.closest('.co-copy');if(!c)return;var v=c.getAttribute('data-num');try{navigator.clipboard.writeText(v);cnToast('Numéro copié.')}catch(x){cnToast(v)}});
form.addEventListener('submit',function(e){e.preventDefault();var t=totals();if(!t.n)return;
var lines=[];Object.keys(Q).forEach(function(i){if(Q[i]&&CART_ITEMS[i])lines.push({i:parseInt(i,10),n:CART_ITEMS[i].n,q:Q[i]})});
var p={type:'order',lines:lines,name:g('cart-name'),phone:g('co-phone'),address:g('co-addr'),note:g('cart-note'),pay:payVal(),payRef:g('co-ref'),hp:form.hp.value};
if(!p.name){cnToast('Indiquez votre nom.');return}
if(p.phone.replace(/\\D/g,'').length<6){cnToast('Indiquez un numéro de téléphone valide.');return}
var total=t.mixed||!t.sum?'':fmt(t.sum)+(t.cur?' '+t.cur:'');
cnSend(p,document.getElementById('co-btn'),function(j){
try{localStorage.setItem('cn_co',JSON.stringify({name:p.name,phone:p.phone,address:p.address}))}catch(x){}
document.getElementById('co-done-ref').textContent=j.ref||'';document.getElementById('co-done-tot').textContent=j.total?'Total : '+j.total:total;
var box=document.getElementById('co-done-info');box.innerHTML='';var inf=form.querySelector('.co-info[data-for="'+p.pay+'"]');if(inf){var cp=inf.cloneNode(true);cp.hidden=false;box.appendChild(cp)}
var pl=document.getElementById('co-paylink'),gw=CO_GW[p.pay];pl.hidden=!gw;if(gw){pl.href=gw.u.replace(/\\{(amount|currency|ref)\\}/g,function(m,k){return encodeURIComponent(k==='amount'?(j.amount||''):k==='currency'?(j.iso||''):(j.ref||''))});pl.textContent='Payer maintenant avec '+gw.l.replace(/^Payer avec /i,'')}
var wb=document.getElementById('co-wa');if(SITE_WA){wb.hidden=false;wb.href=SITE_WA+'?text='+encodeURIComponent('Bonjour, je viens de passer la commande '+(j.ref||'')+(p.pay==='momo'&&p.payRef?' (paiement Mobile Money, référence '+p.payRef+')':'')+'.')}else wb.hidden=true;
Q={};draw();showStep(true);sh.classList.add('open')})});
document.getElementById('co-close').addEventListener('click',function(){sh.classList.remove('open');showStep(false)});
}})();` : ''}
setTimeout(function(){if(SITE_PREVIEW||!SITE_LEAD||SITE_LEAD.kind!=='site')return;
function hit(ev){try{var b=JSON.stringify({action:'hit',id:SITE_LEAD.id,ev:ev});if(navigator.sendBeacon)navigator.sendBeacon('/api/render-site',new Blob([b],{type:'application/json'}));else fetch('/api/render-site',{method:'POST',headers:{'Content-Type':'application/json'},body:b,keepalive:true})}catch(e){}}
try{var k='cnv_'+SITE_LEAD.id;if(!sessionStorage.getItem(k)){sessionStorage.setItem(k,'1');hit('view')}}catch(e){hit('view')}
document.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest)return;var a=t.closest('a[href]');
if(a){var h=a.getAttribute('href')||'';if(/wa\\.me|whatsapp/i.test(h))hit('wa');else if(/^tel:/i.test(h))hit('call');else if(/maps\\.|goo\\.gl\\/maps|geo:/i.test(h))hit('map')}
if(t.closest('#cart-go')||t.closest('#co-btn'))hit('cart');if(t.closest('[onclick*="shareSite"]'))hit('share')})},0);
var SITE_WA=${JSON.stringify(waLink || '').replace(/</g, '\\u003c')};
document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[data-panel]');if(a&&window.parent!==window){e.preventDefault();try{window.parent.postMessage({cnStore:a.getAttribute('data-panel')},location.origin);}catch(x){}}});
var SITE_MAIL=${JSON.stringify(site.contactEmail || '').replace(/</g, '\\u003c')};
var SITE_NAME=${JSON.stringify(site.businessName || '').replace(/</g, '\\u003c')};
var SITE_TEL=${JSON.stringify(site.contactPhone || site.contactWhatsapp || '').replace(/</g, '\\u003c')};
var SITE_LEAD=${JSON.stringify(lead).replace(/</g, '\\u003c')};var SITE_PREVIEW=${opts.preview ? 'true' : 'false'};
window.__cnT0=Date.now();
${humanCheck ? humanCheck.CLIENT_JS : ''}
function cnToast(t){var d=document.getElementById('cn-toast');if(!d){d=document.createElement('div');d.id='cn-toast';document.body.appendChild(d)}d.textContent=window.cnT?window.cnT(t):t;d.className='show';clearTimeout(window.__tt);window.__tt=setTimeout(function(){d.className=''},3200)}
function cnSend(payload,btn,ok){
  if(SITE_PREVIEW||!SITE_LEAD){cnToast('Aperçu : l\u2019envoi est actif sur la page publiée.');return false}
  var old=btn.textContent;btn.disabled=true;btn.textContent='Envoi…';
  payload.kind=SITE_LEAD.kind;payload.id=SITE_LEAD.id;payload.action='lead';payload.t=Date.now()-(window.__cnT0||Date.now());
  var tk=window.cnAuthToken?window.cnAuthToken():null;
  var hv=window.cnHuman?window.cnHuman.get().catch(function(){return {}}):Promise.resolve({});
  Promise.all([Promise.resolve(tk).catch(function(){return ''}),hv]).then(function(a){
   var t=a[0],pf=a[1]||{};if(pf.h){payload.h=pf.h;payload.hn=pf.hn}
   var h={'Content-Type':'application/json'};if(t&&payload.type==='order')h.Authorization='Bearer '+t;
   return fetch('/api/render-site',{method:'POST',headers:h,body:JSON.stringify(payload)})})
   .then(function(r){return r.json().catch(function(){return {}}).then(function(j){return {ok:r.ok,j:j}})})
   .then(function(x){btn.disabled=false;btn.textContent=old;if(x.ok&&x.j.success){ok(x.j)}else{cnToast(x.j.error||'Envoi impossible, réessayez.')}})
   .catch(function(){btn.disabled=false;btn.textContent=old;cnToast('Connexion impossible, réessayez.')});
  return false}
(function(){var d=document.getElementById('bk-date');if(d){var t=new Date();t.setMinutes(t.getMinutes()-t.getTimezoneOffset());d.min=t.toISOString().slice(0,10)}})();
function cnBook(e){e.preventDefault();var f=document.getElementById('bk-form'),g=function(i){var el=document.getElementById(i);return el?el.value.trim():''};
  var p={type:'appointment',name:g('bk-name'),phone:g('bk-phone'),service:g('bk-service'),date:g('bk-date'),time:g('bk-time'),message:g('bk-msg'),hp:f.hp.value};
  if(!p.name||p.phone.length<6||!p.date||!p.time){cnToast('Remplissez nom, téléphone, date et heure.');return false}
  return cnSend(p,document.getElementById('bk-btn'),function(){f.hidden=true;document.getElementById('bk-done').hidden=false;
    var wa=document.getElementById('bk-wa');if(wa)wa.href=SITE_WA+'?text='+encodeURIComponent('Bonjour, je viens de demander un rendez-vous le '+p.date+' à '+p.time+' (au nom de '+p.name+').')})}
function cnNews(e){e.preventDefault();var f=document.getElementById('nl-form');var em=document.getElementById('nl-email').value.trim();
  if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}$/.test(em)){cnToast('Adresse e-mail invalide.');return false}
  return cnSend({type:'newsletter',email:em,hp:f.hp.value},document.getElementById('nl-btn'),function(){f.hidden=true;document.getElementById('nl-ok').hidden=false})}
${panelJs(site)}
function sendSiteMessage(e){e.preventDefault();var g=function(i){var el=document.getElementById(i);return el?el.value.trim():''};var n=g('cf-name'),m=g('cf-msg'),c=g('cf-contact');
  if(!n||m.length<3){cnToast('Renseignez votre nom et votre message.');return false}
  var f=e.target;
  return cnSend({type:'message',name:n,contact:c,message:m,hp:g('cf-hp')},document.getElementById('cf-btn'),function(){f.reset();cnToast('Message envoyé. Nous vous répondons rapidement.')})}
(function(){var b=document.getElementById('promo-bar');if(!b||!b.getAttribute('data-until'))return;var c=document.getElementById('promo-count');var end=new Date(b.getAttribute('data-until')+'T23:59:59').getTime();function tick(){var d=end-Date.now();if(d<=0){b.style.display='none';return}var j=Math.floor(d/864e5),h=Math.floor(d%864e5/36e5),m=Math.floor(d%36e5/6e4);if(c)c.textContent=(j>0?j+' j ':'')+h+' h '+m+' min';setTimeout(tick,30000)}tick()})();
function shareSite(w){var u=location.href;if(w==='wa'){window.open('https://wa.me/?text='+encodeURIComponent(SITE_NAME+' '+u),'_blank','noopener');return}if(navigator.share){navigator.share({title:SITE_NAME,url:u}).catch(function(){})}else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){cnToast('Lien copié')},function(){cnToast(u)})}else{cnToast(u)}}
function saveSiteContact(){var v='BEGIN:VCARD\\nVERSION:3.0\\nFN:'+SITE_NAME.replace(/[\\n;]/g,' ')+'\\nORG:'+SITE_NAME.replace(/[\\n;]/g,' ')+(SITE_TEL?'\\nTEL:'+SITE_TEL.replace(/[^0-9+]/g,''):'')+(SITE_MAIL?'\\nEMAIL:'+SITE_MAIL:'')+'\\nEND:VCARD';
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([v],{type:'text/vcard'}));a.download='contact.vcf';document.body.appendChild(a);a.click();a.remove()}
</script>
<script>window.__CN_SITE=${JSON.stringify({ v: 1, kind: lead ? lead.kind : '', id: lead ? lead.id : '', slug, base: basePath, host: opts.host || '', pwa: !!pwaOn, co: !!(cartOn && onlineOrder), type: siteType, preview: !!opts.preview, sample: !!opts.sample, lang: ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'].includes(opts.lang) ? opts.lang : 'fr', name: site.businessName || '', accent, tx: typeTexts(siteType), fr: [TYPES[siteType].cta, TYPES[siteType].itemsTitle, TYPES[siteType].itemsSub, TYPES[siteType].itemBtn, TYPES[siteType].aboutTitle, TYPES[siteType].galleryTitle, TYPES[siteType].itemsTitle.replace(/^(Nos|Notre|Mes)\s+/i, '').replace(/^./, (c) => c.toUpperCase())] }).replace(/</g, '\\u003c')};</script>
<script src="/site-runtime.js?v=${RUNTIME_V}" defer></script>
</body></html>`;
  return html;
}

async function renderSitePage(req, res, slug, detail, host) {
  // Nom de domaine personnalisé (ex. ceciana.com) : le site est servi à la racine du domaine, sans « /s/… » ni mention de la plateforme.
  const rawHost = host ? String(host).toLowerCase().replace(/:\d+$/, '') : '';
  const domain = rawHost ? normalizeDomain(rawHost) : '';
  if (rawHost && !domain) return siteNotFoundPage(res);
  if (!domain && !/^[a-z0-9-]{3,30}$/.test(slug)) return siteNotFoundPage(res);
  // « www.ceciana.com » renvoie vers « ceciana.com » (une seule adresse officielle).
  if (domain && /^www\./.test(rawHost)) {
    res.setHeader('Location', 'https://' + domain + '/');
    return res.status(308).end();
  }

  let site, ownerUid;
  try {
    let hit = null;
    if (domain) hit = await siteByDomain(domain);
    else { const snap = await db.collection('mini_sites').where('slug', '==', slug).limit(1).get(); if (!snap.empty) hit = { id: snap.docs[0].id, data: snap.docs[0].data() }; }
    if (!hit || hit.data.status !== 'published') return siteNotFoundPage(res);
    site = hit.data;
    if (domain) slug = String(site.slug || '');
    // Publication en ligne reservee au Pack Pro : sans Pack actif, le site reste prive.
    if (hit.id !== ADMIN_UID_RS && (!siteIsPremiumActive(site, 'publish') || staffHidden(hit.id))) return siteNotFoundPage(res);
    ownerUid = hit.id;
    // Le propriétaire de l'application voit son propre site sans les plafonds du forfait gratuit.
    if (ownerUid === ADMIN_UID_RS) site = Object.assign({}, site, { premium: true, premiumUntil: '2099-12-31T00:00:00.000Z' });
  } catch (e) {
    console.error('[render-site] Firestore:', e.message);
    return unavailablePage(res, true);   // panne passagère : « revient dans un instant » (503), pas « introuvable » : le site garde sa place dans Google
  }
  // Page demandée par le propriétaire (espace ou « voir mon site » juste après une publication) : toujours à jour, jamais comptée comme une visite.
  const fresh = req.query.fresh !== undefined || req.query.espace !== undefined;

  // Incremente le compteur de vues, sans jamais bloquer ni faire echouer
  // l'affichage de la page si cette ecriture secondaire rate.
  if (!fresh && !detail) db.collection('mini_sites').doc(ownerUid).update({
    viewsCount: admin.firestore.FieldValue.increment(1)
  }).catch(() => {});

  let panelStore = null;
  if (site.mpanel && site.mpanel.on) { try { panelStore = await managedPanel.publicStore(slug); } catch (e) { panelStore = null; } }
  // Site de croissance : le visiteur arrive directement dans la boutique du panel (les moteurs de recherche gardent la vitrine).
  if (panelStore && !/bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview/i.test(String(req.headers['user-agent'] || '')) && req.query.vitrine !== '1') {
    const rq = String(req.query.ref || ''), refQ = /^[A-Za-z0-9_-]{6,128}$/.test(rq) ? '&ref=' + rq : '';
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Location', '/panel/' + encodeURIComponent(slug) + (refQ ? '?ref=' + refQ.slice(5) : ''));
    return res.status(302).end();
  }
  const html = buildSiteHtml(site, slug, Object.assign({ lead: { kind: 'site', id: ownerUid }, panelStore, detail }, domain ? { canonical: 'https://' + domain, basePath: '', host: domain } : {}));
  if (html === null) return detailNotFound(res, slug);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  // Rapide (mis en cache un court moment sur le reseau de Vercel) mais
  // jamais perimé longtemps : "stale-while-revalidate" sert une version en
  // cache instantanement pendant qu'une version fraiche se prepare derriere.
  res.setHeader('Cache-Control', fresh ? 'private, no-store' : 'public, max-age=30, s-maxage=120, stale-while-revalidate=300');
  // Empreinte de la page : si le visiteur (ou le réseau) a déjà exactement cette version, on répond « 304 » sans renvoyer les 150 Ko.
  if (!fresh && req.method === 'GET') {
    const etag = 'W/"' + crypto.createHash('sha1').update(html).digest('hex').slice(0, 20) + '"';
    res.setHeader('ETag', etag);
    const inm = String(req.headers['if-none-match'] || '');
    if (inm && inm.split(',').some((t) => t.trim() === etag || t.trim() === '*')) return res.status(304).end();
  }
  return res.status(200).send(html);
}


// ---- Page web publique d'une ENTREPRISE (section "Entreprises" de l'application) ----
// Reservee aux entreprises Pro : /e/<uid>. Reutilise exactement le meme rendu que
// les sites, a partir de la fiche "businesses/{uid}" + avis clients reels + abonnes.
function businessIsProActive(b, key) {
  if (b && b.pro && b.proUntil && new Date(b.proUntil).getTime() > Date.now()) return true;
  const g = key && b && b.featureGrants && b.featureGrants[key];
  return !!(g && new Date(g).getTime() > Date.now());
}

async function renderBusinessPage(req, res, id) {
  if (!/^[A-Za-z0-9_-]{10,60}$/.test(id)) return notFoundPage(res);
  let b, reviews = [], followers = 0;
  try {
    const doc = await db.collection('businesses').doc(id).get();
    if (!doc.exists) return notFoundPage(res);
    b = doc.data();
    if (b.status !== 'active' || !businessIsProActive(b, 'web')) return notFoundPage(res);
    const [rv, fl] = await Promise.all([
      db.collection('public_reviews').where('targetType', '==', 'business').where('targetId', '==', id).limit(60).get(),
      db.collection('follows').where('followedUid', '==', id).limit(1000).get()
    ]);
    reviews = rv.docs.map((d) => d.data()).filter((r) => r.comment || r.rating);
    followers = fl.size;
  } catch (e) {
    console.error('[render-site] business:', e.message);
    return notFoundPage(res);
  }
  db.collection('businesses').doc(id).update({ viewsCount: admin.firestore.FieldValue.increment(1) }).catch(() => {});

  const rated = reviews.filter((r) => r.rating);
  const avg = rated.length ? rated.reduce((a, r) => a + (r.rating || 0), 0) / rated.length : 0;
  const year = parseInt(b.foundedYear, 10);
  const years = (year > 1900 && year <= new Date().getFullYear()) ? new Date().getFullYear() - year : 0;
  const stats = [];
  if (followers > 0) stats.push({ value: String(followers), label: followers > 1 ? 'Abonnés' : 'Abonné' });
  if (rated.length) stats.push({ value: avg.toFixed(1) + '/5', label: `Note (${rated.length} avis)` });
  if (years > 0) stats.push({ value: years + ' ans', label: 'D’expérience' });
  if (b.teamSize) stats.push({ value: String(b.teamSize), label: 'Collaborateurs' });

  const customSections = [];
  const legal = [];
  if (year) legal.push(`Fondée en ${year}`);
  if (b.legalId) legal.push(`N° d'enregistrement : ${b.legalId}`);
  if (b.languages) legal.push(`Langues : ${b.languages}`);
  if (legal.length) customSections.push({ title: 'Informations sur l’entreprise', body: legal.join('\n') });
  if (Array.isArray(b.branches) && b.branches.length) customSections.push({ title: 'Nos agences', body: b.branches.filter((x) => x && x.name).map((x) => `${x.name}${x.address ? ' — ' + x.address : ''}${x.phone ? ' · ' + x.phone : ''}`).join('\n') });
  if (Array.isArray(b.awards) && b.awards.length) customSections.push({ title: 'Distinctions et certifications', body: b.awards.filter(Boolean).join('\n') });

  const site = {
    slug: 'e-' + id.slice(0, 8),
    siteType: 'entreprise',
    template: 'classique',
    accentColor: /^#[0-9a-fA-F]{6}$/.test(String(b.brandColor || '')) ? b.brandColor : null,
    businessName: b.businessName,
    tagline: b.tagline || '',
    aboutText: b.description || '',
    announcement: b.announcement || '',
    logoUrl: b.logoUrl, coverImageUrl: b.coverImageUrl,
    services: Array.isArray(b.catalog) ? b.catalog : [],
    gallery: Array.isArray(b.gallery) ? b.gallery : [],
    contactWhatsapp: b.whatsapp, contactPhone: b.phone, contactEmail: b.email,
    address: b.address, hours: b.hours,
    socialLinks: { facebook: b.facebookUrl, tiktok: b.tiktokUrl, instagram: b.instagramUrl, youtube: b.youtubeUrl, linkedin: b.linkedinUrl, website: b.website },
    faq: Array.isArray(b.faq) ? b.faq : [],
    testimonials: reviews.filter((r) => r.comment).slice(0, 12).map((r) => ({ name: r.authorName || 'Client', text: r.comment })),
    customSections, stats,
    booking: b.booking && typeof b.booking === 'object' ? b.booking : null,
    newsletter: b.newsletter && typeof b.newsletter === 'object' ? b.newsletter : null,
    team: Array.isArray(b.team) ? b.team : [],
    media: Array.isArray(b.media) ? b.media : [],
    jobs: Array.isArray(b.jobs) ? b.jobs : [],
    partners: Array.isArray(b.partners) ? b.partners : [],
    timeline: Array.isArray(b.timeline) ? b.timeline : [],
    status: 'published'
  };
  const html = buildSiteHtml(site, site.slug, { forcePremium: true, pagePath: `/e/${encodeURIComponent(id)}`, ctaLabel: b.ctaLabel, lead: { kind: 'biz', id } });
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(html);
}


/* ---------- Partage : page publique avec aperçu riche (photo, titre, détails, marque Coeurnoh Universe) ----------
   Adresse : /p/<type>/<id>  (voir vercel.json). Les réseaux sociaux (WhatsApp, Facebook, Telegram, X…) lisent les balises
   Open Graph ; une personne qui clique est envoyée directement dans l'application (/?go=<type>:<id>). Dans le même fichier
   que le reste pour rester sous la limite de 12 fonctions serverless. Lecture seule : rien n'est écrit. */
const SHARE_KINDS = {
  pub: { col: 'publications', live: (d) => d.status === 'published' },
  job: { col: 'job_offers', live: (d) => d.status === 'active' },
  event: { col: 'events', live: (d) => d.status === 'active' },
  travel: { col: 'travel_spots', live: (d) => d.status === 'active' },
  immo: { col: 'properties', live: (d) => d.status !== 'archive' },
  course: { col: 'courses', live: (d) => d.status === 'active' },
  contest: { col: 'contests', live: (d) => d.status === 'approved' }
};
const SHARE_BADGE = { pub: 'Publication', job: 'Offre d’emploi', event: 'Événement', travel: 'Voyage et tourisme', immo: 'Immobilier', course: 'Cours', contest: 'Concours' };
function shareClean(v, n) { return String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
function shareMoney(v, cur) {
  const n = Number(v); if (!Number.isFinite(n) || n <= 0) return '';
  const c = String(cur || 'USD').toUpperCase();
  return (c === 'USD' ? n.toLocaleString('fr-FR') + ' $' : n.toLocaleString('fr-FR') + ' ' + c);
}
function shareImage(u) {
  const x = String(u || '');
  if (!/^https:\/\//i.test(x)) return '';
  // Cloudinary : recadrage 1200x630 pour un bel aperçu sur tous les réseaux
  const m = x.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/i);
  if (m && !/^(c_|w_|h_|f_|q_)/.test(m[2])) return m[1] + 'c_fill,w_1200,h_630,q_auto,f_jpg/' + m[2];
  return x;
}
function shareInfo(kind, d) {
  const first = (a) => (Array.isArray(a) && a.length ? (typeof a[0] === 'string' ? a[0] : (a[0] && a[0].url) || '') : '');
  let title = '', desc = '', image = '', price = '', video = '', meta = [];
  if (kind === 'pub') {
    title = shareClean(d.title || d.description, 90) || ((d.mediaType === 'video' ? 'Vidéo' : 'Publication') + (d.sellerName ? ' de ' + shareClean(d.sellerName, 40) : '') + ' sur Coeurnoh Universe');
    desc = shareClean(d.title ? d.description : '', 240);
    image = d.imageUrl || d.thumbnailUrl || '';
    if (d.mediaType === 'video' && mediaSeo.CLOUD_RE.test(String(d.videoUrl || ''))) video = String(d.videoUrl);
    price = shareMoney(d.price);
    if (d.sellerName) meta.push('Par ' + shareClean(d.sellerName, 40));
  } else if (kind === 'job') {
    title = shareClean(d.title, 90); desc = shareClean(d.description, 240);
    if (d.location) meta.push(shareClean(d.location, 50)); if (d.contractType) meta.push(shareClean(d.contractType, 30)); if (d.ownerName) meta.push(shareClean(d.ownerName, 40));
    if (!d.salaryHidden && d.salaryMin) price = shareMoney(d.salaryMin) + (d.salaryMax ? ' – ' + shareMoney(d.salaryMax) : '');
  } else if (kind === 'event') {
    title = shareClean(d.title, 90); desc = shareClean(d.description, 240); image = d.coverImage || '';
    if (d.startDate) { try { meta.push(new Date(d.startDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Kinshasa' })); } catch (e) { /* ignore */ } }
    if (d.location) meta.push(shareClean(d.location, 60));
    const prices = (Array.isArray(d.ticketTypes) ? d.ticketTypes : []).map((t) => Number(t && t.price)).filter((n) => Number.isFinite(n));
    if (prices.length) { const mn = Math.min.apply(null, prices); price = mn === 0 ? 'Entrée gratuite' : 'Dès ' + shareMoney(mn); }
  } else if (kind === 'travel') {
    title = shareClean(d.title, 90); desc = shareClean(d.description, 240); image = first(d.photos);
    meta = [d.city, d.country].filter(Boolean).map((x) => shareClean(x, 40)); price = shareClean(d.priceIndication, 40);
  } else if (kind === 'immo') {
    title = shareClean(d.title, 90); desc = shareClean(d.description, 240); image = first(d.photos);
    price = shareMoney(d.price, d.currency) + (d.transactionType === 'location' ? ' / mois' : '');
    if (d.city) meta.push(shareClean(d.city, 40)); if (d.bedrooms) meta.push(d.bedrooms + ' chambres'); if (d.surfaceArea) meta.push(d.surfaceArea + ' m²');
  } else if (kind === 'course') {
    title = shareClean(d.title, 90); desc = shareClean(d.description, 240); image = d.coverImage || '';
    price = Number(d.price) > 0 ? shareMoney(d.price) : 'Gratuit'; if (d.level) meta.push(shareClean(d.level, 30)); if (d.ownerName) meta.push('Par ' + shareClean(d.ownerName, 40));
  } else if (kind === 'contest') {
    title = shareClean(d.title, 90); desc = shareClean(d.description, 240); image = d.coverImage || '';
    if (d.prize) price = 'Prix : ' + shareClean(d.prize, 60);
    if (d.endDate) { try { meta.push('Jusqu’au ' + new Date(d.endDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Africa/Kinshasa' })); } catch (e) { /* ignore */ } }
  }
  return { title: title || 'Coeurnoh Universe', desc, image: shareImage(image), video, price, meta: meta.filter(Boolean) };
}

function shareJsonLd(kind, d, info, url) {
  const base = { '@context': 'https://schema.org', url, name: info.title, description: info.desc || info.meta.join(' · ') || info.title };
  if (info.image) base.image = info.image;
  const prov = { '@type': 'Organization', name: 'Coeurnoh Universe', url: SITE_ORIGIN + '/' };
  const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
  const iso = (v) => { const t = new Date(v); return isNaN(t) ? null : t.toISOString(); };
  if (kind === 'pub') {
    if (!num(d.price) && info.video) {
      const v = Object.assign({ '@type': 'VideoObject', contentUrl: info.video, uploadDate: iso(d.createdAt) || new Date().toISOString(), publisher: prov }, base);
      if (!v.thumbnailUrl) v.thumbnailUrl = info.image || SITE_ORIGIN + '/og-image.jpg';
      if (!v.thumbnailUrl || v.thumbnailUrl === SITE_ORIGIN + '/og-image.jpg') v.thumbnailUrl = mediaSeo.videoPoster(info.video, 1200) || v.thumbnailUrl;
      return v;
    }
    const o = Object.assign({ '@type': 'Product' }, base);
    if (num(d.price)) o.offers = { '@type': 'Offer', price: num(d.price), priceCurrency: 'USD', availability: 'https://schema.org/InStock', url };
    else if (info.image && mediaSeo.CLOUD_RE.test(String(d.imageUrl || ''))) return Object.assign({ '@type': 'ImageObject', contentUrl: String(d.imageUrl), thumbnailUrl: info.image, uploadDate: iso(d.createdAt) || new Date().toISOString(), publisher: prov }, base);
    return o;
  }
  if (kind === 'event') {
    const o = Object.assign({ '@type': 'Event', eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode' }, base);
    if (iso(d.startDate)) o.startDate = iso(d.startDate);
    if (iso(d.endDate)) o.endDate = iso(d.endDate);
    if (d.location) o.location = { '@type': 'Place', name: shareClean(d.location, 80), address: shareClean(d.location, 120) };
    const prices = (Array.isArray(d.ticketTypes) ? d.ticketTypes : []).map((t) => Number(t && t.price)).filter((n) => Number.isFinite(n) && n >= 0);
    if (prices.length) o.offers = { '@type': 'Offer', price: Math.min.apply(null, prices), priceCurrency: 'USD', url, availability: 'https://schema.org/InStock' };
    o.organizer = prov;
    return o;
  }
  if (kind === 'job') {
    const o = Object.assign({ '@type': 'JobPosting', title: info.title, datePosted: iso(d.createdAt) || new Date().toISOString(), hiringOrganization: { '@type': 'Organization', name: shareClean(d.ownerName || 'Coeurnoh Universe', 60) } }, base);
    delete o.name;
    if (d.location) o.jobLocation = { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: shareClean(d.location, 60) } };
    return o;
  }
  if (kind === 'immo') return Object.assign({ '@type': 'RealEstateListing' }, base);
  if (kind === 'course') return Object.assign({ '@type': 'Course', provider: prov }, base);
  if (kind === 'travel') return Object.assign({ '@type': 'TouristAttraction' }, base);
  return Object.assign({ '@type': 'WebPage', isPartOf: { '@type': 'WebSite', name: 'Coeurnoh Universe', url: SITE_ORIGIN + '/' } }, base);
}
/* ---------- Facture / reçu partageable : /p/facture/<id>?t=<jeton>[&r=<n>] ----------
   Lecture seule, protégée par un jeton secret propre à la facture (invoices.shareToken).
   Jamais indexée. Sans jeton valide -> page 404 générique. */
function fmtMoney(n, cur) {
  const v = Number(n) || 0;
  return v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + (cur === 'CDF' ? 'FC' : cur === 'USD' ? '$' : String(cur || ''));
}
function invoiceState(inv) {
  const total = Number(inv.total) || 0, paid = Math.min(total, (inv.payments || []).reduce((a, p) => a + (Number(p.amount) || 0), 0));
  if (inv.status === 'cancelled') return { key: 'cancelled', label: 'Annulée', paid, due: 0 };
  if (total > 0 && paid >= total - 0.005) return { key: 'paid', label: 'Payée', paid, due: 0 };
  const late = inv.dueDate && new Date(inv.dueDate + 'T23:59:59') < new Date();
  if (paid > 0) return { key: late ? 'late' : 'partial', label: late ? 'En retard' : 'Partiellement payée', paid, due: total - paid };
  return { key: late ? 'late' : 'open', label: late ? 'En retard' : 'À payer', paid, due: total };
}
function tokenOk(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length < 16 || a.length !== b.length) return false;
  try { return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b)); } catch (e) { return false; }
}
function buildInvoiceHtml(inv, id, receiptIdx) {
  const e = escapeHtml, st = invoiceState(inv), cur = inv.currency || 'USD';
  const iss = inv.issuer || {};
  const isReceipt = receiptIdx != null && (inv.payments || [])[receiptIdx];
  const pay = isReceipt ? inv.payments[receiptIdx] : null;
  const logo = /^https:\/\//.test(iss.logo || '') ? `<img class="logo" src="${escapeAttr(iss.logo)}" alt="">` : '';
  const rows = (inv.items || []).map((it) => `<tr><td>${e(it.desc)}</td><td class="n">${Number(it.qty) || 0}</td><td class="n">${fmtMoney(it.price, cur)}</td><td class="n">${fmtMoney((Number(it.qty) || 0) * (Number(it.price) || 0), cur)}</td></tr>`).join('');
  const fdate = (v) => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }); };
  const title = isReceipt ? `Reçu ${inv.number || ''}-R${receiptIdx + 1}` : `Facture ${inv.number || ''}`;
  const payRows = (inv.payments || []).map((p, i) => `<tr><td>${e(fdate(p.date))}</td><td>${e(p.method || '')}</td><td class="n">${fmtMoney(p.amount, cur)}</td><td class="n"><a href="?t=${encodeURIComponent(inv.shareToken)}&r=${i}">Reçu</a></td></tr>`).join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${e(title)} — ${e(iss.name || 'Coeurnoh Universe')}</title>
<meta name="theme-color" content="#14263f">
<style>*{box-sizing:border-box}body{margin:0;background:#eef1f5;color:#14263f;font-family:Inter,-apple-system,Segoe UI,Roboto,Arial,sans-serif;padding:20px}
.sheet{max-width:760px;margin:0 auto;background:#fff;border-radius:14px;padding:32px;box-shadow:0 10px 40px -18px rgba(20,38,63,.35);position:relative}
.top{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;border-bottom:3px solid #14263f;padding-bottom:18px;margin-bottom:20px}
.logo{max-height:56px;max-width:160px;display:block;margin-bottom:8px}h1{margin:0;font-size:1.5rem;letter-spacing:.02em}.sub{color:#5a6577;font-size:.86rem;line-height:1.5}
.pill{display:inline-block;padding:5px 12px;border-radius:999px;font-size:.78rem;font-weight:800;text-transform:uppercase;letter-spacing:.05em}
.paid{background:#e3f6ec;color:#0b7a50}.open{background:#e8f0fa;color:#1d4f91}.partial,.late{background:#fff3d6;color:#8a5a00}.late{background:#fde5e8;color:#b0182c}.cancelled{background:#e9edf3;color:#4a5568}
.two{display:flex;gap:24px;flex-wrap:wrap;margin-bottom:22px}.two>div{flex:1;min-width:200px}.lbl{font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#7a8699;margin-bottom:4px}
table{width:100%;border-collapse:collapse;margin-bottom:16px;font-size:.92rem}th{text-align:left;font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;color:#7a8699;border-bottom:2px solid #14263f;padding:8px 4px}td{padding:9px 4px;border-bottom:1px solid #e5e9f0}.n{text-align:right;white-space:nowrap}th.n{text-align:right}
.tot{margin-left:auto;width:min(300px,100%);font-size:.95rem}.tot div{display:flex;justify-content:space-between;padding:5px 0}.tot .g{border-top:2px solid #14263f;font-weight:800;font-size:1.1rem;padding-top:9px;margin-top:4px}.tot .due{color:#b0182c;font-weight:800}
.note{margin-top:22px;font-size:.86rem;color:#5a6577;line-height:1.5;white-space:pre-wrap}.acts{max-width:760px;margin:14px auto;display:flex;gap:10px}.b{flex:1;display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:12px;background:#1d4f91;color:#fff;font-weight:700;text-decoration:none;border:0;font-size:.95rem;cursor:pointer}.b.s{background:#fff;color:#14263f}
.foot{text-align:center;color:#7a8699;font-size:.76rem;margin:16px 0 0}.rc{background:#f6f8fb;border-radius:12px;padding:16px;margin-bottom:18px}.rc b{font-size:1.4rem}
@media print{body{background:#fff;padding:0}.sheet{box-shadow:none;border-radius:0;padding:0}.acts{display:none}}
@media(max-width:520px){.sheet{padding:20px}.top{flex-direction:column}}</style></head><body>
<div class="sheet"><div class="top"><div>${logo}<h1>${e(isReceipt ? 'REÇU DE PAIEMENT' : 'FACTURE')}</h1><div class="sub">N° ${e(isReceipt ? `${inv.number || ''}-R${receiptIdx + 1}` : inv.number || '')} · ${e(fdate(isReceipt ? pay.date : inv.createdAt))}${!isReceipt && inv.dueDate ? ` · Échéance ${e(fdate(inv.dueDate + 'T12:00:00'))}` : ''}</div></div>
<div style="text-align:right"><span class="pill ${st.key}">${e(isReceipt ? 'Paiement reçu' : st.label)}</span></div></div>
<div class="two"><div><div class="lbl">Émetteur</div><b>${e(iss.name || 'Coeurnoh Business')}</b><div class="sub">${e(iss.address || '')}${iss.phone ? '<br>' + e(iss.phone) : ''}${iss.email ? '<br>' + e(iss.email) : ''}${iss.taxId ? '<br>N° fiscal / RCCM : ' + e(iss.taxId) : ''}</div></div>
<div><div class="lbl">Client</div><b>${e(inv.clientName || 'Client')}</b><div class="sub">${e(inv.clientPhone || '')}</div></div></div>
${isReceipt ? `<div class="rc"><div class="lbl">Montant reçu</div><b>${fmtMoney(pay.amount, cur)}</b><div class="sub">Mode : ${e(pay.method || '—')} · Pour la facture ${e(inv.number || '')} d’un total de ${fmtMoney(inv.total, cur)}<br>Reste à payer : ${fmtMoney(Math.max(0, (Number(inv.total) || 0) - (inv.payments || []).slice(0, receiptIdx + 1).reduce((a, p) => a + (Number(p.amount) || 0), 0)), cur)}</div></div>` : ''}
<table><thead><tr><th>Description</th><th class="n">Qté</th><th class="n">Prix</th><th class="n">Total</th></tr></thead><tbody>${rows}</tbody></table>
<div class="tot"><div><span>Sous-total</span><span>${fmtMoney(inv.subtotal, cur)}</span></div>${inv.discountAmount ? `<div><span>Remise</span><span>-${fmtMoney(inv.discountAmount, cur)}</span></div>` : ''}${inv.taxAmount ? `<div><span>TVA (${Number(inv.taxRate) || 0} %)</span><span>${fmtMoney(inv.taxAmount, cur)}</span></div>` : ''}
<div class="g"><span>Total</span><span>${fmtMoney(inv.total, cur)}</span></div>${st.paid ? `<div><span>Déjà payé</span><span>${fmtMoney(st.paid, cur)}</span></div>` : ''}${st.due > 0 ? `<div class="due"><span>Reste à payer</span><span>${fmtMoney(st.due, cur)}</span></div>` : ''}</div>
${!isReceipt && payRows ? `<div class="lbl" style="margin-top:22px">Paiements reçus</div><table><tbody>${payRows}</tbody></table>` : ''}
${inv.notes ? `<div class="note">${e(inv.notes)}</div>` : ''}${!isReceipt && iss.payInfo ? `<div class="note"><b>Comment payer</b>\n${e(iss.payInfo)}</div>` : ''}</div>
<div class="acts"><button class="b" onclick="window.print()">Imprimer / Enregistrer en PDF</button>${isReceipt ? `<a class="b s" href="?t=${encodeURIComponent(inv.shareToken)}">Voir la facture</a>` : ''}</div>
<p class="foot">Document généré avec Coeurnoh Universe · ${e(SITE_ORIGIN.replace(/^https?:\/\//, ''))}</p></body></html>`;
}
async function renderInvoicePage(req, res, id) {
  const t = String(req.query.t || '');
  try {
    const doc = await db.collection('invoices').doc(id).get();
    const inv = doc.exists ? doc.data() : null;
    if (!inv || !tokenOk(inv.shareToken, t) || inv.shareEnabled === false) return notFoundPage(res);
    let ri = null;
    if (req.query.r !== undefined) { ri = parseInt(String(req.query.r), 10); if (!(ri >= 0) || !(inv.payments || [])[ri]) ri = null; }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Referrer-Policy', 'no-referrer');
    return res.status(200).send(buildInvoiceHtml(inv, id, ri));
  } catch (e) {
    console.error('[render-site] invoice:', e.message);
    return notFoundPage(res);
  }
}

async function renderSharePage(req, res, kind, id) {
  if (kind === 'facture' && /^[A-Za-z0-9_-]{6,80}$/.test(id)) return renderInvoicePage(req, res, id);
  const def = SHARE_KINDS[kind];
  if (!def || !/^[A-Za-z0-9_-]{6,80}$/.test(id)) return notFoundPage(res);
  let d;
  try {
    const doc = await db.collection(def.col).doc(id).get();
    if (!doc.exists) return notFoundPage(res);
    d = doc.data();
    if (!def.live(d)) return notFoundPage(res);
  } catch (e) {
    console.error('[render-site] share:', e.message);
    return notFoundPage(res);
  }
  const info = shareInfo(kind, d);
  const url = `${SITE_ORIGIN}/p/${kind}/${encodeURIComponent(id)}`;
  const appUrl = `${SITE_ORIGIN}/?go=${kind}:${encodeURIComponent(id)}`;
  const ogImage = info.image || `${SITE_ORIGIN}/og-image.jpg`;
  const desc = pub.snippet([info.price, info.meta.join(' · '), info.desc].filter(Boolean).join(' — '), 160) || 'Découvre ça sur Coeurnoh Universe.';
  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="fr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(pub.clampTitle(info.title + ' — Coeurnoh Universe', 65))}</title>
<meta name="description" content="${escapeAttr(desc)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index,follow,max-image-preview:large">
<script type="application/ld+json">${JSON.stringify(shareJsonLd(kind, d, info, url)).replace(/</g, '\\u003c')}</script>
<meta property="og:type" content="${info.video ? 'video.other' : 'website'}"><meta property="og:site_name" content="Coeurnoh Universe">
<meta property="og:title" content="${escapeAttr(info.title)}"><meta property="og:description" content="${escapeAttr(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${escapeAttr(ogImage)}"><meta property="og:locale" content="fr_FR">${info.video ? `<meta property="og:video" content="${escapeAttr(info.video)}"><meta property="og:video:secure_url" content="${escapeAttr(info.video)}"><meta property="og:video:type" content="video/mp4">` : ''}
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escapeAttr(info.title)}"><meta name="twitter:description" content="${escapeAttr(desc)}"><meta name="twitter:image" content="${escapeAttr(ogImage)}">
<meta name="theme-color" content="#14263f">
<link rel="icon" href="${SITE_ORIGIN}/icon-192-v2.png">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;background:#14263f;color:#14263f;font-family:Inter,-apple-system,'Segoe UI',Roboto,sans-serif}
.brand{display:flex;align-items:center;gap:10px;color:#fff;font-weight:800;font-size:1.05rem;margin-bottom:16px}.brand img{width:34px;height:34px;border-radius:9px}
.card{width:100%;max-width:440px;background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 24px 60px -20px rgba(0,0,0,.6)}
.card img.cover,.card video.cover{display:block;width:100%;aspect-ratio:1200/630;object-fit:cover;background:#e8edf3}
.body{padding:20px}.badge{display:inline-block;font-size:.72rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#1d4f91;background:#e8f0fa;border-radius:999px;padding:4px 10px}
h1{font-size:1.35rem;line-height:1.25;margin:12px 0 6px}.price{font-weight:800;font-size:1.15rem;color:#1d4f91;margin:0 0 6px}.meta{font-size:.85rem;color:#5a6577;margin:0 0 10px}.desc{font-size:.92rem;line-height:1.55;color:#374151;margin:0 0 18px}
.btn{display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:14px;background:#1d4f91;color:#fff;font-weight:700;text-decoration:none;font-size:1rem}
.foot{margin-top:16px;font-size:.78rem;color:#9fb1c7;text-align:center}
</style></head><body>
<div class="brand"><img src="${SITE_ORIGIN}/icon-192-v2.png" alt="">Coeurnoh Universe</div>
<div class="card">
${info.video ? `<video class="cover" controls playsinline preload="none" poster="${escapeAttr(info.image || mediaSeo.videoPoster(info.video, 1200))}" src="${escapeAttr(info.video)}"></video>` : info.image ? `<img class="cover" src="${escapeAttr(info.image)}" alt="${escapeAttr(info.title)}">` : ''}
<div class="body"><span class="badge">${e(SHARE_BADGE[kind])}</span><h1>${e(info.title)}</h1>
${info.price ? `<p class="price">${e(info.price)}</p>` : ''}${info.meta.length ? `<p class="meta">${e(info.meta.join(' · '))}</p>` : ''}
${info.desc ? `<p class="desc">${e(info.desc)}</p>` : ''}
<a class="btn" id="open" href="${escapeAttr(appUrl)}">Ouvrir dans Coeurnoh Universe</a></div></div>
<p class="foot">Coeurnoh Universe · Services, boutique, emploi, formation et plus encore</p>
<script>if(!/bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|twitterbot|linkedinbot|preview|embed/i.test(navigator.userAgent||'')){${kind === 'pub' ? `try{var d='';try{d=localStorage.getItem('cn_did')||''}catch(x){}if(!/^[A-Za-z0-9]{8,64}$/.test(d)){var a=new Uint8Array(12);crypto.getRandomValues(a);d=Array.from(a,function(b){return (b%36).toString(36)}).join('')+Date.now().toString(36);try{localStorage.setItem('cn_did',d)}catch(x){}}var m=JSON.stringify({action:'pub_view',id:${JSON.stringify(id)},did:d});if(navigator.sendBeacon)navigator.sendBeacon('/api/render-site',new Blob([m],{type:'application/json'}));else fetch('/api/render-site',{method:'POST',headers:{'Content-Type':'application/json'},body:m,keepalive:true})}catch(x){}` : ''}setTimeout(function(){location.replace(${JSON.stringify(appUrl).replace(/</g, '\\u003c')})},60)}</script>
</body></html>`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(html);
}

// =====================================================================
// GALERIE PUBLIQUE (photos et vidéos de l'administrateur) : /galerie, /galerie/<id>-<titre>, /sitemap-media.xml
// Données : pricing/media_center (items[] avec gallery:true). Lecture mise en mémoire 2 minutes ; jamais bloquant.
// =====================================================================
let mediaCache = { at: 0, items: [], ok: false };
// Tous les médias (accueil + galerie) : sert à la galerie publique ET à la vérification des compteurs de vues.
async function loadAllMediaItems() {
  if (Date.now() - mediaCache.at < 2 * 60 * 1000) return mediaCache.items;
  try {
    const d = await db.collection('pricing').doc('media_center').get();
    const cfg = mediaSeo.sanitizeConfig(d.exists ? d.data() : null);
    mediaCache = { at: Date.now(), items: cfg.items, ok: true };
  } catch (e) {
    console.error('[render-site] media:', e.message);
    if (!mediaCache.ok) throw e;                    // jamais lu : on répond 503 (et non « page introuvable ») pour ne pas désindexer
    mediaCache.at = Date.now() - 100 * 1000;        // on réessaie dans 20 s, en gardant la dernière liste connue
  }
  return mediaCache.items;
}
async function loadGalleryItems() { return (await loadAllMediaItems()).filter((x) => x.gallery); }
// Toute erreur imprévue d'une page média devient un 503 propre (jamais l'erreur brute de la plateforme).
async function mediaSafe(res, fn) {
  if (mediaSeo.unavailable) return unavailablePage(res);
  try { return await fn(); }
  catch (e) { console.error('[render-site] media route:', e && e.message); if (res.headersSent) return undefined; return unavailablePage(res); }
}
async function renderMediaGallery(req, res) {
  return mediaSafe(res, async () => {
    const items = await loadGalleryItems();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(mediaSeo.galleryPage(items));
  });
}
async function renderMediaItem(req, res, param) {
  return mediaSafe(res, async () => {
    const id = mediaSeo.parseItemParam(param);
    const items = await loadGalleryItems();
    const it = id && items.find((x) => x.id === id);
    if (!it) return notFoundPage(res);
    let asked = '';
    try { asked = decodeURIComponent(String(param || '')).toLowerCase(); } catch (e) { asked = ''; }
    const good = mediaSeo.itemPath(it);
    if (asked !== good.replace('/galerie/', '')) {
      res.setHeader('Location', good);
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
      return res.status(301).end();
    }
    // Passage d'un robot de moteur de recherche : on le note (« Google a vu ma page ») sans jamais retarder la réponse plus de 400 ms.
    const bot = mediaStats ? mediaStats.classifyBot(req.headers && req.headers['user-agent']) : '';
    if (bot) {
      try { await Promise.race([mediaStats.recordBot(db, admin, it.id, bot, items), new Promise((r) => setTimeout(r, 400))]); } catch (e) { /* sans importance */ }
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(mediaSeo.itemPage(it, items));
  });
}
// Compteur de vues / clics d'un média (accueil ou page de galerie) : appel anonyme, jamais bloquant, jamais d'erreur visible.
async function mediaHitApi(req, res, b) {
  try {
    if (mediaStats && !mediaSeo.unavailable) {
      const ua = req.headers && req.headers['user-agent'];
      const h = mediaStats.parseHit(b);
      if (h && !mediaStats.classifyBot(ua) && mediaStats.allow(getClientIp(req))) {
        const items = h.kind === 'news' ? await loadNewsItems() : await loadAllMediaItems();
        await mediaStats.record(db, admin, h, items);
      }
    }
  } catch (e) { console.error('[render-site] media_hit:', e && e.message); }
  return res.status(204).end();
}
// =====================================================================
// ACTUALITÉS : /actualites, /actualites/<id>-<titre>, /sitemap-news.xml, /flux-actualites.xml
// Données : pricing/news_center (items[]). Lecture mise en mémoire 2 minutes ; jamais bloquant.
// =====================================================================
let newsCache = { at: 0, items: [], ok: false };
async function loadNewsItems() {
  if (!newsSeo) throw new Error('news-seo indisponible');
  if (Date.now() - newsCache.at < 2 * 60 * 1000) return newsCache.items;
  try {
    const d = await db.collection('pricing').doc('news_center').get();
    newsCache = { at: Date.now(), items: newsSeo.sanitizeConfig(d.exists ? d.data() : null).items, ok: true };
  } catch (e) {
    console.error('[render-site] news:', e.message);
    if (!newsCache.ok) throw e;
    newsCache.at = Date.now() - 100 * 1000;
  }
  return newsCache.items;
}
async function newsSafe(res, fn) {
  if (!newsSeo) return unavailablePage(res);
  try { return await fn(); }
  catch (e) { console.error('[render-site] news route:', e && e.message); if (res.headersSent) return undefined; return unavailablePage(res); }
}
async function renderNewsList(req, res) {
  return newsSafe(res, async () => {
    const items = await loadNewsItems();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(newsSeo.listPage(items));
  });
}
async function renderNewsItem(req, res, param) {
  return newsSafe(res, async () => {
    const id = mediaSeo.parseItemParam(param);
    const items = await loadNewsItems();
    const it = id && items.find((x) => x.id === id);
    if (!it) return notFoundPage(res);
    let asked = '';
    try { asked = decodeURIComponent(String(param || '')).toLowerCase(); } catch (e) { asked = ''; }
    const good = newsSeo.newsPath(it);
    if (asked !== good.replace('/actualites/', '')) {
      res.setHeader('Location', good);
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
      return res.status(301).end();
    }
    const bot = mediaStats ? mediaStats.classifyBot(req.headers && req.headers['user-agent']) : '';
    if (bot) {
      try { await Promise.race([mediaStats.recordBot(db, admin, it.id, bot, items), new Promise((r) => setTimeout(r, 400))]); } catch (e) { /* sans importance */ }
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(newsSeo.articlePage(it, items));
  });
}
async function renderNewsSitemap(req, res) {
  return newsSafe(res, async () => {
    const items = await loadNewsItems();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800');
    return res.status(200).send(newsSeo.newsSitemapXml(items));
  });
}
async function renderNewsRss(req, res) {
  return newsSafe(res, async () => {
    const items = await loadNewsItems();
    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600');
    return res.status(200).send(newsSeo.rssXml(items));
  });
}
// =====================================================================
// LIVRES EN VENTE : /livres, /livres/<id>-<titre>, /sitemap-livres.xml, /flux-livres.xml
// Données : collection academy_books (status 'active'). Lecture mise en mémoire 2 minutes ; le fichier à vendre n'est jamais lu ni affiché.
// =====================================================================
let booksCache = { at: 0, items: [], ok: false };
async function loadBookItems() {
  if (!booksSeo) throw new Error('books-seo indisponible');
  if (Date.now() - booksCache.at < 2 * 60 * 1000) return booksCache.items;
  try {
    const snap = await db.collection('academy_books').where('status', '==', 'active').limit(600).get();
    const docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
    booksCache = { at: Date.now(), items: booksSeo.sanitizeDocs(docs), ok: true };
  } catch (e) {
    console.error('[render-site] livres:', e.message);
    if (!booksCache.ok) throw e;
    booksCache.at = Date.now() - 100 * 1000;
  }
  return booksCache.items;
}
async function booksSafe(res, fn) {
  if (!booksSeo) return unavailablePage(res);
  try { return await fn(); }
  catch (e) { console.error('[render-site] livres route:', e && e.message); if (res.headersSent) return undefined; return unavailablePage(res); }
}
async function renderBooksList(req, res) {
  return booksSafe(res, async () => {
    const items = await loadBookItems();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(booksSeo.listPage(items));
  });
}
async function renderBookItem(req, res, param) {
  return booksSafe(res, async () => {
    const id = booksSeo.parseBookParam(param);
    const items = await loadBookItems();
    const b = id && items.find((x) => x.id === id);
    if (!b) return notFoundPage(res);
    let asked = '';
    try { asked = decodeURIComponent(String(param || '')); } catch (e) { asked = ''; }
    const good = booksSeo.bookPath(b);
    if (asked !== good.replace('/livres/', '')) {
      res.setHeader('Location', good);
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
      return res.status(301).end();
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(booksSeo.bookPage(b, items));
  });
}
async function renderBooksSitemap(req, res) {
  return booksSafe(res, async () => {
    const items = await loadBookItems();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800');
    return res.status(200).send(booksSeo.sitemapXml(items));
  });
}
async function renderBooksFeed(req, res) {
  return booksSafe(res, async () => {
    const items = await loadBookItems();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600');
    return res.status(200).send(booksSeo.feedXml(items));
  });
}

// =====================================================================
// BOUTIQUE PUBLIQUE : /boutique, /boutique/<id>-<titre>, /sitemap-boutique.xml, /flux-boutique.xml
// Données : collection publications (status 'published', type 'book' ou 'product'). Deux lectures « égalité seulement » (une par type) :
// elles ne demandent AUCUN index composite (donc ne tombent jamais en panne si un index manque) ; tri fait ici. Mémoire de 2 minutes.
// Le fichier d'un livre et le téléphone du vendeur ne sont jamais lus ni affichés.
// =====================================================================
let shopCache = { at: 0, items: [], ok: false };
async function loadShopItems() {
  if (!shopSeo) throw new Error('shop-seo indisponible');
  if (Date.now() - shopCache.at < 2 * 60 * 1000) return shopCache.items;
  try {
    const docs = [];
    for (const type of ['book', 'product']) {
      const snap = await db.collection('publications').where('type', '==', type).where('status', '==', 'published').limit(700).get();
      snap.docs.forEach((d) => docs.push({ id: d.id, data: d.data() }));
    }
    shopCache = { at: Date.now(), items: shopSeo.sanitizeDocs(docs), ok: true };
  } catch (e) {
    console.error('[render-site] boutique:', e.message);
    if (!shopCache.ok) throw e;
    shopCache.at = Date.now() - 100 * 1000;
  }
  return shopCache.items;
}
async function shopSafe(res, fn) {
  if (!shopSeo) return unavailablePage(res);
  try { return await fn(); }
  catch (e) { console.error('[render-site] boutique route:', e && e.message); if (res.headersSent) return undefined; return unavailablePage(res); }
}
async function renderShopList(req, res) {
  return shopSafe(res, async () => {
    const items = await loadShopItems();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(shopSeo.listPage(items));
  });
}
async function renderShopItem(req, res, param) {
  return shopSafe(res, async () => {
    const id = shopSeo.parseParam(param);
    const items = await loadShopItems();
    const b = id && items.find((x) => x.id === id);
    if (!b) return notFoundPage(res);
    let asked = '';
    try { asked = decodeURIComponent(String(param || '')); } catch (e) { asked = ''; }
    const good = shopSeo.itemPath(b);
    if (asked !== good.replace('/boutique/', '')) {
      res.setHeader('Location', good);
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
      return res.status(301).end();
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(shopSeo.itemPage(b, items));
  });
}
async function renderShopSitemap(req, res) {
  return shopSafe(res, async () => {
    const items = await loadShopItems();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800');
    return res.status(200).send(shopSeo.sitemapXml(items));
  });
}
async function renderShopFeed(req, res) {
  return shopSafe(res, async () => {
    const items = await loadShopItems();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600');
    return res.status(200).send(shopSeo.feedXml(items));
  });
}
// Vue d'une publication par un visiteur non connecté (page partagée /p/pub/<id>) : une par appareil.
async function pubViewApi(req, res, b) {
  try {
    if (mediaStats && postSocialLib) {
      const ua = req.headers && req.headers['user-agent'];
      if (!mediaStats.classifyBot(ua) && mediaStats.allow('pv:' + getClientIp(req), Date.now(), 120)) {
        await postSocialLib.createPostSocial({ db, admin }).anonView({ pubId: String(b.id || ''), did: String(b.did || '') });
      }
    }
  } catch (e) { console.error('[render-site] pub_view:', e && e.message); }
  return res.status(204).end();
}
// Photos et vidéos des publications publiées (les pages /p/pub/<id> existent déjà) : ajoutées au plan du site média.
async function publicationMediaForSitemap() {
  try {
    const sn = await db.collection('publications').limit(150).get();
    const rows = sn.docs.map((x) => Object.assign({ id: x.id }, x.data())).filter((d) => d.status === 'published');
    rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const out = [];
    rows.forEach((d) => {
      const loc = `${SITE_ORIGIN}/p/pub/${encodeURIComponent(d.id)}`;
      const title = shareClean(d.title || d.description, 90), desc = shareClean(d.title ? d.description : '', 240);
      if (d.mediaType === 'video' && mediaSeo.CLOUD_RE.test(String(d.videoUrl || ''))) out.push({ loc, type: 'video', url: String(d.videoUrl), title, desc, at: d.createdAt });
      else if (mediaSeo.CLOUD_RE.test(String(d.imageUrl || ''))) out.push({ loc, type: 'image', url: String(d.imageUrl), title, desc, at: d.createdAt });
    });
    return out.slice(0, 100);
  } catch (e) { return []; }
}
async function renderMediaSitemap(req, res) {
  return mediaSafe(res, async () => {
    const items = await loadGalleryItems();
    const extras = await publicationMediaForSitemap();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=900, s-maxage=1800, stale-while-revalidate=3600');
    return res.status(200).send(mediaSeo.sitemapXml(items, extras));
  });
}

// =====================================================================
// API PUBLIQUE DU SITE (/api/v1) : le vendeur branche son propre système avec une clé d'API (créée dans « Réglages > Connexions »).
// Lecture du site, des produits, des commandes et des demandes ; changement du statut / « payée » d'une commande.
// =====================================================================
async function apiV1(req, res) {
  const json = (code, o) => { res.setHeader('Cache-Control', 'no-store'); return res.status(code).json(o); };
  try {
    const parts = String(req.query.v1 || '').split('/').filter(Boolean).slice(0, 3).map((x) => x.toLowerCase());
    const key = access.parseApiKey((req.headers && (req.headers['authorization'] || req.headers['x-api-key'])) || '');
    if (!key) return json(401, { error: 'Clé d’API manquante ou invalide. Envoyez-la dans l’en-tête Authorization: Bearer cnk_…' });
    await enforceRateLimit({ scope: 'site-api-v1', id: key.siteId, limit: 600, windowSec: 3600 });
    const sec = await db.collection('site_secrets').doc(key.siteId).get();
    if (!sec.exists || !access.apiKeyMatches(sec.data().apiKeyHash, key.secret)) return json(401, { error: 'Clé d’API invalide.' });
    const sref = db.collection('mini_sites').doc(key.siteId), ssnap = await sref.get();
    if (!ssnap.exists) return json(404, { error: 'Site introuvable.' });
    const site = ssnap.data();
    const method = req.method === 'POST' || req.method === 'PATCH' || req.method === 'PUT' ? 'WRITE' : 'READ';
    const q = req.query || {};
    const lim = Math.min(100, Math.max(1, parseInt(q.limit, 10) || 50));
    const leadsOf = async (type) => {
      const snap = await db.collection('site_leads').where('ownerUid', '==', key.siteId).limit(500).get();
      return snap.docs.map((x) => Object.assign({ id: x.id }, x.data())).filter((x) => x.kind === 'site' && (!type || x.type === type)).sort((a, c) => String(c.createdAt).localeCompare(String(a.createdAt)));
    };
    if (parts[0] === 'site' && !parts[1] && method === 'READ') {
      return json(200, { id: key.siteId, slug: site.slug || '', name: site.businessName || '', type: site.siteType || 'entreprise', url: site.slug ? SITE_ORIGIN + '/s/' + encodeURIComponent(site.slug) : '', domain: site.customDomain || '', published: site.status === 'published' });
    }
    if (parts[0] === 'products' && !parts[1] && method === 'READ') {
      return json(200, { products: shopLib.catalog(site).map((p, i) => ({ id: i, name: p.name, price: p.price || '', oldPrice: p.oldPrice || '', description: p.desc || '', image: p.image || '', category: p.category || '', badge: p.badge || '' })) });
    }
    if ((parts[0] === 'orders' || parts[0] === 'messages' || parts[0] === 'appointments' || parts[0] === 'subscribers') && !parts[1] && method === 'READ') {
      const type = { orders: 'order', messages: 'message', appointments: 'appointment', subscribers: 'newsletter' }[parts[0]];
      let list = await leadsOf(type);
      if (type === 'order') {
        if (q.status && ['new', 'confirmed', 'done', 'cancelled'].includes(String(q.status))) list = list.filter((x) => (x.status || 'new') === q.status);
        if (q.paid === 'true' || q.paid === 'false') list = list.filter((x) => !!x.paid === (q.paid === 'true'));
      }
      if (q.since && /^\d{4}-\d{2}-\d{2}/.test(String(q.since))) list = list.filter((x) => String(x.createdAt) >= String(q.since));
      return json(200, { count: list.length, items: list.slice(0, lim).map(access.publicLead) });
    }
    if (parts[0] === 'orders' && parts[1] && !parts[2]) {
      const ref = String(parts[1]).toUpperCase();
      const hit = (await leadsOf('order')).filter((x) => String(x.ref || '').toUpperCase() === ref || x.id === parts[1])[0];
      if (!hit) return json(404, { error: 'Commande introuvable.' });
      if (method === 'READ') return json(200, access.publicLead(hit));
      const b = getBody(req), upd = {}, now = new Date().toISOString();
      if (b.status !== undefined) { if (!['new', 'confirmed', 'done', 'cancelled'].includes(b.status)) return json(400, { error: 'Statut invalide (new, confirmed, done, cancelled).' }); upd.status = b.status; }
      if (b.paid !== undefined) { if (typeof b.paid !== 'boolean') return json(400, { error: 'paid doit être true ou false.' }); upd.paid = b.paid; upd.paidAt = b.paid ? now : null; }
      if (!Object.keys(upd).length) return json(400, { error: 'Rien à modifier (status, paid).' });
      upd.updatedAt = now;
      await db.collection('site_leads').doc(hit.id).update(upd);
      return json(200, access.publicLead(Object.assign({}, hit, upd)));
    }
    return json(404, { error: 'Adresse inconnue. Voir : /api/v1/site, /products, /orders, /orders/{ref}, /messages, /appointments, /subscribers.' });
  } catch (e) {
    const code = e && e.status ? e.status : 500;
    if (code >= 500) console.error('[render-site] api v1:', e && e.message);
    return json(code, { error: code >= 500 ? 'Erreur serveur, réessayez.' : (e.message || 'Erreur') });
  }
}

// Installer le site sur l'écran d'accueil : manifeste + petit service worker propres à chaque site (jamais ceux de la plateforme).
function cloudIcon(u, size, safe, simple) {
  const m = /^(https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/)(.+)$/.exec(String(u || ''));
  if (!m) return '';
  // Le logo est toujours entier (jamais rogné) sur fond blanc ; « safe » = plus petit, pour la forme ronde d'Android.
  const inner = Math.round(size * (safe ? 0.62 : 0.84));
  // Le chemin d'origine ne garde que l'identifiant de l'image (sans transformation précédente), pour un résultat toujours net.
  const rest = m[2].replace(/^(?:[a-z]{1,3}_[^/]*\/)+/i, '');
  if (simple) return `${m[1]}b_white,c_pad,w_${inner},h_${inner},f_png/${rest}`;
  return `${m[1]}c_fit,w_${inner},h_${inner}/b_white,c_pad,w_${size},h_${size},f_png/${rest}`;
}
// Empreinte courte de l'identité visuelle du site : change quand le logo, le nom ou la couleur changent (l'icône se met alors à jour).
function siteIconVersion(s) {
  return crypto.createHash('md5').update([s.logoUrl || '', s.businessName || '', siteAccent(s)].join('|')).digest('hex').slice(0, 8);
}
// Télécharge le logo transformé côté serveur : l'icône est ainsi toujours servie depuis le site lui-même (même adresse, aucune redirection).
const ICON_CACHE = new Map();
async function fetchIconPng(url) {
  if (!url) return null;
  if (ICON_CACHE.has(url)) return ICON_CACHE.get(url);
  let buf = null;
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ac ? setTimeout(() => ac.abort(), 4500) : null;
  try {
    const r = await fetch(url, { signal: ac ? ac.signal : undefined, redirect: 'follow' });
    if (r && r.ok) {
      const ab = Buffer.from(await r.arrayBuffer());
      // On n'accepte qu'un vrai PNG de taille raisonnable.
      if (ab.length > 100 && ab.length < 900000 && ab[0] === 0x89 && ab[1] === 0x50 && ab[2] === 0x4e && ab[3] === 0x47) buf = ab;
    }
  } catch (e) { buf = null; } finally { if (timer) clearTimeout(timer); }
  if (buf) { if (ICON_CACHE.size > 60) ICON_CACHE.delete(ICON_CACHE.keys().next().value); ICON_CACHE.set(url, buf); }
  return buf;
}
function siteAccent(s) {
  return (/^#[0-9a-fA-F]{6}$/.test(String(s.accentColor || '')) && siteIsPremiumActive(s, 'look')) ? s.accentColor : ((SITE_TEMPLATES[s.template] || SITE_TEMPLATES.classique).accent || '#2563eb');
}
// Couleur d'attente au lancement de l'application installée : celle de la page du site (pas celle de la plateforme).
function siteSplashBg(s) {
  const t = SITE_TEMPLATES[s.template] || SITE_TEMPLATES.classique;
  return t.dark ? (t.h1 || '#0b1220') : (t.bg || '#ffffff');
}
async function renderSiteManifest(req, res, slug, host) {
  const found = host ? await loadSiteByHost(host) : await loadPublishedSite(slug);
  if (!found) return res.status(404).json({ error: 'not found' });
  const s = found.site, base = host ? '' : '/s/' + encodeURIComponent(s.slug);
  const name = String(s.businessName || 'Site').slice(0, 45);
  const accent = siteAccent(s);
  const ver = siteIconVersion(s);
  const ic = (n) => `${base}/site-icon-${n}.png?v=${ver}`;
  // Toujours des images du site lui-même (même adresse), jamais d'adresse extérieure : c'est ce qui garantit la bonne icône sur l'écran d'accueil.
  const icons = [
    { src: ic('192'), sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: ic('512'), sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: ic('maskable'), sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ];
  const lang = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'].includes(String(s.lang || '')) ? s.lang : 'fr';
  const m = { name, short_name: name.slice(0, 14), description: String(s.tagline || s.seoDescription || '').slice(0, 120), lang, dir: 'ltr', id: base + '/', start_url: (base || '') + '/?source=pwa', scope: base + '/', display: 'standalone', display_override: ['standalone', 'minimal-ui'], orientation: 'portrait', background_color: siteSplashBg(s), theme_color: accent, prefer_related_applications: false, icons };
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800');
  return res.status(200).send(JSON.stringify(m));
}
// Icône du site (écran d'accueil, onglet, iPhone) : son logo sur fond blanc, sinon sa lettre sur sa couleur. Jamais le logo de la plateforme.
async function renderSiteIcon(req, res, slug, host, kind) {
  const found = host ? await loadSiteByHost(host) : await loadPublishedSite(slug);
  if (!found) return res.status(404).json({ error: 'not found' });
  const s = found.site, safe = kind === 'maskable';
  const size = kind === '180' ? 180 : (kind === '192' ? 192 : 512);
  let png = null, fromLogo = false;
  if (cloudIcon(s.logoUrl, size, safe)) {
    png = await fetchIconPng(cloudIcon(s.logoUrl, size, safe)) || await fetchIconPng(cloudIcon(s.logoUrl, size, safe, true));
    fromLogo = !!png;
  }
  // Pas de logo (ou logo injoignable) : la lettre du site sur sa couleur. Jamais d'erreur, jamais le logo de la plateforme.
  if (!png) png = siteIconLib.monogramPng(s.businessName, siteAccent(s), size, { safe });
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Length', String(png.length));
  // Une icône de secours ne reste pas longtemps en mémoire : dès que le logo répond, il la remplace.
  res.setHeader('Cache-Control', fromLogo || !s.logoUrl ? 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' : 'public, max-age=60, s-maxage=120');
  return res.status(200).send(png);
}
function renderSiteSw(req, res, slug, host) {
  const scope = host ? '/' : '/s/' + encodeURIComponent(slug);
  const page = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hors connexion</title><style>body{font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center;color:#0f172a;background:#f6f8fb}</style></head><body><div><h1 style="font-size:1.2rem">Pas de connexion</h1><p style="color:#5b6678">Vérifiez votre connexion internet puis réessayez.</p></div></body></html>`;
  const js = `var OFFLINE=${JSON.stringify(page)};
self.addEventListener('install',function(){self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim())});
self.addEventListener('fetch',function(e){if(e.request.mode!=='navigate')return;e.respondWith(fetch(e.request).catch(function(){return new Response(OFFLINE,{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}})}))});`;
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', scope);
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  return res.status(200).send(js);
}

// Une fiche qui n'existe plus (produit renommé ou supprimé) : vraie page 404, avec un lien vers le site.
function detailNotFound(res, slug) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=30');
  return res.status(404).send(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Page introuvable</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#f6f8fb;color:#0f172a;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center}
.card{max-width:420px}h1{font-size:1.3rem;margin-bottom:8px}p{color:#5b6678;line-height:1.5}
a{display:inline-block;margin-top:16px;background:#0f172a;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700}</style>
</head><body><div class="card"><h1>Cette page n'existe plus.</h1><p>Le produit ou l'article a peut-être été renommé ou retiré.</p>
<a href="/s/${encodeURIComponent(slug)}">Voir le site</a></div></body></html>`);
}

// Un site publié (et son propriétaire) ou null : mêmes règles que la page publique.
async function loadPublishedSite(slug) {
  if (!/^[a-z0-9-]{3,30}$/.test(slug)) return null;
  try {
    const snap = await db.collection('mini_sites').where('slug', '==', slug).limit(1).get();
    if (snap.empty || snap.docs[0].data().status !== 'published') return null;
    const site = snap.docs[0].data();
    if (snap.docs[0].id !== ADMIN_UID_RS && (!siteIsPremiumActive(site, 'publish') || staffHidden(snap.docs[0].id))) return null;
    return { site, ownerUid: snap.docs[0].id };
  } catch (e) { return null; }
}

// ---- Noms de domaine : achat, connexion et registre (collection « site_domains », réservée au serveur) ----
// Le champ « customDomain » d'un site est lisible par tous et modifiable par son propriétaire : on ne s'y fie jamais seul.
// Un nom de domaine n'ouvre un site que s'il est inscrit au registre par le serveur ET que la fiche du site le confirme.
const siteDomain = createSiteDomain({ db, adminUid: ADMIN_UID_RS, push: sendPushToUser, canConnect: (uid, site) => domainProOk(uid, site) });
const siteByDomain = (d) => siteDomain.siteByDomain(d);
const claimDomain = (d, uid) => siteDomain.claimDomain(d, uid);
const releaseDomain = (d, uid) => siteDomain.releaseDomain(d, uid);

// Site publié rattaché à un nom de domaine personnalisé (ex. ceciana.com) : null si inconnu, non publié ou sans Pack actif.
async function loadSiteByHost(host) {
  const h = normalizeDomain(host);
  if (!h) return null;
  try {
    const hit = await siteByDomain(h);
    if (!hit || hit.data.status !== 'published') return null;
    if (hit.id !== ADMIN_UID_RS && (!siteIsPremiumActive(hit.data, 'publish') || staffHidden(hit.id))) return null;
    return { site: hit.data, ownerUid: hit.id, domain: h };
  } catch (e) { return null; }
}

// robots.txt d'un nom de domaine personnalisé : tout est ouvert aux moteurs, le plan du site est celui du domaine.
async function renderSiteRobots(req, res, host) {
  const found = await loadSiteByHost(host);
  if (!found) return res.status(404).send('Not found');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=600, s-maxage=1800');
  return res.status(200).send('User-agent: *\nAllow: /\n\nSitemap: https://' + found.domain + '/sitemap.xml\n');
}

// Plan du site d'UN site : accueil, fiches produits / services, articles (avec leurs photos).
// Fenêtre « Signaler ce site » (pied de chaque mini-site publié) : mêmes styles et même ouverture que Confidentialité / Conditions.
const reportDialog = `<dialog class="lg" id="lg-report" aria-label="Signaler ce site"><div class="lg-card">
<style>.rp-l{display:block;margin:0 0 12px;font-weight:600}.rp-l select,.rp-l textarea{display:block;width:100%;margin-top:6px;padding:10px 12px;border:1px solid var(--border,#cbd5e1);border-radius:10px;background:var(--card,#fff);color:var(--ink,#0f172a);font:inherit;font-weight:400;box-sizing:border-box}.rp-ghost{background:transparent!important;color:var(--ink)!important;border:1px solid var(--border,#cbd5e1)!important}</style>
<h2>Signaler ce site</h2>
<p>Ce site vous semble être une arnaque, du spam ou un contenu interdit ? Dites-le-nous : chaque signalement est vérifié.</p>
<form id="rp-form" onsubmit="return cnReport(event)">
<label class="rp-l">Pourquoi ?<select id="rp-reason"><option value="spam">Spam ou publicité</option><option value="arnaque">Arnaque ou hameçonnage</option><option value="contenu">Contenu interdit ou choquant</option><option value="autre">Autre raison</option></select></label>
<label class="rp-l">Précisions (facultatif)<textarea id="rp-msg" maxlength="300" rows="3"></textarea></label>
<input type="text" id="rp-hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;opacity:0">
<button class="lg-x" type="submit" id="rp-btn">Envoyer le signalement</button></form>
<form method="dialog"><button class="lg-x rp-ghost" type="submit">Fermer</button></form></div></dialog>
<script>function cnReport(e){e.preventDefault();var b=document.getElementById('rp-btn');if(typeof SITE_LEAD==='undefined'||!SITE_LEAD||SITE_LEAD.kind!=='site'||SITE_PREVIEW){cnToast('Signalement indisponible sur cette page.');return false}
var old=b.textContent;b.disabled=true;b.textContent='Envoi…';
(window.cnHuman?window.cnHuman.get().catch(function(){return {}}):Promise.resolve({})).then(function(pf){pf=pf||{};
return fetch('/api/render-site',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'site_report',id:SITE_LEAD.id,reason:document.getElementById('rp-reason').value,message:document.getElementById('rp-msg').value,hp:document.getElementById('rp-hp').value,h:pf.h,hn:pf.hn})})})
.then(function(r){return r.json().catch(function(){return {}}).then(function(j){return {ok:r.ok,j:j}})})
.then(function(x){b.disabled=false;b.textContent=old;if(x.ok&&x.j.success){document.getElementById('rp-form').reset();var d=document.getElementById('lg-report');if(d&&d.close)d.close();cnToast('Merci, votre signalement a été envoyé.')}else{cnToast(x.j.error||'Envoi impossible, réessayez.')}})
.catch(function(){b.disabled=false;b.textContent=old;cnToast('Connexion impossible, réessayez.')});return false}</script>`;
// Vrai si le site ressemble à de l'hameçonnage / publicité massive (voir spam-guard.js) : absent des plans du site.
function siteIsSuspect(site) { try { return !!(spamGuard && spamGuard.analyzeSite(site).suspicious); } catch (e) { return false; } }
async function renderSiteSitemap(req, res, slug, host) {
  const found = host ? await loadSiteByHost(host) : await loadPublishedSite(slug);
  if (!found) return siteNotFoundPage(res);
  const urls = siteIsSuspect(found.site) ? [] : (host ? seoLib.siteUrls(found.site, 'https://' + found.domain, slug, '') : seoLib.siteUrls(found.site, SITE_ORIGIN, slug));
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800');
  return res.status(200).send(seoLib.sitemapXml(urls));
}

// Plan général (index) : le plan des pages de la plateforme + un plan par site publié.
// L'adresse /sitemap-sites.xml reste la même qu'avant (déjà donnée à Google) : elle devient un index.
async function renderSitemapIndex(req, res) {
  const today = new Date().toISOString().slice(0, 10);
  const items = [`  <sitemap><loc>${SITE_ORIGIN}/sitemap-pages.xml</loc><lastmod>${today}</lastmod></sitemap>`, `  <sitemap><loc>${SITE_ORIGIN}/sitemap-media.xml</loc><lastmod>${today}</lastmod></sitemap>`, `  <sitemap><loc>${SITE_ORIGIN}/sitemap-news.xml</loc><lastmod>${today}</lastmod></sitemap>`, `  <sitemap><loc>${SITE_ORIGIN}/sitemap-livres.xml</loc><lastmod>${today}</lastmod></sitemap>`, `  <sitemap><loc>${SITE_ORIGIN}/sitemap-boutique.xml</loc><lastmod>${today}</lastmod></sitemap>`];
  try {
    const snap = await db.collection('mini_sites').where('status', '==', 'published').get();
    snap.docs.filter((d) => { const s = d.data(); return s.slug && (d.id === ADMIN_UID_RS || siteIsPremiumActive(s, 'publish')) && !staffHidden(d.id) && !siteIsSuspect(s); }).slice(0, 5000).forEach((d) => {
      const s = d.data();
      items.push(`  <sitemap><loc>${SITE_ORIGIN}/s/${encodeURIComponent(s.slug)}/sitemap.xml</loc><lastmod>${escapeXml(String(s.updatedAt || s.createdAt || today).slice(0, 10))}</lastmod></sitemap>`);
    });
  } catch (e) { console.error('[render-site] sitemap index:', e.message); }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600');
  return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items.join('\n')}
</sitemapindex>`);
}

async function renderSitemap(req, res) {
  let urls = [];
  try {
    const snap = await db.collection('mini_sites').where('status', '==', 'published').get();
    try {
      const bs = await db.collection('businesses').where('status', '==', 'active').limit(500).get();
      bs.docs.filter((d) => businessIsProActive(d.data(), 'web')).forEach((d) => urls.push({ loc: `${SITE_ORIGIN}/e/${encodeURIComponent(d.id)}`, lastmod: new Date().toISOString().slice(0, 10) }));
    } catch (e) { /* secondaire */ }
    urls = urls.concat(snap.docs.filter((d) => !staffHidden(d.id)).map((d) => d.data()).filter((s) => s.slug && siteIsPremiumActive(s, 'publish') && !siteIsSuspect(s)).map((s) => ({
      loc: `${SITE_ORIGIN}/s/${encodeURIComponent(s.slug)}`,
      lastmod: (s.updatedAt || s.createdAt || new Date().toISOString()).slice(0, 10)
    })));
    // Panels de croissance actifs : vitrine publique /panel/<adresse>
    urls = urls.concat(snap.docs.filter((d) => !staffHidden(d.id)).map((d) => d.data()).filter((s) => s.slug && s.mpanel && s.mpanel.on && siteIsPremiumActive(s, 'publish')).map((s) => ({
      loc: `${SITE_ORIGIN}/panel/${encodeURIComponent(s.slug)}`,
      lastmod: String((s.mpanel && s.mpanel.updatedAt) || s.updatedAt || s.createdAt || new Date().toISOString()).slice(0, 10)
    })));
  } catch (e) {
    console.error('[render-site] sitemap:', e.message);
  }
  // Pages publiques partageables (publications, evenements, emplois, immobilier, voyages, cours, concours)
  try {
    const parts = await Promise.all(Object.keys(SHARE_KINDS).map(async (k) => {
      try {
        const sn = await db.collection(SHARE_KINDS[k].col).limit(150).get();
        return sn.docs.filter((x) => { try { return SHARE_KINDS[k].live(x.data()); } catch (e) { return false; } })
          .map((x) => { const dd = x.data(); return { loc: `${SITE_ORIGIN}/p/${k}/${encodeURIComponent(x.id)}`, lastmod: String(dd.updatedAt || dd.createdAt || new Date().toISOString()).slice(0, 10) }; });
      } catch (e) { return []; }
    }));
    parts.forEach((l) => { urls = urls.concat(l); });
  } catch (e) { /* secondaire */ }
  // Actualités publiées : page de liste + un article par adresse (jamais bloquant).
  try { if (newsSeo) urls = urls.concat(newsSeo.sitemapEntries(await loadNewsItems())); } catch (e) { /* secondaire */ }
  // Livres en vente : page de liste + une page par livre (jamais bloquant).
  try { if (booksSeo) urls = urls.concat(booksSeo.sitemapEntries(await loadBookItems())); } catch (e) { /* secondaire */ }
  // Boutique publique : page de liste + une page par article (jamais bloquant).
  try { if (shopSeo) urls = urls.concat(shopSeo.sitemapEntries(await loadShopItems())); } catch (e) { /* secondaire */ }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${escapeXml(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><changefreq>weekly</changefreq></url>`).join('\n')}
</urlset>`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600');
  return res.status(200).send(xml);
}

// Apercu fidele (POST) : meme rendu que le site public, a partir des donnees
// du formulaire / du site (brouillon inclus), avec option "voir en Premium"
// pour montrer avant paiement ce que donne le Pack Pro. Aucune lecture ni
// ecriture en base, aucun compteur de vues, page noindex.
async function renderPreview(req, res) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  const raw = b && b.site;
  if (!raw || typeof raw !== 'object' || JSON.stringify(raw).length > 400000) {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(400).send('Bad request');
  }
  const site = Object.assign({}, raw, { status: 'published' });
  return sendPreviewPage(res, site, { premium: !!b.premium, lang: String(b.lang || '') });
}

// Page d'aperçu : exactement le rendu serveur d'un site publié, sans enregistrement ni statistiques.
async function sendPreviewPage(res, site, o) {
  const slug = String(site.slug || 'apercu').toLowerCase();
  let panelStore = null;
  // Aperçu d'un modèle de la galerie : on montre la vitrine du modèle (disposition, couleurs, polices), car le panel de commande, lui, ne dépend que de la couleur.
  if (String(site.siteType) === 'smm' && !(site.panel && site.panel.on) && !o.templateSample) {
    try { panelStore = await managedPanel.previewStore(site); } catch (e) { panelStore = null; }
    // Site de croissance : l'aperçu montre le vrai panel (menu, services, commande), pas une vitrine.
    if (panelStore) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', o.sample ? 'public, max-age=300, s-maxage=3600' : 'no-store'); return res.status(200).send(panelPageHtml(panelStore, slug, { preview: true })); }
  }
  const html = buildSiteHtml(site, slug, { preview: true, sample: !!o.sample, lang: o.lang, forcePremium: !!o.premium, panelStore });
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', o.sample ? 'public, max-age=300, s-maxage=3600' : 'no-store');
  return res.status(200).send(html);
}

// Aperçu d'un modèle de la galerie : vrai rendu serveur avec un site d'exemple (illustrations générées, aucune photo externe).
async function renderSample(req, res) {
  const type = SAMPLE_TYPES.includes(String(req.query.sample)) ? String(req.query.sample) : 'entreprise';
  const tpl = SITE_TEMPLATES[String(req.query.tpl)] ? String(req.query.tpl) : 'classique';
  res.setHeader('X-Robots-Tag', 'noindex');
  return sendPreviewPage(res, sampleSite(type, tpl, SITE_TEMPLATES[tpl].accent), { premium: true, sample: true, templateSample: true, lang: String(req.query.lang || '') });
}

// ---------------- Rendez-vous et newsletter (v-pro20) ----------------
// Les visiteurs n'ont pas de compte : l'ecriture passe par le serveur (SDK admin),
// donc aucune regle Firestore a modifier. Collection "site_leads" (jamais lisible
// depuis le navigateur). Le proprietaire lit et gere ses demandes avec son jeton.
const LEAD_ACTIONS = ['lead', 'site_report', 'leads_list', 'leads_update'];
const sitePanel = createSitePanel({ db, admin, push: sendPushToUser });
// Commande visiteur (publique) : valide contre le catalogue publie, n'appelle jamais le fournisseur.
async function panelOrderApi(req, res, b) {
  try {
    const id = cleanText(b.id, 128);
    if (!id || /[\/]/.test(id)) return res.status(400).json({ error: 'Demande invalide.' });
    if (b.hp) return res.status(200).json({ success: true });
    await enforceRateLimit({ scope: 'site-panel-order', id: getClientIp(req), limit: 10, windowSec: 3600 });
    await enforceRateLimit({ scope: 'site-panel-order-target', id, limit: 300, windowSec: 86400 });
    const r = await sitePanel.publicOrder(id, b);
    return res.status(200).json({ success: true, total: r.total });
  } catch (e) {
    const code = e && e.status ? e.status : 500;
    return res.status(code).json({ error: code >= 500 ? 'Erreur serveur, réessayez.' : (e.message || 'Erreur') });
  }
}

// Lien de notification du vendeur : chaque événement (commande, message, rendez-vous…) est envoyé, signé, à son adresse. Jamais bloquant.
async function fireWebhook(siteId, site, event, data) {
  try {
    // L'adresse de notification est un secret du vendeur : elle vit dans « site_secrets » (serveur seul), jamais sur la fiche publique du site.
    const sec = await db.collection('site_secrets').doc(siteId).get();
    const sd = sec.exists ? sec.data() : {};
    if (!sd.webhookOn || !sd.webhookUrl || !sd.webhookSecret) return;
    const secret = access.unseal(sd.webhookSecret, access.serverSecret());
    await access.sendWebhook({ url: sd.webhookUrl, secret }, access.webhookEnvelope(event, { id: siteId, slug: site.slug, name: site.businessName }, data), { timeoutMs: 2500 });
  } catch (e) { /* le système du vendeur ne doit jamais gêner le visiteur */ }
}

// Vérification « humain » : 'ok' (preuve valide, utilisée une seule fois), 'skip' (le serveur n'a pas de secret : tout passe comme avant),
// 'none' (pas de preuve : page ancienne, calcul impossible ou preuve expirée — jamais bloquant, seulement jugé plus sévèrement),
// 'bad' (preuve fabriquée, modifiée ou déjà utilisée : c'est un robot).
async function humanStatus(b) {
  if (!humanCheck || !humanCheck.available()) return 'skip';
  if (!b || typeof b.h !== 'string' || b.hn == null || b.hn === '') return 'none';
  const v = humanCheck.verify(b.h, b.hn);
  if (!v.ok) return (v.reason === 'expire' || v.reason === 'trop-tot') ? 'none' : 'bad';
  try { await enforceRateLimit({ scope: 'human-used', id: v.rand, limit: 1, windowSec: 1800 }); return 'ok'; }
  catch (e) { if (e && e.status === 429) return 'bad'; throw e; }
}
// Défi de la vérification « humain » (GET /api/render-site?hc=1) : signé, sans état, jamais mis en cache.
function humanChallenge(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  let out = {};
  try { const c = humanCheck && humanCheck.available() ? humanCheck.issue() : null; if (c) out = { c: c.token, b: c.bits }; } catch (e) { out = {}; }
  return res.status(200).json(out);
}

async function leadsApi(req, res) {
  const b = getBody(req);
  const action = String(b.action || '');
  const json = (code, o) => res.status(code).json(o);
  try {
    if (action === 'lead') {
      const kind = b.kind === 'biz' ? 'biz' : 'site';
      const id = cleanText(b.id, 128);
      const type = b.type === 'newsletter' ? 'newsletter' : (b.type === 'appointment' ? 'appointment' : (b.type === 'message' ? 'message' : (b.type === 'order' ? 'order' : '')));
      if (type === 'order' && kind !== 'site') return json(404, { error: 'Service non disponible.' });
      if (!id || !type || /[\/]/.test(id)) return json(400, { error: 'Demande invalide.' });
      if (b.hp) { if (spamGuard) await spamGuard.spamNote(db, admin, 'piege'); return json(200, { success: true }); } // robot : on fait semblant
      // Formulaire rempli en moins de 1,5 seconde : un robot (la page envoie « t » = temps passé sur la page).
      if (spamGuard && type !== 'order' && spamGuard.formTooFast(typeof b.t === 'number' ? b.t : undefined)) { await spamGuard.spamNote(db, admin, 'rapide'); return json(200, { success: true }); }
      // Preuve « humain » invisible : fausse ou déjà utilisée = robot (réponse « envoyé », rien d'enregistré) ; absente = jugement plus sévère plus bas.
      const human = type === 'order' ? 'skip' : await humanStatus(b);
      if (human === 'bad') { if (spamGuard) await spamGuard.spamNote(db, admin, 'preuve'); return json(200, { success: true }); }
      if (human === 'none' && spamGuard) await spamGuard.spamNote(db, admin, 'sans-preuve');
      const ip = getClientIp(req);
      await enforceRateLimit({ scope: 'site-lead', id: ip, limit: 10, windowSec: 3600 });
      await enforceRateLimit({ scope: 'site-lead-target', id: kind + ':' + id, limit: 200, windowSec: 86400 });

      let owner, label, cfg;
      if (kind === 'site') {
        const snap = await db.collection('mini_sites').doc(id).get();
        const d = snap.exists ? snap.data() : null;
        if (!d || d.status !== 'published' || !siteIsPremiumActive(d, 'publish') || staffHidden(id)) return json(404, { error: 'Site introuvable.' });
        owner = id; label = d.businessName || 'votre site'; cfg = d;
      } else {
        const snap = await db.collection('businesses').doc(id).get();
        const d = snap.exists ? snap.data() : null;
        if (!d || !businessIsProActive(d, 'web')) return json(404, { error: 'Entreprise introuvable.' });
        owner = id; label = d.businessName || 'votre entreprise'; cfg = d;
      }
      const feature = type === 'appointment' ? cfg.booking : (type === 'newsletter' ? cfg.newsletter : (type === 'order' ? { enabled: shopLib.normalizePayment(cfg.payment).orders } : { enabled: true }));
      if (!feature || !feature.enabled) return json(403, { error: 'Service non disponible.' });

      // Contenu du message, e-mail jetable, doublon : la réponse reste « envoyé » (le robot ne s'adapte pas) mais rien n'est enregistré
      // et le propriétaire n'est pas dérangé. Une page ancienne (sans minuterie) est jugée plus sévèrement.
      if (spamGuard && type !== 'order') {
        let why = '';
        if (type === 'newsletter') { const em = spamGuard.analyzeEmail(b.email); if (em.spam && em.reason !== 'invalide') why = 'email-' + em.reason; }
        else { const sp = spamGuard.analyzeMessage({ name: b.name, contact: b.contact || b.phone, message: b.message, strict: typeof b.t !== 'number' || human === 'none' }); if (sp.spam) why = sp.reasons[0] || 'contenu'; }
        if (!why && type !== 'newsletter') {
          try { await enforceRateLimit({ scope: 'site-lead-dup', id: spamGuard.dupKey([kind, id, type, b.name, b.contact || b.phone, b.message, b.date, b.time]), limit: 1, windowSec: 3600 }); }
          catch (e) { if (e && e.status === 429) why = 'doublon'; else throw e; }
        }
        if (why) { await spamGuard.spamNote(db, admin, why); return json(200, { success: true }); }
      }
      const nowIso = new Date().toISOString();
      const base = { ownerUid: owner, kind, type, status: 'new', createdAt: nowIso };
      let title, body, docRef, orderOut = null, stored = null;
      if (type === 'order') {
        // Commande en ligne : le total est recalculé ICI d'après le catalogue publié (jamais d'après le navigateur).
        await enforceRateLimit({ scope: 'site-order', id: ip, limit: 6, windowSec: 3600 });
        const order = shopLib.buildOrder(cfg, b);
        const cust = shopLib.buildCustomer(cfg, b, String(cfg.contactWhatsapp || '').replace(/\D/g, '').length > 0);
        const ref = shopLib.orderRef();
        // Client connecté à son compte : la commande lui est rattachée (« Mes commandes »). Un visiteur sans compte peut commander aussi.
        let customerUid = '';
        if (req.headers && req.headers.authorization) { try { customerUid = (await verifyCaller(req)).uid; } catch (e) { customerUid = ''; } }
        docRef = db.collection('site_leads').doc();
        stored = Object.assign(base, customerUid ? { customerUid } : {}, { ref, name: cust.name, phone: cust.phone, address: cust.address, note: cust.note, items: order.items, count: order.count, total: order.total, cur: order.cur, iso: order.iso, amount: order.amount, pay: cust.pay, payLabel: cust.payLabel, payRef: cust.payRef, paid: false });
        await docRef.set(stored);
        title = 'Nouvelle commande ' + ref;
        body = `${cust.name} · ${order.total} · ${order.count} article${order.count > 1 ? 's' : ''}`;
        orderOut = { ref, total: order.total, amount: order.amount, iso: order.iso };
      } else if (type === 'newsletter') {
        const email = cleanText(b.email, 120).toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return json(400, { error: 'Adresse e-mail invalide.' });
        const key = crypto.createHash('sha1').update(email).digest('hex').slice(0, 24);
        docRef = db.collection('site_leads').doc(`nl_${kind}_${owner}_${key}`);
        const ex = await docRef.get();
        if (ex.exists) return json(200, { success: true });
        stored = Object.assign(base, { email });
        await docRef.set(stored);
        title = 'Nouvel abonné newsletter'; body = email;
      } else if (type === 'message') {
        const name = cleanText(b.name, 60), contact = cleanText(b.contact, 120), message = cleanText(b.message, 800, { keepNewlines: true });
        if (!name || message.length < 3) return json(400, { error: 'Nom et message requis.' });
        docRef = db.collection('site_leads').doc();
        stored = Object.assign(base, { name, contact, message });
        await docRef.set(stored);
        title = 'Nouveau message'; body = `${name} : ${message.slice(0, 90)}`;
      } else {
        const name = cleanText(b.name, 60), phone = cleanText(b.phone, 30);
        const date = cleanText(b.date, 10), time = cleanText(b.time, 5);
        if (!name || phone.replace(/\D/g, '').length < 6) return json(400, { error: 'Nom et téléphone requis.' });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return json(400, { error: 'Date ou heure invalide.' });
        const t = Date.parse(date + 'T00:00:00Z');
        if (!isFinite(t) || t < Date.now() - 2 * 86400000 || t > Date.now() + 400 * 86400000) return json(400, { error: 'Choisissez une date à venir.' });
        docRef = db.collection('site_leads').doc();
        stored = Object.assign(base, { name, phone, service: cleanText(b.service, 80), date, time, message: cleanText(b.message, 400, { keepNewlines: true }) });
        await docRef.set(stored);
        title = 'Nouveau rendez-vous'; body = `${name} · ${date} à ${time}`;
      }
      const url = ((type === 'message' || type === 'order') && kind === 'site' && cfg.slug) ? '/s/' + encodeURIComponent(cfg.slug) + '?espace=1&tab=leads' : '/?leads=' + kind;
      // Le propriétaire du compte et les gestionnaires du site (le client, si le site est créé pour lui) sont prévenus.
      const who = kind === 'site' ? access.recipients(owner, cfg) : [owner];
      try {
        await Promise.all(who.map(async (u) => {
          await db.collection('notifications').add({ uid: u, title, body, type: 'lead', url, read: false, createdAt: nowIso });
          await sendPushToUser(u, title, body, url, { category: 'activity' });
        }));
      } catch (e) { /* la demande est deja enregistree */ }
      // Lien de notification du vendeur (webhook) : jamais bloquant pour le visiteur.
      if (kind === 'site') {
        const leadData = access.publicLead(Object.assign({ id: docRef.id }, stored));
        await fireWebhook(owner, cfg, type === 'order' ? 'order.created' : type === 'message' ? 'message.created' : type === 'appointment' ? 'appointment.created' : 'newsletter.subscribed', leadData);
      }
      return json(200, orderOut ? Object.assign({ success: true }, orderOut) : { success: true });
    }

    // Signalement d'un site par un visiteur (spam, arnaque, contenu interdit) : enregistré, l'administrateur est prévenu. Aucune action automatique.
    if (action === 'site_report') {
      const id = cleanText(b.id, 128);
      if (!id || /[\/]/.test(id)) return json(400, { error: 'Demande invalide.' });
      if (b.hp) return json(200, { success: true });
      const human = await humanStatus(b);
      if (human === 'bad') { if (spamGuard) await spamGuard.spamNote(db, admin, 'preuve'); return json(200, { success: true }); }
      const verified = human === 'ok' || human === 'skip';       // sans preuve : enregistré, mais l'administrateur n'est pas dérangé
      const reason = ['spam', 'arnaque', 'contenu', 'autre'].includes(b.reason) ? b.reason : 'autre';
      const note = cleanText(b.message, 300, { keepNewlines: true });
      const ip = getClientIp(req);
      await enforceRateLimit({ scope: 'site-report', id: ip, limit: 5, windowSec: 3600 });
      await enforceRateLimit({ scope: 'site-report-target', id: id, limit: 60, windowSec: 86400 });
      const snap = await db.collection('mini_sites').doc(id).get();
      const d = snap.exists ? snap.data() : null;
      if (!d || d.status !== 'published') return json(404, { error: 'Site introuvable.' });
      // Même personne, même site, même jour : un seul signalement compté.
      const who = crypto.createHash('sha1').update(String(ip) + '|' + id + '|' + new Date().toISOString().slice(0, 10)).digest('hex').slice(0, 20);
      const ref = db.collection('site_reports').doc('r_' + id + '_' + who);
      const ex = await ref.get();
      if (ex.exists) return json(200, { success: true });
      const nowIso = new Date().toISOString();
      await ref.set({ siteId: id, slug: String(d.slug || ''), name: String(d.businessName || '').slice(0, 80), reason, note, createdAt: nowIso, status: 'new', verified });
      let count = 1;
      try { const all = await db.collection('site_reports').where('siteId', '==', id).limit(50).get(); count = all.size || 1; } catch (e) { /* secondaire */ }
      if (verified) try {
        const title = 'Site signalé (' + reason + ')';
        const body = (d.businessName || d.slug || id) + ' · signalement n° ' + count + (note ? ' : ' + note.slice(0, 80) : '');
        await db.collection('notifications').add({ uid: ADMIN_UID_RS, title, body, type: 'report', url: '/s/' + encodeURIComponent(d.slug || id), read: false, createdAt: nowIso });
        await sendPushToUser(ADMIN_UID_RS, title, body, '/s/' + encodeURIComponent(d.slug || id), { category: 'activity' });
      } catch (e) { /* le signalement est déjà enregistré */ }
      if (spamGuard) await spamGuard.spamNote(db, admin, 'signalement');
      return json(200, { success: true });
    }

    if (action === 'leads_list' || action === 'leads_update') {
      const caller = await verifyCaller(req);
      await enforceRateLimit({ scope: 'site-leads-owner', id: caller.uid, limit: 120, windowSec: 600 });
      // Un gestionnaire du site (le client) voit et traite les demandes du site, comme le propriétaire.
      let target = caller.uid;
      const wantSite = cleanText(b.siteId, 128);
      if (wantSite && wantSite !== caller.uid && !/[\/]/.test(wantSite)) {
        const ms = await db.collection('mini_sites').doc(wantSite).get();
        if (!ms.exists || !access.isManager(ms.data(), caller.uid)) return json(403, { error: 'Accès refusé à ce site.' });
        target = wantSite;
      }
      if (action === 'leads_list') {
        const kind = b.kind === 'biz' ? 'biz' : 'site';
        const snap = await db.collection('site_leads').where('ownerUid', '==', target).limit(500).get();
        const items = snap.docs.map((d) => Object.assign({ id: d.id }, d.data())).filter((x) => x.kind === kind)
          .sort((a, c) => String(c.createdAt).localeCompare(String(a.createdAt))).slice(0, 300);
        return json(200, { success: true, items });
      }
      const leadId = cleanText(b.leadId, 128);
      if (!leadId || /[\/]/.test(leadId)) return json(400, { error: 'Demande invalide.' });
      const ref = db.collection('site_leads').doc(leadId);
      const d = await ref.get();
      if (!d.exists || d.data().ownerUid !== target) return json(404, { error: 'Introuvable.' });
      if (b.op === 'delete') { await ref.delete(); return json(200, { success: true }); }
      // Commande encaissée : le vendeur (ou son système de paiement, via l'API) marque la commande « payée ».
      if (typeof b.paid === 'boolean') {
        if (d.data().type !== 'order') return json(400, { error: 'Statut invalide.' });
        const now = new Date().toISOString();
        await ref.update({ paid: b.paid, paidAt: b.paid ? now : null, updatedAt: now });
        if (b.paid && target) { try { const ms = await db.collection('mini_sites').doc(target).get(); if (ms.exists) await fireWebhook(target, ms.data(), 'order.paid', access.publicLead(Object.assign({ id: leadId }, d.data(), { paid: true, paidAt: now }))); } catch (e) { /* secondaire */ } }
        return json(200, { success: true });
      }
      const st = ['new', 'confirmed', 'done', 'cancelled'].includes(b.status) ? b.status : null;
      if (!st) return json(400, { error: 'Statut invalide.' });
      await ref.update({ status: st, updatedAt: new Date().toISOString() });
      return json(200, { success: true });
    }
    return json(400, { error: 'Action inconnue.' });
  } catch (e) {
    const code = e && e.status ? e.status : 500;
    if (code >= 500) console.error('[render-site] leads:', e && e.message);
    return json(code, { error: code >= 500 ? 'Erreur serveur, réessayez.' : (e.message || 'Erreur') });
  }
}

// ---------------- Espace propriétaire du site (connecté) et messagerie « Aide pour mon site » ----------------
// Tout passe par le serveur : le propriétaire est identifié par son jeton Firebase, jamais par un identifiant envoyé par la page.
const siteSupport = createSiteSupport({ db, admin, push: sendPushToUser, adminUid: ADMIN_UID_RS });
// Équipe : rôles vérifiés par le serveur. staffHidden(id) : site mis hors ligne par la modération (liste gardée en mémoire 60 s).
const staff = staffRoles ? staffRoles.createStaff({
  db, adminUid: ADMIN_UID_RS, auth: () => admin.auth(), deleteField: (admin.firestore && admin.firestore.FieldValue && admin.firestore.FieldValue.delete) ? admin.firestore.FieldValue.delete() : null,
  notify: async (uid, title, body, url) => {
    await db.collection('notifications').add({ uid, title, body, type: 'staff', url: url || '/', read: false, createdAt: new Date().toISOString() });
    await sendPushToUser(uid, title, body, url || '/', { category: 'activity' });
  }
}) : null;
const staffHidden = (id) => !!(staff && staff.isHidden(id));
const clientSites = createClientSites({ db, admin, siteOrigin: SITE_ORIGIN });
const siteTransfer = createSiteTransfer({ db, admin, push: sendPushToUser, siteOrigin: SITE_ORIGIN, adminUid: ADMIN_UID_RS });
const SITE_OWNER_ACTIONS = ['site_owner_overview', 'site_owner_update', 'site_owner_seed', 'site_owner_products_save', 'site_owner_payment_save', 'site_owner_seo_save', 'site_owner_seo_ping', 'site_owner_brand_save', 'site_owner_client_set', 'site_owner_access_get', 'site_owner_invite_create', 'site_owner_invite_revoke', 'site_owner_manager_remove', 'site_owner_integrations_get', 'site_owner_webhook_save', 'site_owner_webhook_test', 'site_owner_apikey_create', 'site_owner_apikey_revoke', 'site_owner_domain_save', 'site_owner_domain_check', 'site_owner_domain_buy', 'site_owner_domain_status', 'site_owner_domain_renew', 'client_site_create', 'client_site_enter', 'client_site_back', 'client_site_handover', 'client_site_list', 'client_site_fund', 'client_site_remove', 'domain_shop_search', 'domain_shop_buy', 'domain_shop_list', 'domain_shop_renew', 'domain_shop_connect', 'site_domain_admin_get', 'site_domain_admin_save', 'site_domain_admin_resolve', 'site_invite_accept', 'site_manager_check', 'site_customer_orders', 'site_owner_media_add', 'site_owner_media_del', 'site_owner_post_add', 'site_owner_post_del', 'site_help_send', 'site_help_thread', 'site_help_admin_list', 'site_help_admin_get', 'site_help_admin_reply', 'site_help_admin_close', 'site_transfer_status', 'site_transfer_create', 'site_transfer_cancel', 'site_transfer_preview', 'site_transfer_accept', 'staff_me', 'staff_list', 'staff_invite', 'staff_set_role', 'staff_remove', 'staff_reports', 'staff_report_resolve', 'staff_site_hide', 'staff_user_find', 'staff_finance', 'staff_update', 'staff_set_active', 'staff_report_flag', 'staff_sites', 'staff_books', 'staff_book_seo', 'staff_stats', 'staff_audit'];
const OWNER_FIELDS = { tagline: 120, announcement: 140, hours: 120, address: 160, contactPhone: 30, contactWhatsapp: 30, contactEmail: 120, aboutText: 1500 };
// Les fichiers publiés par le propriétaire sont envoyés à Cloudinary (comme dans l'application) : on n'accepte que les adresses de NOTRE espace Cloudinary.
const CLOUD_NAME_RS = 'aqe4fxh4';
const CLOUD_KIND_RS = { image: 'image', video: 'video', file: 'raw' };
function cloudUrl(u, kind) {
  const v = String(u || '');
  if (v.length > 500) return '';
  const m = /^https:\/\/res\.cloudinary\.com\/([a-z0-9]+)\/(image|video|raw)\/upload\/[A-Za-z0-9_\-./%~+,=:@]+$/.exec(v);
  return m && m[1] === CLOUD_NAME_RS && m[2] === CLOUD_KIND_RS[kind] ? v : '';
}
const MAX_SITE_MEDIA = 300, MAX_SITE_POSTS = 300;
// Réservé au propriétaire du compte : inviter / retirer des gestionnaires, dire « pour qui est ce site », domaine.
const OWNER_ONLY = ['site_owner_client_set', 'site_owner_access_get', 'site_owner_invite_create', 'site_owner_invite_revoke', 'site_owner_manager_remove', 'site_owner_domain_save', 'site_owner_domain_check', 'site_owner_domain_buy', 'site_owner_domain_status', 'site_owner_domain_renew'];
// Nom de domaine d'un site : minuscules, sans http(s)://, sans « www. », sans chemin. '' si invalide.
function normalizeDomain(v) {
  let t = String(v == null ? '' : v).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '').replace(/^www\./, '');
  if (!/^(?=.{4,100}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(t)) return '';
  if (/(^|\.)(coeurnohuniverse\.com|vercel\.app|localhost)$/.test(t)) return '';
  return t;
}

// Un domaine personnalisé ne sert qu'à un site publié : il faut donc le Pack Pro (publication en ligne).
const DOMAIN_PRO_MSG = 'Le Pack Pro est nécessaire pour mettre votre site en ligne sur votre propre domaine. Activez-le dans l’application, puis revenez ici.';
const domainProOk = (uid, site) => uid === ADMIN_UID_RS || siteIsPremiumActive(site, 'publish');

// Durée, note et droits en plus envoyés par le propriétaire : on ne transmet que les champs réellement présents (le serveur les valide).
function staffOpts(b) {
  const o = {};
  if (b.days !== undefined) o.days = b.days;
  if (b.note !== undefined) o.note = cleanText(b.note, 140);
  if (b.extra !== undefined) o.extra = b.extra;
  return o;
}
// Actions de l'équipe : chaque action vérifie le rôle côté serveur (staff-roles.js) et laisse une trace dans le journal.
async function staffApi(a, uid, b, json) {
  if (!staff) {
    // Le propriétaire (seul à voir ce texte) apprend tout de suite quel fichier manque et où le poser ; les autres voient le message habituel.
    return json(503, { error: uid === ADMIN_UID_RS
      ? 'Le fichier api/_lib/staff-roles.js est introuvable sur le serveur. Il doit être dans le dossier api, puis dans le dossier _lib (avec le tiret bas devant), pas dans « lib ».'
      : 'Service momentanément indisponible.' });
  }
  try {
    if (a === 'staff_me') return json(200, Object.assign({ success: true }, await staff.me(uid)));
    if (a === 'staff_list') return json(200, Object.assign({ success: true }, await staff.list(uid)));
    if (a === 'staff_invite') return json(200, { success: true, member: await staff.invite(uid, b.email, String(b.role || ''), staffOpts(b)) });
    if (a === 'staff_set_role') return json(200, { success: true, member: await staff.setRole(uid, String(b.uid || ''), String(b.role || ''), staffOpts(b)) });
    if (a === 'staff_update') return json(200, Object.assign({ success: true }, await staff.update(uid, String(b.uid || ''), staffOpts(b))));
    if (a === 'staff_set_active') return json(200, Object.assign({ success: true }, await staff.setActive(uid, String(b.uid || ''), b.active === true)));
    if (a === 'staff_remove') return json(200, Object.assign({ success: true }, await staff.remove(uid, String(b.uid || ''))));
    if (a === 'staff_reports') return json(200, Object.assign({ success: true }, await staff.reportsList(uid)));
    if (a === 'staff_report_resolve') return json(200, Object.assign({ success: true }, await staff.reportResolve(uid, String(b.kind || ''), String(b.id || ''), String(b.status || ''))));
    if (a === 'staff_report_flag') return json(200, Object.assign({ success: true }, await staff.reportFlag(uid, String(b.kind || ''), String(b.id || ''), b.flag === true, cleanText(b.note, 160))));
    if (a === 'staff_site_hide') return json(200, Object.assign({ success: true }, await staff.siteHide(uid, String(b.siteId || ''), b.hidden === true, cleanText(b.reason, 200))));
    if (a === 'staff_sites') return json(200, Object.assign({ success: true }, await staff.sitesList(uid, { q: cleanText(b.q, 60), only: String(b.only || '') })));
    if (a === 'staff_books') return json(200, Object.assign({ success: true }, await staff.booksList(uid, { q: cleanText(b.q, 60) })));
    if (a === 'staff_book_seo') return json(200, Object.assign({ success: true }, await staff.bookSeo(uid, String(b.id || ''), b.hidden === true)));
    if (a === 'staff_stats') return json(200, Object.assign({ success: true }, await staff.stats(uid)));
    if (a === 'staff_audit') return json(200, Object.assign({ success: true }, await staff.auditList(uid, { days: b.days, action: cleanText(b.auditAction, 40), by: cleanText(b.by, 128), q: cleanText(b.q, 60) })));
    if (a === 'staff_user_find') return json(200, Object.assign({ success: true }, await staff.userFind(uid, b.email)));
    if (a === 'staff_finance') return json(200, Object.assign({ success: true }, await staff.finance(uid, b.days)));
    return json(400, { error: 'Demande inconnue.' });
  } catch (e) {
    if (e && e.status && e.status < 500) return json(e.status, { error: e.message });
    throw e;
  }
}

async function siteOwnerApi(req, res, b) {
  const json = (code, o) => res.status(code).json(o);
  try {
    const caller = await verifyCaller(req);
    await enforceRateLimit({ scope: 'site-owner', id: caller.uid, limit: 240, windowSec: 600 });
    const a = String(b.action || ''), uid = caller.uid;
    if (a.indexOf('staff_') === 0) return staffApi(a, uid, b, json);
    if (a.indexOf('site_help_admin_') === 0) {
      // Lire : droit « help_read » ; répondre ou clore : droit « help ».
      const helpPerm = (a === 'site_help_admin_list' || a === 'site_help_admin_get') ? 'help_read' : 'help';
      if (uid !== ADMIN_UID_RS && !(staff && await staff.canDo(uid, helpPerm))) return json(403, { error: 'Accès réservé.' });
      if (a === 'site_help_admin_list') return json(200, await siteSupport.adminList());
      if (a === 'site_help_admin_get') return json(200, await siteSupport.adminGet(b.id));
      if (a === 'site_help_admin_reply') {
        const r = await siteSupport.adminReply(b);
        if (uid !== ADMIN_UID_RS && staff) await staff.audit(uid, await staff.roleOf(uid), 'help_reply', cleanText(b.id, 128), '');
        return json(200, r);
      }
      return json(200, await siteSupport.adminClose(b.id));
    }
    // Réglages de l'achat automatique de domaines (coordonnées du titulaire) : réservés à l'administrateur de la plateforme.
    if (a === 'site_domain_admin_get' || a === 'site_domain_admin_save' || a === 'site_domain_admin_resolve') {
      if (uid !== ADMIN_UID_RS) return json(403, { error: 'Accès réservé.' });
      try { return json(200, a === 'site_domain_admin_get' ? await siteDomain.adminGet() : a === 'site_domain_admin_save' ? await siteDomain.adminSave(b.contact, b.settings) : await siteDomain.adminResolve(b.uid, b.decision)); }
      catch (e) { if (e && e.status && e.status < 500) return json(e.status, { error: e.message }); throw e; }
    }
    // Service « Achat Domaine » : indépendant du site (on peut acheter un nom sans avoir encore de site). Paiement par portefeuille.
    if (a.indexOf('domain_shop_') === 0) {
      const lim = { domain_shop_search: 40, domain_shop_list: 240, domain_shop_buy: 12, domain_shop_renew: 12, domain_shop_connect: 30 }[a];
      if (!lim) return json(400, { error: 'Demande inconnue.' });
      await enforceRateLimit({ scope: 'shop-' + a.slice(12), id: uid, limit: lim, windowSec: 3600 });
      try {
        if (a === 'domain_shop_list') return json(200, await siteDomain.shopList(uid));
        if (a === 'domain_shop_search') return json(200, await siteDomain.shopSearch(uid, cleanText(b.name, 120)));
        const dom = normalizeDomain(String(b.domain == null ? '' : b.domain));
        if (!dom) return json(400, { error: 'Nom de domaine invalide. Exemple : monsite.com' });
        if (a === 'domain_shop_buy') return json(200, await siteDomain.shopBuy(uid, dom, b.price, b.connect === true));
        if (a === 'domain_shop_renew') return json(200, await siteDomain.shopRenew(uid, dom, b.price));
        return json(200, await siteDomain.shopConnect(uid, dom, b.mode === 'disconnect' ? 'disconnect' : 'connect'));
      } catch (e) {
        if (e && e.status && (e.status < 500 || e.status === 502 || e.status === 503)) return json(e.status, { error: e.message, code: e.code || '', price: e.price, balance: e.balance, refunded: !!e.refunded });
        throw e;
      }
    }
    // « Créer le site pour un client » : compte du client, entrée dans son compte, remise des identifiants.
    if (a.indexOf('client_site_') === 0) {
      const lim = { client_site_create: 12, client_site_enter: 60, client_site_back: 60, client_site_handover: 20, client_site_list: 240, client_site_fund: 30, client_site_remove: 20 }[a];
      if (!lim) return json(400, { error: 'Demande inconnue.' });
      await enforceRateLimit({ scope: 'client-' + a.slice(12), id: uid, limit: lim, windowSec: 3600 });
      try {
        if (a === 'client_site_create') return json(200, await clientSites.create(uid, (caller.decoded && caller.decoded.name) || String(caller.email || '').split('@')[0], b));
        if (a === 'client_site_enter') return json(200, await clientSites.enter(uid, b));
        if (a === 'client_site_back') return json(200, await clientSites.back(uid, b));
        if (a === 'client_site_handover') return json(200, await clientSites.handover(uid, b));
        if (a === 'client_site_list') return json(200, await clientSites.list(uid));
        if (a === 'client_site_fund') return json(200, await clientSites.fund(uid, b));
        return json(200, await clientSites.remove(uid, b));
      } catch (e) {
        if (e && e.status && e.status < 500) return json(e.status, { error: e.message, code: e.code || '' });
        throw e;
      }
    }
    // « Donner mon site à quelqu'un » : code de transfert, aperçu pour le destinataire, acceptation (le site change de propriétaire).
    if (a.indexOf('site_transfer_') === 0) {
      const lim = { site_transfer_status: 120, site_transfer_create: 12, site_transfer_cancel: 30, site_transfer_preview: 30, site_transfer_accept: 10 }[a];
      if (!lim) return json(400, { error: 'Demande inconnue.' });
      await enforceRateLimit({ scope: 'transfer-' + a.slice(14), id: uid, limit: lim, windowSec: 3600 });
      const who = (caller.decoded && caller.decoded.name) || String(caller.email || '').split('@')[0];
      try {
        if (a === 'site_transfer_status') return json(200, await siteTransfer.status(uid));
        if (a === 'site_transfer_create') return json(200, await siteTransfer.create(uid, who));
        if (a === 'site_transfer_cancel') return json(200, await siteTransfer.cancel(uid));
        if (a === 'site_transfer_preview') return json(200, await siteTransfer.preview(uid, b.code));
        return json(200, await siteTransfer.accept(uid, who, b.code));
      } catch (e) {
        if (e && e.status && e.status < 500) return json(e.status, { error: e.message, code: e.code || '' });
        throw e;
      }
    }
    if (a === 'site_help_send') {
      await enforceRateLimit({ scope: 'site-help', id: uid, limit: 20, windowSec: 3600 });
      return json(200, await siteSupport.ownerSend(uid, b));
    }
    if (a === 'site_help_thread') return json(200, await siteSupport.ownerThread(uid));
    const nowIso = new Date().toISOString();
    // Invitation à gérer un site (lien à usage unique donné par le propriétaire).
    if (a === 'site_invite_accept') {
      await enforceRateLimit({ scope: 'site-invite', id: uid, limit: 20, windowSec: 3600 });
      const sid = cleanText(b.siteId, 128);
      if (!sid || /[\/]/.test(sid)) return json(400, { error: 'Invitation invalide.' });
      const r = db.collection('mini_sites').doc(sid);
      const out = await db.runTransaction(async (tx) => {
        const sn = await tx.get(r);
        if (!sn.exists) throw Object.assign(new Error('Site introuvable.'), { status: 404 });
        const d0 = sn.data();
        const res2 = access.acceptInvite(d0, sid, b.token, uid, (caller.decoded && caller.decoded.name) || String(caller.email || '').split('@')[0], Date.now());
        tx.update(r, { managers: res2.managers, managerList: res2.managerList, invites: res2.invites, updatedAt: nowIso });
        return { slug: d0.slug || '', name: d0.businessName || '', already: res2.already };
      });
      return json(200, Object.assign({ success: true }, out));
    }
    if (a === 'site_manager_check') {
      const sid = cleanText(b.siteId, 128);
      if (!sid || /[\/]/.test(sid)) return json(200, { success: true, manager: false });
      const sn = await db.collection('mini_sites').doc(sid).get();
      return json(200, { success: true, manager: !!(sn.exists && access.isManager(sn.data(), uid)) });
    }
    // Espace « Mes commandes » d'un client connecté sur le site d'un vendeur.
    if (a === 'site_customer_orders') {
      const sid = cleanText(b.siteId, 128);
      if (!sid || /[\/]/.test(sid)) return json(400, { error: 'Demande invalide.' });
      const qs = await db.collection('site_leads').where('customerUid', '==', uid).limit(100).get();
      const items = qs.docs.map((x) => Object.assign({ id: x.id }, x.data())).filter((x) => x.ownerUid === sid && x.type === 'order')
        .sort((p, q) => String(q.createdAt).localeCompare(String(p.createdAt))).slice(0, 30)
        .map((x) => ({ ref: x.ref || '', createdAt: x.createdAt || '', total: x.total || '', status: x.status || 'new', paid: !!x.paid, payLabel: x.payLabel || '', count: x.count || 0, items: (x.items || []).map((i) => ({ n: i.n, q: i.q })).slice(0, 30) }));
      return json(200, { success: true, items });
    }
    // Site visé : le sien, ou celui qu'on gère (gestionnaire invité). Le propriétaire de l'application n'y change rien.
    let targetId = uid, role = 'owner', snap = null;
    const wantId = cleanText(b.siteId, 128);
    if (wantId && wantId !== uid && !/[\/]/.test(wantId)) {
      const s2 = await db.collection('mini_sites').doc(wantId).get();
      if (!s2.exists || !access.isManager(s2.data(), uid)) return json(403, { error: 'Accès refusé à ce site.' });
      targetId = wantId; role = 'manager'; snap = s2;
    }
    if (role !== 'owner' && OWNER_ONLY.indexOf(a) >= 0) return json(403, { error: 'Réservé au propriétaire du compte.' });
    const ref = db.collection('mini_sites').doc(targetId);
    if (!snap) snap = await ref.get();
    if (!snap.exists) return json(404, { error: 'Aucun site pour ce compte.' });
    const d = snap.data();
    if (a === 'site_owner_update') {
      const upd = {};
      Object.keys(OWNER_FIELDS).forEach((k) => {
        if (b[k] === undefined) return;
        upd[k] = cleanText(b[k], OWNER_FIELDS[k], k === 'aboutText' ? { keepNewlines: true } : undefined);
      });
      if (upd.contactEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(upd.contactEmail)) return json(400, { error: 'Adresse e-mail invalide.' });
      if (upd.contactPhone && upd.contactPhone.replace(/\D/g, '').length < 6) return json(400, { error: 'Numéro de téléphone invalide.' });
      if (upd.contactWhatsapp && upd.contactWhatsapp.replace(/\D/g, '').length < 6) return json(400, { error: 'Numéro WhatsApp invalide.' });
      if (b.artOn !== undefined) upd.art = Object.assign({}, d.art || {}, { on: !!b.artOn });
      if (b.starterDismiss) upd.starter = Object.assign({}, d.starter || {}, { dismissed: true });
      if (!Object.keys(upd).length) return json(400, { error: 'Rien à modifier.' });
      upd.updatedAt = new Date().toISOString();
      await ref.update(upd);
      return json(200, { success: true });
    }
    // ---- Visibilité sur les moteurs de recherche ----
    if (a === 'site_owner_seo_save') {
      const upd = {};
      if (b.seoTitle !== undefined) upd.seoTitle = cleanText(b.seoTitle, 70);
      if (b.seoDescription !== undefined) upd.seoDescription = cleanText(b.seoDescription, 160);
      if (b.seo !== undefined && b.seo && typeof b.seo === 'object') {
        const codes = seoLib.normalizeSeo(b.seo);
        for (const k of Object.keys(codes)) if (String(b.seo[k] || '').trim() && !codes[k]) return json(400, { error: 'Code de vérification invalide (' + k + ').' });
        upd.seo = codes;
      }
      if (!Object.keys(upd).length) return json(400, { error: 'Rien à modifier.' });
      upd.updatedAt = nowIso;
      await ref.update(upd);
      return json(200, { success: true, seo: seoLib.seoCheck(Object.assign({}, d, upd)) });
    }
    if (a === 'site_owner_seo_ping') {
      await enforceRateLimit({ scope: 'site-seo-ping', id: targetId, limit: 6, windowSec: 86400 });
      const live = d.status === 'published' && !staffHidden(targetId) && (targetId === ADMIN_UID_RS || siteIsPremiumActive(d, 'publish'));
      if (!live || !d.slug) return json(400, { error: 'Publiez votre site pour prévenir les moteurs de recherche.' });
      const r = await seoLib.pingIndexNow(seoLib.siteUrls(d, SITE_ORIGIN, d.slug).map((u) => u.loc));
      await ref.update({ seoPingAt: nowIso });
      return json(200, { success: true, ok: r.ok, sent: r.sent, at: nowIso });
    }
    // ---- Image de marque : logo, photo de couverture, couleur ----
    if (a === 'site_owner_brand_save') {
      const upd = {}, keep = new Set([d.logoUrl, d.coverImageUrl].filter(Boolean));
      const pick = (v) => { const t = String(v || ''); return cloudUrl(t, 'image') || (keep.has(t) ? t : ''); };
      for (const k of ['logoUrl', 'coverImageUrl']) {
        if (b[k] === undefined) continue;
        if (b[k] === '' || b[k] === null) { upd[k] = ''; continue; }
        const u = pick(b[k]);
        if (!u) return json(400, { error: 'Adresse de la photo invalide.' });
        upd[k] = u;
      }
      if (b.accentColor !== undefined) {
        if (b.accentColor === '' || b.accentColor === null) upd.accentColor = '';
        else { const c = access.hexColor(b.accentColor); if (!c) return json(400, { error: 'Couleur invalide.' }); upd.accentColor = c; }
      }
      if (!Object.keys(upd).length) return json(400, { error: 'Rien à modifier.' });
      upd.updatedAt = nowIso;
      await ref.update(upd);
      return json(200, { success: true, brand: { logoUrl: upd.logoUrl !== undefined ? upd.logoUrl : (d.logoUrl || ''), coverImageUrl: upd.coverImageUrl !== undefined ? upd.coverImageUrl : (d.coverImageUrl || ''), accentColor: upd.accentColor !== undefined ? upd.accentColor : (d.accentColor || '') } });
    }
    // ---- Pour qui est ce site ? Gestionnaires et invitations ----
    if (a === 'site_owner_client_set') {
      const forClient = b.forClient ? access.normalizeClient(b.forClient) : null;
      const audience = b.audience === 'self' || b.audience === 'client' ? b.audience : (forClient ? 'client' : 'self');
      await ref.update({ forClient: forClient || null, audience: forClient ? 'client' : audience, updatedAt: nowIso });
      return json(200, { success: true, forClient: forClient || null, audience: forClient ? 'client' : audience });
    }
    if (a === 'site_owner_access_get' || a === 'site_owner_invite_create' || a === 'site_owner_invite_revoke' || a === 'site_owner_manager_remove') {
      let token = '';
      const upd = {};
      if (a === 'site_owner_invite_create') {
        await enforceRateLimit({ scope: 'site-invite-make', id: uid, limit: 20, windowSec: 3600 });
        const inv = access.createInvite(d);
        token = inv.token; upd.invites = inv.invites;
      } else if (a === 'site_owner_invite_revoke') {
        upd.invites = access.revokeInvite(d, cleanText(b.id, 16));
      } else if (a === 'site_owner_manager_remove') {
        Object.assign(upd, access.removeManager(d, cleanText(b.uid, 128)));
      }
      if (Object.keys(upd).length) { upd.updatedAt = nowIso; await ref.update(upd); }
      const cur = Object.assign({}, d, upd);
      return json(200, Object.assign({
        success: true, forClient: cur.forClient || null,
        managers: access.managerList(cur), invites: access.liveInvites(cur).map((i) => ({ id: i.id, at: i.at, exp: i.exp }))
      }, token ? { inviteUrl: SITE_ORIGIN + '/s/' + encodeURIComponent(d.slug || '') + '?invite=' + encodeURIComponent(token) } : {}));
    }
    // ---- Connexions : lien de notification signé (webhook) et clé d'API ----
    if (a.indexOf('site_owner_webhook_') === 0 || a.indexOf('site_owner_apikey_') === 0 || a === 'site_owner_integrations_get') {
      await enforceRateLimit({ scope: 'site-integrations', id: uid, limit: 40, windowSec: 3600 });
      const secRef = db.collection('site_secrets').doc(targetId), secSnap = await secRef.get(), sec = secSnap.exists ? secSnap.data() : {};
      const view = (extra) => Object.assign({
        success: true,
        webhook: { url: sec.webhookUrl || '', on: !!(sec.webhookOn && sec.webhookUrl), hasSecret: !!sec.webhookSecret },
        apiKey: { set: !!sec.apiKeyHash, last4: sec.apiKeyLast4 || '', at: sec.apiKeyAt || '' },
        endpoint: SITE_ORIGIN + '/api/v1', events: access.WEBHOOK_EVENTS
      }, extra || {});
      if (a === 'site_owner_integrations_get') return json(200, view());
      if (a === 'site_owner_webhook_save') {
        const url = access.normalizeWebhookUrl(b.url);
        const on = !!url && b.on !== false;
        let shown = '';
        const secUpd = { webhookUrl: url, webhookOn: on };
        if (url && (!sec.webhookSecret || b.regenerate === true)) { shown = access.newWebhookSecret(); secUpd.webhookSecret = access.seal(shown, access.serverSecret()); }
        await secRef.set(secUpd, { merge: true });
        Object.assign(sec, secUpd);
        return json(200, view(shown ? { secret: shown } : {}));
      }
      if (a === 'site_owner_webhook_test') {
        if (!sec.webhookUrl || !sec.webhookSecret) return json(400, { error: 'Enregistrez d’abord l’adresse de notification.' });
        await enforceRateLimit({ scope: 'site-webhook-test', id: uid, limit: 10, windowSec: 3600 });
        const r = await access.sendWebhook({ url: sec.webhookUrl, secret: access.unseal(sec.webhookSecret, access.serverSecret()) }, access.webhookEnvelope('ping', { id: targetId, slug: d.slug, name: d.businessName }, { message: 'Test de connexion' }), { timeoutMs: 6000 });
        return json(200, { success: true, ok: r.ok, status: r.status || 0, error: r.error || '' });
      }
      if (a === 'site_owner_apikey_create') {
        const k = access.newApiKey(targetId);
        await secRef.set({ apiKeyHash: k.hash, apiKeyLast4: k.last4, apiKeyAt: nowIso }, { merge: true });
        sec.apiKeyHash = k.hash; sec.apiKeyLast4 = k.last4; sec.apiKeyAt = nowIso;
        return json(200, view({ key: k.key }));
      }
      if (a === 'site_owner_apikey_revoke') {
        await secRef.set({ apiKeyHash: '', apiKeyLast4: '', apiKeyAt: '' }, { merge: true });
        sec.apiKeyHash = '';
        return json(200, view());
      }
    }
    // ---- Nom de domaine du site (sans www, sans trace de la plateforme) ----
    if (a === 'site_owner_domain_save') {
      await enforceRateLimit({ scope: 'site-domain', id: uid, limit: 20, windowSec: 3600 });
      const raw = String(b.domain == null ? '' : b.domain).trim();
      const dom = raw ? normalizeDomain(raw) : '';
      if (raw && !dom) return json(400, { error: 'Nom de domaine invalide. Exemple : monsite.com' });
      if (dom && !domainProOk(uid, d)) return json(402, { error: DOMAIN_PRO_MSG, code: 'pro_needed' });
      // Le registre « site_domains » (serveur seul) décide : un autre site ne peut pas se l'attribuer en écrivant simplement le champ.
      if (dom && !(await claimDomain(dom, targetId))) return json(409, { error: 'Ce nom de domaine est déjà utilisé par un autre site.' });
      const before = String(d.customDomain || '');
      if (before && before !== dom) await releaseDomain(before, targetId);
      await ref.update({ customDomain: dom || null, updatedAt: nowIso });
      const connect = dom ? await siteDomain.connectOwn(dom) : { mode: 'none' };
      // Sans accès automatique à Vercel, l'administrateur est prévenu : il ajoute le domaine au projet (message dans « Aide »).
      if (dom && connect.mode === 'manual') {
        try { await siteSupport.ownerSend(targetId, { category: 'domaine', message: 'Domaine à connecter : ' + dom + ' (site /s/' + (d.slug || '') + '). À ajouter dans Vercel : ' + dom + ' et www.' + dom + '.' }); } catch (e) { /* le domaine est déjà enregistré */ }
      }
      return json(200, { success: true, domain: dom, connect });
    }
    // ---- Domaine : vérifier le nom, acheter, suivre l'avancement, renouveler (paiement par portefeuille, tout automatique) ----
    if (a === 'site_owner_domain_check' || a === 'site_owner_domain_buy' || a === 'site_owner_domain_status' || a === 'site_owner_domain_renew') {
      await enforceRateLimit({ scope: 'site-' + a.slice(11), id: uid, limit: a === 'site_owner_domain_status' ? 240 : (a === 'site_owner_domain_check' ? 60 : 12), windowSec: 3600 });
      try {
        if (a === 'site_owner_domain_status') return json(200, await siteDomain.status(uid));
        if (a === 'site_owner_domain_renew') return json(200, await siteDomain.renew(uid, d, b.price));
        const dom = normalizeDomain(String(b.domain == null ? '' : b.domain));
        if (!dom) return json(400, { error: 'Nom de domaine invalide. Exemple : monsite.com' });
        if (!domainProOk(uid, d)) return json(402, { error: DOMAIN_PRO_MSG, code: 'pro_needed' });
        return json(200, a === 'site_owner_domain_check' ? await siteDomain.check(uid, dom) : await siteDomain.buy(uid, d, dom, b.price));
      } catch (e) {
        if (e && e.status && e.status < 500 || (e && (e.status === 502 || e.status === 503))) return json(e.status, { error: e.message, code: e.code || '', price: e.price, balance: e.balance, refunded: !!e.refunded });
        throw e;
      }
    }
    // Contenu de départ du modèle : ne remplit que les champs encore vides (n'écrase jamais le travail du propriétaire).
    if (a === 'site_owner_seed') {
      const st = starterSite(String(d.siteType || 'entreprise'), d.businessName);
      const upd = {}, now = new Date().toISOString();
      if (!String(d.tagline || '').trim()) upd.tagline = st.tagline;
      if (!String(d.aboutText || '').trim()) upd.aboutText = st.aboutText;
      if (!Array.isArray(d.services) || !d.services.length) upd.services = st.services;
      if (st.booking && !(d.booking && typeof d.booking === 'object')) upd.booking = { enabled: true, note: '' };
      if (!(d.newsletter && typeof d.newsletter === 'object')) upd.newsletter = { enabled: true, title: 'Restez informé' };
      upd.art = Object.assign({}, st.art, { on: true });
      upd.starter = { type: String(d.siteType || 'entreprise'), at: now, dismissed: false };
      upd.updatedAt = now;
      await ref.update(upd);
      return json(200, { success: true, filled: Object.keys(upd).filter((k) => k !== 'updatedAt') });
    }
    // Boutique : produits du vendeur (liste complète renvoyée par l'espace) et moyens de paiement.
    if (a === 'site_owner_products_save' || a === 'site_owner_payment_save') {
      await enforceRateLimit({ scope: 'site-owner-shop', id: uid, limit: 90, windowSec: 3600 });
      const nowIso = new Date().toISOString();
      if (a === 'site_owner_products_save') {
        // On garde les photos déjà présentes sur le site (envoyées depuis l'éditeur) + celles de notre espace Cloudinary.
        const keep = new Set((Array.isArray(d.services) ? d.services : []).map((s) => s && s.image).filter(Boolean));
        const products = shopLib.normalizeProducts(b.products, (u) => { const v = String(u || ''); return cloudUrl(v, 'image') || (keep.has(v) ? v : ''); });
        const parts = shopLib.splitProducts(products);
        await ref.update({ services: parts.services, shopMeta: parts.meta, updatedAt: nowIso });
        return json(200, { success: true, products: shopLib.catalog({ services: parts.services, shopMeta: parts.meta }) });
      }
      const payment = shopLib.normalizePayment(b.payment);
      const upd = { payment, updatedAt: nowIso };
      if (b.cartOn !== undefined) { const ex = normalizeExtras(d.extras); ex.cart.on = b.cartOn === true; upd.extras = ex; }
      await ref.update(upd);
      return json(200, { success: true, payment });
    }
    // Publier depuis le site : photos, vidéos, documents (médiathèque) et articles.
    if (a.indexOf('site_owner_media_') === 0 || a.indexOf('site_owner_post_') === 0) {
      await enforceRateLimit({ scope: 'site-owner-pub', id: uid, limit: 80, windowSec: 3600 });
      const nowIso = new Date().toISOString();
      if (a === 'site_owner_media_add') {
        const type = String(b.type || '');
        if (!CLOUD_KIND_RS[type]) return json(400, { error: 'Type de fichier non pris en charge.' });
        const url = cloudUrl(b.url, type);
        if (!url) return json(400, { error: 'Adresse du fichier invalide.' });
        const list = Array.isArray(d.media) ? d.media.slice() : [];
        if (list.length >= MAX_SITE_MEDIA) return json(400, { error: 'Limite de fichiers atteinte. Supprime-en avant d’en ajouter.' });
        if (list.some((m) => m && m.url === url)) return json(200, { success: true, duplicate: true });
        const name = cleanText(b.name, 80), item = { type, url, name, title: cleanText(b.title, 60) || name.replace(/\.[^.]+$/, '').slice(0, 60), createdAt: nowIso };
        list.push(item);
        await ref.update({ media: list, updatedAt: nowIso });
        return json(200, { success: true, item });
      }
      if (a === 'site_owner_media_del') {
        const list = (Array.isArray(d.media) ? d.media : []).filter((m) => m && m.url !== String(b.url || ''));
        await ref.update({ media: list, updatedAt: nowIso });
        return json(200, { success: true });
      }
      if (a === 'site_owner_post_add') {
        const title = cleanText(b.title, 100), body = cleanText(b.body, 1500, { keepNewlines: true });
        if (title.length < 2 || body.length < 2) return json(400, { error: 'Écris un titre et un texte.' });
        let imageUrl = null;
        if (b.imageUrl) { imageUrl = cloudUrl(b.imageUrl, 'image'); if (!imageUrl) return json(400, { error: 'Adresse de la photo invalide.' }); }
        const list = Array.isArray(d.blogPosts) ? d.blogPosts.slice() : [];
        if (list.length >= MAX_SITE_POSTS) return json(400, { error: 'Limite de publications atteinte. Supprime-en avant d’en ajouter.' });
        const post = { title, body, category: null, imageUrl, date: nowIso };
        list.push(post);
        await ref.update({ blogPosts: list, updatedAt: nowIso });
        return json(200, { success: true, post: { date: post.date, title, body: body.slice(0, 160), imageUrl: imageUrl || '' } });
      }
      if (a === 'site_owner_post_del') {
        const list = (Array.isArray(d.blogPosts) ? d.blogPosts : []).filter((p) => p && p.date !== String(b.date || ''));
        await ref.update({ blogPosts: list, updatedAt: nowIso });
        return json(200, { success: true });
      }
    }
    // site_owner_overview
    const [stats, leadsSnap, help] = await Promise.all([
      siteStats(db, targetId, { days: 30 }).catch(() => null),
      db.collection('site_leads').where('ownerUid', '==', targetId).limit(500).get().catch(() => null),
      role === 'owner' ? db.collection('site_help').doc(uid).get().catch(() => null) : Promise.resolve(null)
    ]);
    const leads = { total: 0, fresh: 0, appointment: 0, newsletter: 0, message: 0, order: 0, orderNew: 0 };
    if (leadsSnap) leadsSnap.docs.forEach((x) => { const l = x.data(); if (l.kind !== 'site') return; leads.total++; if (l.status === 'new') leads.fresh++; if (leads[l.type] !== undefined) leads[l.type]++; if (l.type === 'order' && l.status === 'new') leads.orderNew++; });
    const h = help && help.exists ? help.data() : null;
    // Domaine saisi autrefois depuis l'éditeur : on l'inscrit au registre (premier arrivé). S'il est déjà à un autre site, il n'est pas montré comme connecté.
    let domainShown = String(d.customDomain || '');
    if (domainShown && normalizeDomain(domainShown) === domainShown) {
      try { if (!(await claimDomain(domainShown, targetId))) domainShown = ''; } catch (e) { /* affiché tel quel */ }
    }
    return json(200, {
      success: true,
      site: Object.assign({ slug: d.slug || '', businessName: d.businessName || '', siteType: d.siteType || 'entreprise', template: d.template || 'classique', status: d.status || '', viewsCount: d.viewsCount || 0, published: d.status === 'published' && (targetId === ADMIN_UID_RS || siteIsPremiumActive(d, 'publish')) },
        Object.keys(OWNER_FIELDS).reduce((o, k) => { o[k] = d[k] || ''; return o; }, {})),
      role,
      forClient: d.forClient || null,
      audience: d.audience || (d.forClient ? 'client' : ''),
      seo: Object.assign(seoLib.seoCheck(d), { title: d.seoTitle || '', description: d.seoDescription || '', codes: seoLib.normalizeSeo(d.seo), pingAt: d.seoPingAt || '', urls: seoLib.siteUrls(d, SITE_ORIGIN, d.slug || 'x').length, sitemap: d.slug ? SITE_ORIGIN + '/s/' + encodeURIComponent(d.slug) + '/sitemap.xml' : '' }),
      brand: { logoUrl: d.logoUrl || '', coverImageUrl: d.coverImageUrl || '', accentColor: d.accentColor || '', canColor: targetId === ADMIN_UID_RS || siteIsPremiumActive(d, 'look') },
      domain: domainShown,
      stats: stats ? { total: stats.total, actions: stats.actions, contactRate: stats.contactRate, series: stats.series.map((r) => ({ day: r.day, view: r.view })) } : null,
      leads,
      shop: {
        products: shopLib.catalog(d).slice(0, shopLib.MAX_PRODUCTS).map((p) => ({ name: p.name, price: p.price || '', oldPrice: p.oldPrice || '', desc: p.desc || '', image: p.image || '', category: p.category || '', badge: p.badge || '' })),
        payment: shopLib.normalizePayment(d.payment),
        cartOn: normalizeExtras(d.extras).cart.on || (d.siteType === 'boutique'),
        shopType: d.siteType === 'boutique'
      },
      help: { status: h ? (h.status || 'open') : 'none', unread: !!(h && h.unreadOwner) },
      media: (Array.isArray(d.media) ? d.media : []).filter((m) => m && m.url).slice(-80).map((m) => ({ type: m.type, url: m.url, name: m.name || '', title: m.title || '', createdAt: m.createdAt || '' })),
      posts: (Array.isArray(d.blogPosts) ? d.blogPosts : []).filter((p) => p && p.date).slice(-60).map((p) => ({ date: p.date, title: p.title || '', body: String(p.body || '').slice(0, 160), imageUrl: p.imageUrl || '' })),
      art: !!(d.art && d.art.on),
      starter: d.starter ? { dismissed: !!d.starter.dismissed } : null
    });
  } catch (e) {
    const code = e && e.status ? e.status : 500;
    if (code >= 500) console.error('[render-site] owner:', e && e.message);
    return json(code, { error: code >= 500 ? 'Erreur serveur, réessayez.' : (e.message || 'Erreur') });
  }
}

// Compteur de visites / actions (public, anonyme, sans cookie). Toujours repond 204 : une statistique ne doit jamais gener le visiteur.
async function hitApi(req, res, b) {
  try {
    const ip = getClientIp(req);
    await enforceRateLimit({ scope: 'site-hit', id: ip, limit: 240, windowSec: 3600 });
    await recordHit(db, admin, { siteId: String(b.id || ''), ev: String(b.ev || '') });
  } catch (e) { /* silencieux */ }
  return res.status(204).end();
}

// =====================================================================
// PAGES DE DESTINATION (SEO) : /services, /services/<page> et /aide
// ---------------------------------------------------------------------
// Pages 100 % rendues cote serveur (aucune lecture en base, aucun JavaScript necessaire pour
// lire le contenu) : c'est ce que Google et Bing indexent. Une page par service, plus un
// centre d'aide. Chaque page a son titre, sa description, ses donnees structurees
// (WebPage + BreadcrumbList + FAQPage), ses liens vers les autres services et un bouton
// d'ouverture de l'application. Le parametre ?ref=<code> est conserve jusqu'a l'app (parrainage).
// Les textes decrivent uniquement ce que l'application propose reellement (aucun prix chiffre).
// =====================================================================
const LANDING_BADGES = {
  free: 'Gratuit pour commencer',
  option: 'Création gratuite · options Premium',
  pro: 'Création gratuite · options Pro',
  paid: 'Fonctions payantes selon l’usage'
};
const LANDINGS = [
  {
    slug: 'croissance-reseaux-sociaux', nav: 'Croissance réseaux sociaux', badge: 'paid',
    title: 'Booster TikTok, Instagram, Facebook et YouTube',
    desc: 'Faites grandir vos comptes TikTok, Instagram, Facebook et YouTube depuis votre téléphone. Paiement Mobile Money, crypto ou carte partout en Afrique francophone.',
    intro: 'Passez votre commande en quelques touches, suivez-la depuis Menu › Services › Réseau et payez depuis votre portefeuille Coeurnoh. Trois niveaux de qualité (Standard, Premium, VIP) vous laissent choisir selon votre budget.',
    benefits: [
      ['Quatre grandes plateformes', 'TikTok, Instagram, Facebook et YouTube depuis une seule application, avec un catalogue clair par plateforme.'],
      ['Trois niveaux de qualité', 'Standard, Premium ou VIP : vous comparez les options et choisissez avant de payer.'],
      ['Paiement local', 'Rechargez votre portefeuille par Mobile Money (par pays et opérateur), crypto ou carte.'],
      ['Suivi des commandes', 'Chaque commande apparaît dans votre espace avec son état, et vous êtes prévenu par notification.'],
      ['Pour revendeurs', 'Une API revendeur est disponible pour les professionnels qui veulent intégrer le service à leur propre panel.']
    ],
    steps: ['Créez votre compte gratuit et ouvrez l’onglet Portefeuille.', 'Rechargez par Mobile Money, crypto ou carte.', 'Ouvrez Menu › Services › Réseau, choisissez la plateforme, le service et le niveau de qualité.', 'Collez le lien de votre compte ou de votre publication, puis validez la commande.'],
    faq: [
      ['Comment payer ?', 'Depuis le portefeuille de l’application : Mobile Money selon votre pays et votre opérateur, crypto-monnaie ou carte bancaire.'],
      ['Faut-il donner mon mot de passe ?', 'Non. Il suffit du lien public de votre compte ou de votre publication. Ne communiquez jamais votre mot de passe.'],
      ['Puis-je revendre le service ?', 'Oui, une API revendeur est proposée dans le menu de l’application pour les professionnels.']
    ],
    related: ['boutique-en-ligne', 'creer-un-site-web', 'outils-gratuits']
  },
  {
    slug: 'boutique-en-ligne', nav: 'Boutique en ligne', badge: 'free',
    title: 'Boutique en ligne : acheter et vendre en toute confiance',
    desc: 'Vendez vos produits et achetez auprès d’autres membres sur la boutique Coeurnoh Universe : niveaux de vendeur, avis clients, retraits et paiement Mobile Money.',
    intro: 'La boutique réunit les produits publiés par les membres. Chaque vendeur progresse par niveaux (Bronze, Argent, Or, Diamant) et reçoit des avis d’acheteurs réels, ce qui aide les clients à choisir.',
    benefits: [
      ['Vendre depuis son téléphone', 'Publiez un produit avec photos et description, sans site ni logiciel à installer.'],
      ['Avis vérifiés', 'Seul un acheteur dont la commande est terminée peut laisser un avis : les notes restent crédibles.'],
      ['Niveaux de vendeur', 'Bronze, Argent, Or et Diamant valorisent les vendeurs réguliers et sérieux.'],
      ['Portefeuille et retraits', 'Les ventes alimentent votre portefeuille et vous pouvez demander un retrait.'],
      ['Alertes produits', 'Définissez une catégorie et un budget pour être prévenu des nouveaux produits qui correspondent.']
    ],
    steps: ['Créez un compte gratuit.', 'Parcourez la boutique ou publiez votre premier produit.', 'Payez avec votre portefeuille et suivez la commande.', 'Après réception, laissez un avis au vendeur.'],
    faq: [
      ['Qui peut vendre ?', 'Tout membre connecté peut publier ses produits depuis la section Vendre.'],
      ['Comment sont protégés les acheteurs ?', 'Les avis ne sont possibles qu’après une commande terminée, et chaque contenu peut être signalé à l’équipe.'],
      ['Comment récupérer mes gains ?', 'Depuis votre portefeuille, avec une demande de retrait traitée par l’équipe.']
    ],
    related: ['alertes-produits', 'factures-et-recus', 'croissance-reseaux-sociaux']
  },
  {
    slug: 'creer-un-site-web', nav: 'Créer un site web', badge: 'option',
    title: 'Créer un site web professionnel depuis son téléphone',
    desc: 'Créez votre mini-site en quelques minutes : vraie page publique indexable par Google, modèles, rendez-vous, boutique et statistiques. Gratuit pour commencer.',
    intro: 'Chaque site créé a sa propre adresse publique, une vraie page lisible par Google et Bing, qui s’affiche vite même avec une connexion lente. Vous gérez tout depuis l’application.',
    benefits: [
      ['Une vraie page publique', 'Adresse dédiée, titre et description uniques, partage WhatsApp avec aperçu : votre site peut être trouvé.'],
      ['Modèles prêts à l’emploi', 'Plusieurs styles de présentation (classique, nature, océan, royal…) à choisir en quelques touches.'],
      ['Sections au choix', 'Services, galerie, blog, avis, FAQ, contact : ajoutez ce dont votre activité a besoin.'],
      ['Contact direct', 'Boutons appel, e-mail et WhatsApp, prise de rendez-vous et formulaire de contact.'],
      ['Options Premium', 'Les fonctions avancées (publication référencée, personnalisation, nom de domaine préparé) sont proposées en option.']
    ],
    steps: ['Ouvrez Services puis Crée ton site.', 'Choisissez un modèle et remplissez votre activité.', 'Prévisualisez le rendu exact, puis publiez.', 'Partagez le lien sur vos réseaux et suivez les visites.'],
    faq: [
      ['Est-ce vraiment gratuit ?', 'La création et la prévisualisation sont gratuites. Des options Premium existent pour aller plus loin.'],
      ['Mon site apparaîtra-t-il sur Google ?', 'La page est conçue pour être indexée. La publication référencée fait partie des options Premium.'],
      ['Puis-je utiliser mon propre nom de domaine ?', 'Un système de nom de domaine personnalisé est prévu dans les paramètres de votre site.']
    ],
    related: ['entreprise-en-ligne', 'reservation-en-ligne', 'factures-et-recus']
  },
  {
    slug: 'entreprise-en-ligne', nav: 'Entreprises', badge: 'pro',
    title: 'Créer et présenter son entreprise en ligne',
    desc: 'Donnez une vitrine à votre entreprise : fiche publique, catalogue, publications, clients et cartes de fidélité depuis votre téléphone.',
    intro: 'Le service Entreprises donne à votre activité une fiche publique, un catalogue et un espace pour suivre vos clients, sans compétence technique.',
    benefits: [
      ['Fiche publique', 'Une page claire avec vos coordonnées et vos services, partageable en un lien.'],
      ['Publications', 'Annoncez vos nouveautés et promotions auprès de la communauté.'],
      ['Suivi des clients', 'Gardez la liste de vos clients et gérez vos relations depuis l’application.'],
      ['Fidélité', 'Des cartes de fidélité pour récompenser les clients réguliers.'],
      ['Options Pro', 'Les fonctions avancées de visibilité sont proposées en option.']
    ],
    steps: ['Ouvrez Services puis Entreprises.', 'Renseignez le nom, la catégorie et les coordonnées.', 'Ajoutez photos, catalogue et premières publications.', 'Partagez la fiche et recevez vos premiers clients.'],
    faq: [
      ['Faut-il payer pour créer ma fiche ?', 'Non, la création est gratuite. Des options Pro existent pour plus de visibilité.'],
      ['Ma fiche est-elle visible sur Google ?', 'Les fiches Pro actives sont proposées aux moteurs de recherche via le plan du site.'],
      ['Puis-je aussi avoir un site ?', 'Oui, le service Crée ton site complète la fiche entreprise.']
    ],
    related: ['creer-un-site-web', 'factures-et-recus', 'trouver-un-professionnel']
  },
  {
    slug: 'factures-et-recus', nav: 'Factures & Reçus', badge: 'free',
    title: 'Factures et reçus professionnels gratuits',
    desc: 'Créez et envoyez des factures et des reçus propres depuis votre téléphone, avec lien de partage et suivi des paiements. Gratuit.',
    intro: 'Établissez une facture ou un reçu en quelques touches, partagez-le par lien ou en PDF et gardez l’historique de tous vos documents.',
    benefits: [
      ['Documents propres', 'Une présentation soignée avec le nom de votre activité et le détail des lignes.'],
      ['Numérotation automatique', 'Vos factures sont numérotées sans effort.'],
      ['Partage simple', 'Envoyez un lien public ou un PDF à votre client par WhatsApp ou e-mail.'],
      ['Suivi des paiements', 'Notez les paiements reçus et voyez ce qui reste à encaisser.']
    ],
    steps: ['Ouvrez Services puis Factures & Reçus.', 'Ajoutez le client et les lignes.', 'Enregistrez et partagez le lien.', 'Marquez les paiements au fur et à mesure.'],
    faq: [
      ['Est-ce gratuit ?', 'Oui, le service est proposé gratuitement.'],
      ['Mes factures sont-elles publiques ?', 'Non. Seul le lien que vous partagez permet de les voir, et les pages de facture ne sont pas indexées.'],
      ['Puis-je retrouver d’anciennes factures ?', 'Oui, elles restent dans votre espace.']
    ],
    related: ['entreprise-en-ligne', 'creer-un-site-web', 'trouver-un-professionnel']
  },
  {
    slug: 'emploi-et-freelance', nav: 'Emploi & Freelance', badge: 'free',
    title: 'Emploi et freelance : offres, candidatures et profils',
    desc: 'Publiez une offre d’emploi, postulez en un geste ou présentez votre profil de chercheur d’emploi ou de freelance. Gratuit en Afrique francophone.',
    intro: 'Recruteurs et candidats se retrouvent au même endroit. Une offre se publie en quelques minutes et chaque candidat ne peut postuler qu’une fois par offre.',
    benefits: [
      ['Publier une offre', 'Décrivez le poste, le lieu et la rémunération, puis suivez les candidatures reçues.'],
      ['Postuler simplement', 'Une candidature par offre, avec un suivi de son état.'],
      ['Profil de chercheur', 'Présentez vos compétences pour être trouvé par les recruteurs.'],
      ['Partage', 'Chaque offre a une page partageable avec aperçu sur WhatsApp et les réseaux.']
    ],
    steps: ['Créez un compte gratuit.', 'Ouvrez Services puis Emploi & Freelance.', 'Publiez une offre ou parcourez celles qui existent.', 'Postulez ou répondez aux candidats depuis l’application.'],
    faq: [
      ['Est-ce payant ?', 'La publication et la candidature sont gratuites.'],
      ['Puis-je postuler plusieurs fois à la même offre ?', 'Non, une seule candidature par offre est possible.'],
      ['Mon offre peut-elle être partagée ?', 'Oui, via un lien avec aperçu pour WhatsApp, Facebook et les autres réseaux.']
    ],
    related: ['academie-formations', 'trouver-un-professionnel', 'creer-un-site-web']
  },
  {
    slug: 'trouver-un-professionnel', nav: 'Trouver un professionnel', badge: 'free',
    title: 'Trouver un professionnel et demander un devis',
    desc: 'Décrivez votre besoin, recevez des devis de professionnels et artisans, comparez et choisissez. Gratuit et simple depuis votre téléphone.',
    intro: 'Publiez une demande de service, recevez des devis de professionnels et acceptez celui qui vous convient. Les professionnels y trouvent de nouveaux clients.',
    benefits: [
      ['Une demande, plusieurs devis', 'Décrivez votre besoin une seule fois et comparez les réponses.'],
      ['Choix éclairé', 'Vous acceptez le devis de votre choix ; les avis aident à décider.'],
      ['Pour les professionnels', 'Répondez aux demandes qui correspondent à votre métier.'],
      ['Gratuit', 'Publier une demande ou un devis ne coûte rien.']
    ],
    steps: ['Ouvrez Services puis Trouver un professionnel.', 'Publiez votre demande avec les détails utiles.', 'Consultez les devis reçus.', 'Acceptez le devis choisi et laissez un avis ensuite.'],
    faq: [
      ['Qui voit ma demande ?', 'Les demandes sont visibles par les professionnels pour qu’ils puissent répondre.'],
      ['Puis-je refuser un devis ?', 'Oui, vous restez libre de choisir ou non.'],
      ['Je suis professionnel, comment participer ?', 'Créez un compte et répondez aux demandes ouvertes depuis la même section.']
    ],
    related: ['reservation-en-ligne', 'entreprise-en-ligne', 'emploi-et-freelance']
  },
  {
    slug: 'academie-formations', nav: 'Académie', badge: 'paid',
    title: 'Académie : cours en ligne, livres et formations',
    desc: 'Apprenez avec des cours et des livres, ou créez et vendez les vôtres. Inscriptions, progression par chapitres et avis d’apprenants.',
    intro: 'L’Académie réunit des cours et des livres publiés par la communauté. Les apprenants suivent leur progression chapitre par chapitre ; les créateurs publient et vendent leurs contenus.',
    benefits: [
      ['Cours par chapitres', 'Suivez votre avancement et reprenez où vous vous êtes arrêté.'],
      ['Livres', 'Des ouvrages publiés par leurs auteurs, avec avis des lecteurs.'],
      ['Devenir formateur', 'Publiez un cours ou un livre et touchez un public francophone.'],
      ['Avis réels', 'Seuls les inscrits ou acheteurs peuvent noter un cours ou un livre.']
    ],
    steps: ['Créez un compte gratuit.', 'Ouvrez Services puis Académie.', 'Inscrivez-vous à un cours ou achetez un livre.', 'Terminez les chapitres et laissez votre avis.'],
    faq: [
      ['Tout est-il payant ?', 'Cela dépend de chaque cours ou livre : certains contenus sont gratuits, d’autres payants.'],
      ['Puis-je publier mon propre cours ?', 'Oui, tout membre peut devenir formateur.'],
      ['Qui peut noter un cours ?', 'Seuls les apprenants inscrits, pour garder des avis fiables.']
    ],
    related: ['emploi-et-freelance', 'boutique-en-ligne', 'concours-et-recompenses']
  },
  {
    slug: 'immobilier', nav: 'Immobilier', badge: 'free',
    title: 'Immobilier : maisons, terrains et locations',
    desc: 'Publiez ou trouvez une maison, un appartement ou un terrain à vendre ou à louer. Annonces gratuites avec favoris et pages partageables.',
    intro: 'Publiez votre annonce avec photos, prix et lieu, ou parcourez les biens disponibles. Enregistrez vos favoris et partagez chaque annonce par lien.',
    benefits: [
      ['Annonces gratuites', 'Publier un bien ne coûte rien.'],
      ['Favoris', 'Gardez de côté les biens qui vous intéressent.'],
      ['Page partageable', 'Chaque annonce a sa page avec aperçu sur WhatsApp et Facebook.'],
      ['Contact direct', 'Échangez directement avec l’annonceur.']
    ],
    steps: ['Ouvrez Services puis Immobilier.', 'Parcourez les biens ou publiez le vôtre.', 'Ajoutez vos favoris.', 'Contactez l’annonceur depuis l’application.'],
    faq: [
      ['Les annonces sont-elles payantes ?', 'Non, la publication est gratuite.'],
      ['Puis-je vendre et louer ?', 'Oui, les deux types d’annonces sont possibles.'],
      ['Comment partager une annonce ?', 'Depuis la fiche du bien, avec un lien qui affiche un aperçu soigné.']
    ],
    related: ['pres-de-chez-vous', 'voyages-et-tourisme', 'trouver-un-professionnel']
  },
  {
    slug: 'voyages-et-tourisme', nav: 'Voyages', badge: 'free',
    title: 'Voyages et tourisme : découvrir et partager des lieux',
    desc: 'Découvrez des lieux à visiter, enregistrez vos favoris et partagez vos propres adresses touristiques en Afrique francophone.',
    intro: 'Parcourez les lieux partagés par la communauté, enregistrez ceux qui vous plaisent et publiez vos propres découvertes avec photos et description.',
    benefits: [
      ['Lieux à découvrir', 'Sites touristiques et adresses de sortie partagés par des membres.'],
      ['Favoris', 'Préparez votre voyage en gardant vos idées au même endroit.'],
      ['Publier un lieu', 'Faites connaître un endroit ou votre établissement touristique.'],
      ['Partage', 'Chaque lieu se partage avec un aperçu soigné.']
    ],
    steps: ['Ouvrez Services puis Voyages.', 'Explorez les lieux ou publiez le vôtre.', 'Ajoutez-les à vos favoris.', 'Partagez vos préférés avec vos proches.'],
    faq: [
      ['Est-ce gratuit ?', 'Oui, consulter et publier un lieu est gratuit.'],
      ['Puis-je promouvoir mon hôtel ou restaurant ?', 'Oui, publiez-le comme lieu et complétez-le avec une fiche entreprise.'],
      ['Y a-t-il une carte ?', 'Le service Près de chez vous affiche les lieux sur une carte.']
    ],
    related: ['pres-de-chez-vous', 'reservation-en-ligne', 'immobilier']
  },
  {
    slug: 'reservation-en-ligne', nav: 'Réservation en ligne', badge: 'free',
    title: 'Réservation en ligne et prise de rendez-vous',
    desc: 'Réservez auprès d’un professionnel ou recevez des rendez-vous de vos clients, avec suivi de l’état des demandes. Gratuit.',
    intro: 'Les clients demandent un rendez-vous et le professionnel met à jour l’état de la réservation (en attente, confirmée…) directement dans l’application.',
    benefits: [
      ['Pour les clients', 'Demandez un rendez-vous sans appeler, et suivez la réponse.'],
      ['Pour les professionnels', 'Recevez et gérez vos demandes depuis votre téléphone.'],
      ['Suivi de l’état', 'Client et professionnel voient l’état de chaque réservation dans leur espace.'],
      ['Intégré à votre site', 'Le formulaire de rendez-vous s’ajoute à votre mini-site.']
    ],
    steps: ['Ouvrez Services puis Réservation en ligne.', 'Choisissez un professionnel et envoyez votre demande.', 'Suivez la réponse du professionnel dans l’application.', 'Présentez-vous au rendez-vous.'],
    faq: [
      ['Est-ce payant ?', 'Non, la demande de rendez-vous est gratuite.'],
      ['Qui peut modifier une réservation ?', 'Le client et le professionnel concernés, pour en changer l’état.'],
      ['Puis-je recevoir des rendez-vous sur mon site ?', 'Oui, via le formulaire de rendez-vous de votre mini-site.']
    ],
    related: ['creer-un-site-web', 'trouver-un-professionnel', 'entreprise-en-ligne']
  },
  {
    slug: 'pres-de-chez-vous', nav: 'Près de chez vous', badge: 'free',
    title: 'Près de chez vous : services et lieux sur la carte',
    desc: 'Trouvez sur une carte les professionnels, entreprises et lieux autour de vous. Gratuit, depuis votre téléphone.',
    intro: 'Affichez sur une carte les services et lieux de votre quartier ou de votre ville pour trouver rapidement ce dont vous avez besoin.',
    benefits: [
      ['Carte interactive', 'Visualisez ce qui se trouve autour de vous.'],
      ['Services et lieux de la communauté', 'Les fiches et lieux publiés par les membres, à explorer sur la carte.'],
      ['Accès rapide', 'Ouvrez la fiche, contactez ou partagez en un geste.'],
      ['Votre position reste sous votre contrôle', 'Elle n’est utilisée que si vous autorisez la localisation.']
    ],
    steps: ['Ouvrez Services puis Près de chez vous.', 'Autorisez la localisation si vous le souhaitez.', 'Parcourez la carte et ouvrez une fiche.', 'Contactez ou partagez le lieu.'],
    faq: [
      ['Dois-je partager ma position ?', 'C’est facultatif : elle sert seulement à centrer la carte.'],
      ['Est-ce gratuit ?', 'Oui.'],
      ['Comment apparaître sur la carte ?', 'Créez une fiche entreprise ou publiez un lieu.']
    ],
    related: ['entreprise-en-ligne', 'voyages-et-tourisme', 'localisation-et-securite']
  },
  {
    slug: 'billetterie-evenements', nav: 'Événements & Billetterie', badge: 'paid',
    title: 'Événements et billetterie en ligne',
    desc: 'Créez un événement, vendez vos billets et contrôlez les entrées avec un code. Concerts, fêtes, formations : tout depuis votre téléphone.',
    intro: 'Organisateurs et participants se retrouvent au même endroit : publication de l’événement, billets numériques et contrôle des entrées.',
    benefits: [
      ['Publier un événement', 'Date, lieu, description et visuel, avec une page partageable.'],
      ['Billets numériques', 'Chaque participant reçoit son billet dans l’application.'],
      ['Contrôle à l’entrée', 'Validez les billets avec un code pour éviter les doublons.'],
      ['Suivi pour l’organisateur', 'Voyez qui a acheté un billet pour votre événement.']
    ],
    steps: ['Ouvrez Services puis Événements & Billetterie.', 'Créez votre événement.', 'Partagez la page de l’événement.', 'Contrôlez les billets à l’entrée.'],
    faq: [
      ['La billetterie est-elle payante ?', 'Les événements gratuits sont possibles ; la vente de billets suit les conditions affichées dans l’application.'],
      ['Comment éviter les billets en double ?', 'Chaque billet est contrôlé par un code à l’entrée.'],
      ['Puis-je partager mon événement ?', 'Oui, avec un lien affichant un aperçu soigné sur WhatsApp et Facebook.']
    ],
    related: ['concours-et-recompenses', 'voyages-et-tourisme', 'creer-un-site-web']
  },
  {
    slug: 'concours-et-recompenses', nav: 'Concours & Récompenses', badge: 'paid',
    title: 'Concours en ligne et récompenses',
    desc: 'Organisez un concours, laissez la communauté voter et récompensez les gagnants. Un vote par personne, résultats transparents.',
    intro: 'Un concours est soumis à validation avant publication. Chaque participant vote une seule fois par candidat, ce qui garde les résultats équitables.',
    benefits: [
      ['Concours validés', 'Chaque concours est vérifié avant d’être publié.'],
      ['Un vote par personne', 'Le système empêche de gonfler les votes.'],
      ['Participation simple', 'S’inscrire et voter depuis le téléphone.'],
      ['Partage', 'Chaque concours se partage avec un aperçu pour attirer des participants.']
    ],
    steps: ['Ouvrez Services puis Concours & Récompenses.', 'Créez un concours ou participez à un concours existant.', 'Attendez la validation de l’équipe pour un nouveau concours.', 'Partagez et suivez le classement.'],
    faq: [
      ['Pourquoi une validation ?', 'Pour protéger les participants et éviter les concours trompeurs.'],
      ['Peut-on voter plusieurs fois ?', 'Non, un seul vote par candidat et par personne.'],
      ['Y a-t-il des frais ?', 'Cela dépend du type de concours, indiqué dans l’application avant de lancer.']
    ],
    related: ['billetterie-evenements', 'academie-formations', 'croissance-reseaux-sociaux']
  },
  {
    slug: 'alertes-produits', nav: 'Alertes', badge: 'free',
    title: 'Alertes : soyez prévenu des nouveaux produits',
    desc: 'Choisissez une catégorie et un budget et recevez une notification dès qu’un nouveau produit correspond. Gratuit.',
    intro: 'Créez une alerte et laissez l’application surveiller la boutique pour vous. Vous recevez une notification dès qu’un nouveau produit correspond à vos critères.',
    benefits: [
      ['Critères au choix', 'Catégorie, prix : toutes catégories et tous prix par défaut.'],
      ['Notifications', 'Un message sur votre téléphone, comme dans une application de messagerie.'],
      ['Privé', 'Vos alertes ne sont visibles que par vous.'],
      ['Gratuit', 'Créer et gérer ses alertes ne coûte rien.']
    ],
    steps: ['Ouvrez Services puis Alertes.', 'Créez une alerte avec vos critères.', 'Activez les notifications.', 'Ouvrez le produit dès qu’il apparaît.'],
    faq: [
      ['Combien d’alertes puis-je créer ?', 'Vous pouvez en créer et en supprimer librement depuis votre espace.'],
      ['Comment recevoir les notifications ?', 'Autorisez-les à l’installation de l’application sur votre téléphone.'],
      ['Mes alertes sont-elles publiques ?', 'Non, seules vous y avez accès.']
    ],
    related: ['boutique-en-ligne', 'croissance-reseaux-sociaux', 'outils-gratuits']
  },
  {
    slug: 'localisation-et-securite', nav: 'Localisation & SOS', badge: 'free',
    title: 'Localisation, partage de position et SOS',
    desc: 'Partagez votre position en direct avec vos proches, ajoutez des contacts d’urgence et retrouvez vos appareils. Vous gardez le contrôle.',
    intro: 'Le Centre de localisation permet de partager votre position seulement avec les personnes que vous choisissez, pour la durée que vous décidez. Tout est refusé par défaut.',
    benefits: [
      ['Partage maîtrisé', 'Position en direct avec une personne ou par lien, avec une durée limitée que vous fixez.'],
      ['Contacts d’urgence', 'Un contact doit accepter avant de pouvoir recevoir votre alerte SOS.'],
      ['Appareils', 'Suivez vos propres appareils pour les retrouver en cas de perte.'],
      ['Historique privé', 'Visible par vous seul et supprimé automatiquement après un délai.'],
      ['Blocage', 'Vous pouvez bloquer une personne pour qu’elle ne puisse plus vous envoyer de demande.']
    ],
    steps: ['Ouvrez la Boîte à outils puis Localisation.', 'Créez votre profil de localisation.', 'Invitez une personne ou créez un lien à durée limitée.', 'Ajoutez vos contacts d’urgence et testez le SOS.'],
    faq: [
      ['Qui peut voir ma position ?', 'Uniquement les personnes à qui vous donnez l’accès, tant que le partage est actif.'],
      ['Puis-je arrêter à tout moment ?', 'Oui, un partage s’arrête ou expire, et chaque personne peut le supprimer.'],
      ['L’équipe peut-elle voir ma position ?', 'Non, la lecture des positions n’est pas ouverte à l’administration.']
    ],
    related: ['outils-gratuits', 'pres-de-chez-vous', 'voyages-et-tourisme']
  },
  {
    slug: 'outils-gratuits', nav: 'Boîte à outils gratuite', badge: 'free',
    title: 'Boîte à outils gratuite : QR code, WhatsApp, devises…',
    desc: 'Affiches avec plus de 100 modèles, texte stylé avec vraies polices et couleurs, QR code, lien WhatsApp, convertisseur de devises et hashtags : outils gratuits.',
    intro: 'Une boîte à outils 100 % gratuite pensée pour les créateurs, commerçants et entrepreneurs : tout est à portée de pouce, sans inscription compliquée.',
    benefits: [
      ['QR code', 'Générez un QR code pour votre lien, votre menu ou votre boutique.'],
      ['Lien WhatsApp', 'Créez un lien direct avec message prérempli pour vos clients.'],
      ['Texte pour bio', 'De vraies polices professionnelles et des couleurs, avec une image prête pour un statut ou une biographie.'],
      ['Devises', 'Convertissez dollar, franc congolais, FCFA, euro et bien d’autres devises, avec les taux du jour et une recherche par pays.'],
      ['Affiches et flyers', 'Plus de 100 modèles modifiables (annonces, menus, concerts, anniversaires, cartes de visite), vos photos, des fonds dessinés et l’export en PNG, JPEG ou PDF.'],
      ['Hashtags et légendes', 'Trouvez des hashtags adaptés à votre contenu et des légendes prêtes à publier.']
    ],
    steps: ['Ouvrez le menu de l’application.', 'Choisissez Boîte à outils.', 'Sélectionnez l’outil voulu.', 'Copiez, téléchargez ou partagez le résultat.'],
    faq: [
      ['Les outils sont-ils vraiment gratuits ?', 'Oui, toute la boîte à outils est gratuite.'],
      ['Faut-il un compte ?', 'Un compte gratuit permet d’accéder à l’application et à ses outils.'],
      ['Puis-je utiliser les images produites ?', 'Oui, elles sont à vous pour vos propres publications.'],
      ['Puis-je modifier les modèles d’affiches ?', 'Oui : textes, polices, couleurs, photos et fonds se modifient librement, puis vous exportez l’image.'],
      ['Les couleurs du texte pour bio passent-elles dans un message ?', 'Pas dans un texte simple (WhatsApp, Facebook, Instagram). Envoyez l’image créée : elle garde exactement les couleurs et les polices, et convient à un statut.']
    ],
    related: ['croissance-reseaux-sociaux', 'localisation-et-securite', 'creer-un-site-web']
  }
];
// Référencement de chaque page de service : t = titre (le mot-clé d'abord, 40 caractères au plus + « — Coeurnoh Universe » = 60),
// d = description de 130 à 160 caractères, k = mots-clés recherchés (Bing, Yandex, Baidu et réseaux sociaux les lisent encore).
// Le titre H1 visible de la page reste LANDINGS[].title. Les textes ne promettent que ce que l'application fait réellement.
const LANDING_SEO = {
  'croissance-reseaux-sociaux': { t: 'Booster TikTok, Instagram et YouTube', d: 'Boostez vos comptes TikTok, Instagram, Facebook et YouTube depuis votre téléphone. Suivi des commandes, paiement Mobile Money, crypto ou carte en Afrique francophone.', k: 'booster tiktok, followers instagram, vues youtube, likes facebook, smm panel afrique, croissance réseaux sociaux, api revendeur smm, mobile money' },
  'boutique-en-ligne': { t: 'Boutique en ligne : acheter et vendre', d: 'Achetez et vendez en ligne sur la boutique Coeurnoh Universe : avis clients vérifiés, niveaux de vendeur, retraits et portefeuille rechargeable par Mobile Money.', k: 'boutique en ligne rdc, vendre en ligne afrique, acheter en ligne congo, marketplace afrique, vendre mes produits, avis vendeurs' },
  'creer-un-site-web': { t: 'Créer un site web gratuit sur mobile', d: 'Créez votre site web depuis votre téléphone en quelques minutes : page publique visible sur Google, modèles, rendez-vous, boutique et statistiques. Gratuit pour commencer.', k: 'créer un site web gratuit, créer un site web rdc, site web sur téléphone, mini-site, site vitrine gratuit, site web afrique' },
  'entreprise-en-ligne': { t: 'Créer son entreprise en ligne', d: 'Donnez une vitrine à votre entreprise : fiche publique, catalogue, publications, suivi des clients et cartes de fidélité, sans compétence technique, depuis votre téléphone.', k: 'créer mon entreprise en ligne, fiche entreprise gratuite, vitrine entreprise rdc, catalogue en ligne, carte de fidélité numérique' },
  'factures-et-recus': { t: 'Facture et reçu gratuits en PDF', d: 'Créez des factures et des reçus professionnels gratuits depuis votre téléphone : partage par lien ou en PDF, historique et suivi des paiements. Rien à installer.', k: 'facture gratuite, générateur de facture pdf, reçu gratuit, modèle de facture, facturation sur téléphone, facture rdc' },
  'emploi-et-freelance': { t: 'Offres d’emploi et freelance en Afrique', d: 'Publiez une offre d’emploi, postulez en un geste ou présentez votre profil de chercheur d’emploi ou de freelance. Candidatures suivies, gratuit en Afrique francophone.', k: 'offres d’emploi rdc, emploi kinshasa, freelance afrique, trouver un emploi, publier une offre d’emploi, recrutement afrique' },
  'trouver-un-professionnel': { t: 'Trouver un professionnel et un devis', d: 'Décrivez votre besoin, recevez des devis de professionnels et d’artisans, comparez puis choisissez. Une demande gratuite et simple depuis votre téléphone.', k: 'trouver un artisan, demander un devis, professionnel près de moi, devis gratuit, artisan rdc, comparer des devis' },
  'academie-formations': { t: 'Académie : cours en ligne et formations', d: 'Suivez des cours et des livres en ligne, ou créez et vendez les vôtres. Inscriptions, progression chapitre par chapitre et avis d’apprenants, depuis votre téléphone.', k: 'cours en ligne, formation en ligne gratuite, apprendre en ligne, ebooks, vendre un cours, académie afrique' },
  'immobilier': { t: 'Immobilier : maison, terrain, location', d: 'Publiez ou trouvez une maison, un appartement ou un terrain à vendre ou à louer. Annonces gratuites avec photos, prix, favoris et pages partageables.', k: 'immobilier rdc, maison à vendre kinshasa, terrain à vendre, location appartement kinshasa, annonce immobilière gratuite' },
  'voyages-et-tourisme': { t: 'Voyages et tourisme : lieux à découvrir', d: 'Découvrez des lieux à visiter, enregistrez vos favoris et partagez vos propres adresses touristiques avec photos et description en Afrique francophone.', k: 'tourisme rdc, lieux à visiter afrique, idées de voyage, guide touristique, partager un lieu' },
  'reservation-en-ligne': { t: 'Réservation en ligne et rendez-vous', d: 'Réservez auprès d’un professionnel ou recevez les rendez-vous de vos clients, avec suivi de l’état de chaque demande (en attente, confirmée…). Gratuit, sur mobile.', k: 'prise de rendez-vous en ligne, réservation en ligne gratuite, agenda rendez-vous, réserver un professionnel, gestion des rendez-vous clients' },
  'pres-de-chez-vous': { t: 'Services et lieux près de chez vous', d: 'Trouvez sur une carte les professionnels, entreprises et lieux autour de vous, dans votre quartier ou votre ville. Gratuit, depuis votre téléphone.', k: 'près de chez moi, professionnels près de moi, carte des entreprises, services de proximité, annuaire local rdc' },
  'billetterie-evenements': { t: 'Billetterie en ligne et événements', d: 'Créez un événement, vendez vos billets numériques et contrôlez les entrées avec un code. Concerts, fêtes, formations : tout depuis votre téléphone.', k: 'billetterie en ligne, vendre des billets, billetterie concert kinshasa, créer un événement, contrôle des entrées' },
  'concours-et-recompenses': { t: 'Concours en ligne : votes et récompenses', d: 'Organisez un concours en ligne, laissez la communauté voter et récompensez les gagnants. Un vote par personne et par candidat, résultats transparents.', k: 'concours en ligne, organiser un concours, vote en ligne, concours de talents, concours rdc' },
  'alertes-produits': { t: 'Alertes produits : soyez prévenu', d: 'Choisissez une catégorie et un budget : recevez une notification dès qu’un nouveau produit correspond sur la boutique Coeurnoh Universe. Gratuit et sans effort.', k: 'alerte nouveaux produits, notification boutique, suivre un produit, alerte budget, alerte nouveautés boutique en ligne' },
  'localisation-et-securite': { t: 'Partage de position et alerte SOS', d: 'Partagez votre position en direct avec vos proches, ajoutez des contacts d’urgence et retrouvez vos appareils. Vous choisissez qui voit quoi, et pour combien de temps.', k: 'partager ma position, localisation en direct, contacts d’urgence, sos, retrouver mon téléphone, sécurité famille' },
  'outils-gratuits': { t: 'Outils gratuits : QR code, WhatsApp…', d: 'Affiches avec plus de 100 modèles, texte stylé avec vraies polices et couleurs, QR code, lien WhatsApp, convertisseur de devises et hashtags. 100 % gratuit.', k: 'générateur qr code gratuit, lien whatsapp direct, convertisseur de devises, texte stylé, générateur de hashtags, créateur d’affiche gratuit, mockup gratuit' }
};
const LANDING_BY_SLUG = Object.create(null);
LANDINGS.forEach((l) => { LANDING_BY_SLUG[l.slug] = l; });

const HELP_FAQ = [
  ['Qu’est-ce que Coeurnoh Universe ?', 'Une application gratuite à installer sur le téléphone. Elle réunit la croissance sur les réseaux sociaux, une boutique, des mini-sites et entreprises, l’emploi, l’immobilier, les voyages, la billetterie, l’Académie et un centre de localisation.'],
  ['Comment créer un compte ?', 'Ouvrez l’application, choisissez « Créer un compte » et renseignez votre nom, votre e-mail et un mot de passe. Vous pouvez aussi vous connecter avec votre compte Google lorsque cette option est proposée.'],
  ['Comment installer l’application ?', 'Ouvrez le site dans Chrome (Android) ou Safari (iPhone), ouvrez le menu du navigateur puis choisissez « Ajouter à l’écran d’accueil » ou « Installer l’application ».'],
  ['Comment recharger mon portefeuille ?', 'Dans l’onglet Portefeuille, choisissez Mobile Money (selon votre pays et votre opérateur), crypto ou carte, indiquez le montant et suivez les instructions affichées.'],
  ['Mon paiement n’apparaît pas, que faire ?', 'Un délai peut venir de l’opérateur mobile. Patientez quelques minutes, actualisez l’application puis contactez le support avec la référence de la transaction si le solde ne bouge pas.'],
  ['Quels pays et quels moyens de paiement ?', 'Le Mobile Money est proposé dans de nombreux pays d’Afrique francophone selon l’opérateur, avec aussi la crypto-monnaie et la carte. Les options exactes s’affichent dans le portefeuille.'],
  ['Dans quelles langues est disponible l’application ?', 'Français, anglais, espagnol, italien et portugais. Changez la langue dans les paramètres.'],
  ['Comment gagner de l’argent avec le parrainage ?', 'Partagez votre lien de parrainage depuis l’application. Une commission est versée selon les conditions affichées dans la section Parrainage.'],
  ['Mes données sont-elles protégées ?', 'Les accès sont contrôlés compte par compte et les positions du Centre de localisation ne sont visibles que par les personnes que vous choisissez. Consultez la politique de confidentialité pour le détail.'],
  ['Comment contacter le support ?', 'Par WhatsApp au +243 825 001 290 ou depuis la page Contact. Indiquez votre nom d’utilisateur et décrivez le problème.'],
  ['Comment supprimer mon compte ou mes données ?', 'Contactez le support depuis la page Contact avec l’adresse e-mail du compte : nous traitons la demande conformément à la politique de confidentialité.']
];

function landingRefParam(req) {
  const r = String((req.query && req.query.ref) || '');
  return /^[A-Za-z0-9_-]{8,40}$/.test(r) ? r : '';
}
function landingAppUrl(ref, open) {
  const q = [];
  if (open) q.push('open=' + open);
  if (ref) q.push('ref=' + encodeURIComponent(ref));
  return SITE_ORIGIN + '/' + (q.length ? '?' + q.join('&') : '');
}
function landingJsonLd(url, name, desc, crumbs, faq, extra) {
  const graph = [Object.assign({
    '@type': 'WebPage', '@id': url + '#page', url, name, description: desc, inLanguage: 'fr',
    isPartOf: { '@id': SITE_ORIGIN + '/#website' }, publisher: { '@id': SITE_ORIGIN + '/#organization' }
  }, extra || {}), {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: c[1] }))
  }];
  if (faq && faq.length) {
    graph.push({ '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) });
  }
  return safeJsonLd({ '@context': 'https://schema.org', '@graph': graph });
}
function landingShell(opts) {
  const footLinks = LANDINGS.map((l) => `<a href="/services/${l.slug}">${escapeHtml(l.nav)}</a>`).join('') + '<a href="/galerie">Galerie</a><a href="/actualites">Actualités</a><a href="/livres">Livres</a>';
  return pub.shell({
    lang: 'fr', single: true, path: opts.path, title: opts.title, desc: opts.desc, keywords: opts.keywords, body: opts.body, jsonld: opts.jsonld,
    appUrl: opts.appUrl, footLinks, here: opts.here || ''
  });
}
function landingSend(res, html, status) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=86400');
  return res.status(status || 200).send(html);
}
function landingTrustStrip() {
  return '<div class="trust"><span>Application gratuite</span><span>Mobile Money, crypto et carte</span><span>Français, English, Español, Italiano, Português</span><span>Support WhatsApp</span></div>';
}
function landingRelatedLinks(slugs) {
  const e = escapeHtml;
  const items = slugs.map((s) => LANDING_BY_SLUG[s]).filter(Boolean);
  if (!items.length) return '';
  return `<section><h2>Découvrez aussi</h2><div class="links">${items.map((l) => `<a href="/services/${l.slug}">${pub.serviceTile(l.slug)}${e(l.nav)}</a>`).join('')}</div></section>`;
}

function renderLandingPage(req, res, slug) {
  const e = escapeHtml;
  const ref = landingRefParam(req);
  if (slug === 'index') return renderServicesHub(req, res, ref);
  if (slug === 'aide') return renderHelpPage(req, res, ref);
  const L = LANDING_BY_SLUG[slug];
  if (!L) return notFoundPage(res);
  const path = '/services/' + L.slug;
  const appUrl = landingAppUrl(ref, L.slug === 'outils-gratuits' ? 'tools' : 'services');
  const seo = LANDING_SEO[L.slug] || {};
  const title = (seo.t || L.title) + ' — Coeurnoh Universe';
  const desc = pub.snippet(seo.d || L.desc, 160);
  const crumbs = [['Accueil', SITE_ORIGIN + '/'], ['Services', SITE_ORIGIN + '/services'], [L.nav, SITE_ORIGIN + path]];
  const body = `<div class="hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › <a href="/services">Services</a> › ${e(L.nav)}</p>
<span class="tag">${pub.svg(pub.serviceIcon(L.slug))} ${e(LANDING_BADGES[L.badge])}</span>
<h1>${e(L.title)}</h1><p class="lead">${e(L.intro)}</p>
<div class="cta"><a class="pill" href="${escapeAttr(appUrl)}">Commencer gratuitement</a><button type="button" class="pill ghost" id="cn-share">Partager cette page</button></div>
${landingTrustStrip()}
</div></div>
<main class="wrap">
<section><h2>Ce que vous pouvez faire</h2><div class="grid">${L.benefits.map((b) => `<div class="card"><h3>${e(b[0])}</h3><p>${e(b[1])}</p></div>`).join('')}</div></section>
<section><h2>Comment ça marche</h2><ol class="steps">${L.steps.map((s) => `<li>${e(s)}</li>`).join('')}</ol></section>
<section><h2>Questions fréquentes</h2>${L.faq.map((f) => `<details><summary>${e(f[0])}</summary><p>${e(f[1])}</p></details>`).join('')}</section>
${landingRelatedLinks(L.related)}
<div class="band"><h2>Prêt à essayer ?</h2><p>Créez votre compte gratuit et ouvrez ce service en quelques secondes.</p><a class="pill" href="${escapeAttr(appUrl)}">Ouvrir Coeurnoh Universe</a></div>
</main>`;
  return landingSend(res, landingShell({
    path, title, desc, keywords: seo.k, appUrl, body,
    jsonld: landingJsonLd(SITE_ORIGIN + path, title, desc, crumbs, L.faq.map((f) => [f[0], f[1]]), { about: L.nav, keywords: seo.k || undefined })
  }));
}
// Guide d'utilisation public (5 langues) : /guide, /guide/<sujet>, /<langue>/guide, /<langue>/guide/<sujet>
function renderGuidePage(req, res, slug, glang) {
  const out = pub.renderGuide(glang, slug === 'hub' ? '' : slug, landingRefParam(req));
  if (!out) return notFoundPage(res);
  return landingSend(res, out.html, out.status);
}
function renderServicesHub(req, res, ref) {
  const e = escapeHtml;
  const path = '/services';
  const title = 'Services : boutique, site web, emploi, réseaux — Coeurnoh Universe';
  const desc = 'Tous les services Coeurnoh Universe : croissance réseaux sociaux, boutique, site web, emploi, immobilier, voyages, billetterie, Académie et outils gratuits.';
  const kw = 'services multiples afrique, application tout-en-un afrique, boutique en ligne, créer un site web, booster tiktok, emploi rdc, immobilier rdc, billetterie, outils gratuits';
  const appUrl = landingAppUrl(ref, 'services');
  const crumbs = [['Accueil', SITE_ORIGIN + '/'], ['Services', SITE_ORIGIN + path]];
  const body = `<div class="hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › Services</p>
<h1>Tous les services Coeurnoh Universe</h1>
<p class="lead">Une seule application pour développer vos réseaux sociaux, vendre, créer votre site, trouver un emploi, un logement ou un professionnel, et bien plus.</p>
<div class="cta"><a class="pill" href="${escapeAttr(appUrl)}">Ouvrir l’application</a><button type="button" class="pill ghost" id="cn-share">Partager cette page</button></div>
${landingTrustStrip()}</div></div>
<main class="wrap"><section><h2>Choisissez un service</h2><div class="grid">${LANDINGS.map((l) => `<a class="card" href="/services/${l.slug}">${pub.serviceTile(l.slug)}<h3>${e(l.nav)}</h3><p>${e(l.desc)}</p><p style="margin-top:8px;font-size:.78rem;font-weight:600;color:var(--accent)">${e(LANDING_BADGES[l.badge])}</p></a>`).join('')}</div></section>
<div class="band"><h2>Un besoin d’aide ?</h2><p>Notre centre d’aide répond aux questions les plus fréquentes.</p><a class="pill" href="/aide">Ouvrir le centre d’aide</a></div></main>`;
  const list = { '@type': 'CollectionPage', mainEntity: { '@type': 'ItemList', itemListElement: LANDINGS.map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: l.nav, url: SITE_ORIGIN + '/services/' + l.slug })) } };
  return landingSend(res, landingShell({ path, title, desc, keywords: kw, appUrl, body, jsonld: landingJsonLd(SITE_ORIGIN + path, title, desc, crumbs, null, list) }));
}
function renderHelpPage(req, res, ref) {
  const e = escapeHtml;
  const path = '/aide';
  const title = 'Centre d’aide : compte, recharge, Mobile Money — Coeurnoh Universe';
  const desc = 'Réponses aux questions fréquentes : compte, installation, recharge du portefeuille, paiement Mobile Money, parrainage, sécurité et support.';
  const kw = 'aide coeurnoh, support coeurnoh universe, recharger portefeuille mobile money, installer application, parrainage, contact whatsapp';
  const appUrl = landingAppUrl(ref, 'services');
  const crumbs = [['Accueil', SITE_ORIGIN + '/'], ['Centre d’aide', SITE_ORIGIN + path]];
  const body = `<div class="hero"><div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › Centre d’aide</p>
<h1>Centre d’aide</h1><p class="lead">Les réponses aux questions les plus fréquentes sur Coeurnoh Universe. Vous ne trouvez pas ? Écrivez-nous sur WhatsApp.</p>
<div class="cta"><a class="pill" href="https://wa.me/243825001290" rel="noopener">Écrire au support</a><a class="pill ghost" href="${escapeAttr(appUrl)}">Ouvrir l’application</a></div></div></div>
<main class="wrap"><section><h2>Questions fréquentes</h2>${HELP_FAQ.map((f) => `<details><summary>${e(f[0])}</summary><p>${e(f[1])}</p></details>`).join('')}</section>
<section><h2>Explorer les services</h2><div class="links">${LANDINGS.slice(0, 8).map((l) => `<a href="/services/${l.slug}">${pub.serviceTile(l.slug)}${e(l.nav)}</a>`).join('')}</div></section>
<div class="band"><h2>Besoin d’un coup de main ?</h2><p>Indiquez votre nom d’utilisateur et décrivez le problème : nous vous répondons dès que possible.</p><a class="pill" href="/contact">Page contact</a></div></main>`;
  return landingSend(res, landingShell({ path, title, desc, keywords: kw, appUrl, body, jsonld: landingJsonLd(SITE_ORIGIN + path, title, desc, crumbs, HELP_FAQ) }));
}



// ---- Panel de croissance gere : vitrine publique /panel/<adresse> (reference par Google) + catalogue JSON pour l'app ----
const managedPanel = createManagedPanel({ db, admin, push: sendPushToUser, loadCatalog: async (d) => resellerLib.loadCatalog(d, (await resellerLib.loadSettings(d)).discountPct) });
function panelPageHtml(store, slug, opts) {
  opts = opts || {};
  const e = escapeHtml, fmt = (n) => (Math.round(n * 1000) / 1000).toFixed(n < 1 ? 3 : 2).replace('.', ',') + ' $';
  const sh = store.shop, name = sh.name || 'Panel de croissance';
  const groups = {}; store.items.forEach((x) => { (groups[x.group] = groups[x.group] || []).push(x); });
  const rows = Object.keys(groups).map((g) => `<section><h2>${e(g)}</h2><div style="background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 1px 4px rgba(20,33,61,.08)">${groups[g].map((x) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:12px 14px;border-bottom:1px solid #e9edf4"><div><b>${e(x.name)}</b><div style="font-size:.78rem;color:#5b6475">${e(x.info)} · min ${x.min} · max ${x.max.toLocaleString('fr-FR')}</div></div><div style="font-weight:800;white-space:nowrap">${fmt(x.per1000)}<div style="font-size:.7rem;font-weight:400;color:#5b6475">/ 1000</div></div></div>`).join('')}</div></section>`).join('');
  const pageUrl = `${SITE_ORIGIN}/panel/${slug}`;
  const accent = /^#[0-9a-fA-F]{6}$/.test(sh.accent || '') ? sh.accent : '#1b4fd8';
  const desc = String(`${name} : ${store.welcome || sh.tagline || 'abonnés, likes, vues et plus pour tes réseaux sociaux'}. ${Object.keys(groups).length} réseaux, ${store.items.length} services, prix clairs, paiement simple et remboursement automatique.`).slice(0, 300);
  const logo = /^https:\/\//.test(sh.logo || '') ? sh.logo : `${SITE_ORIGIN}/icon-512-v2.png`;
  const std = store.items.filter((x) => x.tier === 'standard').slice(0, 24);
  const jsonld = JSON.stringify([
    { '@context': 'https://schema.org', '@type': 'Store', name, url: pageUrl, image: logo, description: desc, areaServed: 'Worldwide', priceRange: '$',
      hasOfferCatalog: { '@type': 'OfferCatalog', name: store.title, itemListElement: std.map((x) => ({ '@type': 'Offer', priceCurrency: 'USD', price: String(Math.round(x.per1000 * 1000) / 1000), priceSpecification: { '@type': 'UnitPriceSpecification', priceCurrency: 'USD', price: String(Math.round(x.per1000 * 1000) / 1000), referenceQuantity: { '@type': 'QuantitativeValue', value: 1000 } }, itemOffered: { '@type': 'Service', name: x.group + ' — ' + x.label } })) } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Coeurnoh Universe', item: SITE_ORIGIN + '/' }, { '@type': 'ListItem', position: 2, name, item: pageUrl }] }
  ]).replace(/</g, '\\u003c');
  const cfg = JSON.stringify({ apiKey: 'AIzaSyAK9j8lmKlxp267bfwKegKgW54fo_jrS9E', authDomain: 'coeurnohboost.firebaseapp.com', projectId: 'coeurnohboost', storageBucket: 'coeurnohboost.firebasestorage.app', messagingSenderId: '295783149587', appId: '1:295783149587:web:13aec67a2ae0109eaa4fe6' });
  const html = `<!doctype html>
<html lang="fr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${e(name)} — ${e(store.title)}</title>
<meta name="description" content="${escapeAttr(desc)}">
<link rel="canonical" href="${pageUrl}">
<meta name="robots" content="${opts.preview ? 'noindex, nofollow' : 'index,follow,max-image-preview:large,max-snippet:-1'}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${escapeAttr(name)}"><meta property="og:title" content="${escapeAttr(name + ' — ' + store.title)}"><meta property="og:description" content="${escapeAttr(desc)}"><meta property="og:url" content="${pageUrl}"><meta property="og:image" content="${escapeAttr(logo)}"><meta property="og:locale" content="fr_FR">
<meta name="twitter:card" content="summary"><meta name="twitter:title" content="${escapeAttr(name + ' — ' + store.title)}"><meta name="twitter:description" content="${escapeAttr(desc)}"><meta name="twitter:image" content="${escapeAttr(logo)}">
<meta name="theme-color" content="${accent}"><meta name="color-scheme" content="light dark">
<meta name="application-name" content="${escapeAttr(name)}"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="${escapeAttr(name)}"><meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="format-detection" content="telephone=no">
<link rel="manifest" href="/api/render-site?pstore=${encodeURIComponent(slug)}&manifest=1">
<link rel="icon" href="${escapeAttr(logo)}"><link rel="apple-touch-icon" href="${escapeAttr(logo)}">
<script type="application/ld+json">${jsonld}</script>
<style>html,body{margin:0;background:#f3f5f9;color:#14213d;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}@media(prefers-color-scheme:dark){html,body{background:#0e1424;color:#e6eaf3}}.seo{max-width:760px;margin:0 auto;padding:24px 16px}.seo h1{font-size:1.4rem}.seo h2{font-size:1.05rem;margin-top:20px}.seo-r{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(120,130,150,.25);font-size:.9rem}</style>
</head><body>
<div id="pm-boot" class="seo"><h1>${e(name)} — ${e(store.title)}</h1><p>${e(store.welcome || sh.tagline || 'Abonnés, likes, vues et plus pour tes réseaux sociaux.')}</p>
${Object.keys(groups).map((g) => `<h2>${e(g)}</h2>${groups[g].filter((x) => x.tier === 'standard').slice(0, 12).map((x) => `<div class="seo-r"><span>${e(x.label)}</span><b>${fmt(x.per1000)} / 1000</b></div>`).join('')}`).join('')}
<noscript><p>Active JavaScript pour commander. Tu peux aussi nous écrire sur WhatsApp${sh.whatsapp ? ' : ' + e(sh.whatsapp) : ''}.</p></noscript></div>
<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js"></script>
<script src="/catalog-data.js"></script>
<script>
var auth,db;window.__CN_STANDALONE=${JSON.stringify(slug)};${opts.preview ? 'window.__CN_PREVIEW_STORE=' + JSON.stringify(store).replace(/</g, '\\u003c') + ';' : ''}
function escapeHtml(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function showToast(m,t){var d=document.createElement('div');d.textContent=m;d.setAttribute('role','status');d.style.cssText='position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:100020;max-width:90%;padding:11px 16px;border-radius:12px;font:600 .86rem system-ui;color:#fff;background:'+(t==='error'?'#b42318':t==='success'?'#166534':'#1f2f4d');document.body.appendChild(d);setTimeout(function(){d.remove();},3800);}
(function(){var ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);var c=${cfg};
if(ios&&location.hostname==='coeurnohuniverse.com')c.authDomain=location.hostname;
firebase.initializeApp(c);auth=firebase.auth();auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function(){});db=firebase.firestore();})();
</script>
<script>if('serviceWorker' in navigator&&!window.__CN_PREVIEW_STORE){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){});});}</script>
<script src="/panel-i18n.js?v=20261065"></script>
<script src="/panel-store.js?v=20261107"></script>
</body></html>`;
  return html;
}

async function renderPanelStore(req, res, slug) {
  slug = String(slug || '').toLowerCase();
  let store;
  try { store = await managedPanel.publicStore(slug); }
  catch (err) {
    if (String(req.query.json || '') === '1') return res.status(err.status || 500).json({ success: false, error: err.message || 'Erreur' });
    return notFoundPage(res);
  }
  if (String(req.query.json || '') === '1') { res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60'); return res.status(200).json(store); }
  if (String(req.query.manifest || '') === '1') {
    const mn = store.shop.name || 'Panel de croissance', ac = /^#[0-9a-fA-F]{6}$/.test(store.shop.accent || '') ? store.shop.accent : '#1b4fd8';
    const icons = /^https:\/\//.test(store.shop.logo || '') ? [{ src: store.shop.logo, sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: store.shop.logo, sizes: '512x512', type: 'image/png', purpose: 'any' }] : [{ src: '/icon-192-v2.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512-v2.png', sizes: '512x512', type: 'image/png' }];
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8'); res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(JSON.stringify({ id: '/panel/' + slug, name: mn, short_name: mn.slice(0, 12), description: store.title, start_url: '/panel/' + slug, scope: '/panel/' + slug, display: 'standalone', orientation: 'portrait-primary', categories: ['business', 'shopping'], background_color: '#f3f5f9', theme_color: ac, lang: 'fr', icons }));
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300, stale-while-revalidate=3600');
  return res.status(200).send(panelPageHtml(store, slug, {}));
}

// Photos d'icônes choisies par l'administrateur : lues une fois toutes les 5 minutes, jamais bloquantes (sans photo, les icônes restent les mêmes).
let showcaseCache = { at: 0, map: {} };
async function refreshShowcasePhotos() {
  if (Date.now() - showcaseCache.at < 5 * 60 * 1000) { pub.setPhotos(showcaseCache.map); return; }
  showcaseCache.at = Date.now();
  try {
    const d = await db.collection('pricing').doc('site').get();
    const m = d.exists && d.data().showcasePhotos;
    showcaseCache.map = (m && typeof m === 'object') ? m : {};
  } catch (e) { /* on garde la dernière liste connue */ }
  pub.setPhotos(showcaseCache.map);
}
async function handleRequest(req, res) {
  // Liste des sites mis hors ligne par la modération : rafraîchie au plus une fois par minute. L'aperçu (POST sans action) n'en a pas besoin et reste immédiat.
  const previewOnly = req.method === 'POST' && !(req.query && req.query.v1 !== undefined) && !String(getBody(req).action || '');
  if (staff && !previewOnly) { try { await staff.refreshHidden(); } catch (e) { /* on garde la dernière liste */ } }
  // API des sites (/api/v1/…) : lecture et mise à jour (POST) avec la clé du site, avant toute autre route.
  if (req.query && req.query.v1 !== undefined) return apiV1(req, res);
  if (req.method === 'POST') {
    const b = getBody(req);
    if (LEAD_ACTIONS.includes(String(b.action || ''))) return leadsApi(req, res);
    if (b.action === 'hit') return hitApi(req, res, b);
    if (b.action === 'media_hit') return mediaHitApi(req, res, b);
    if (b.action === 'pub_view') return pubViewApi(req, res, b);
    if (SITE_OWNER_ACTIONS.includes(String(b.action || ''))) return siteOwnerApi(req, res, b);
    if (b.action === 'panel_order') return panelOrderApi(req, res, b);
    return renderPreview(req, res);
  }
  if (req.query.hc !== undefined) return humanChallenge(req, res);
  if (req.query.health) return renderHealth(req, res);
  if (req.query.sample) return renderSample(req, res);
  if (req.query.pstore) return renderPanelStore(req, res, String(req.query.pstore));
  if (req.query.media === 'sitemap') return renderMediaSitemap(req, res);
  if (req.query.media === 'gallery') return renderMediaGallery(req, res);
  if (req.query.media === 'item') return renderMediaItem(req, res, String(req.query.id || ''));
  if (req.query.news === 'list') return renderNewsList(req, res);
  if (req.query.news === 'item') return renderNewsItem(req, res, String(req.query.id || ''));
  if (req.query.news === 'sitemap') return renderNewsSitemap(req, res);
  if (req.query.news === 'rss') return renderNewsRss(req, res);
  if (req.query.books === 'list') return renderBooksList(req, res);
  if (req.query.books === 'item') return renderBookItem(req, res, String(req.query.id || ''));
  if (req.query.books === 'sitemap') return renderBooksSitemap(req, res);
  if (req.query.books === 'feed') return renderBooksFeed(req, res);
  if (req.query.shop === 'list') return renderShopList(req, res);
  if (req.query.shop === 'item') return renderShopItem(req, res, String(req.query.id || ''));
  if (req.query.shop === 'sitemap') return renderShopSitemap(req, res);
  if (req.query.shop === 'feed') return renderShopFeed(req, res);
  if (req.query.sitemap === '1') return renderSitemapIndex(req, res);
  if (req.query.sitemap === 'pages') return renderSitemap(req, res);
  if (req.query.sitemap === 'site') return renderSiteSitemap(req, res, String(req.query.slug || '').toLowerCase(), String(req.query.host || ''));
  if (req.query.manifest) return renderSiteManifest(req, res, String(req.query.slug || '').toLowerCase(), String(req.query.host || ''));
  if (req.query.sw) return renderSiteSw(req, res, String(req.query.slug || '').toLowerCase(), String(req.query.host || ''));
  if (req.query.icon) return renderSiteIcon(req, res, String(req.query.slug || '').toLowerCase(), String(req.query.host || ''), String(req.query.icon || ''));
  if (req.query.robots && req.query.host) return renderSiteRobots(req, res, String(req.query.host));
  if (req.query.guide || req.query.landing) await refreshShowcasePhotos();
  if (req.query.guide) return renderGuidePage(req, res, String(req.query.guide).toLowerCase(), String(req.query.glang || 'fr').toLowerCase());
  if (req.query.landing) return renderLandingPage(req, res, String(req.query.landing).toLowerCase());
  if (req.query.share) return renderSharePage(req, res, String(req.query.share), String(req.query.id || ''));
  if (req.query.biz) return renderBusinessPage(req, res, String(req.query.biz));
  const slug = String(req.query.slug || '').toLowerCase();
  const dk = String(req.query.detail || ''), di = String(req.query.item || '').toLowerCase();
  const detail = (['produit', 'service', 'article'].includes(dk) && /^[a-z0-9-]{1,70}$/.test(di)) ? { kind: dk, slug: di } : (dk ? { kind: '', slug: '' } : null);
  return renderSitePage(req, res, slug, detail, String(req.query.host || ''));
}

BOOTING = false;      // le fichier est chargé : à partir de maintenant, utiliser un module manquant déclenche une erreur propre (503)

// =====================================================================
// /sante : état du serveur de pages, lisible par une personne (aucun secret, aucune donnée de client).
// Dit quels fichiers de api/_lib sont chargés et lesquels manquent (avec le dossier où les déposer).
// =====================================================================
async function renderHealth(req, res) {
  const bad = MODULE_STATE.filter((m) => !m.ok);
  let fire = 'ok', fireNote = '';
  const t0 = Date.now();
  try {
    await Promise.race([db.collection('pricing').doc('media_center').get(), new Promise((_r, rej) => setTimeout(() => rej(new Error('délai dépassé (4 s)')), 4000))]);
  } catch (e) { fire = 'ko'; fireNote = String((e && e.message) || e).slice(0, 160); }
  const ms = Date.now() - t0;
  const spamN = spamGuard && fire === 'ok' ? await spamGuard.spamToday(db) : -1;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const okAll = !bad.length && fire === 'ok';
  const rows = MODULE_STATE.map((m) => `<tr class="${m.ok ? 'y' : 'n'}"><td>api/_lib/${esc(m.name)}.js</td><td>${m.ok ? 'chargé' : 'MANQUANT ou illisible'}${m.ok ? '' : '<small>' + esc(m.error) + '</small>'}</td></tr>`).join('');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return res.status(okAll ? 200 : 503).send(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>État du site — Coeurnoh Universe</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#f4f6fa;color:#14263f;margin:0;padding:20px}.w{max-width:640px;margin:0 auto}h1{font-size:1.25rem;margin:0 0 6px}p{line-height:1.5;color:#4a586b}
.b{border-radius:12px;padding:14px 16px;margin:14px 0;font-weight:700}.b.y{background:#e6f3ec;color:#15803d}.b.n{background:#fdecea;color:#c3183f}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;font-size:.88rem}td{padding:9px 12px;border-top:1px solid #e3e8f0;vertical-align:top}tr:first-child td{border-top:0}tr.n td{color:#c3183f;font-weight:600}small{display:block;font-weight:400;color:#5d6779}</style></head>
<body><div class="w"><h1>État du site</h1>
<div class="b ${okAll ? 'y' : 'n'}">${okAll ? 'Tout est en ordre.' : (bad.length ? 'Il manque ' + bad.length + ' fichier(s) : dépose-les dans le dossier indiqué (api, puis _lib), puis attends la fin du déploiement Vercel.' : 'La base de données ne répond pas.')}</div>
<p>Base de données Firestore : <b>${fire === 'ok' ? 'répond (' + ms + ' ms)' : 'ne répond pas'}</b>${fireNote ? ' — ' + esc(fireNote) : ''}</p>
${spamN >= 0 ? `<p>Messages de spam arrêtés aujourd’hui : <b>${spamN}</b> (ils reçoivent « envoyé », mais ne dérangent pas le propriétaire du site).</p>` : ''}
<table>${rows}</table>
<p>Cette page ne montre aucun mot de passe ni aucune donnée de client. Les pages guide, services, plans du site, galerie et actualités continuent de répondre même si un fichier de mini-site manque.</p>
<p><a href="/">Retour à Coeurnoh Universe</a></p></div></body></html>`);
}

// Enveloppe de sécurité : une erreur imprévue ne montre JAMAIS l'écran d'erreur brut de la plateforme (« Échec de l'appel de fonction »).
// Les pages répondent 503 (« réessayez ») ; les appels de l'application reçoivent un JSON propre.
module.exports = async function handler(req, res) {
  try {
    return await handleRequest(req, res);
  } catch (e) {
    console.error('[render-site] erreur imprévue:', e && e.stack || e);
    if (res.headersSent) return undefined;
    if (req.method === 'POST') return res.status(500).json({ success: false, error: 'Service momentanément indisponible. Réessaie dans un instant.' });
    return unavailablePage(res);
  }
};
