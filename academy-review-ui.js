/* academy-review-ui.js — Révisions espacées après la formation (Académie).
   Chargé à la demande par academy-hub.js. Le serveur (api/_lib/academy-review.js) choisit les cartes à revoir (flashcards + questions
   des leçons TERMINÉES), note chaque réponse et décide quand la carte revient (demain, 3 jours, 1 semaine, 2 semaines, 1 mois).
   Ici : séance de cartes une par une (voir la réponse, « Je savais » / « À revoir »), bilan, prochain rendez-vous. */
(function () {
  'use strict';
  if (window.CNAcadReview) return;

  var LG = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  // Chaque clé : [fr, en, es, it, pt, de, sw, ln]
  var D = {
    rvT: ['Révisions', 'Reviews', 'Repasos', 'Ripassi', 'Revisões', 'Wiederholung', 'Marudio', 'Kozongela'],
    rvIntro: ['Garde ce que tu as appris : chaque carte revient au bon moment (demain, 3 jours, 1 semaine, 1 mois). 5 minutes par jour suffisent.',
      'Keep what you learned: each card comes back at the right time (tomorrow, 3 days, 1 week, 1 month). 5 minutes a day is enough.',
      'Conserva lo aprendido: cada tarjeta vuelve en el momento justo (mañana, 3 días, 1 semana, 1 mes). Bastan 5 minutos al día.',
      "Conserva ciò che hai imparato: ogni carta torna al momento giusto (domani, 3 giorni, 1 settimana, 1 mese). Bastano 5 minuti al giorno.",
      'Guarde o que aprendeu: cada cartão volta na hora certa (amanhã, 3 dias, 1 semana, 1 mês). 5 minutos por dia bastam.',
      'Behalte, was du gelernt hast: jede Karte kommt zur richtigen Zeit wieder (morgen, 3 Tage, 1 Woche, 1 Monat). 5 Minuten am Tag reichen.',
      'Hifadhi ulichojifunza: kila kadi inarudi wakati sahihi (kesho, siku 3, wiki 1, mwezi 1). Dakika 5 kwa siku zinatosha.',
      'Bomba oyo ozwi : karte nyonso ezongaka na ntango ekoki (lobi, mikolo 3, evenga 1, sanza 1). Miniti 5 na mokolo ekoki.'],
    rvDue: ['À revoir', 'To review', 'Por repasar', 'Da ripassare', 'A revisar', 'Zu wiederholen', 'Za kurudia', 'Mpo na kozongela'],
    rvMast: ['Maîtrisées', 'Mastered', 'Dominadas', 'Padroneggiate', 'Dominadas', 'Gemeistert', 'Zilizofahamika', 'Eyebami malamu'],
    rvLearn: ['En cours', 'In progress', 'En curso', 'In corso', 'Em andamento', 'In Arbeit', 'Zinaendelea', 'Ezali kokende'],
    rvStart: ['Commencer ({n} cartes)', 'Start ({n} cards)', 'Empezar ({n} tarjetas)', 'Inizia ({n} carte)', 'Começar ({n} cartões)', 'Starten ({n} Karten)', 'Anza (kadi {n})', 'Banda (karte {n})'],
    rvAgain: ['Réviser quand même', 'Review anyway', 'Repasar igualmente', 'Ripassa comunque', 'Revisar mesmo assim', 'Trotzdem wiederholen', 'Rudia hata hivyo', 'Zongela atako boye'],
    rvShow: ['Voir la réponse', 'Show the answer', 'Ver la respuesta', 'Mostra la risposta', 'Ver a resposta', 'Antwort zeigen', 'Ona jibu', 'Tala eyano'],
    rvKnew: ['Je savais', 'I knew it', 'Lo sabía', 'Lo sapevo', 'Eu sabia', 'Wusste ich', 'Nilijua', 'Nayebaki'],
    rvMiss: ['À revoir', 'Review again', 'Repasar otra vez', 'Da rivedere', 'Rever', 'Nochmal', 'Rudia tena', 'Zongela lisusu'],
    rvQ: ['Question', 'Question', 'Pregunta', 'Domanda', 'Pergunta', 'Frage', 'Swali', 'Motuna'],
    rvC: ['Carte', 'Card', 'Tarjeta', 'Carta', 'Cartão', 'Karte', 'Kadi', 'Karte'],
    rvAns: ['Réponse', 'Answer', 'Respuesta', 'Risposta', 'Resposta', 'Antwort', 'Jibu', 'Eyano'],
    rvNum: ['{a} sur {b}', '{a} of {b}', '{a} de {b}', '{a} di {b}', '{a} de {b}', '{a} von {b}', '{a} kati ya {b}', '{a} na {b}'],
    rvEmptyT: ['Pas encore de révisions', 'No reviews yet', 'Aún no hay repasos', 'Ancora nessun ripasso', 'Ainda sem revisões', 'Noch keine Wiederholungen', 'Bado hakuna marudio', 'Naino kozongela ezali te'],
    rvEmptyS: ['Termine une leçon : ses cartes et ses questions apparaîtront ici.', 'Finish a lesson: its cards and questions will appear here.', 'Termina una lección: sus tarjetas y preguntas aparecerán aquí.', 'Termina una lezione: le sue carte e domande appariranno qui.', 'Termine uma lição: os cartões e perguntas dela aparecerão aqui.', 'Schließe eine Lektion ab: ihre Karten und Fragen erscheinen hier.', 'Maliza somo: kadi na maswali yake yataonekana hapa.', 'Suka lisolo moko : karte mpe mituna na yango ekobima awa.'],
    rvUpT: ['Tout est à jour', 'All caught up', 'Todo al día', 'Tutto in pari', 'Tudo em dia', 'Alles auf dem neuesten Stand', 'Kila kitu kiko sawa', 'Nyonso ezali malamu'],
    rvUpS: ["Aucune carte à revoir pour l'instant.", 'No card to review right now.', 'Ninguna tarjeta por repasar por ahora.', 'Nessuna carta da ripassare per ora.', 'Nenhum cartão para rever por agora.', 'Im Moment keine Karte zu wiederholen.', 'Hakuna kadi ya kurudia kwa sasa.', 'Karte ya kozongela ezali te sikoyo.'],
    rvNext: ['Prochaine révision : {d}', 'Next review: {d}', 'Próximo repaso: {d}', 'Prossimo ripasso: {d}', 'Próxima revisão: {d}', 'Nächste Wiederholung: {d}', 'Marudio yajayo: {d}', 'Kozongela ekoya : {d}'],
    rvDoneT: ['Séance terminée', 'Session complete', 'Sesión terminada', 'Sessione terminata', 'Sessão concluída', 'Einheit beendet', 'Kipindi kimekwisha', 'Séance esili'],
    rvDoneS: ['{a} bonnes réponses sur {b}.', '{a} correct answers out of {b}.', '{a} respuestas correctas de {b}.', '{a} risposte giuste su {b}.', '{a} respostas certas de {b}.', '{a} richtige Antworten von {b}.', 'Majibu sahihi {a} kati ya {b}.', 'Biyano malamu {a} na {b}.'],
    rvHi: ["Excellent : ça s'ancre très bien.", 'Excellent: it is sticking very well.', 'Excelente: se fija muy bien.', 'Ottimo: si fissa molto bene.', 'Excelente: está fixando muito bem.', 'Ausgezeichnet: das sitzt sehr gut.', 'Vizuri sana: inakaa vizuri akilini.', 'Malamu mingi : etelemi malamu na motó.'],
    rvMid: ['Bien : les cartes ratées reviendront bientôt.', 'Good: the missed cards will come back soon.', 'Bien: las tarjetas falladas volverán pronto.', 'Bene: le carte sbagliate torneranno presto.', 'Bom: os cartões errados voltarão em breve.', 'Gut: die verfehlten Karten kommen bald wieder.', 'Vizuri: kadi ulizokosea zitarudi hivi karibuni.', 'Malamu : karte oyo ozangaki ekozonga noki.'],
    rvLow: ['Courage : relis la leçon, puis reviens réviser.', 'Keep going: reread the lesson, then come back to review.', 'Ánimo: relee la lección y vuelve a repasar.', 'Coraggio: rileggi la lezione e torna a ripassare.', 'Coragem: releia a lição e volte a revisar.', 'Mut: lies die Lektion noch einmal und wiederhole dann.', 'Usikate tamaa: soma tena somo kisha urudie.', 'Pesa mpiko : tanga lisusu lisolo mpe zongela.'],
    rvXp: ['+{n} points gagnés aujourd\'hui', '+{n} points earned today', '+{n} puntos ganados hoy', '+{n} punti guadagnati oggi', '+{n} pontos ganhos hoje', '+{n} Punkte heute verdient', 'Pointi +{n} leo', 'Mpunza +{n} lelo'],
    rvMore: ['Encore une séance', 'Another session', 'Otra sesión', 'Un\'altra sessione', 'Mais uma sessão', 'Noch eine Einheit', 'Kipindi kingine', 'Séance mosusu'],
    rvClose: ['Terminer', 'Finish', 'Terminar', 'Termina', 'Concluir', 'Beenden', 'Maliza', 'Suka'],
    rvLoad: ['Préparation de tes cartes…', 'Preparing your cards…', 'Preparando tus tarjetas…', 'Preparazione delle carte…', 'Preparando seus cartões…', 'Karten werden vorbereitet…', 'Inaandaa kadi zako…', 'Ezali kobongisa karte na yo…'],
    rvSaveFail: ["Tes réponses n'ont pas pu être enregistrées. Vérifie ta connexion et réessaie.", 'Your answers could not be saved. Check your connection and try again.', 'No se pudieron guardar tus respuestas. Revisa tu conexión e inténtalo de nuevo.', 'Impossibile salvare le risposte. Controlla la connessione e riprova.', 'Não foi possível guardar as respostas. Verifique a conexão e tente de novo.', 'Deine Antworten konnten nicht gespeichert werden. Prüfe die Verbindung und versuche es erneut.', 'Majibu yako hayakuhifadhiwa. Angalia mtandao kisha ujaribu tena.', 'Biyano na yo ebombami te. Tala internet mpe meka lisusu.'],
    rvRetry: ['Réessayer', 'Try again', 'Reintentar', 'Riprova', 'Tentar de novo', 'Erneut versuchen', 'Jaribu tena', 'Meka lisusu']
  };

  function lang() { try { if (typeof currentLang !== 'undefined' && currentLang) return String(currentLang); } catch (e) { /* ignore */ } return 'fr'; }
  function li() { var i = LG.indexOf(lang()); return i < 0 ? 1 : i; }
  function T(k, v) {
    var a = D[k], s = (a && (a[li()] || a[1] || a[0])) || '';
    if (v) for (var n in v) if (Object.prototype.hasOwnProperty.call(v, n)) s = s.split('{' + n + '}').join(v[n]);
    return s;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(id) { return document.getElementById(id); }
  function icon(ctx, n, c) { return ctx && ctx.ic ? ctx.ic(n, c) : ''; }
  function when(ms) {
    try { return new Date(ms).toLocaleString(lang(), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }

  var ST = null;   // séance en cours dans cet onglet

  function lock(on) { try { document.body.style.overflow = on ? 'hidden' : ''; } catch (e) { /* ignore */ } }
  function stop() {
    if (!ST) return;
    if (ST.ov && ST.ov.parentNode) ST.ov.parentNode.removeChild(ST.ov);
    lock(false); ST = null;
  }
  function shell(ctx) {
    var ov = document.createElement('div');
    ov.className = 'cnh-root cnh-exo cnh-rev'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="cnh-exo-bar"><button type="button" class="cnh-btn ghost cnh-iconbtn" data-rv="close" aria-label="' + esc(T('rvClose')) + '">' + icon(ctx, 'close') + '</button><b class="cnh-exo-t" id="cnh-rv-t">' + esc(T('rvT')) + '</b><span style="width:44px"></span></div>' +
      '<div class="cnh-exo-prog" id="cnh-rv-p" hidden><div class="cnh-bar"><i style="width:0"></i></div></div><div class="cnh-exo-body" id="cnh-rv-b"></div><div class="cnh-exo-foot" id="cnh-rv-f"></div>';
    document.body.appendChild(ov); lock(true);
    return ov;
  }
  function body(h) { var b = el('cnh-rv-b'); if (b) { b.innerHTML = h; b.scrollTop = 0; } }
  function foot(h) { var f = el('cnh-rv-f'); if (f) f.innerHTML = h || ''; }
  function prog(a, b) { var p = el('cnh-rv-p'); if (!p) return; p.hidden = !b; var i = p.querySelector('i'); if (i) i.style.width = Math.round(a / Math.max(1, b) * 100) + '%'; }

  function open(ctx, opts) {
    stop();
    opts = opts || {};
    var ov = shell(ctx); ST = { ctx: ctx, ov: ov, opts: opts, force: false, results: [], i: 0, cards: [], shown: false };
    ov.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-rv]'); if (!b || !ST) return;
      var a = b.getAttribute('data-rv');
      if (a === 'close') { finishEarly(); }
      else if (a === 'start') begin();
      else if (a === 'force') { ST.force = true; load(); }
      else if (a === 'show') reveal();
      else if (a === 'ok') answer(true);
      else if (a === 'ko') answer(false);
      else if (a === 'more') { ST.force = false; load(); }
      else if (a === 'retry') save(true);
    });
    load();
  }

  function load() {
    if (!ST) return;
    var ov = ST.ov, ctx = ST.ctx;
    ST.results = []; ST.i = 0; ST.shown = false; ST.saved = false; prog(0, 0); foot('');
    body('<div class="cnh-load"><div class="cnh-spin"></div><p class="cnh-sub">' + esc(T('rvLoad')) + '</p></div>');
    var req = { op: 'review_deck' }; if (ST.opts.pathId) req.pathId = ST.opts.pathId; if (ST.force) req.force = true;
    ctx.call('academy_study', req).then(function (r) {
      if (!ST || ST.ov !== ov) return;
      ST.cards = r.cards || []; ST.stats = r.stats || {};
      intro();
    }).catch(function (e) {
      if (!ST || ST.ov !== ov) return;
      body('<div class="cnh-notice bad">' + icon(ctx, 'alert') + '<span>' + esc(ctx.errMsg(e)) + '</span></div>');
      foot('<button type="button" class="cnh-btn primary block" data-rv="retry2">' + esc(T('rvRetry')) + '</button>');
      var b = ov.querySelector('[data-rv="retry2"]'); if (b) b.addEventListener('click', function () { load(); });
    });
  }

  function tile(n, label) { return '<div class="cnh-stat"><b>' + esc(String(n)) + '</b><span>' + esc(label) + '</span></div>'; }

  function intro() {
    var s = ST.stats || {}, ctx = ST.ctx;
    if (!s.total) {
      body('<div class="cnh-empty"><span class="cnh-dom">' + icon(ctx, 'cards') + '</span><h3 class="cnh-h cnh-h2" style="margin:0 0 6px">' + esc(T('rvEmptyT')) + '</h3><p class="cnh-sub" style="margin:0">' + esc(T('rvEmptyS')) + '</p></div>');
      foot('<button type="button" class="cnh-btn block" data-rv="close">' + esc(T('rvClose')) + '</button>'); return;
    }
    var stats = '<div class="cnh-stats">' + tile(s.due || 0, T('rvDue')) + tile(s.learning || 0, T('rvLearn')) + tile(s.mastered || 0, T('rvMast')) + '</div>';
    if (!ST.cards.length) {
      body('<div class="cnh-empty"><span class="cnh-dom">' + icon(ctx, 'check') + '</span><h3 class="cnh-h cnh-h2" style="margin:0 0 6px">' + esc(T('rvUpT')) + '</h3><p class="cnh-sub" style="margin:0 0 4px">' + esc(T('rvUpS')) + '</p>' +
        (s.nextAt ? '<p class="cnh-sub" style="margin:0">' + esc(T('rvNext', { d: when(s.nextAt) })) + '</p>' : '') + '</div>' + stats);
      foot('<button type="button" class="cnh-btn block" data-rv="force">' + icon(ctx, 'refresh') + esc(T('rvAgain')) + '</button><button type="button" class="cnh-btn primary block" style="margin-top:10px" data-rv="close">' + esc(T('rvClose')) + '</button>'); return;
    }
    body('<div class="cnh-empty" style="padding-bottom:10px"><span class="cnh-dom">' + icon(ctx, 'cards') + '</span><h3 class="cnh-h cnh-h2" style="margin:0 0 6px">' + esc(T('rvT')) + '</h3><p class="cnh-sub" style="margin:0">' + esc(T('rvIntro')) + '</p></div>' + stats);
    foot('<button type="button" class="cnh-btn primary block" data-rv="start">' + esc(T('rvStart', { n: ST.cards.length })) + '</button>');
  }

  function begin() { if (!ST || !ST.cards.length) return; ST.i = 0; ST.results = []; paint(); }

  function paint() {
    var c = ST.cards[ST.i]; if (!c) { finish(); return; }
    ST.shown = false; prog(ST.i, ST.cards.length);
    var t = el('cnh-rv-t'); if (t) t.textContent = T('rvNum', { a: ST.i + 1, b: ST.cards.length });
    body('<div class="cnh-card cnh-rv-card"><div class="cnh-eyebrow">' + esc(T(c.kind === 'q' ? 'rvQ' : 'rvC')) + (c.lesson ? ' · ' + esc(c.lesson) : '') + '</div>' +
      '<div class="cnh-rv-front">' + esc(c.front) + '</div><div class="cnh-rv-back" id="cnh-rv-back" hidden><div class="cnh-eyebrow">' + esc(T('rvAns')) + '</div>' + esc(c.back) + '</div></div>');
    foot('<button type="button" class="cnh-btn primary block" data-rv="show">' + esc(T('rvShow')) + '</button>');
  }
  function reveal() {
    if (!ST || ST.shown) return;
    ST.shown = true;
    var b = el('cnh-rv-back'); if (b) b.hidden = false;
    foot('<div class="cnh-row" style="gap:10px"><button type="button" class="cnh-btn grow" style="flex:1" data-rv="ko">' + esc(T('rvMiss')) + '</button><button type="button" class="cnh-btn primary grow" style="flex:1" data-rv="ok">' + esc(T('rvKnew')) + '</button></div>');
  }
  function answer(ok) {
    if (!ST || !ST.shown) return;
    var c = ST.cards[ST.i]; if (!c) return;
    ST.results.push({ k: c.k, ok: !!ok }); ST.i++;
    if (ST.i >= ST.cards.length) finish(); else paint();
  }

  // Envoie les réponses au serveur. Si le réseau coupe, on garde les réponses et on propose de réessayer (rien n'est perdu).
  function save(show) {
    if (!ST) return Promise.resolve(null);
    var ctx = ST.ctx, res = ST.results.slice(), ov = ST.ov;
    if (!res.length) return Promise.resolve({ graded: 0, right: 0, xpGained: 0 });
    return ctx.call('academy_study', { op: 'review_grade', results: res }).then(function (r) {
      ST && ST.ov === ov && (ST.saved = true);
      return r;
    }).catch(function (e) {
      if (show && ST && ST.ov === ov) {
        body('<div class="cnh-notice bad">' + icon(ctx, 'alert') + '<span>' + esc(T('rvSaveFail')) + '</span></div>');
        foot('<button type="button" class="cnh-btn primary block" data-rv="retry">' + esc(T('rvRetry')) + '</button>');
      }
      return null;
    });
  }

  function finish() {
    if (!ST) return;
    var ctx = ST.ctx, ov = ST.ov, res = ST.results.slice(), right = res.filter(function (r) { return r.ok; }).length;
    prog(res.length, res.length);
    body('<div class="cnh-load"><div class="cnh-spin"></div><p class="cnh-sub">' + esc(T('rvLoad')) + '</p></div>'); foot('');
    var t = el('cnh-rv-t'); if (t) t.textContent = T('rvT');
    save(true).then(function (r) {
      if (!r || !ST || ST.ov !== ov) return;
      var pc = res.length ? Math.round(right / res.length * 100) : 0;
      body('<div class="cnh-empty"><span class="cnh-dom">' + icon(ctx, pc >= 50 ? 'check' : 'cards') + '</span><h3 class="cnh-h cnh-h2" style="margin:0 0 6px">' + esc(T('rvDoneT')) + '</h3>' +
        '<div class="cnh-score" style="margin:4px 0 10px"><b>' + pc + ' %</b></div><p class="cnh-sub" style="margin:0 0 6px">' + esc(T('rvDoneS', { a: right, b: res.length })) + '</p>' +
        '<p class="cnh-sub" style="margin:0 0 6px">' + esc(T(pc >= 80 ? 'rvHi' : pc >= 50 ? 'rvMid' : 'rvLow')) + '</p>' +
        (r.xpGained ? '<p class="cnh-sub" style="margin:0"><b>' + esc(T('rvXp', { n: r.xpGained })) + '</b></p>' : '') + '</div>');
      foot('<button type="button" class="cnh-btn block" data-rv="more">' + icon(ctx, 'refresh') + esc(T('rvMore')) + '</button><button type="button" class="cnh-btn primary block" style="margin-top:10px" data-rv="close">' + esc(T('rvClose')) + '</button>');
      if (ctx.onDone) { try { ctx.onDone(r); } catch (e) { /* ignore */ } }
    });
  }

  // Fermer en cours de séance : les cartes déjà répondues sont enregistrées, les autres restent à revoir.
  function finishEarly() {
    if (!ST) return;
    var ctx = ST.ctx, hasAnswers = ST.results.length > 0 && !ST.saved;
    if (hasAnswers) { try { ctx.call('academy_study', { op: 'review_grade', results: ST.results.slice() }).then(function () { if (ctx.onDone) ctx.onDone(); }).catch(function () { /* ignore */ }); } catch (e) { /* ignore */ } }
    else if (ctx.onDone) { try { ctx.onDone(); } catch (e) { /* ignore */ } }
    stop();
  }

  window.CNAcadReview = { open: open, stop: stop, T: T, D: D, LG: LG };
})();
