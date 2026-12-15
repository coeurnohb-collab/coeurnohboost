/* academy-exam-ui.js — Examen final sécurisé des parcours (Académie).
   Chargé à la demande par academy-hub.js. Le serveur choisit et mélange les questions, mesure le temps et corrige ;
   ici on affiche seulement : règles, questions une par une, chronomètre, résultat.
   Dissuasion côté téléphone : copie / menu contextuel bloqués, départs de l'écran comptés (le serveur refuse la copie au-delà du seuil). */
(function () {
  'use strict';
  if (window.CNAcadExam) return;

  var LG = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  var D = {
    exT: ['Examen final', 'Final exam', 'Examen final', 'Esame finale', 'Exame final', 'Abschlussprüfung', 'Mtihani wa mwisho', 'Ndenge ya nsuka'],
    exCardS: ['Prouve que tu maîtrises ton cours : jusqu\'à {q} questions tirées uniquement des leçons que tu as étudiées, en {m} minutes. Il faut {p} % pour mériter ton certificat.',
      'Prove you master your course: up to {q} questions taken only from the lessons you studied, in {m} minutes. You need {p}% to earn your certificate.',
      'Demuestra que dominas tu curso: hasta {q} preguntas tomadas solo de las lecciones que estudiaste, en {m} minutos. Necesitas {p} % para merecer tu certificado.',
      'Dimostra di padroneggiare il corso: fino a {q} domande prese solo dalle lezioni che hai studiato, in {m} minuti. Serve il {p} % per meritare il certificato.',
      'Prove que domina o curso: até {q} perguntas tiradas só das lições que você estudou, em {m} minutos. É preciso {p} % para merecer o certificado.',
      'Zeige, dass du den Kurs beherrschst: bis zu {q} Fragen nur aus den Lektionen, die du gelernt hast, in {m} Minuten. Für das Zertifikat brauchst du {p} %.',
      'Onyesha kuwa umeelewa kozi: hadi maswali {q} yanayotoka tu kwenye masomo uliyosoma, kwa dakika {m}. Unahitaji {p} % ili kustahili cheti.',
      'Telemisa ’te omoni mateya malamu: mituna kina {q} uta na mateya oyekoli kaka, na miniti {m}. Esengeli {p} % mpo na kozwa satifika.'],
    exLocked: ['Termine d\'abord toutes les leçons ({n} restantes) : l\'examen final se débloque ensuite.', 'Finish all the lessons first ({n} left): the final exam unlocks afterwards.', 'Termina primero todas las lecciones (faltan {n}): luego se desbloquea el examen final.', 'Finisci prima tutte le lezioni (ne mancano {n}): poi si sblocca l\'esame finale.', 'Termine primeiro todas as lições (faltam {n}): depois o exame final é liberado.', 'Schließe zuerst alle Lektionen ab ({n} offen): danach wird die Abschlussprüfung freigeschaltet.', 'Maliza kwanza masomo yote (yamebaki {n}): kisha mtihani wa mwisho unafunguka.', 'Suka liboso mateya nyonso ({n} etikali): na nsima ndenge ya nsuka ekofungwama.'],
    exPassedS: ['Réussi avec {s} %. Ton certificat est disponible.', 'Passed with {s}%. Your certificate is available.', 'Aprobado con {s} %. Tu certificado está disponible.', 'Superato con il {s} %. Il tuo certificato è disponibile.', 'Aprovado com {s} %. Seu certificado está disponível.', 'Bestanden mit {s} %. Dein Zertifikat ist verfügbar.', 'Umefaulu kwa {s} %. Cheti chako kinapatikana.', 'Okoleli na {s} %. Satifika na yo ezali.'],
    exGo: ['Passer l\'examen', 'Take the exam', 'Hacer el examen', 'Fai l\'esame', 'Fazer o exame', 'Prüfung ablegen', 'Fanya mtihani', 'Kosala ndenge'],
    exResume: ['Reprendre l\'examen en cours', 'Resume the exam in progress', 'Reanudar el examen en curso', 'Riprendi l\'esame in corso', 'Retomar o exame em andamento', 'Laufende Prüfung fortsetzen', 'Endelea na mtihani', 'Kobanda lisusu ndenge'],
    exTries: ['Essais utilisés (24 h) : {a} sur {b}', 'Attempts used (24 h): {a} of {b}', 'Intentos usados (24 h): {a} de {b}', 'Tentativi usati (24 h): {a} su {b}', 'Tentativas usadas (24 h): {a} de {b}', 'Versuche (24 Std.): {a} von {b}', 'Majaribio yaliyotumika (saa 24): {a} kati ya {b}', 'Mikanda esalelami (ngonga 24): {a} na {b}'],
    exIntroT: ['Avant de commencer', 'Before you start', 'Antes de empezar', 'Prima di iniziare', 'Antes de começar', 'Bevor du anfängst', 'Kabla ya kuanza', 'Liboso ya kobanda'],
    exR1: ['Les questions viennent uniquement des leçons que tu as terminées, dans un ordre mélangé à chaque essai.', 'Questions come only from the lessons you completed, in a different order each attempt.', 'Las preguntas vienen solo de las lecciones que terminaste, en un orden distinto en cada intento.', 'Le domande vengono solo dalle lezioni che hai completato, in ordine diverso a ogni tentativo.', 'As perguntas vêm só das lições que você concluiu, em ordem diferente a cada tentativa.', 'Die Fragen stammen nur aus den Lektionen, die du abgeschlossen hast – bei jedem Versuch in anderer Reihenfolge.', 'Maswali yanatoka tu kwenye masomo uliyomaliza, kwa mpangilio tofauti kila jaribio.', 'Mituna euti kaka na mateya osilisi, na molongo mosusu na mbala nyonso.'],
    exR2: ['Temps limité : {m} minutes, mesurées par le serveur. Quand le temps est fini, ta copie part toute seule.', 'Time limit: {m} minutes, measured by the server. When time is up your paper is sent automatically.', 'Tiempo limitado: {m} minutos, medidos por el servidor. Al acabar el tiempo, tu hoja se envía sola.', 'Tempo limitato: {m} minuti, misurati dal server. Allo scadere il compito parte da solo.', 'Tempo limitado: {m} minutos, medidos pelo servidor. Quando acabar, sua prova é enviada sozinha.', 'Begrenzte Zeit: {m} Minuten, vom Server gemessen. Danach wird deine Arbeit automatisch abgegeben.', 'Muda umewekewa kikomo: dakika {m}, zinapimwa na seva. Muda ukiisha, karatasi yako inatumwa yenyewe.', 'Ntango ekokani: miniti {m}, ezali kotángama na serveur. Ntango esili, mokanda na yo ekotinda yango.'],
    exR3: ['Il faut {p} % de bonnes réponses. Tu as {b} essais par période de 24 heures, avec une pause après un échec.', 'You need {p}% correct answers. You get {b} attempts per 24 hours, with a pause after a failure.', 'Necesitas {p} % de aciertos. Tienes {b} intentos cada 24 horas, con una pausa tras un fallo.', 'Serve il {p} % di risposte esatte. Hai {b} tentativi ogni 24 ore, con una pausa dopo un fallimento.', 'É preciso {p} % de acertos. Você tem {b} tentativas a cada 24 horas, com uma pausa após uma falha.', 'Du brauchst {p} % richtige Antworten. Du hast {b} Versuche pro 24 Stunden, mit einer Pause nach einem Fehlversuch.', 'Unahitaji majibu sahihi {p} %. Una majaribio {b} kwa saa 24, na mapumziko baada ya kushindwa.', 'Esengeli {p} % ya biyano malamu. Ozali na mikanda {b} na ngonga 24, mpe kopema nsima ya kolonga te.'],
    exR4: ['Un essai est compté dès que l\'examen commence. Si tu quittes, tu peux reprendre tant que le temps court.', 'An attempt counts as soon as the exam starts. If you leave, you can resume while time is running.', 'Un intento cuenta desde que empieza el examen. Si sales, puedes reanudar mientras corra el tiempo.', 'Un tentativo conta appena l\'esame inizia. Se esci, puoi riprendere finché il tempo corre.', 'Uma tentativa conta assim que o exame começa. Se sair, pode retomar enquanto o tempo correr.', 'Ein Versuch zählt, sobald die Prüfung beginnt. Wenn du aussteigst, kannst du fortsetzen, solange die Zeit läuft.', 'Jaribio linahesabiwa mara mtihani unapoanza. Ukiondoka, unaweza kuendelea muda ukiwa bado.', 'Mokanda moko ekotangama wana ndenge ebandi. Soki obimi, okoki kobanda lisusu tii ntango esili te.'],
    exR5: ['Reste sur cet écran : chaque départ est compté ({l} maximum). La copie et le menu sont bloqués.', 'Stay on this screen: every time you leave is counted ({l} at most). Copying and the menu are blocked.', 'Quédate en esta pantalla: cada salida cuenta (máximo {l}). Copiar y el menú están bloqueados.', 'Resta su questa schermata: ogni uscita viene contata (massimo {l}). Copia e menu sono bloccati.', 'Fique nesta tela: cada saída é contada (máximo {l}). Copiar e o menu estão bloqueados.', 'Bleib auf diesem Bildschirm: jedes Verlassen wird gezählt (höchstens {l}). Kopieren und Menü sind gesperrt.', 'Baki kwenye skrini hii: kila unapoondoka kunahesabiwa (hadi {l}). Kunakili na menyu vimezuiwa.', 'Zala na likolo oyo: mbala nyonso obimi ekotangama ({l} mingi). Kokopa mpe menu ekangami.'],
    exR6: ['Pour que l\'examen reste juste, les bonnes réponses ne sont pas affichées ensuite : on t\'indique les leçons à revoir.', 'To keep the exam fair, correct answers are not shown afterwards: we tell you which lessons to review.', 'Para que el examen sea justo, luego no se muestran las respuestas correctas: te indicamos qué lecciones repasar.', 'Per mantenere l\'esame equo, poi non si mostrano le risposte corrette: ti indichiamo le lezioni da rivedere.', 'Para o exame ser justo, as respostas certas não são mostradas depois: indicamos as lições a rever.', 'Damit die Prüfung fair bleibt, werden richtige Antworten danach nicht gezeigt: Du erfährst, welche Lektionen du wiederholen sollst.', 'Ili mtihani uwe wa haki, majibu sahihi hayaonyeshwi baadaye: tunakuonyesha masomo ya kurudia.', 'Mpo ndenge ezala sembo, biyano malamu emonisami te nsima: tolobi mateya ya kozongela.'],
    exStart: ['Commencer l\'examen', 'Start the exam', 'Empezar el examen', 'Inizia l\'esame', 'Começar o exame', 'Prüfung starten', 'Anza mtihani', 'Kobanda ndenge'],
    exQ: ['Question {a} sur {b}', 'Question {a} of {b}', 'Pregunta {a} de {b}', 'Domanda {a} di {b}', 'Pergunta {a} de {b}', 'Frage {a} von {b}', 'Swali {a} kati ya {b}', 'Motuna {a} na {b}'],
    exPrev: ['Précédente', 'Previous', 'Anterior', 'Precedente', 'Anterior', 'Zurück', 'Iliyotangulia', 'Ya liboso'],
    exNext: ['Suivante', 'Next', 'Siguiente', 'Successiva', 'Seguinte', 'Weiter', 'Inayofuata', 'Oyo elandi'],
    exSubmit: ['Rendre ma copie', 'Hand in my paper', 'Entregar mi examen', 'Consegna il compito', 'Entregar a prova', 'Arbeit abgeben', 'Wasilisha karatasi', 'Kotinda mokanda'],
    exTime: ['Temps restant', 'Time left', 'Tiempo restante', 'Tempo rimasto', 'Tempo restante', 'Restzeit', 'Muda uliobaki', 'Ntango etikali'],
    exSkip: ['{n} question(s) sans réponse : elles compteront comme fausses. Rendre quand même ?', '{n} unanswered question(s) will count as wrong. Hand in anyway?', '{n} pregunta(s) sin responder contarán como falsas. ¿Entregar igualmente?', '{n} domanda/e senza risposta conteranno come sbagliate. Consegnare comunque?', '{n} pergunta(s) sem resposta contarão como erradas. Entregar mesmo assim?', '{n} unbeantwortete Frage(n) zählen als falsch. Trotzdem abgeben?', 'Swali {n} bila jibu litahesabiwa kuwa makosa. Wasilisha hata hivyo?', 'Motuna {n} ya biyano te ekotangama mabe. Kotinda ata boye?'],
    exKeep: ['Continuer l\'examen', 'Keep working', 'Seguir con el examen', 'Continua l\'esame', 'Continuar o exame', 'Weitermachen', 'Endelea', 'Kobanda lisusu'],
    exSend: ['Rendre quand même', 'Hand in anyway', 'Entregar igualmente', 'Consegna comunque', 'Entregar mesmo assim', 'Trotzdem abgeben', 'Wasilisha hata hivyo', 'Tinda ata boye'],
    exQuit: ['Quitter l\'examen ?', 'Leave the exam?', '¿Salir del examen?', 'Uscire dall\'esame?', 'Sair do exame?', 'Prüfung verlassen?', 'Kuondoka kwenye mtihani?', 'Kobima na ndenge?'],
    exQuitS: ['Ton essai reste compté. Tu pourras reprendre tant que le temps n\'est pas écoulé.', 'Your attempt stays counted. You can resume while time has not run out.', 'Tu intento sigue contado. Podrás reanudar mientras no se acabe el tiempo.', 'Il tentativo resta conteggiato. Potrai riprendere finché il tempo non scade.', 'Sua tentativa continua contada. Poderá retomar enquanto o tempo não acabar.', 'Dein Versuch bleibt gezählt. Du kannst fortsetzen, solange die Zeit nicht abgelaufen ist.', 'Jaribio lako linabaki limehesabiwa. Utaendelea muda ukiwa haujaisha.', 'Mokanda na yo etikali kotangama. Okoki kobanda lisusu soki ntango esili naino te.'],
    exStay: ['Rester', 'Stay', 'Quedarme', 'Resta', 'Ficar', 'Bleiben', 'Baki', 'Kotikala'],
    exLeave: ['Quitter', 'Leave', 'Salir', 'Esci', 'Sair', 'Verlassen', 'Ondoka', 'Kobima'],
    exWarn: ['Attention : tu as quitté l\'écran ({a} sur {b} permis). Au-delà, ta copie sera refusée.', 'Careful: you left the screen ({a} of {b} allowed). Beyond that, your paper will be rejected.', 'Atención: saliste de la pantalla ({a} de {b} permitidas). Más allá, tu examen será rechazado.', 'Attenzione: hai lasciato la schermata ({a} su {b} consentite). Oltre, il compito sarà rifiutato.', 'Atenção: você saiu da tela ({a} de {b} permitidas). Além disso, sua prova será recusada.', 'Achtung: Du hast den Bildschirm verlassen ({a} von {b} erlaubt). Darüber wird deine Arbeit abgelehnt.', 'Tahadhari: umeondoka kwenye skrini ({a} kati ya {b} zinazoruhusiwa). Zaidi ya hapo, karatasi itakataliwa.', 'Keba: obimi na likolo ({a} na {b} endimami). Koleka, mokanda ekolongwa.'],
    exSending: ['Envoi de ta copie…', 'Sending your paper…', 'Enviando tu examen…', 'Invio del compito…', 'Enviando sua prova…', 'Arbeit wird gesendet…', 'Inatuma karatasi yako…', 'Ezali kotinda mokanda na yo…'],
    exPassT: ['Bravo, examen réussi !', 'Well done, exam passed!', '¡Bravo, examen aprobado!', 'Bravo, esame superato!', 'Parabéns, exame aprovado!', 'Bravo, Prüfung bestanden!', 'Hongera, umefaulu mtihani!', 'Bravo, olongi ndenge!'],
    exFailT: ['Pas encore réussi', 'Not passed yet', 'Todavía no aprobado', 'Non ancora superato', 'Ainda não aprovado', 'Noch nicht bestanden', 'Bado hujafaulu', 'Olongi naino te'],
    exScore: ['Ta note : {s} % (il faut {p} %)', 'Your score: {s}% (needed: {p}%)', 'Tu nota: {s} % (se necesita {p} %)', 'Il tuo punteggio: {s} % (serve {p} %)', 'Sua nota: {s} % (precisa de {p} %)', 'Dein Ergebnis: {s} % (nötig: {p} %)', 'Alama yako: {s} % (inahitajika {p} %)', 'Nota na yo: {s} % (esengeli {p} %)'],
    exGetCert: ['Obtenir mon certificat', 'Get my certificate', 'Obtener mi certificado', 'Ottieni il certificato', 'Obter meu certificado', 'Mein Zertifikat holen', 'Pata cheti changu', 'Kozwa satifika na ngai'],
    exLater: ['Plus tard', 'Later', 'Más tarde', 'Più tardi', 'Mais tarde', 'Später', 'Baadaye', 'Sima'],
    exWeak: ['Leçons à revoir avant le prochain essai', 'Lessons to review before the next attempt', 'Lecciones por repasar antes del próximo intento', 'Lezioni da rivedere prima del prossimo tentativo', 'Lições a rever antes da próxima tentativa', 'Lektionen zum Wiederholen vor dem nächsten Versuch', 'Masomo ya kurudia kabla ya jaribio lijalo', 'Mateya ya kozongela liboso ya mokanda oyo ekoya'],
    exLeft: ['Essais restants : {n}', 'Attempts left: {n}', 'Intentos restantes: {n}', 'Tentativi rimasti: {n}', 'Tentativas restantes: {n}', 'Verbleibende Versuche: {n}', 'Majaribio yaliyobaki: {n}', 'Mikanda etikali: {n}'],
    exNextAt: ['Prochain essai possible vers {t}.', 'Next attempt possible around {t}.', 'Próximo intento posible hacia las {t}.', 'Prossimo tentativo possibile verso le {t}.', 'Próxima tentativa possível por volta de {t}.', 'Nächster Versuch möglich gegen {t}.', 'Jaribio lijalo linawezekana karibu saa {t}.', 'Mokanda oyo ekoya ekoki vers {t}.'],
    exBack: ['Revoir mes leçons', 'Review my lessons', 'Repasar mis lecciones', 'Rivedi le lezioni', 'Rever minhas lições', 'Lektionen wiederholen', 'Rudia masomo yangu', 'Kozongela mateya'],
    exClose: ['Fermer', 'Close', 'Cerrar', 'Chiudi', 'Fechar', 'Schließen', 'Funga', 'Kokanga'],
    exLoading: ['Préparation de ta copie…', 'Preparing your paper…', 'Preparando tu examen…', 'Preparazione del compito…', 'Preparando sua prova…', 'Deine Prüfung wird vorbereitet…', 'Inaandaa karatasi yako…', 'Ezali kobongisa mokanda na yo…'],
    exDoneT: ['Dernière étape : l\'examen final', 'Last step: the final exam', 'Último paso: el examen final', 'Ultimo passo: l\'esame finale', 'Última etapa: o exame final', 'Letzter Schritt: die Abschlussprüfung', 'Hatua ya mwisho: mtihani wa mwisho', 'Etape ya nsuka: ndenge ya nsuka'],
    exDoneS: ['Tu as terminé toutes les leçons de « {t} ». Passe l\'examen final pour mériter ton certificat : il porte uniquement sur ce que tu as étudié.', 'You finished every lesson of "{t}". Take the final exam to earn your certificate: it covers only what you studied.', 'Terminaste todas las lecciones de «{t}». Haz el examen final para merecer tu certificado: solo trata de lo que estudiaste.', 'Hai completato tutte le lezioni di «{t}». Fai l\'esame finale per meritare il certificato: riguarda solo ciò che hai studiato.', 'Você concluiu todas as lições de «{t}». Faça o exame final para merecer o certificado: ele trata só do que você estudou.', 'Du hast alle Lektionen von „{t}“ abgeschlossen. Lege die Abschlussprüfung ab, um dein Zertifikat zu verdienen: Sie behandelt nur, was du gelernt hast.', 'Umemaliza masomo yote ya «{t}». Fanya mtihani wa mwisho ili kustahili cheti: unahusu tu ulichosoma.', 'Osilisi mateya nyonso ya «{t}». Sala ndenge ya nsuka mpo na kozwa satifika: etuni kaka oyo oyekoli.'],
    exRetry: ['Réessayer', 'Try again', 'Reintentar', 'Riprova', 'Tentar de novo', 'Erneut versuchen', 'Jaribu tena', 'Meka lisusu']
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
  function mmss(sec) { sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec / 60), s = sec % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function clock(ms) { try { return new Date(ms).toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
  function inline(s) { return esc(String(s == null ? '' : s).replace(/\*\*/g, '')); }

  /* ---------- Carte « Examen final » sur l'écran du parcours ---------- */
  function cardHtml(ctx) {
    var e = ctx.path.exam; if (!e) return '';
    if (e.passed) return '<div class="cnh-card cnh-ex-card ok"><div class="cnh-row"><span class="cnh-dom">' + icon(ctx, 'check') + '</span><div class="cnh-grow"><b>' + esc(T('exT')) + '</b><div class="cnh-sub">' + esc(T('exPassedS', { s: e.best == null ? '' : e.best })) + '</div></div></div></div>';
    if (e.missing > 0) return '<div class="cnh-card cnh-ex-card"><div class="cnh-row"><span class="cnh-dom">' + icon(ctx, 'lock') + '</span><div class="cnh-grow"><b>' + esc(T('exT')) + '</b><div class="cnh-sub">' + esc(T('exLocked', { n: e.missing })) + '</div></div></div></div>';
    var blocked = e.nextAt && e.nextAt > Date.now() && !e.inProgress;
    return '<div class="cnh-card cnh-ex-card"><div class="cnh-row"><span class="cnh-dom">' + icon(ctx, 'cap') + '</span><div class="cnh-grow"><b>' + esc(T('exT')) + '</b><div class="cnh-sub">' + esc(T('exCardS', { q: e.maxQuestions, m: e.minutes, p: e.passMark })) + '</div></div></div>' +
      '<div class="cnh-sub" style="margin:10px 0 0">' + esc(T('exTries', { a: e.attemptsUsed, b: e.attemptsMax })) + (blocked ? ' · ' + esc(T('exNextAt', { t: clock(e.nextAt) })) : '') + '</div>' +
      '<button type="button" class="cnh-btn primary block" style="margin-top:12px" data-act="exam"' + (blocked ? ' disabled' : '') + '>' + icon(ctx, 'quiz') + esc(e.inProgress ? T('exResume') : T('exGo')) + '</button></div>';
  }

  /* ---------- Écran d'examen ---------- */
  var ST = null;   // examen en cours dans cet onglet

  function lock(on) { try { document.body.style.overflow = on ? 'hidden' : ''; } catch (e) { /* ignore */ } }
  function stop() {
    if (!ST) return;
    clearInterval(ST.timer);
    document.removeEventListener('visibilitychange', ST.onVis);
    if (ST.ov) { ['copy', 'cut', 'contextmenu', 'selectstart', 'dragstart'].forEach(function (n) { ST.ov.removeEventListener(n, block); }); if (ST.ov.parentNode) ST.ov.parentNode.removeChild(ST.ov); }
    lock(false); ST = null;
  }
  function block(e) { e.preventDefault(); }
  function shell(ctx) {
    var ov = document.createElement('div');
    ov.className = 'cnh-root cnh-exo'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="cnh-exo-bar"><button type="button" class="cnh-btn ghost cnh-iconbtn" data-xo="close" aria-label="' + esc(T('exClose')) + '">' + icon(ctx, 'close') + '</button><b class="cnh-exo-t" id="cnh-exo-t">' + esc(T('exT')) + '</b><span class="cnh-exo-clock" id="cnh-exo-c" hidden></span></div>' +
      '<div class="cnh-exo-prog" id="cnh-exo-p" hidden><div class="cnh-bar"><i style="width:0"></i></div></div><div class="cnh-exo-body" id="cnh-exo-b"></div><div class="cnh-exo-foot" id="cnh-exo-f"></div>';
    document.body.appendChild(ov); lock(true);
    ['copy', 'cut', 'contextmenu', 'selectstart', 'dragstart'].forEach(function (n) { ov.addEventListener(n, block); });
    return ov;
  }
  function body(h) { var b = el('cnh-exo-b'); if (b) { b.innerHTML = h; b.scrollTop = 0; } }
  function foot(h) { var f = el('cnh-exo-f'); if (f) f.innerHTML = h || ''; }
  function setTitle(t) { var x = el('cnh-exo-t'); if (x) x.textContent = t; }
  function save() { try { if (ST) sessionStorage.setItem('cn_exam_' + ST.sid, JSON.stringify({ a: ST.ans, i: ST.i, lv: ST.leaves })); } catch (e) { /* ignore */ } }
  function notice(cls, html) { return '<div class="cnh-notice ' + cls + '">' + html + '</div>'; }

  function open(ctx) {
    stop();
    var ov = shell(ctx); ST = { ctx: ctx, ov: ov, busy: false };
    ov.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-xo]'); if (!b || !ST) return;
      var a = b.getAttribute('data-xo');
      if (a === 'close') { if (ST.sid && !ST.done) confirmLeave(); else { stop(); } }
      else if (a === 'start') begin();
      else if (a === 'opt') pick(+b.getAttribute('data-q'), +b.getAttribute('data-o'));
      else if (a === 'prev') go(ST.i - 1);
      else if (a === 'next') go(ST.i + 1);
      else if (a === 'send') trySend();
      else if (a === 'send2') send(false);
      else if (a === 'keep') render();
      else if (a === 'stay') render();
      else if (a === 'leave') stop();
      else if (a === 'cert') { var c = ctx; stop(); if (c.certificate) c.certificate(); }
      else if (a === 'done') { var c2 = ctx; stop(); if (c2.refresh) c2.refresh(); }
      else if (a === 'retry') { open(ctx); }
    });
    body('<div class="cnh-load"><div class="cnh-spin"></div><p class="cnh-sub">' + esc(T('exLoading')) + '</p></div>'); foot('');
    ctx.call('academy_study', { op: 'exam_info', pathId: ctx.path.id }).then(function (r) {
      if (!ST || ST.ov !== ov) return;
      ctx.path.exam = r.exam; intro(r.exam);
    }).catch(function (e) {
      if (!ST || ST.ov !== ov) return;
      body(notice('bad', icon(ctx, 'alert') + '<span>' + esc(ctx.errMsg(e)) + '</span>')); foot('<button type="button" class="cnh-btn block" data-xo="retry">' + esc(T('exRetry')) + '</button>');
    });
  }

  function intro(e) {
    var ctx = ST.ctx, blocked = e.nextAt && e.nextAt > Date.now() && !e.inProgress;
    var maxLeaves = 4;
    var h = '<h2 class="cnh-h cnh-h2" style="margin:0 0 10px">' + esc(T('exIntroT')) + '</h2><ul class="cnh-ex-rules">' +
      [['exR1', {}], ['exR2', { m: e.minutes }], ['exR3', { p: e.passMark, b: e.attemptsMax }], ['exR4', {}], ['exR5', { l: maxLeaves }], ['exR6', {}]].map(function (r) { return '<li>' + icon(ctx, 'check') + '<span>' + esc(T(r[0], r[1])) + '</span></li>'; }).join('') + '</ul>' +
      '<p class="cnh-sub" style="margin:12px 0 0">' + esc(T('exTries', { a: e.attemptsUsed, b: e.attemptsMax })) + '</p><div id="cnh-exo-msg"></div>';
    if (blocked) h += notice('bad', icon(ctx, 'alert') + '<span>' + esc(T('exNextAt', { t: clock(e.nextAt) })) + '</span>');
    body(h);
    foot('<button type="button" class="cnh-btn primary block" data-xo="start"' + (blocked ? ' disabled' : '') + '>' + esc(e.inProgress ? T('exResume') : T('exStart')) + '</button>');
  }

  function begin() {
    if (!ST || ST.busy) return; ST.busy = true;
    var ctx = ST.ctx, ov = ST.ov;
    body('<div class="cnh-load"><div class="cnh-spin"></div><p class="cnh-sub">' + esc(T('exLoading')) + '</p></div>'); foot('');
    ctx.call('academy_study', { op: 'exam_start', pathId: ctx.path.id }).then(function (r) {
      if (!ST || ST.ov !== ov) return;
      ST.busy = false; ST.sid = r.sessionId; ST.qs = r.questions || []; ST.maxLeaves = r.maxLeaves || 4; ST.endAt = Date.now() + (r.remainingSec || r.seconds) * 1000;
      ST.ans = new Array(ST.qs.length); ST.i = 0; ST.leaves = 0; ST.done = false;
      try { var sv = JSON.parse(sessionStorage.getItem('cn_exam_' + ST.sid) || 'null'); if (sv && sv.a && sv.a.length === ST.qs.length) { ST.ans = sv.a; ST.i = Math.min(ST.qs.length - 1, sv.i | 0); ST.leaves = sv.lv | 0; } } catch (e) { /* ignore */ }
      ST.onVis = function () { if (document.hidden && ST && !ST.done && !ST.busy) { ST.leaves++; save(); if (ST.leaves > ST.maxLeaves) send(true); } else if (ST && !ST.done) render(); };
      document.addEventListener('visibilitychange', ST.onVis);
      var c = el('cnh-exo-c'); if (c) c.hidden = false;
      var p = el('cnh-exo-p'); if (p) p.hidden = false;
      ST.timer = setInterval(tick, 1000); tick(); render();
    }).catch(function (e) {
      if (!ST || ST.ov !== ov) return;
      ST.busy = false; var m = ctx.errMsg(e);
      body('<h2 class="cnh-h cnh-h2" style="margin:0 0 10px">' + esc(T('exIntroT')) + '</h2>' + notice('bad', icon(ctx, 'alert') + '<span>' + esc(m) + '</span>'));
      foot('<button type="button" class="cnh-btn block" data-xo="close">' + esc(T('exClose')) + '</button>');
    });
  }

  function tick() {
    if (!ST || !ST.sid || ST.done) return;
    var left = (ST.endAt - Date.now()) / 1000, c = el('cnh-exo-c');
    if (c) { c.textContent = mmss(left); c.className = 'cnh-exo-clock' + (left <= 60 ? ' low' : ''); c.setAttribute('aria-label', T('exTime')); }
    if (left <= 0) send(true);
  }
  function answered() { var n = 0; for (var i = 0; i < ST.ans.length; i++) if (typeof ST.ans[i] === 'number') n++; return n; }
  function render() {
    if (!ST || !ST.qs) return;
    var ctx = ST.ctx, q = ST.qs[ST.i], n = ST.qs.length, h = '';
    setTitle(T('exQ', { a: ST.i + 1, b: n }));
    var bar = el('cnh-exo-p'); if (bar) bar.querySelector('i').style.width = Math.round(answered() / n * 100) + '%';
    if (ST.leaves > 0) h += notice('bad', icon(ctx, 'alert') + '<span>' + esc(T('exWarn', { a: ST.leaves, b: ST.maxLeaves })) + '</span>');
    h += '<p class="cnh-q-t cnh-exo-q">' + inline(q.q) + '</p>';
    q.options.forEach(function (o, oi) {
      h += '<button type="button" class="cnh-opt' + (ST.ans[ST.i] === oi ? ' on' : '') + '" data-xo="opt" data-q="' + ST.i + '" data-o="' + oi + '"><span class="k">' + String.fromCharCode(65 + oi) + '</span><span>' + inline(o) + '</span></button>';
    });
    body(h);
    var last = ST.i === n - 1;
    foot('<div class="cnh-row" style="gap:10px"><button type="button" class="cnh-btn" data-xo="prev"' + (ST.i === 0 ? ' disabled' : '') + ' style="flex:1">' + esc(T('exPrev')) + '</button>' +
      (last ? '<button type="button" class="cnh-btn primary" data-xo="send" style="flex:2">' + esc(T('exSubmit')) + '</button>' : '<button type="button" class="cnh-btn primary" data-xo="next" style="flex:2">' + esc(T('exNext')) + '</button>') + '</div>' +
      (!last ? '<button type="button" class="cnh-btn ghost block" data-xo="send" style="margin-top:6px">' + esc(T('exSubmit')) + '</button>' : ''));
  }
  function pick(q, o) { if (!ST || ST.done || q !== ST.i) return; ST.ans[q] = o; save(); render(); }
  function go(i) { if (!ST || i < 0 || i >= ST.qs.length) return; ST.i = i; save(); render(); }
  function trySend() {
    var miss = ST.qs.length - answered();
    if (!miss) { send(false); return; }
    body(notice('', icon(ST.ctx, 'alert') + '<span>' + esc(T('exSkip', { n: miss })) + '</span>'));
    foot('<button type="button" class="cnh-btn primary block" data-xo="keep">' + esc(T('exKeep')) + '</button><button type="button" class="cnh-btn block" style="margin-top:8px" data-xo="send2">' + esc(T('exSend')) + '</button>');
  }
  function confirmLeave() {
    body('<h2 class="cnh-h cnh-h2" style="margin:0 0 8px">' + esc(T('exQuit')) + '</h2><p class="cnh-sub">' + esc(T('exQuitS')) + '</p>');
    foot('<button type="button" class="cnh-btn primary block" data-xo="stay">' + esc(T('exStay')) + '</button><button type="button" class="cnh-btn block" style="margin-top:8px" data-xo="leave">' + esc(T('exLeave')) + '</button>');
  }

  function send(auto) {
    if (!ST || ST.done || ST.busy) return;
    ST.busy = true; ST.done = true; clearInterval(ST.timer);
    var ctx = ST.ctx, ov = ST.ov, sid = ST.sid, answers = ST.ans.map(function (v) { return typeof v === 'number' ? v : null; }), leaves = ST.leaves;
    body('<div class="cnh-load"><div class="cnh-spin"></div><p class="cnh-sub">' + esc(T('exSending')) + '</p></div>'); foot('');
    ctx.call('academy_study', { op: 'exam_submit', pathId: ctx.path.id, sessionId: sid, answers: answers, leaves: leaves }).then(function (r) {
      try { sessionStorage.removeItem('cn_exam_' + sid); } catch (e) { /* ignore */ }
      if (!ST || ST.ov !== ov) return; ST.busy = false;
      result(r);
    }).catch(function (e) {
      if (!ST || ST.ov !== ov) return;
      ST.busy = false; ST.done = false;
      body(notice('bad', icon(ctx, 'alert') + '<span>' + esc(ctx.errMsg(e)) + '</span>'));
      foot('<button type="button" class="cnh-btn primary block" data-xo="send2">' + esc(T('exRetry')) + '</button>');
    });
  }

  function result(r) {
    var ctx = ST.ctx, c = el('cnh-exo-c'), p = el('cnh-exo-p'); if (c) c.hidden = true; if (p) p.hidden = true;
    setTitle(T('exT'));
    var h = '<div class="cnh-score ' + (r.passed ? 'ok' : 'no') + '"><b>' + esc(r.score) + '%</b><span>' + esc(r.passed ? T('exPassT') : T('exFailT')) + '</span></div>';
    h += '<p class="cnh-sub" style="margin:0 0 12px">' + esc(T('exScore', { s: r.reason ? r.score : r.score, p: r.passMark })) + '</p>';
    if (r.reasonText) h += notice('bad', icon(ctx, 'alert') + '<span>' + esc(r.reasonText) + '</span>');
    if (r.passed) {
      ctx.path.exam = Object.assign({}, ctx.path.exam, { passed: true, best: r.score });
      if (r.xpGained && ctx.toast) ctx.toast('+' + r.xpGained + ' XP', 'success');
      body(h);
      foot('<button type="button" class="cnh-btn primary block" data-xo="cert">' + icon(ctx, 'cap') + esc(T('exGetCert')) + '</button><button type="button" class="cnh-btn block" style="margin-top:8px" data-xo="done">' + esc(T('exLater')) + '</button>');
      return;
    }
    if (r.weak && r.weak.length) h += '<div class="cnh-box"><div class="cnh-box-t">' + icon(ctx, 'book') + esc(T('exWeak')) + '</div><ul>' + r.weak.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div>';
    h += '<p class="cnh-sub">' + esc(T('exLeft', { n: r.attemptsLeft })) + (r.nextAt ? ' · ' + esc(T('exNextAt', { t: clock(r.nextAt) })) : '') + '</p><p class="cnh-hint">' + esc(T('exR6')) + '</p>';
    ctx.path.exam = Object.assign({}, ctx.path.exam, { attemptsLeft: r.attemptsLeft, nextAt: r.nextAt || 0, inProgress: false, attemptsUsed: (ctx.path.exam && ctx.path.exam.attemptsMax ? ctx.path.exam.attemptsMax : 3) - r.attemptsLeft });
    body(h);
    foot('<button type="button" class="cnh-btn primary block" data-xo="done">' + esc(T('exBack')) + '</button>');
  }

  // Fin du dernier cours : invitation à passer l'examen (le certificat n'est délivré qu'après réussite).
  function celebrate(ctx) {
    var h = '<div class="cnh-empty" style="padding:8px 0 16px"><span class="cnh-dom">' + icon(ctx, 'cap') + '</span><h3 class="cnh-h cnh-h2" style="margin:0 0 6px">' + esc(T('exDoneT')) + '</h3><p class="cnh-sub" style="margin:0">' + esc(T('exDoneS', { t: ctx.path.title })) + '</p></div>' +
      '<button type="button" class="cnh-btn primary block" data-ex="go">' + icon(ctx, 'quiz') + esc(T('exGo')) + '</button><button type="button" class="cnh-btn block" style="margin-top:10px" data-ex="later">' + esc(T('exLater')) + '</button>';
    var ov = ctx.sheet(T('exT'), h);
    ov.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-ex]'); if (!b) return;
      ctx.closeSheet();
      if (b.getAttribute('data-ex') === 'go') open(ctx); else if (ctx.refresh) ctx.refresh();
    });
  }

  window.CNAcadExam = { open: open, celebrate: celebrate, cardHtml: cardHtml, T: T, D: D, LG: LG, stop: stop };
})();
