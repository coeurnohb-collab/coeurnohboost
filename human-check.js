'use strict';
/* human-check.js — vérification « humain » invisible, SANS clé à obtenir (remplace le captcha de Google).

   Principe (preuve de travail) : le serveur donne au navigateur un petit défi signé ; le navigateur cherche un nombre qui, ajouté au défi,
   donne une empreinte SHA-256 commençant par un certain nombre de zéros. Pour un téléphone, c'est une fraction de seconde, faite en
   arrière-plan pendant que la personne remplit le formulaire : elle ne voit rien et ne clique sur rien. Pour un robot qui envoie des
   milliers de messages, c'est un coût réel : chaque message demande son propre calcul.
   • Le défi est signé par le serveur (HMAC) : impossible à fabriquer ou à modifier.
   • Il expire après 30 minutes et ne sert qu'une fois (la mise en œuvre « une seule fois » est faite par render-site.js).
   • Le secret de signature est dérivé de la clé serveur déjà présente (FIREBASE_PRIVATE_KEY) : aucune nouvelle variable à créer.
   • Si le serveur n'a pas de secret, available() est faux : on laisse tout passer comme avant (jamais de blocage à tort).
   Ce n'est pas un test d'images : c'est un frein économique. Il s'ajoute aux autres barrières de spam-guard.js.
   Fichier de api/_lib, sans accès à la base de données : tout est testable sans réseau. */

const crypto = require('crypto');

const VERSION = 'h1';
const TTL_MS = 30 * 60 * 1000;          // un défi vit 30 minutes
const MIN_AGE_MS = 600;                 // un défi ne peut pas être utilisé avant 0,6 s (un vrai calcul prend du temps)
const DEFAULT_BITS = 14;                // ≈ 16 000 essais en moyenne : rapide sur téléphone
const MAX_BITS = 20;
const MAC_LEN = 24;

function secret() {
  const base = process.env.FIREBASE_PRIVATE_KEY || '';
  return base ? crypto.createHash('sha256').update('cn-human-check:' + base).digest() : null;
}
function available() { return !!secret(); }

function mac(body) { return crypto.createHmac('sha256', secret()).update(body).digest('hex').slice(0, MAC_LEN); }

function clampBits(b) {
  const n = Math.floor(Number(b));
  return Number.isFinite(n) ? Math.min(MAX_BITS, Math.max(8, n)) : DEFAULT_BITS;
}

// Crée un défi : « h1.<heure en base 36>.<aléa>.<difficulté>.<signature> ».
function issue(opts) {
  if (!available()) return null;
  opts = opts || {};
  const now = typeof opts.now === 'number' ? opts.now : Date.now();
  const bits = clampBits(opts.bits == null ? DEFAULT_BITS : opts.bits);
  const rand = crypto.randomBytes(9).toString('hex');
  const body = [VERSION, now.toString(36), rand, bits].join('.');
  return { token: body + '.' + mac(body), bits };
}

// Nombre de zéros au début d'une empreinte (en bits).
function leadingZeroBits(buf) {
  let n = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (v === 0) { n += 8; continue; }
    n += Math.clz32(v) - 24;
    break;
  }
  return n;
}

// Vérifie un défi et sa solution. Ne consomme rien : l'usage unique est géré par l'appelant avec « rand ».
// Retour : { ok, reason, rand }.  reason : 'indisponible' | 'forme' | 'signature' | 'expire' | 'trop-tot' | 'solution'.
function verify(token, nonce, opts) {
  if (!available()) return { ok: false, reason: 'indisponible', rand: '' };
  opts = opts || {};
  const now = typeof opts.now === 'number' ? opts.now : Date.now();
  if (typeof token !== 'string' || token.length > 120 || nonce == null) return { ok: false, reason: 'forme', rand: '' };
  const n = String(nonce);
  if (!/^\d{1,12}$/.test(n)) return { ok: false, reason: 'forme', rand: '' };
  const parts = token.split('.');
  if (parts.length !== 5 || parts[0] !== VERSION) return { ok: false, reason: 'forme', rand: '' };
  const [v, tsB36, rand, bitsStr, sig] = parts;
  if (!/^[0-9a-z]{1,10}$/.test(tsB36) || !/^[0-9a-f]{18}$/.test(rand) || !/^\d{1,2}$/.test(bitsStr) || !/^[0-9a-f]{24}$/.test(sig)) return { ok: false, reason: 'forme', rand: '' };
  const body = [v, tsB36, rand, bitsStr].join('.');
  const expect = mac(body);
  const a = Buffer.from(expect), b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, reason: 'signature', rand: '' };
  const issued = parseInt(tsB36, 36);
  const age = now - issued;
  if (!Number.isFinite(age) || age > TTL_MS) return { ok: false, reason: 'expire', rand };
  if (age < MIN_AGE_MS) return { ok: false, reason: 'trop-tot', rand };
  const bits = clampBits(bitsStr);
  const digest = crypto.createHash('sha256').update(token + ':' + n).digest();
  if (leadingZeroBits(digest) < bits) return { ok: false, reason: 'solution', rand };
  return { ok: true, reason: '', rand };
}

// Petit programme exécuté dans la page du visiteur (fourni par render-site.js, inséré dans la page). Écrit en ES5 pour tous les téléphones.
// window.cnHuman.get() renvoie une promesse { h, hn } (ou {} si le calcul est impossible ou trop long) : on n'empêche JAMAIS l'envoi.
const CLIENT_JS = `(function(){
var st=null,at=0;
function bytes(buf){var a=new Uint8Array(buf),i,o=[];for(i=0;i<a.length;i++)o.push(a[i]);return o}
function zeros(b){var n=0,i,v;for(i=0;i<b.length;i++){v=b[i];if(v===0){n+=8;continue}n+=Math.clz32(v)-24;break}return n}
function enc(s){return new TextEncoder().encode(s)}
function solve(c,bits,t0){
 var n=0;
 function step(){
  var k=0,p=[];
  for(;k<64;k++){(function(m){p.push(crypto.subtle.digest('SHA-256',enc(c+':'+m)).then(function(d){return {m:m,z:zeros(bytes(d))}}))})(n+k)}
  n+=64;
  return Promise.all(p).then(function(r){
   var i;for(i=0;i<r.length;i++){if(r[i].z>=bits)return {h:c,hn:String(r[i].m)}}
   if(Date.now()-t0>12000)return {};
   return new Promise(function(ok){setTimeout(function(){ok(step())},0)})
  })
 }
 return step()
}
function start(){
 if(st&&Date.now()-at<1200000)return st;
 at=Date.now();
 st=(function(){
  try{if(!window.crypto||!crypto.subtle||!window.TextEncoder||!window.Promise)return Promise.resolve({})}catch(e){return Promise.resolve({})}
  var t0=Date.now();
  return fetch('/api/render-site?hc=1',{cache:'no-store'}).then(function(r){return r.ok?r.json():{}}).then(function(j){
   if(!j||!j.c)return {};
   return solve(j.c,Math.min(20,Math.max(8,j.b|0)),t0)
  }).catch(function(){return {}})
 })();
 return st
}
function get(){
 var p=start(),tm,cap=new Promise(function(ok){tm=setTimeout(function(){ok({})},9000)});
 st=null;
 setTimeout(function(){try{start()}catch(e){}},300);
 return Promise.race([p,cap]).then(function(x){clearTimeout(tm);return x||{}})
}
window.cnHuman={start:start,get:get};
['focusin','touchstart','pointerdown'].forEach(function(ev){document.addEventListener(ev,function once(){document.removeEventListener(ev,once,true);try{start()}catch(e){}},true)});
})();`;

module.exports = { available, issue, verify, leadingZeroBits, CLIENT_JS, TTL_MS, MIN_AGE_MS, DEFAULT_BITS };
