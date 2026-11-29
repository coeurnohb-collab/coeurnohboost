/* =====================================================================
   academy-voice.js — Académie : moteur de voix partagé + fenêtre « Ma voix ».  Expose window.CNVoice.
   Chargé à la demande par academy-visual.js (leçons) et academy-learn.js (assistant des cours).

   Ce que ça fait :
   - choisit AUTOMATIQUEMENT la meilleure voix de l'appareil (voix « naturelles » / réseau d'abord, voix robotiques en dernier) ;
   - laisse l'élève CHOISIR sa voix par langue (femme / homme quand le nom le permet), l'écouter avant de la garder, et régler la vitesse ;
   - prépare le texte pour une lecture plus fluide : symboles dits en toutes lettres (% & € °C…), liens et emojis retirés, phrases courtes ;
   - mémorise le choix sur l'appareil (localStorage). Rien n'est envoyé à un serveur, aucun quota.
   Tout texte affiché passe par esc() ou textContent. Aucun emoji, aucun dégradé (couleurs = variables --cnh-* de academy-ui.css).
   Textes en 8 langues (fr, en, es, it, pt, de, sw, ln).
   ===================================================================== */
(function () {
  'use strict';
  if (window.CNVoice) return;

  var KEY = 'cnvoice_v2';
  var DICT = {
    fr: { title: 'Ma voix', sub: 'Choisis la voix qui te guide dans les leçons et les réponses. Les voix « Naturelle » sont les plus agréables à écouter.', auto: 'Automatique', autoS: 'La meilleure voix de cet appareil', listen: 'Écouter', stopB: 'Arrêter', speed: 'Vitesse de lecture', slow: 'Lent', fast: 'Rapide', qhd: 'Naturelle', qstd: 'Standard', qbasic: 'Basique', fem: 'Femme', mal: 'Homme', none: 'Aucune voix pour cette langue sur cet appareil.', helpT: 'Envie d’une voix encore plus naturelle ?', helpS: 'Sur Android : Paramètres, Système, Langues, Synthèse vocale, moteur Google, puis « Installer les données vocales » (choisis une voix réseau). Sur iPhone : Réglages, Accessibilité, Contenu énoncé, Voix.', done: 'Terminé', voiceN: 'Voix {n}', close: 'Fermer', loading: 'Recherche des voix…', noTts: 'La lecture vocale n’est pas disponible sur ce navigateur.', testing: 'Écoute en cours' },
    en: { title: 'My voice', sub: 'Pick the voice that guides you in lessons and answers. “Natural” voices are the nicest to listen to.', auto: 'Automatic', autoS: 'The best voice on this device', listen: 'Listen', stopB: 'Stop', speed: 'Reading speed', slow: 'Slow', fast: 'Fast', qhd: 'Natural', qstd: 'Standard', qbasic: 'Basic', fem: 'Female', mal: 'Male', none: 'No voice for this language on this device.', helpT: 'Want an even more natural voice?', helpS: 'On Android: Settings, System, Languages, Text-to-speech, Google engine, then “Install voice data” (pick a network voice). On iPhone: Settings, Accessibility, Spoken Content, Voices.', done: 'Done', voiceN: 'Voice {n}', close: 'Close', loading: 'Looking for voices…', noTts: 'Voice playback is not available in this browser.', testing: 'Playing' },
    es: { title: 'Mi voz', sub: 'Elige la voz que te guía en las lecciones y las respuestas. Las voces «Natural» son las más agradables.', auto: 'Automática', autoS: 'La mejor voz de este dispositivo', listen: 'Escuchar', stopB: 'Detener', speed: 'Velocidad de lectura', slow: 'Lento', fast: 'Rápido', qhd: 'Natural', qstd: 'Estándar', qbasic: 'Básica', fem: 'Mujer', mal: 'Hombre', none: 'No hay voz para este idioma en este dispositivo.', helpT: '¿Quieres una voz aún más natural?', helpS: 'En Android: Ajustes, Sistema, Idiomas, Síntesis de voz, motor de Google, luego «Instalar datos de voz» (elige una voz de red). En iPhone: Ajustes, Accesibilidad, Contenido hablado, Voces.', done: 'Listo', voiceN: 'Voz {n}', close: 'Cerrar', loading: 'Buscando voces…', noTts: 'La lectura en voz alta no está disponible en este navegador.', testing: 'Reproduciendo' },
    it: { title: 'La mia voce', sub: 'Scegli la voce che ti guida nelle lezioni e nelle risposte. Le voci «Naturale» sono le più piacevoli.', auto: 'Automatica', autoS: 'La migliore voce di questo dispositivo', listen: 'Ascolta', stopB: 'Ferma', speed: 'Velocità di lettura', slow: 'Lento', fast: 'Veloce', qhd: 'Naturale', qstd: 'Standard', qbasic: 'Di base', fem: 'Donna', mal: 'Uomo', none: 'Nessuna voce per questa lingua su questo dispositivo.', helpT: 'Vuoi una voce ancora più naturale?', helpS: 'Su Android: Impostazioni, Sistema, Lingue, Sintesi vocale, motore Google, poi «Installa dati vocali» (scegli una voce di rete). Su iPhone: Impostazioni, Accessibilità, Contenuto vocale, Voci.', done: 'Fatto', voiceN: 'Voce {n}', close: 'Chiudi', loading: 'Ricerca delle voci…', noTts: 'La lettura vocale non è disponibile in questo browser.', testing: 'In ascolto' },
    pt: { title: 'A minha voz', sub: 'Escolhe a voz que te guia nas lições e nas respostas. As vozes «Natural» são as mais agradáveis.', auto: 'Automática', autoS: 'A melhor voz deste dispositivo', listen: 'Ouvir', stopB: 'Parar', speed: 'Velocidade de leitura', slow: 'Lento', fast: 'Rápido', qhd: 'Natural', qstd: 'Padrão', qbasic: 'Básica', fem: 'Mulher', mal: 'Homem', none: 'Não há voz para este idioma neste dispositivo.', helpT: 'Queres uma voz ainda mais natural?', helpS: 'No Android: Definições, Sistema, Idiomas, Síntese de voz, motor Google, depois «Instalar dados de voz» (escolhe uma voz de rede). No iPhone: Definições, Acessibilidade, Conteúdo falado, Vozes.', done: 'Concluído', voiceN: 'Voz {n}', close: 'Fechar', loading: 'A procurar vozes…', noTts: 'A leitura em voz alta não está disponível neste navegador.', testing: 'A reproduzir' },
    de: { title: 'Meine Stimme', sub: 'Wähle die Stimme, die dich durch Lektionen und Antworten führt. „Natürliche“ Stimmen klingen am angenehmsten.', auto: 'Automatisch', autoS: 'Die beste Stimme dieses Geräts', listen: 'Anhören', stopB: 'Stopp', speed: 'Lesetempo', slow: 'Langsam', fast: 'Schnell', qhd: 'Natürlich', qstd: 'Standard', qbasic: 'Einfach', fem: 'Frau', mal: 'Mann', none: 'Keine Stimme für diese Sprache auf diesem Gerät.', helpT: 'Eine noch natürlichere Stimme?', helpS: 'Android: Einstellungen, System, Sprachen, Sprachausgabe, Google-Engine, dann „Sprachdaten installieren“ (Netzwerkstimme wählen). iPhone: Einstellungen, Bedienungshilfen, Gesprochene Inhalte, Stimmen.', done: 'Fertig', voiceN: 'Stimme {n}', close: 'Schließen', loading: 'Stimmen werden gesucht…', noTts: 'Das Vorlesen ist in diesem Browser nicht verfügbar.', testing: 'Wiedergabe' },
    sw: { title: 'Sauti yangu', sub: 'Chagua sauti inayokuongoza katika masomo na majibu. Sauti za « Asili » ndizo nzuri zaidi kusikiliza.', auto: 'Otomatiki', autoS: 'Sauti bora ya kifaa hiki', listen: 'Sikiliza', stopB: 'Simamisha', speed: 'Kasi ya kusoma', slow: 'Polepole', fast: 'Haraka', qhd: 'Asili', qstd: 'Kawaida', qbasic: 'Ya msingi', fem: 'Mwanamke', mal: 'Mwanaume', none: 'Hakuna sauti ya lugha hii kwenye kifaa hiki.', helpT: 'Unataka sauti ya asili zaidi?', helpS: 'Kwenye Android: Mipangilio, Mfumo, Lugha, Matamshi ya maandishi, injini ya Google, kisha « Sakinisha data ya sauti ». Kwenye iPhone: Mipangilio, Ufikivu, Maudhui yanayosemwa, Sauti.', done: 'Imekwisha', voiceN: 'Sauti {n}', close: 'Funga', loading: 'Inatafuta sauti…', noTts: 'Usomaji kwa sauti haupatikani kwenye kivinjari hiki.', testing: 'Inacheza' },
    ln: { title: 'Mongongo na ngai', sub: 'Pona mongongo oyo ekoyeisa yo na masolo mpe biyano. Mingongo « Ya solo » eleki kitoko.', auto: 'Automatique', autoS: 'Mongongo malamu koleka ya appareil oyo', listen: 'Yoka', stopB: 'Telemisa', speed: 'Mbangu ya kotánga', slow: 'Malembe', fast: 'Noki', qhd: 'Ya solo', qstd: 'Ya pɛtɛɛ', qbasic: 'Ya liboso', fem: 'Mwasi', mal: 'Mobali', none: 'Mongongo ezali te mpo na monɔkɔ oyo na appareil oyo.', helpT: 'Mongongo ya solo koleka?', helpS: 'Na Android : Paramètres, Système, Langues, Synthèse vocale, moteur Google, na sima « Installer les données vocales ». Na iPhone : Réglages, Accessibilité, Contenu énoncé, Voix.', done: 'Esili', voiceN: 'Mongongo {n}', close: 'Kanga', loading: 'Kolukaluka mingongo…', noTts: 'Kotánga na mingongo ezali te na navigateur oyo.', testing: 'Ezali kobeta' }
  };
  var SAMPLE = {
    fr: 'Bonjour ! Je suis ta voix pour apprendre. Écoute bien, puis répète avec moi.',
    en: 'Hello! I am your voice for learning. Listen carefully, then repeat after me.',
    es: '¡Hola! Soy tu voz para aprender. Escucha con atención y repite conmigo.',
    it: 'Ciao! Sono la tua voce per imparare. Ascolta bene, poi ripeti con me.',
    pt: 'Olá! Sou a tua voz para aprender. Ouve com atenção e repete comigo.',
    de: 'Hallo! Ich bin deine Stimme zum Lernen. Hör gut zu und sprich mir nach.',
    sw: 'Habari! Mimi ni sauti yako ya kujifunza. Sikiliza vizuri, kisha rudia pamoja nami.'
  };
  var UI_TAGS = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', it: 'it-IT', pt: 'pt-PT', de: 'de-DE', sw: 'sw-KE', ln: 'fr-CD' };

  function lang() { try { if (typeof currentLang !== 'undefined' && currentLang && DICT[currentLang]) return currentLang; } catch (e) { /* ignore */ } return 'fr'; }
  function T(k, v) {
    var s = (DICT[lang()] && DICT[lang()][k]) || DICT.en[k] || DICT.fr[k] || '';
    if (v) for (var n in v) s = s.split('{' + n + '}').join(v[n]);
    return s;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); }

  /* ---------------------------- Réglages mémorisés ---------------------------- */
  var ST = (function () {
    var j = null;
    try { j = JSON.parse(lsGet(KEY) || '{}'); } catch (e) { j = null; }
    if (!j || typeof j !== 'object') j = {};
    if (!j.by || typeof j.by !== 'object') j.by = {};
    var r = Number(j.rate);
    j.rate = r >= 0.6 && r <= 1.4 ? r : 0.95;
    return j;
  })();
  function save() { lsSet(KEY, JSON.stringify(ST)); }
  function rate() { return ST.rate; }
  function setRate(r) { r = Math.round(Math.min(1.4, Math.max(0.6, Number(r) || 0.95)) * 100) / 100; ST.rate = r; save(); try { document.dispatchEvent(new CustomEvent('cnvoice:change')); } catch (e) { /* ignore */ } return r; }

  /* ---------------------------- Voix de l'appareil ---------------------------- */
  function ok() { try { return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); } catch (e) { return false; } }
  function all() { try { return window.speechSynthesis.getVoices() || []; } catch (e) { return []; } }
  function baseOf(tag) { return String(tag || '').toLowerCase().replace('_', '-').split('-')[0]; }
  function fullOf(tag) { return String(tag || '').toLowerCase().replace('_', '-'); }

  // Qualité : « hd » = voix naturelle / réseau, « std » = voix de l'appareil, « basic » = voix de synthèse ancienne.
  function tier(v) {
    var s = String(v.name || '') + ' ' + String(v.voiceURI || '');
    if (/espeak|compact|festival|flite|mbrola|robot/i.test(s)) return 'basic';
    if (/natural|neural|online|studio|wavenet|premium|enhanced|siri|multilingual/i.test(s)) return 'hd';
    if (v.localService === false || /network/i.test(s)) return 'hd';
    return 'std';
  }
  var FEM = 'denise eloise vivienne brigitte julie hortense amelie audrey marie celine jenny aria emma ava samantha karen moira tessa serena zira hazel susan elvira helena laura paulina monica marisol paloma elsa isabella alice federica francesca paola luciana joana francisca raquel fernanda vitoria yara katja hedda amala marlene vicki petra conny zuri rehema sara claudia sabina michelle libby sonia natasha clara amy joanna kendra kimberly salli ivy nicole olivia emily tracy allison lea louise chloe manon sylvie nathalie'.split(' ');
  var MAL = 'henri remy paul thomas guy davis mark james david george ryan alvaro jorge pablo diego antonio enrique carlos juan cosimo luca giorgio daniel duarte felipe donato fabio conrad killian stefan hans rafiki mathieu matthieu lucas tom fred oliver arthur aaron brian eric jacques bruno martin nicolas liam noah antoine claude-m'.split(' ');
  function genderOf(name) {
    var n = norm(name), first = n.replace(/^(microsoft|google|apple)\s+/, '').split(/[\s(-]+/)[0];
    if (/\b(female|femme|woman|frau|mujer|donna|mulher|mwanamke)\b/.test(n)) return 'f';
    if (/\b(male|homme|man|mann|hombre|uomo|homem|mwanaume)\b/.test(n)) return 'm';
    if (FEM.indexOf(first) >= 0) return 'f';
    if (MAL.indexOf(first) >= 0) return 'm';
    return '';
  }
  // Nom affichable : retire les mots techniques (marque, « Online (Natural) », langue après le tiret).
  function cleanName(v) {
    var n = String(v.name || '').replace(/^Microsoft\s+/i, '').replace(/\s+-\s+.*$/, '').replace(/\s*\((Natural|Neural|Premium|Enhanced|Compact)\)\s*/ig, ' ').replace(/\bOnline\b/ig, '').replace(/\s+/g, ' ').trim();
    if (!n || /^[a-z]{2,3}([-_][a-z0-9]{2,4})+$/i.test(n) || /-x-/.test(n)) return '';
    return n.slice(0, 40);
  }
  function score(v, tag) {
    var t = tier(v), s = t === 'hd' ? 40 : t === 'std' ? 20 : 0;
    if (/natural|neural/i.test(v.name || '')) s += 5;
    if (fullOf(v.lang) === fullOf(tag)) s += 6;
    if (v.default) s += 1;
    return s;
  }
  // Voix classées (meilleure d'abord) pour la langue de `tag`.
  function list(tag) {
    var b = baseOf(tag), seen = {}, out = [];
    all().forEach(function (v) {
      if (baseOf(v.lang) !== b) return;
      var id = v.voiceURI || (v.name + '|' + v.lang);
      if (seen[id]) return; seen[id] = 1;
      out.push({ v: v, id: id, tier: tier(v), score: score(v, tag), gender: genderOf(v.name), name: cleanName(v) });
    });
    out.sort(function (a, c) { return c.score - a.score || String(a.v.name).localeCompare(String(c.v.name)); });
    var used = {};
    out.forEach(function (x, i) {
      var label = x.name || T('voiceN', { n: i + 1 });
      if (used[label]) { used[label]++; label += ' ' + used[label]; } else used[label] = 1;
      x.label = label;
    });
    return out;
  }
  // Voix à utiliser : celle choisie par l'élève pour cette langue, sinon la meilleure.
  function pick(tag) {
    var L = list(tag), any = all().length > 0;
    if (!L.length) return { voice: null, any: any };
    var pref = ST.by[baseOf(tag)];
    if (pref) for (var i = 0; i < L.length; i++) if (L[i].id === pref) return { voice: L[i].v, any: true, chosen: true };
    return { voice: L[0].v, any: true };
  }
  function choose(tag, id) {
    var b = baseOf(tag);
    if (id) ST.by[b] = id; else delete ST.by[b];
    save();
    try { document.dispatchEvent(new CustomEvent('cnvoice:change', { detail: { base: b } })); } catch (e) { /* ignore */ }
  }
  function chosenId(tag) { return ST.by[baseOf(tag)] || ''; }

  /* ---------------------------- Texte prêt à être lu ---------------------------- */
  function rx(pairs, flags) {
    return new RegExp('[' + pairs.map(function (p) { return String.fromCharCode(p[0]) + (p[1] ? '-' + String.fromCharCode(p[1]) : ''); }).join('') + ']', flags);
  }
  var RX_EMOJI = new RegExp('[' + String.fromCharCode(0xD83C) + '-' + String.fromCharCode(0xD83E) + '][' + String.fromCharCode(0xDC00) + '-' + String.fromCharCode(0xDFFF) + ']', 'g');
  var RX_SYMB = rx([[0x2600, 0x27BF], [0x2B00, 0x2BFF], [0xFE0F], [0x200B, 0x200F], [0x202A, 0x202E], [0x2060]], 'g');
  var SYM = {
    fr: [['°C', ' degrés Celsius'], ['%', ' pour cent'], ['&', ' et '], ['€', ' euros'], ['$', ' dollars'], ['°', ' degrés'], ['≥', ' supérieur ou égal à '], ['≤', ' inférieur ou égal à '], ['≈', ' environ '], ['×', ' fois '], ['÷', ' divisé par '], ['→', ', '], ['+', ' plus '], ['=', ' égale ']],
    en: [['°C', ' degrees Celsius'], ['%', ' percent'], ['&', ' and '], ['€', ' euros'], ['$', ' dollars'], ['°', ' degrees'], ['≥', ' greater than or equal to '], ['≤', ' less than or equal to '], ['≈', ' about '], ['×', ' times '], ['÷', ' divided by '], ['→', ', '], ['+', ' plus '], ['=', ' equals ']],
    es: [['°C', ' grados Celsius'], ['%', ' por ciento'], ['&', ' y '], ['€', ' euros'], ['$', ' dólares'], ['°', ' grados'], ['≈', ' aproximadamente '], ['×', ' por '], ['÷', ' dividido entre '], ['→', ', '], ['+', ' más '], ['=', ' igual a ']],
    it: [['°C', ' gradi Celsius'], ['%', ' per cento'], ['&', ' e '], ['€', ' euro'], ['$', ' dollari'], ['°', ' gradi'], ['≈', ' circa '], ['×', ' per '], ['÷', ' diviso '], ['→', ', '], ['+', ' più '], ['=', ' uguale a ']],
    pt: [['°C', ' graus Celsius'], ['%', ' por cento'], ['&', ' e '], ['€', ' euros'], ['$', ' dólares'], ['°', ' graus'], ['≈', ' cerca de '], ['×', ' vezes '], ['÷', ' dividido por '], ['→', ', '], ['+', ' mais '], ['=', ' igual a ']],
    de: [['°C', ' Grad Celsius'], ['%', ' Prozent'], ['&', ' und '], ['€', ' Euro'], ['$', ' Dollar'], ['°', ' Grad'], ['≈', ' ungefähr '], ['×', ' mal '], ['÷', ' geteilt durch '], ['→', ', '], ['+', ' plus '], ['=', ' gleich ']]
  };
  var ABBR = {
    fr: [[/\betc\.?/gi, 'et cetera'], [/\bn°\s?/gi, 'numéro '], [/\bp\.\s?ex\./gi, 'par exemple'], [/\b1er\b/g, 'premier'], [/\b1ère\b/g, 'première'], [/\bex\.\s/g, 'exemple : ']],
    en: [[/\betc\.?/gi, 'et cetera'], [/\be\.g\./gi, 'for example'], [/\bi\.e\./gi, 'that is'], [/\bvs\.?\s/gi, 'versus ']]
  };
  // Texte -> texte à lire (sans Markdown, liens, emojis ; symboles dits en toutes lettres).
  function speakable(text, tag) {
    var b = baseOf(tag) || lang(), s = String(text == null ? '' : text);
    s = s.replace(/```[\s\S]*?```/g, ' ').replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+/gi, ' ').replace(/\bwww\.\S+/gi, ' ');
    s = s.replace(RX_EMOJI, ' ').replace(RX_SYMB, ' ');
    s = s.replace(/^\s{0,3}#{1,6}\s+/gm, '').replace(/^\s*[-*•]\s+/gm, '').replace(/^\s*\d+[.)]\s+/gm, '').replace(/[*_`~>|]/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
    // Une ligne = une pause : on ferme chaque ligne par un point (titres, éléments de liste) avant de tout recoller.
    s = s.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) { return /[.!?…:;,]$/.test(l) ? l : l + '.'; }).join(' ');
    (ABBR[b] || []).forEach(function (p) { s = s.replace(p[0], p[1]); });
    (SYM[b] || []).forEach(function (p) { s = s.split(p[0]).join(p[1]); });
    s = s.replace(/=>|-->|->/g, ', ').replace(/\s[—–]\s/g, ', ').replace(/[—–]/g, ', ').replace(/…/g, '.').replace(/\.{2,}/g, '.').replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
    if (s.length > 25 && !/[.!?…]$/.test(s)) s += '.';
    return s;
  }
  // Découpe en groupes de phrases courts : pauses naturelles et aucune coupure au milieu d'une phrase.
  function chunks(text, max) {
    max = max || 190;
    var out = [], cur = '';
    String(text || '').replace(/([.!?…])\s+/g, '$1' + String.fromCharCode(1)).split(String.fromCharCode(1)).forEach(function (p) {
      p = p.trim(); if (!p) return;
      if (cur && (cur + ' ' + p).length > max) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p;
    });
    if (cur) out.push(cur);
    return out.reduce(function (acc, x) {
      while (x.length > max + 60) { var k = x.lastIndexOf(' ', max); if (k < 40) k = max; acc.push(x.slice(0, k)); x = x.slice(k).trim(); }
      if (x) acc.push(x);
      return acc;
    }, []);
  }

  /* ---------------------------- Lecture ---------------------------- */
  var TOK = 0;
  function claim(src) { try { document.dispatchEvent(new CustomEvent('cnvoice:claim', { detail: { src: src || 'voice' } })); } catch (e) { /* ignore */ } }
  document.addEventListener('cnvoice:claim', function (e) { if (!e.detail || e.detail.src !== 'voice') TOK++; });
  function utter(text, tag, o) {
    var u = new SpeechSynthesisUtterance(speakable(text, tag));
    var v = o && o.voice ? o.voice : pick(tag).voice;
    if (v) { u.voice = v; u.lang = v.lang || tag || 'fr-FR'; } else u.lang = tag || UI_TAGS[lang()] || 'fr-FR';
    u.rate = o && o.rate ? o.rate : ST.rate;
    u.pitch = 1;
    return u;
  }
  function stop() { TOK++; try { if (ok()) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
  // Lit un texte de bout en bout (phrase par phrase). hooks : { onstart, onend }. Renvoie { stop }.
  function speak(text, tag, hooks) {
    hooks = hooks || {};
    if (!ok()) { if (hooks.onend) hooks.onend(true); return { stop: function () { } }; }
    claim('voice'); stop();
    var token = ++TOK, parts = chunks(speakable(text, tag)), i = 0, ended = false;
    function fin(err) { if (ended) return; ended = true; if (hooks.onend) hooks.onend(!!err); }
    if (!parts.length) { fin(); return { stop: stop }; }
    if (hooks.onstart) hooks.onstart();
    (function next() {
      if (token !== TOK) { fin(); return; }
      if (i >= parts.length) { fin(); return; }
      var u = utter(parts[i++], tag, hooks.voice ? { voice: hooks.voice } : null);
      u.onend = next;
      u.onerror = function () { fin(true); };
      try { window.speechSynthesis.speak(u); } catch (e) { fin(true); }
    })();
    return { stop: function () { stop(); fin(); } };
  }

  /* ---------------------------- Fenêtre « Ma voix » ---------------------------- */
  var OPEN = null;
  function langName(base) {
    try { if (window.Intl && Intl.DisplayNames) { var n = new Intl.DisplayNames([lang() === 'ln' ? 'fr' : lang()], { type: 'language' }).of(base); if (n) return n.charAt(0).toUpperCase() + n.slice(1); } } catch (e) { /* ignore */ }
    return base.toUpperCase();
  }
  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var ICON_STOP = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7 7h10v10H7z"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  var ICON_DOT = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  function rowHtml(id, label, sub, on, tagged) {
    return '<div class="cnvo-row' + (on ? ' on' : '') + '">' +
      '<button type="button" class="cnvo-pick" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-id="' + esc(id) + '"><span class="cnvo-dot">' + ICON_DOT + '</span><span class="cnvo-tx"><b>' + esc(label) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>' +
      '<button type="button" class="cnvo-play" data-play="' + esc(id) + '" aria-label="' + esc(T('listen') + ' : ' + label) + '">' + ICON_PLAY + '</button></div>';
  }
  function groupHtml(tag) {
    var b = baseOf(tag), L = list(tag), cur = chosenId(tag), have = cur && L.some(function (x) { return x.id === cur; });
    var h = '<section class="cnvo-grp" data-tag="' + esc(tag) + '"><h4 class="cnvo-gh">' + esc(langName(b)) + '</h4>';
    if (!L.length) return h + '<p class="cnvo-none">' + esc(all().length ? T('none') : T('loading')) + '</p></section>';
    h += '<div class="cnvo-list" role="radiogroup" aria-label="' + esc(langName(b)) + '">';
    h += rowHtml('', T('auto'), esc(T('autoS')), !have);
    L.forEach(function (x) {
      var chips = '<span class="cnvo-chip ' + x.tier + '">' + esc(T('q' + x.tier)) + '</span>' + (x.gender ? '<span class="cnvo-chip">' + esc(T(x.gender === 'f' ? 'fem' : 'mal')) + '</span>' : '');
      h += rowHtml(x.id, x.label, chips, have && x.id === cur);
    });
    return h + '</div></section>';
  }
  function open(opts) {
    opts = opts || {};
    if (!ok()) { try { if (typeof showToast === 'function') showToast(T('noTts'), 'info'); } catch (e) { /* ignore */ } return null; }
    if (OPEN) OPEN.close();
    var tags = [], seen = {};
    (opts.tags && opts.tags.length ? opts.tags : [UI_TAGS[lang()]]).forEach(function (t) { var b = baseOf(t); if (t && !seen[b]) { seen[b] = 1; tags.push(t); } });
    var prevFocus = document.activeElement;
    var ov = document.createElement('div');
    ov.className = 'cnh-root cnh-ov cnvo-ov';
    ov.innerHTML = '<div class="cnh-sheet cnvo" role="dialog" aria-modal="true" aria-labelledby="cnvo-t"><div class="cnh-sheet-h"><b class="cnh-h cnh-h3" id="cnvo-t">' + esc(T('title')) + '</b><button type="button" class="cnh-btn ghost sm" data-cnvo="close" aria-label="' + esc(T('close')) + '">' + ICON_X + '</button></div>' +
      '<div class="cnh-sheet-b"><p class="cnh-sub cnvo-sub">' + esc(T('sub')) + '</p><div class="cnvo-groups"></div>' +
      '<div class="cnvo-speed"><label for="cnvo-rate"><b>' + esc(T('speed')) + '</b><output id="cnvo-rv"></output></label><div class="cnvo-rng"><span>' + esc(T('slow')) + '</span><input type="range" id="cnvo-rate" min="0.6" max="1.4" step="0.05"><span>' + esc(T('fast')) + '</span></div></div>' +
      '<div class="cnh-notice cnvo-help"><span><b>' + esc(T('helpT')) + '</b><br>' + esc(T('helpS')) + '</span></div></div>' +
      '<div class="cnh-sheet-f"><button type="button" class="cnh-btn primary block" data-cnvo="close">' + esc(T('done')) + '</button></div></div>';
    document.body.appendChild(ov);
    var groups = ov.querySelector('.cnvo-groups'), rng = ov.querySelector('#cnvo-rate'), rv = ov.querySelector('#cnvo-rv'), playing = null, timer = 0, tries = 0;

    function paintRate() { rv.textContent = String(ST.rate.toFixed(2)).replace('.', lang() === 'en' ? '.' : ',') + '×'; }
    function render() { groups.innerHTML = tags.map(groupHtml).join(''); }
    function markPlaying(id, tag) {
      [].forEach.call(ov.querySelectorAll('.cnvo-play'), function (b) {
        var on = playing && b.getAttribute('data-play') === playing.id && b.closest('.cnvo-grp').getAttribute('data-tag') === playing.tag;
        b.classList.toggle('on', !!on); b.innerHTML = on ? ICON_STOP : ICON_PLAY;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function stopPlay() { playing = null; stop(); markPlaying(); }
    function preview(tag, id) {
      if (playing && playing.id === id && playing.tag === tag) { stopPlay(); return; }
      var L = list(tag), v = null;
      for (var i = 0; i < L.length; i++) if (L[i].id === id) v = L[i].v;
      stopPlay();
      playing = { id: id, tag: tag }; markPlaying();
      speak(SAMPLE[baseOf(tag)] || SAMPLE.en, tag, { voice: v || pick(tag).voice, onend: function () { if (playing && playing.id === id && playing.tag === tag) { playing = null; markPlaying(); } } });
    }
    function close() {
      stopPlay(); clearTimeout(timer);
      document.removeEventListener('keydown', onKey); document.removeEventListener('cnvoice:claim', onClaim);
      if (window.speechSynthesis && window.speechSynthesis.removeEventListener) { try { window.speechSynthesis.removeEventListener('voiceschanged', onVoices); } catch (e) { /* ignore */ } }
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      OPEN = null;
      try { if (prevFocus && prevFocus.focus) prevFocus.focus(); } catch (e) { /* ignore */ }
      if (opts.onClose) { try { opts.onClose(); } catch (e) { /* ignore */ } }
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    function onClaim(e) { if (e.detail && e.detail.src !== 'voice' && playing) { playing = null; markPlaying(); } }
    function onVoices() { render(); markPlaying(); }
    document.addEventListener('keydown', onKey); document.addEventListener('cnvoice:claim', onClaim);
    try { window.speechSynthesis.addEventListener('voiceschanged', onVoices); } catch (e) { /* ignore */ }
    // Android charge ses voix un peu après l'ouverture : on réessaie quelques secondes.
    (function poll() { if (!OPEN || all().length || tries++ > 8) return; timer = setTimeout(function () { try { window.speechSynthesis.getVoices(); } catch (e) { /* ignore */ } render(); poll(); }, 450); })();

    ov.addEventListener('click', function (e) {
      if (e.target === ov) { close(); return; }
      var c = e.target.closest('[data-cnvo="close"]'); if (c) { close(); return; }
      var grp = e.target.closest('.cnvo-grp'); if (!grp) return;
      var tag = grp.getAttribute('data-tag');
      var p = e.target.closest('.cnvo-pick');
      if (p) {
        choose(tag, p.getAttribute('data-id'));
        render(); markPlaying();
        preview(tag, p.getAttribute('data-id'));
        if (opts.onChange) { try { opts.onChange(); } catch (x) { /* ignore */ } }
        return;
      }
      var b = e.target.closest('.cnvo-play'); if (b) preview(tag, b.getAttribute('data-play'));
    });
    rng.value = String(ST.rate); paintRate();
    rng.addEventListener('input', function () { setRate(rng.value); paintRate(); });
    rng.addEventListener('change', function () { if (opts.onChange) { try { opts.onChange(); } catch (x) { /* ignore */ } } var t = tags[0]; if (t) { stopPlay(); preview(t, chosenId(t)); } });
    render();
    OPEN = { close: close };
    try { ov.querySelector('[data-cnvo="close"]').focus(); } catch (e) { /* ignore */ }
    return OPEN;
  }

  if (ok()) { try { window.speechSynthesis.getVoices(); } catch (e) { /* ignore */ } }

  window.CNVoice = {
    T: T, ok: ok, pick: pick, list: list, choose: choose, rate: rate, setRate: setRate, speakable: speakable, chunks: chunks, utter: utter,
    speak: speak, stop: stop, claim: claim, open: open, baseOf: baseOf, tier: tier, genderOf: genderOf, cleanName: cleanName, UI_TAGS: UI_TAGS
  };
})();
