#!/usr/bin/env node
// Écrit (ou vérifie avec --check) le bloc SITE_CATALOG de script.js à partir de api/_lib/site-catalog.js.
// Le serveur est la source de vérité : après avoir modifié le catalogue, lancer « node tools/sync-site-catalog.js ».
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const { ACTIVITIES, toClient } = require(path.join(root, 'api/_lib/site-catalog.js'));
const data = toClient();
const BEGIN = '// @site-catalog:begin\n';
const END = '// @site-catalog:end';

function build() {
  const lines = [];
  ACTIVITIES.forEach((a) => {
    Object.keys(data).filter((id) => data[id][2] === a[0]).forEach((id) => { lines.push('  ' + JSON.stringify(id) + ': ' + JSON.stringify(data[id])); });
  });
  return 'const SITE_CATALOG = {\n' + lines.join(',\n') + '\n};\n';
}
const file = path.join(root, 'script.js');
const src = fs.readFileSync(file, 'utf8');
const i = src.indexOf(BEGIN), j = src.indexOf(END);
if (i < 0 || j < i) { console.error('Repères @site-catalog introuvables dans script.js'); process.exit(1); }
const next = src.slice(0, i + BEGIN.length) + build() + src.slice(j);
if (process.argv.includes('--check')) {
  if (next !== src) { console.error('script.js : le bloc SITE_CATALOG n\'est pas à jour (lancer node tools/sync-site-catalog.js)'); process.exit(1); }
  console.log('SITE_CATALOG à jour (' + Object.keys(data).length + ' modèles)');
} else {
  fs.writeFileSync(file, next);
  console.log('SITE_CATALOG écrit : ' + Object.keys(data).length + ' modèles');
}
