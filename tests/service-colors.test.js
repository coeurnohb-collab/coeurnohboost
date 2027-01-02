// Chaque service prend SA couleur (pro.css, bloc « v67 : CHAQUE SERVICE PREND SA COULEUR ») : table complète, lisible, fidèle à l'icône du menu, sans dégradé.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const css = read('pro.css');
const block = css.slice(css.indexOf('v67 : CHAQUE SERVICE PREND SA COULEUR'));
const menu = read('menu-pro.js');

const table = {};
block.split('\n').forEach((l) => { const m = /^\[data-svc="([a-z_]+)"\][^{]*\{--svc:(#[0-9a-f]{6})\}/.exec(l); if (m) table[m[1]] = m[2]; });
const entries = [];
(menu.match(/\{ id: '[a-z_]+', grp: '[a-z]+'[^\n]*/g) || []).forEach((l) => {
  const m = /id: '([a-z_]+)', grp: '([a-z]+)'/.exec(l), c = /c: \['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/.exec(l);
  entries.push({ id: m[1], grp: m[2], light: c && c[1], dark: c && c[2] });
});

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hsl = (c) => { const [r, g, b] = c.map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } const l = (mx + mn) / 2; return { h, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l }; };

test('chaque service, outil et rubrique principale du menu a sa couleur dans la table', () => {
  const need = entries.filter((e) => ['service', 'tool', 'core'].includes(e.grp));
  assert.ok(need.length >= 28, 'le menu compte au moins 28 entrées (services, outils, principales) : ' + need.length);
  need.forEach((e) => assert.ok(table[e.id], 'couleur manquante pour « ' + e.id + ' »'));
  Object.keys(table).forEach((id) => assert.ok(entries.some((e) => e.id === id), 'couleur orpheline : ' + id));
});

test('toutes les couleurs sont lisibles : texte blanc dessus (boutons) et texte de cette couleur sur son fond teinté 10 % (onglets, titres), contraste d’au moins 4,5', () => {
  Object.keys(table).forEach((id) => {
    const c = rgb(table[id]), tint = c.map((v) => Math.round(v * 0.1 + 255 * 0.9));
    assert.ok(ratio(c, [255, 255, 255]) >= 4.5, id + ' sur blanc : ' + ratio(c, [255, 255, 255]).toFixed(2));
    assert.ok(ratio(c, tint) >= 4.5, id + ' sur fond teinté : ' + ratio(c, tint).toFixed(2));
  });
});

test('chaque couleur reste fidèle à l’icône du menu (même teinte, en plus foncé pour la lisibilité)', () => {
  // Exception voulue : la Boutique garde sa propre palette (bleu profond, ambre) ; seule son icône de menu est rouge.
  entries.filter((e) => table[e.id] && e.dark && e.id !== 'shop').forEach((e) => {
    const a = hsl(rgb(e.dark)), b = hsl(rgb(table[e.id]));
    if (a.s < 0.15 || b.s < 0.15) return;   // neutres (noir du code QR)
    const dh = Math.min(Math.abs(a.h - b.h), 360 - Math.abs(a.h - b.h));
    assert.ok(dh <= 30, e.id + ' : teinte de l’icône ' + Math.round(a.h) + '° contre ' + Math.round(b.h) + '°');
    assert.ok(b.l <= a.l + 0.02, e.id + ' : la couleur d’écran n’est pas plus claire que l’icône');
  });
});

test('deux services voisins du menu ne se confondent pas : pas de couleur répétée à l’identique, sauf Portefeuille et Achat de domaine (même famille d’argent), Enregistrés et Hashtags, API et Convertisseur', () => {
  const seen = {};
  Object.keys(table).forEach((id) => { (seen[table[id]] = seen[table[id]] || []).push(id); });
  Object.keys(seen).filter((k) => seen[k].length > 1).forEach((k) => {
    const same = seen[k].slice().sort().join(',');
    assert.ok(['domains,wallet', 'saved,t_hash', 'api,t_fx'].includes(same), 'couleur partagée : ' + same + ' ' + k);
  });
});

test('aucun dégradé, aucun emoji, aucune couleur orange d’action dans le bloc ; le thème sombre reste lisible (fonds teintés définis)', () => {
  assert.ok(!/gradient\(/.test(block), 'pas de dégradé');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(block), 'pas d’emoji');
  assert.ok(!/f39c1f/i.test(block), 'l’orange d’action reste réservé');
  assert.match(block, /html\[data-theme="dark"\]/, 'variante sombre');
  assert.match(block, /--svc-soft/); assert.match(block, /--svc-line/);
});

test('le menu pose la couleur sur chaque écran d’outil et sur chaque pastille d’icône', () => {
  assert.match(menu, /<span class="mp-ico" data-svc="' \+ esc\(entry\.id\)/);
  assert.match(menu, /setAttribute\('data-svc', 't_' \+ id\)|dataset\.svc = 't_' \+ id|data-svc.*'t_' \+ id/);
});

test('toutes les rubriques et réglages du menu restent neutres (pas de couleur de service)', () => {
  entries.filter((e) => ['setting', 'meta'].includes(e.grp)).forEach((e) => assert.ok(!table[e.id], e.id));
});
