/* academy-exams.js — Bibliothèque internationale d'examens (Académie).
   Chargé à la demande par academy-hub.js. Le serveur (api/_lib/exam-library.js) garde les documents, applique les règles d'honnêteté
   (aucun sujet inventé, chaque document porte son niveau de fiabilité et sa source) et corrige les tests : les bonnes réponses ne
   quittent jamais le serveur avant la correction.
   Écrans : pays → documents (recherche + filtres) → document (source, fichier, texte) → test chronométré → résultat corrigé. */
(function () {
  'use strict';
  if (window.CNAcadExamLib) return;

  var LG = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  // Chaque clé : [fr, en, es, it, pt, de, sw, ln]
  var D = {
    lbT: ["Bibliothèque d'examens", 'Exam library', 'Biblioteca de exámenes', 'Biblioteca degli esami', 'Biblioteca de exames', 'Prüfungsbibliothek', 'Maktaba ya mitihani', 'Bibliotɛkɛ ya ba examen'],
    lbIntro: ["Choisis un pays, puis un examen. Chaque document indique sa fiabilité et sa source. Rien n'est inventé : un sujet absent n'est pas encore publié.",
      'Pick a country, then an exam. Each document shows how reliable it is and where it comes from. Nothing is made up: a missing paper is simply not published yet.',
      'Elige un país y luego un examen. Cada documento indica su fiabilidad y su fuente. No se inventa nada: un examen ausente aún no está publicado.',
      'Scegli un paese, poi un esame. Ogni documento indica affidabilità e fonte. Niente è inventato: una prova assente non è ancora pubblicata.',
      'Escolha um país e depois um exame. Cada documento indica a fiabilidade e a fonte. Nada é inventado: uma prova ausente ainda não foi publicada.',
      'Wähle ein Land, dann eine Prüfung. Jedes Dokument zeigt Verlässlichkeit und Quelle. Nichts ist erfunden: Eine fehlende Prüfung ist noch nicht veröffentlicht.',
      'Chagua nchi, kisha mtihani. Kila hati inaonyesha uaminifu na chanzo chake. Hakuna kilichobuniwa: mtihani usiopo bado haujachapishwa.',
      'Positá mboka, sima examen. Mokanda nyonso emonisi bosolo mpe ebandeli na yango. Eloko moko te esalemi na lokuta : examen oyo ezali te naino epesami te.'],
    lbSearchC: ['Chercher un pays…', 'Search a country…', 'Buscar un país…', 'Cerca un paese…', 'Procurar um país…', 'Land suchen…', 'Tafuta nchi…', 'Luka mboka…'],
    lbDocs: ['{n} documents', '{n} documents', '{n} documentos', '{n} documenti', '{n} documentos', '{n} Dokumente', 'Hati {n}', 'Mikanda {n}'],
    lbDoc1: ['1 document', '1 document', '1 documento', '1 documento', '1 documento', '1 Dokument', 'Hati 1', 'Mokanda 1'],
    lbSoon: ['Bientôt', 'Coming soon', 'Próximamente', 'In arrivo', 'Em breve', 'Bald', 'Hivi karibuni', 'Ekoya noki'],
    lbNoCountry: ['Aucun pays trouvé.', 'No country found.', 'No se encontró ningún país.', 'Nessun paese trovato.', 'Nenhum país encontrado.', 'Kein Land gefunden.', 'Hakuna nchi iliyopatikana.', 'Mboka moko te ezwami.'],
    lbBack: ['Retour', 'Back', 'Atrás', 'Indietro', 'Voltar', 'Zurück', 'Rudi', 'Zonga'],
    lbClose: ['Fermer', 'Close', 'Cerrar', 'Chiudi', 'Fechar', 'Schließen', 'Funga', 'Kanga'],
    lbLoad: ['Chargement…', 'Loading…', 'Cargando…', 'Caricamento…', 'Carregando…', 'Wird geladen…', 'Inapakia…', 'Ezali kobanda…'],
    lbRetry: ['Réessayer', 'Try again', 'Reintentar', 'Riprova', 'Tentar de novo', 'Erneut versuchen', 'Jaribu tena', 'Meka lisusu'],
    lbSearchD: ['Chercher un sujet, une matière…', 'Search a paper or subject…', 'Buscar un examen o materia…', 'Cerca una prova o materia…', 'Procurar uma prova ou disciplina…', 'Prüfung oder Fach suchen…', 'Tafuta mtihani au somo…', 'Luka examen to matiere…'],
    lbAll: ['Tous', 'All', 'Todos', 'Tutti', 'Todos', 'Alle', 'Zote', 'Nyonso'],
    lbFExam: ['Examen', 'Exam', 'Examen', 'Esame', 'Exame', 'Prüfung', 'Mtihani', 'Examen'],
    lbFYear: ['Année', 'Year', 'Año', 'Anno', 'Ano', 'Jahr', 'Mwaka', 'Mobu'],
    lbFOption: ['Option / section', 'Option / track', 'Opción / sección', 'Indirizzo / sezione', 'Opção / secção', 'Zweig / Sektion', 'Mkondo / tawi', 'Option / section'],
    lbFSubject: ['Matière', 'Subject', 'Materia', 'Materia', 'Disciplina', 'Fach', 'Somo', 'Matiere'],
    lbFLevel: ['Niveau', 'Level', 'Nivel', 'Livello', 'Nível', 'Niveau', 'Ngazi', 'Etape'],
    lbFKind: ['Type de document', 'Document type', 'Tipo de documento', 'Tipo di documento', 'Tipo de documento', 'Dokumenttyp', 'Aina ya hati', 'Lolenge ya mokanda'],
    lbFTrust: ['Fiabilité', 'Reliability', 'Fiabilidad', 'Affidabilità', 'Fiabilidade', 'Verlässlichkeit', 'Uaminifu', 'Bosolo'],
    lbMore: ['Plus de filtres', 'More filters', 'Más filtros', 'Più filtri', 'Mais filtros', 'Mehr Filter', 'Vichujio zaidi', 'Bafiltre mosusu'],
    lbLess: ['Moins de filtres', 'Fewer filters', 'Menos filtros', 'Meno filtri', 'Menos filtros', 'Weniger Filter', 'Vichujio vichache', 'Bafiltre moke'],
    lbReset: ['Effacer les filtres', 'Clear filters', 'Borrar filtros', 'Cancella filtri', 'Limpar filtros', 'Filter löschen', 'Futa vichujio', 'Longola bafiltre'],
    lbN: ['{n} résultats', '{n} results', '{n} resultados', '{n} risultati', '{n} resultados', '{n} Ergebnisse', 'Matokeo {n}', 'Mbuma {n}'],
    lbN1: ['1 résultat', '1 result', '1 resultado', '1 risultato', '1 resultado', '1 Ergebnis', 'Tokeo 1', 'Mbuma 1'],
    lbEmptyT: ['Aucun document trouvé', 'No document found', 'Ningún documento encontrado', 'Nessun documento trovato', 'Nenhum documento encontrado', 'Kein Dokument gefunden', 'Hakuna hati iliyopatikana', 'Mokanda moko te ezwami'],
    lbEmptyS: ["Aucun document publié ne correspond. Essaie d'enlever un filtre.", 'No published document matches. Try removing a filter.', 'Ningún documento publicado coincide. Prueba quitando un filtro.',
      'Nessun documento pubblicato corrisponde. Prova a togliere un filtro.', 'Nenhum documento publicado corresponde. Tente remover um filtro.', 'Kein veröffentlichtes Dokument passt. Entferne einen Filter.',
      'Hakuna hati iliyochapishwa inayolingana. Jaribu kuondoa kichujio.', 'Mokanda moko te oyo epesami ekokani. Meka kolongola filtre.'],
    lbEmptyCT: ['Pas encore de documents pour {c}', 'No documents yet for {c}', 'Aún no hay documentos para {c}', 'Ancora nessun documento per {c}', 'Ainda sem documentos para {c}', 'Noch keine Dokumente für {c}', 'Bado hakuna hati za {c}', 'Naino mikanda ezali te mpo na {c}'],
    lbEmptyCS: ["Les examens de ce pays sont prêts à être classés, mais aucun sujet n'est publié pour le moment. Rien n'est inventé : les documents sont ajoutés un par un, après vérification.",
      "This country's exams are ready to be organised, but no paper is published yet. Nothing is made up: documents are added one by one, after checking.",
      'Los exámenes de este país están listos para clasificarse, pero aún no hay ninguno publicado. No se inventa nada: los documentos se añaden uno a uno, tras verificarlos.',
      'Gli esami di questo paese sono pronti per essere classificati, ma per ora non c\'è nessuna prova pubblicata. Niente è inventato: i documenti vengono aggiunti uno a uno, dopo verifica.',
      'Os exames deste país estão prontos para serem organizados, mas ainda não há prova publicada. Nada é inventado: os documentos são adicionados um a um, após verificação.',
      'Die Prüfungen dieses Landes sind bereit zur Einordnung, aber noch ist keine Prüfung veröffentlicht. Nichts ist erfunden: Dokumente werden einzeln nach Prüfung hinzugefügt.',
      'Mitihani ya nchi hii iko tayari kupangwa, lakini hakuna uliochapishwa bado. Hakuna kilichobuniwa: hati huongezwa moja moja baada ya kukaguliwa.',
      'Ba examen ya mboka oyo ekoki kopesama na molongo, kasi moko te epesami naino. Eloko moko te esalemi na lokuta : mikanda ekotisami moko moko sima ya kotala yango.'],
    lbMoreB: ['Voir plus', 'Show more', 'Ver más', 'Mostra altri', 'Ver mais', 'Mehr anzeigen', 'Ona zaidi', 'Tala mingi'],
    kEpreuve: ["Sujet d'examen", 'Exam paper', 'Examen', "Prova d'esame", 'Prova de exame', 'Prüfungsaufgaben', 'Karatasi ya mtihani', 'Examen'],
    kCorrige: ['Corrigé', 'Answer key', 'Solucionario', 'Soluzioni', 'Correção', 'Lösungen', 'Majibu', 'Biyano'],
    kExplication: ['Explication', 'Explanation', 'Explicación', 'Spiegazione', 'Explicação', 'Erklärung', 'Maelezo', 'Ndimbola'],
    kExercices: ['Exercices', 'Exercises', 'Ejercicios', 'Esercizi', 'Exercícios', 'Übungen', 'Mazoezi', 'Ba exercice'],
    kSimulation: ["Simulation d'examen", 'Exam simulation', 'Simulacro de examen', "Simulazione d'esame", 'Simulação de exame', 'Prüfungssimulation', 'Mazoezi ya mtihani', 'Simulation ya examen'],
    kTest: ['Test', 'Test', 'Test', 'Test', 'Teste', 'Test', 'Jaribio', 'Test'],
    tOfficial: ['Officiel vérifié', 'Official, verified', 'Oficial verificado', 'Ufficiale verificato', 'Oficial verificado', 'Offiziell geprüft', 'Rasmi, imethibitishwa', 'Officiel etalelami'],
    tSourced: ['Archive avec source', 'Archive with source', 'Archivo con fuente', 'Archivio con fonte', 'Arquivo com fonte', 'Archiv mit Quelle', 'Kumbukumbu yenye chanzo', 'Archive na ebandeli'],
    tTraining: ["Sujet d'entraînement", 'Practice paper', 'Ejercicio de práctica', 'Prova di allenamento', 'Prova de treino', 'Übungsaufgabe', 'Zoezi la mazoezi', 'Examen ya komekola'],
    tProposed: ['Correction proposée', 'Suggested answers', 'Corrección propuesta', 'Correzione proposta', 'Correção proposta', 'Lösungsvorschlag', 'Majibu yaliyopendekezwa', 'Biyano epesami'],
    tPending: ['À vérifier', 'To be verified', 'Por verificar', 'Da verificare', 'A verificar', 'Noch zu prüfen', 'Inasubiri uhakiki', 'Ekozela kotalelama'],
    tOfficialS: ["Document officiel vérifié par l'équipe, avec sa source indiquée.", 'Official document checked by the team, with its source shown.', 'Documento oficial verificado por el equipo, con su fuente indicada.',
      'Documento ufficiale verificato dal team, con la fonte indicata.', 'Documento oficial verificado pela equipa, com a fonte indicada.', 'Offizielles Dokument, vom Team geprüft, mit Quellenangabe.',
      'Hati rasmi iliyothibitishwa na timu, chanzo kimeonyeshwa.', 'Mokanda ya officiel etalelami na lisanga, ebandeli emonisami.'],
    tSourcedS: ['Archive dont la source est identifiée, sans validation officielle.', 'Archive with an identified source, without official validation.', 'Archivo con fuente identificada, sin validación oficial.',
      'Archivio con fonte identificata, senza convalida ufficiale.', 'Arquivo com fonte identificada, sem validação oficial.', 'Archiv mit bekannter Quelle, ohne offizielle Bestätigung.',
      'Kumbukumbu yenye chanzo kinachojulikana, bila uthibitisho rasmi.', 'Archive oyo ebandeli na yango eyebani, kasi ndimbola ya officiel ezali te.'],
    tTrainingS: ["Sujet écrit pour s'entraîner : ce n'est pas un sujet officiel.", 'Paper written for practice: it is not an official paper.', 'Ejercicio escrito para practicar: no es un examen oficial.',
      'Prova scritta per allenarsi: non è una prova ufficiale.', 'Prova escrita para treinar: não é uma prova oficial.', 'Zum Üben geschrieben: keine offizielle Prüfung.',
      'Zoezi lililoandikwa kwa mazoezi: si mtihani rasmi.', 'Examen ekomami mpo na komekola : ezali examen ya officiel te.'],
    tProposedS: ['Correction proposée par la plateforme : elle peut contenir des erreurs, compare avec ton professeur.', 'Answers suggested by the platform: they may contain errors, check with your teacher.',
      'Corrección propuesta por la plataforma: puede contener errores, compárala con tu profesor.', 'Correzione proposta dalla piattaforma: può contenere errori, confrontala con il tuo insegnante.',
      'Correção proposta pela plataforma: pode conter erros, compare com o seu professor.', 'Von der Plattform vorgeschlagen: kann Fehler enthalten, vergleiche mit deiner Lehrkraft.',
      'Majibu yaliyopendekezwa na jukwaa: yanaweza kuwa na makosa, linganisha na mwalimu wako.', 'Biyano epesami na plateforme : ekoki kozala na mabunga, tala elongo na molakisi na yo.'],
    tPendingS: ['En attente de vérification : à utiliser avec prudence.', 'Waiting to be verified: use with care.', 'Pendiente de verificación: úsalo con cuidado.', 'In attesa di verifica: usalo con cautela.',
      'Aguardando verificação: use com cuidado.', 'Wartet auf Prüfung: mit Vorsicht verwenden.', 'Inasubiri uhakiki: itumie kwa tahadhari.', 'Ezali kozela kotalelama : salela yango na ntembe.'],
    dSource: ['Source', 'Source', 'Fuente', 'Fonte', 'Fonte', 'Quelle', 'Chanzo', 'Ebandeli'],
    dRef: ['Référence', 'Reference', 'Referencia', 'Riferimento', 'Referência', 'Referenz', 'Rejea', 'Référence'],
    dVerified: ['Vérifié le {d}', 'Verified on {d}', 'Verificado el {d}', 'Verificato il {d}', 'Verificado em {d}', 'Geprüft am {d}', 'Imethibitishwa {d}', 'Etalelami {d}'],
    dOpenSrc: ['Voir la source', 'View the source', 'Ver la fuente', 'Vedi la fonte', 'Ver a fonte', 'Quelle ansehen', 'Angalia chanzo', 'Tala ebandeli'],
    dFile: ['Ouvrir le document', 'Open the document', 'Abrir el documento', 'Apri il documento', 'Abrir o documento', 'Dokument öffnen', 'Fungua hati', 'Fungola mokanda'],
    dSession: ['Session', 'Session', 'Sesión', 'Sessione', 'Sessão', 'Sitzung', 'Kipindi', 'Session'],
    dSeries: ['Série', 'Series', 'Serie', 'Serie', 'Série', 'Serie', 'Mfululizo', 'Série'],
    dText: ['Contenu', 'Content', 'Contenido', 'Contenuto', 'Conteúdo', 'Inhalt', 'Maudhui', 'Makambo na kati'],
    dTestT: ['Test chronométré', 'Timed test', 'Test cronometrado', 'Test a tempo', 'Teste cronometrado', 'Test mit Zeitlimit', 'Jaribio lenye muda', 'Test na ntango'],
    dTestS: ['{n} questions · {m} min. Tes réponses sont corrigées à la fin.', '{n} questions · {m} min. Your answers are marked at the end.', '{n} preguntas · {m} min. Tus respuestas se corrigen al final.',
      '{n} domande · {m} min. Le risposte vengono corrette alla fine.', '{n} perguntas · {m} min. As suas respostas são corrigidas no fim.', '{n} Fragen · {m} Min. Deine Antworten werden am Ende korrigiert.',
      'Maswali {n} · dakika {m}. Majibu yako yanasahihishwa mwishoni.', 'Mituna {n} · miniti {m}. Biyano na yo ekotalelama na suka.'],
    dStart: ['Commencer le test', 'Start the test', 'Empezar el test', 'Inizia il test', 'Começar o teste', 'Test starten', 'Anza jaribio', 'Banda test'],
    dResume: ['Reprendre le test', 'Resume the test', 'Reanudar el test', 'Riprendi il test', 'Retomar o teste', 'Test fortsetzen', 'Endelea na jaribio', 'Zongela test'],
    dBest: ['Ton meilleur score : {s} % ({a} essais)', 'Your best score: {s}% ({a} tries)', 'Tu mejor puntuación: {s} % ({a} intentos)', 'Il tuo punteggio migliore: {s}% ({a} tentativi)',
      'A sua melhor pontuação: {s}% ({a} tentativas)', 'Dein bestes Ergebnis: {s} % ({a} Versuche)', 'Alama yako bora: {s}% (majaribio {a})', 'Pointi na yo ya malamu : {s} % (mekano {a})'],
    dNoAccess: ["Ce document n'a ni fichier ni texte : il est classé ici pour référence.", 'This document has no file or text: it is listed here for reference.', 'Este documento no tiene archivo ni texto: está listado como referencia.',
      'Questo documento non ha file né testo: è elencato qui come riferimento.', 'Este documento não tem ficheiro nem texto: está listado como referência.', 'Dieses Dokument hat weder Datei noch Text: Es ist als Verweis aufgeführt.',
      'Hati hii haina faili wala maandishi: imeorodheshwa kama rejea.', 'Mokanda oyo ezali na fichier te to makomi te : etiami awa mpo na référence.'],
    qN: ['Question {a} sur {b}', 'Question {a} of {b}', 'Pregunta {a} de {b}', 'Domanda {a} di {b}', 'Pergunta {a} de {b}', 'Frage {a} von {b}', 'Swali {a} kati ya {b}', 'Motuna {a} na {b}'],
    qPrev: ['Précédent', 'Previous', 'Anterior', 'Precedente', 'Anterior', 'Zurück', 'Iliyotangulia', 'Ya liboso'],
    qNext: ['Suivant', 'Next', 'Siguiente', 'Successivo', 'Seguinte', 'Weiter', 'Inayofuata', 'Elandi'],
    qSubmit: ['Terminer le test', 'Finish the test', 'Terminar el test', 'Termina il test', 'Terminar o teste', 'Test beenden', 'Maliza jaribio', 'Suka test'],
    qSkip: ['Il reste {n} question(s) sans réponse. Terminer quand même ?', '{n} question(s) left unanswered. Finish anyway?', 'Quedan {n} pregunta(s) sin responder. ¿Terminar igualmente?',
      '{n} domanda/e senza risposta. Terminare comunque?', 'Restam {n} pergunta(s) sem resposta. Terminar mesmo assim?', '{n} Frage(n) unbeantwortet. Trotzdem beenden?',
      'Maswali {n} hayajajibiwa. Maliza hata hivyo?', 'Mituna {n} eyanolami te. Kosukisa atako boye?'],
    qKeep: ['Continuer le test', 'Keep going', 'Seguir con el test', 'Continua il test', 'Continuar o teste', 'Test fortsetzen', 'Endelea na jaribio', 'Kokoba test'],
    qSend: ['Terminer quand même', 'Finish anyway', 'Terminar igualmente', 'Termina comunque', 'Terminar mesmo assim', 'Trotzdem beenden', 'Maliza hata hivyo', 'Suka atako boye'],
    qQuit: ['Quitter le test ?', 'Leave the test?', '¿Salir del test?', 'Uscire dal test?', 'Sair do teste?', 'Test verlassen?', 'Kuacha jaribio?', 'Kobima na test?'],
    qQuitS: ['Tes réponses ne seront pas corrigées.', 'Your answers will not be marked.', 'Tus respuestas no se corregirán.', 'Le tue risposte non verranno corrette.', 'As suas respostas não serão corrigidas.',
      'Deine Antworten werden nicht korrigiert.', 'Majibu yako hayatasahihishwa.', 'Biyano na yo ekotalelama te.'],
    qStay: ['Rester', 'Stay', 'Quedarme', 'Rimani', 'Ficar', 'Bleiben', 'Baki', 'Kofanda'],
    qLeave: ['Quitter', 'Leave', 'Salir', 'Esci', 'Sair', 'Verlassen', 'Ondoka', 'Bima'],
    qTime: ['Temps restant', 'Time left', 'Tiempo restante', 'Tempo rimasto', 'Tempo restante', 'Verbleibende Zeit', 'Muda uliobaki', 'Ntango etikali'],
    qUp: ['Temps écoulé : ton test a été envoyé.', 'Time is up: your test was sent.', 'Se acabó el tiempo: tu test se envió.', 'Tempo scaduto: il test è stato inviato.', 'O tempo acabou: o seu teste foi enviado.',
      'Zeit abgelaufen: dein Test wurde gesendet.', 'Muda umeisha: jaribio lako limetumwa.', 'Ntango esili : test na yo etindami.'],
    qSending: ['Correction en cours…', 'Marking in progress…', 'Corrigiendo…', 'Correzione in corso…', 'A corrigir…', 'Wird korrigiert…', 'Inasahihishwa…', 'Ezali kotalela…'],
    qFail: ["Le test n'a pas pu être corrigé. Vérifie ta connexion : tes réponses sont gardées.", 'The test could not be marked. Check your connection: your answers are kept.',
      'No se pudo corregir el test. Revisa tu conexión: tus respuestas se conservan.', 'Impossibile correggere il test. Controlla la connessione: le risposte sono salvate.',
      'Não foi possível corrigir o teste. Verifique a ligação: as suas respostas foram guardadas.', 'Der Test konnte nicht korrigiert werden. Prüfe deine Verbindung: deine Antworten bleiben erhalten.',
      'Jaribio halikuweza kusahihishwa. Angalia mtandao: majibu yako yamehifadhiwa.', 'Test ekokaki kotalelama te. Tala internet : biyano na yo ebombami.'],
    rT: ['Résultat', 'Result', 'Resultado', 'Risultato', 'Resultado', 'Ergebnis', 'Matokeo', 'Mbuma'],
    rScore1: ['{a} bonne réponse sur {b}', '{a} correct answer out of {b}', '{a} respuesta correcta de {b}', '{a} risposta giusta su {b}', '{a} resposta certa em {b}', '{a} richtige Antwort von {b}',
      'Jibu sahihi {a} kati ya {b}', 'Eyano ya malamu {a} na {b}'],
    rScore: ['{a} bonnes réponses sur {b}', '{a} correct answers out of {b}', '{a} respuestas correctas de {b}', '{a} risposte giuste su {b}', '{a} respostas certas em {b}', '{a} richtige Antworten von {b}',
      'Majibu sahihi {a} kati ya {b}', 'Biyano ya malamu {a} na {b}'],
    rPass: ['Seuil de réussite atteint', 'Pass mark reached', 'Nota de aprobado alcanzada', 'Soglia di superamento raggiunta', 'Nota de aprovação atingida', 'Bestehensgrenze erreicht', 'Umefikia alama ya kufaulu', 'Ozwi ndelo ya kolonga'],
    rFail: ['Seuil non atteint : relis la correction, puis réessaie.', 'Pass mark not reached: read the corrections, then try again.', 'No alcanzas el aprobado: lee la corrección y vuelve a intentarlo.',
      'Soglia non raggiunta: rileggi la correzione e riprova.', 'Nota de aprovação não atingida: leia a correção e tente de novo.', 'Bestehensgrenze nicht erreicht: lies die Korrektur und versuche es erneut.',
      'Hujafikia alama ya kufaulu: soma masahihisho kisha ujaribu tena.', 'Ozwi ndelo ya kolonga te : tanga ndimbola mpe meka lisusu.'],
    rBest: ['Meilleur score : {s} % · essais : {a}', 'Best score: {s}% · tries: {a}', 'Mejor puntuación: {s} % · intentos: {a}', 'Punteggio migliore: {s}% · tentativi: {a}', 'Melhor pontuação: {s}% · tentativas: {a}',
      'Bestes Ergebnis: {s} % · Versuche: {a}', 'Alama bora: {s}% · majaribio: {a}', 'Pointi ya malamu : {s} % · mekano : {a}'],
    rYour: ['Ta réponse', 'Your answer', 'Tu respuesta', 'La tua risposta', 'A sua resposta', 'Deine Antwort', 'Jibu lako', 'Eyano na yo'],
    rRight: ['Bonne réponse', 'Correct answer', 'Respuesta correcta', 'Risposta giusta', 'Resposta certa', 'Richtige Antwort', 'Jibu sahihi', 'Eyano ya malamu'],
    rWhy: ['Explication', 'Explanation', 'Explicación', 'Spiegazione', 'Explicação', 'Erklärung', 'Maelezo', 'Ndimbola'],
    rNone: ['Sans réponse', 'No answer', 'Sin respuesta', 'Nessuna risposta', 'Sem resposta', 'Keine Antwort', 'Hakuna jibu', 'Eyano te'],
    rOk: ['Correct', 'Correct', 'Correcto', 'Corretto', 'Correto', 'Richtig', 'Sahihi', 'Malamu'],
    rAgain: ['Refaire le test', 'Take the test again', 'Repetir el test', 'Rifai il test', 'Repetir o teste', 'Test wiederholen', 'Rudia jaribio', 'Zongela test'],
    rToDoc: ['Retour au document', 'Back to the document', 'Volver al documento', 'Torna al documento', 'Voltar ao documento', 'Zurück zum Dokument', 'Rudi kwenye hati', 'Zonga na mokanda']
  };

  var KINDS = ['epreuve', 'corrige', 'explication', 'exercices', 'simulation', 'test'];
  var KIND_KEY = { epreuve: 'kEpreuve', corrige: 'kCorrige', explication: 'kExplication', exercices: 'kExercices', simulation: 'kSimulation', test: 'kTest' };
  var TRUST_KEY = { official: 'tOfficial', sourced: 'tSourced', training: 'tTraining', proposed: 'tProposed', pending: 'tPending' };
  var TRUST_NOTE = { official: 'tOfficialS', sourced: 'tSourcedS', training: 'tTrainingS', proposed: 'tProposedS', pending: 'tPendingS' };
  var TRUST_CLS = { official: 'ok', sourced: '', training: '', proposed: 'warn', pending: 'warn' };
  // Filtres affichés (dans cet ordre) : le premier est toujours visible, les autres sont repliés sous « Plus de filtres ».
  var FILTERS = [['exam', 'lbFExam'], ['year', 'lbFYear'], ['option', 'lbFOption'], ['subject', 'lbFSubject'], ['level', 'lbFLevel'], ['kind', 'lbFKind'], ['trust', 'lbFTrust']];

  function lang() { try { if (typeof currentLang !== 'undefined' && currentLang) return String(currentLang); } catch (e) { /* ignore */ } return 'fr'; }
  function li() { var i = LG.indexOf(lang()); return i < 0 ? 1 : i; }
  function T(k, v) {
    var a = D[k], s = (a && (a[li()] || a[1] || a[0])) || '';
    if (v) for (var n in v) if (Object.prototype.hasOwnProperty.call(v, n)) s = s.split('{' + n + '}').join(v[n]);
    return s;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function inline(s) { return esc(String(s == null ? '' : s).replace(/\*\*/g, '')); }
  function el(id) { return document.getElementById(id); }
  function icon(ctx, n, c) { return ctx && ctx.ic ? ctx.ic(n, c) : ''; }
  function plain(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function mmss(sec) { sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec / 60), s = sec % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function httpsOnly(u) { return /^https:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : ''; }
  function day(iso) { try { return new Date(iso).toLocaleDateString(lang(), { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } }
  function notice(cls, html) { return '<div class="cnh-notice ' + cls + '">' + html + '</div>'; }

  var ST = null;   // bibliothèque ouverte dans cet onglet

  function lock(on) { try { document.body.style.overflow = on ? 'hidden' : ''; } catch (e) { /* ignore */ } }
  function stop() {
    if (!ST) return;
    clearInterval(ST.timer);
    if (ST.ov && ST.ov.parentNode) ST.ov.parentNode.removeChild(ST.ov);
    lock(false); ST = null;
  }
  function shell(ctx) {
    var ov = document.createElement('div');
    ov.className = 'cnh-root cnh-exo cnh-lb'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="cnh-exo-bar"><button type="button" class="cnh-btn ghost cnh-iconbtn" data-lb="back" id="cnh-lb-bk" aria-label="' + esc(T('lbClose')) + '">' + icon(ctx, 'x') + '</button>' +
      '<b class="cnh-exo-t" id="cnh-lb-t">' + esc(T('lbT')) + '</b><span class="cnh-exo-clock" id="cnh-lb-c" hidden></span></div>' +
      '<div class="cnh-exo-prog" id="cnh-lb-p" hidden><div class="cnh-bar"><i style="width:0"></i></div></div><div class="cnh-exo-body" id="cnh-lb-b"></div><div class="cnh-exo-foot" id="cnh-lb-f"></div>';
    document.body.appendChild(ov); lock(true);
    return ov;
  }
  function body(h, keepScroll) { var b = el('cnh-lb-b'); if (b) { var y = b.scrollTop; b.innerHTML = h; b.scrollTop = keepScroll ? y : 0; } }
  function foot(h) { var f = el('cnh-lb-f'); if (f) f.innerHTML = h || ''; }
  function title(t) { var x = el('cnh-lb-t'); if (x) x.textContent = t; }
  function prog(a, b) { var p = el('cnh-lb-p'); if (!p) return; p.hidden = !b; var i = p.querySelector('i'); if (i) i.style.width = Math.round(a / Math.max(1, b) * 100) + '%'; }
  function clockShow(on) { var c = el('cnh-lb-c'); if (c) c.hidden = !on; }
  // Le bouton du haut ferme à l'accueil de la bibliothèque, et revient en arrière partout ailleurs.
  function setBack(home) {
    var b = el('cnh-lb-bk'); if (!b) return;
    b.innerHTML = icon(ST.ctx, home ? 'x' : 'arrow'); b.setAttribute('aria-label', T(home ? 'lbClose' : 'lbBack'));
  }
  function loading() { body('<div class="cnh-load"><div class="cnh-spin"></div><p class="cnh-sub">' + esc(T('lbLoad')) + '</p></div>'); foot(''); prog(0, 0); clockShow(false); }
  function failure(e, retry) {
    body(notice('bad', icon(ST.ctx, 'alert') + '<span>' + esc(ST.ctx.errMsg(e)) + '</span>'));
    foot('<button type="button" class="cnh-btn primary block" data-lb="' + retry + '">' + esc(T('lbRetry')) + '</button>');
  }

  /* ---------- ouverture ---------- */
  function open(ctx) {
    stop();
    var ov = shell(ctx);
    ST = { ctx: ctx, ov: ov, view: 'countries', countries: null, cq: '', iso: '', cname: '', q: '', f: {}, more: false, list: null, doc: null, test: null };
    ov.addEventListener('click', onClick);
    ov.addEventListener('input', onInput);
    ov.addEventListener('change', onChange);
    showCountries();
  }

  function onClick(e) {
    if (!ST) return;
    var b = e.target.closest && e.target.closest('[data-lb]'); if (!b) return;
    var a = b.getAttribute('data-lb');
    if (a === 'back') back();
    else if (a === 'country') pickCountry(b.getAttribute('data-iso'), b.getAttribute('data-name'));
    else if (a === 'doc') openDoc(b.getAttribute('data-id'));
    else if (a === 'morefilters') { ST.more = !ST.more; paintFilters(); }
    else if (a === 'reset') { ST.f = {}; ST.q = ''; runSearch(0); }
    else if (a === 'page') runSearch(ST.list ? ST.list.page + 1 : 0, true);
    else if (a === 'retryc') showCountries(true);
    else if (a === 'retryl') runSearch(0);
    else if (a === 'retryd') openDoc(ST.docId);
    else if (a === 'start') startTest();
    else if (a === 'opt') pick(+b.getAttribute('data-q'), +b.getAttribute('data-o'));
    else if (a === 'prev') goQ(ST.test.i - 1);
    else if (a === 'next') goQ(ST.test.i + 1);
    else if (a === 'send') trySend();
    else if (a === 'send2') sendTest(false);
    else if (a === 'keep') renderQ();
    else if (a === 'stay') renderQ();
    else if (a === 'leave') { leaveTest(); }
    else if (a === 'again') { clearSaved(); showDoc(); startTest(true); }
    else if (a === 'todoc') { clearTimer(); showDoc(); }
    else if (a === 'retrys') sendTest(false, true);
  }
  function onInput(e) {
    if (!ST) return;
    var t = e.target;
    if (t && t.id === 'cnh-lb-cq') { ST.cq = t.value; paintCountryList(); }
    else if (t && t.id === 'cnh-lb-q') {
      ST.q = t.value; clearTimeout(ST.qt);
      ST.qt = setTimeout(function () { runSearch(0); }, 350);
    }
  }
  function onChange(e) {
    if (!ST) return;
    var t = e.target, k = t && t.getAttribute && t.getAttribute('data-lbf');
    if (!k) return;
    if (t.value) ST.f[k] = t.value; else delete ST.f[k];
    runSearch(0);
  }
  function back() {
    if (!ST) return;
    var v = ST.view;
    if (v === 'countries') { stop(); return; }
    if (v === 'list') { showCountries(); return; }
    if (v === 'doc') { showList(); return; }
    if (v === 'test') { confirmLeave(); return; }
    if (v === 'result') { clearTimer(); showDoc(); return; }
  }

  /* ---------- 1. pays ---------- */
  function showCountries(force) {
    ST.view = 'countries'; setBack(true); title(T('lbT')); prog(0, 0); clockShow(false);
    if (ST.countries && !force) { paintCountries(); return; }
    loading();
    var ov = ST.ov;
    ST.ctx.call('exam_lib', { op: 'countries' }).then(function (r) {
      if (!ST || ST.ov !== ov) return;
      ST.countries = r.countries || [];
      if (ST.view === 'countries') paintCountries();
    }).catch(function (e) { if (ST && ST.ov === ov) failure(e, 'retryc'); });
  }
  function paintCountries() {
    body('<p class="cnh-sub" style="margin:0 0 14px">' + esc(T('lbIntro')) + '</p>' +
      '<input type="search" class="cnh-input" id="cnh-lb-cq" autocomplete="off" placeholder="' + esc(T('lbSearchC')) + '" value="' + esc(ST.cq) + '" style="margin:0 0 12px"><div id="cnh-lb-cl" class="cnh-xlist"></div>');
    foot('');
    paintCountryList();
  }
  function paintCountryList() {
    var host = el('cnh-lb-cl'); if (!host) return;
    var q = plain(ST.cq).trim(), ctx = ST.ctx;
    var list = (ST.countries || []).filter(function (c) { return !q || plain(c.name).indexOf(q) >= 0 || plain(c.iso) === q || (c.exams || []).some(function (x) { return plain(x).indexOf(q) >= 0; }); });
    if (!list.length) { host.innerHTML = '<div class="cnh-empty" style="padding:20px 8px"><p class="cnh-sub" style="margin:0">' + esc(T('lbNoCountry')) + '</p></div>'; return; }
    host.innerHTML = list.map(function (c) {
      var sub = c.n > 0 ? (c.n === 1 ? T('lbDoc1') : T('lbDocs', { n: c.n })) : T('lbSoon');
      var exams = (c.exams || []).slice(0, 3).join(' · ');
      return '<button type="button" class="cnh-card cnh-path" data-lb="country" data-iso="' + esc(c.iso) + '" data-name="' + esc(c.name) + '"><span class="cnh-dom"><b style="font-size:.8rem;letter-spacing:.04em">' + esc(c.iso) + '</b></span>' +
        '<span class="cnh-grow"><b style="display:block">' + esc(c.name) + '</b><span class="cnh-sub" style="display:block">' + esc(sub) + '</span>' +
        (exams ? '<span class="cnh-sub" style="display:block">' + esc(exams) + '</span>' : '') + '</span>' + icon(ctx, 'right') + '</button>';
    }).join('');
  }
  function pickCountry(iso, name) {
    if (!iso) return;
    if (ST.iso !== iso) { ST.iso = iso; ST.q = ''; ST.f = {}; ST.list = null; ST.more = false; }
    ST.cname = name || iso;
    showList();
  }

  /* ---------- 2. documents d'un pays ---------- */
  function showList() {
    ST.view = 'list'; setBack(false); title(ST.cname); prog(0, 0); clockShow(false); clearTimer();
    if (ST.list) { paintList(); return; }
    runSearch(0);
  }
  function runSearch(page, append) {
    if (!ST) return;
    var ctx = ST.ctx, ov = ST.ov, iso = ST.iso;
    if (!append) {
      // Premier chargement : on garde la barre de recherche (et le clavier) en place, seule la liste est remplacée.
      if (!el('cnh-lb-q')) loading();
      else { var lh = el('cnh-lb-list'); if (lh) lh.innerHTML = '<div class="cnh-load"><div class="cnh-spin"></div></div>'; }
    }
    var req = { op: 'search', country: iso, page: page || 0 };
    if (ST.q.trim()) req.q = ST.q.trim();
    Object.keys(ST.f).forEach(function (k) { req[k] = ST.f[k]; });
    var mine = ST.reqId = (ST.reqId || 0) + 1;
    ctx.call('exam_lib', req).then(function (r) {
      if (!ST || ST.ov !== ov || ST.reqId !== mine) return;
      var prev = append && ST.list ? ST.list.items : [];
      ST.list = { items: prev.concat(r.items || []), total: r.total || 0, page: r.page || 0, more: !!r.more, facets: r.facets || {}, country: r.country || { iso: iso, name: ST.cname } };
      if (r.country && r.country.name) { ST.cname = r.country.name; title(ST.cname); }
      if (ST.view === 'list') { if (append || el('cnh-lb-q')) paintListBody(); else paintList(); }
    }).catch(function (e) { if (ST && ST.ov === ov && ST.reqId === mine) failure(e, 'retryl'); });
  }
  function selectHtml(key, labelKey) {
    var fc = ST.list && ST.list.facets ? ST.list.facets[key] : null;
    if (!fc || (!fc.length && !ST.f[key])) return '';
    var opts = '<option value="">' + esc(T('lbAll')) + '</option>';
    var seen = {};
    fc.forEach(function (o) {
      seen[o.id] = 1;
      var name = key === 'kind' ? T(KIND_KEY[o.id] || 'kTest') : key === 'trust' ? T(TRUST_KEY[o.id] || 'tPending') : o.name;
      opts += '<option value="' + esc(o.id) + '"' + (ST.f[key] === o.id ? ' selected' : '') + '>' + esc(name) + ' (' + o.n + ')</option>';
    });
    if (ST.f[key] && !seen[ST.f[key]]) opts += '<option value="' + esc(ST.f[key]) + '" selected>' + esc(ST.f[key]) + '</option>';
    return '<label class="cnh-lb-f"><span class="cnh-sub">' + esc(T(labelKey)) + '</span><select class="cnh-input" data-lbf="' + key + '">' + opts + '</select></label>';
  }
  function paintFilters() {
    var host = el('cnh-lb-fl'); if (!host || !ST.list) return;
    var first = selectHtml(FILTERS[0][0], FILTERS[0][1]);
    var rest = FILTERS.slice(1).map(function (f) { return selectHtml(f[0], f[1]); }).join('');
    var active = Object.keys(ST.f).length > 0 || ST.q.trim() !== '';
    host.innerHTML = '<div class="cnh-lb-grid">' + first + (ST.more ? rest : '') + '</div>' +
      '<div class="cnh-row" style="gap:8px;margin:8px 0 0;flex-wrap:wrap">' +
      (rest ? '<button type="button" class="cnh-btn sm soft" data-lb="morefilters">' + esc(T(ST.more ? 'lbLess' : 'lbMore')) + '</button>' : '') +
      (active ? '<button type="button" class="cnh-btn sm ghost" data-lb="reset">' + esc(T('lbReset')) + '</button>' : '') + '</div>';
  }
  function itemHtml(it) {
    var ctx = ST.ctx;
    var meta = [it.examName || it.exam, it.year || '', it.optionName, it.subjectName, it.levelName].filter(Boolean).map(esc).join(' · ');
    return '<button type="button" class="cnh-card cnh-path cnh-lb-item" data-lb="doc" data-id="' + esc(it.id) + '"><span class="cnh-grow"><b style="display:block">' + esc(it.title) + '</b>' +
      (meta ? '<span class="cnh-sub" style="display:block">' + meta + '</span>' : '') +
      '<span class="cnh-row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><span class="cnh-pill ' + (TRUST_CLS[it.trust] || '') + '">' + esc(T(TRUST_KEY[it.trust] || 'tPending')) + '</span>' +
      '<span class="cnh-pill">' + esc(T(KIND_KEY[it.kind] || 'kTest')) + '</span>' +
      (it.qCount ? '<span class="cnh-pill">' + icon(ctx, 'clock') + esc(T('dTestT')) + '</span>' : '') + '</span></span>' + icon(ctx, 'right') + '</button>';
  }
  function paintListBody() {
    var L = ST.list, host = el('cnh-lb-list'); if (!host || !L) return;
    paintFilters();
    var cnt = el('cnh-lb-cnt'); if (cnt) cnt.textContent = L.total === 1 ? T('lbN1') : T('lbN', { n: L.total });
    if (!L.items.length) {
      var filtered = Object.keys(ST.f).length > 0 || ST.q.trim() !== '';
      host.innerHTML = '<div class="cnh-empty" style="padding:24px 8px"><span class="cnh-dom">' + icon(ST.ctx, 'book') + '</span>' +
        '<h3 class="cnh-h cnh-h2" style="margin:0 0 6px">' + esc(filtered ? T('lbEmptyT') : T('lbEmptyCT', { c: ST.cname })) + '</h3><p class="cnh-sub" style="margin:0">' + esc(filtered ? T('lbEmptyS') : T('lbEmptyCS')) + '</p></div>';
      return;
    }
    host.innerHTML = '<div class="cnh-xlist">' + L.items.map(itemHtml).join('') + '</div>' +
      (L.more ? '<button type="button" class="cnh-btn block" style="margin-top:12px" data-lb="page">' + esc(T('lbMoreB')) + '</button>' : '');
  }
  function paintList() {
    body('<input type="search" class="cnh-input" id="cnh-lb-q" autocomplete="off" placeholder="' + esc(T('lbSearchD')) + '" value="' + esc(ST.q) + '" style="margin:0 0 12px">' +
      '<div id="cnh-lb-fl"></div><p class="cnh-sub" id="cnh-lb-cnt" style="margin:12px 0 10px"></p><div id="cnh-lb-list"></div>');
    foot('');
    paintListBody();
  }

  /* ---------- 3. un document ---------- */
  function openDoc(id) {
    if (!id) return;
    ST.docId = id; ST.view = 'doc'; setBack(false); prog(0, 0); clockShow(false);
    loading();
    var ov = ST.ov;
    ST.ctx.call('exam_lib', { op: 'get', id: id }).then(function (r) {
      if (!ST || ST.ov !== ov || ST.docId !== id) return;
      ST.doc = r; showDoc();
    }).catch(function (e) { if (ST && ST.ov === ov) failure(e, 'retryd'); });
  }
  function showDoc() {
    var d = ST.doc; if (!d) { showList(); return; }
    ST.view = 'doc'; setBack(false); title(T(KIND_KEY[d.kind] || 'kTest')); prog(0, 0); clockShow(false);
    var ctx = ST.ctx, src = d.source || {}, srcUrl = httpsOnly(src.url), file = httpsOnly(d.fileUrl);
    var rows = [[T('lbFExam'), d.examName || d.exam], [T('lbFYear'), d.year || ''], [T('lbFOption'), d.optionName], [T('lbFSubject'), d.subjectName], [T('lbFLevel'), d.levelName], [T('dSession'), d.session], [T('dSeries'), d.series]]
      .filter(function (r) { return r[1]; });
    var h = '<h2 class="cnh-h cnh-h2" style="margin:0 0 8px">' + esc(d.title) + '</h2>' +
      '<div class="cnh-row" style="gap:6px;flex-wrap:wrap;margin:0 0 12px"><span class="cnh-pill ' + (TRUST_CLS[d.trust] || '') + '">' + esc(T(TRUST_KEY[d.trust] || 'tPending')) + '</span><span class="cnh-pill">' + esc(T(KIND_KEY[d.kind] || 'kTest')) + '</span></div>' +
      notice(TRUST_CLS[d.trust] === 'warn' ? 'warn' : d.trust === 'official' ? 'ok' : '', icon(ctx, d.trust === 'official' ? 'shield' : 'alert') + '<span>' + esc(T(TRUST_NOTE[d.trust] || 'tPendingS')) + '</span>');
    if (d.summary) h += '<p class="cnh-sub" style="margin:0 0 12px">' + esc(d.summary) + '</p>';
    if (rows.length) h += '<div class="cnh-lb-meta">' + rows.map(function (r) { return '<div><span class="cnh-sub">' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') + '</div>';
    if (src.name || src.ref || srcUrl) {
      h += '<div class="cnh-card" style="margin:12px 0"><div class="cnh-eyebrow" style="margin:0 0 6px">' + esc(T('dSource')) + '</div>' +
        (src.name ? '<b style="display:block">' + esc(src.name) + '</b>' : '') +
        (src.ref ? '<span class="cnh-sub" style="display:block">' + esc(T('dRef')) + ' : ' + esc(src.ref) + '</span>' : '') +
        (d.trust === 'official' && d.verifiedAt ? '<span class="cnh-sub" style="display:block">' + esc(T('dVerified', { d: day(d.verifiedAt) })) + '</span>' : '') +
        (srcUrl ? '<a class="cnh-btn sm soft" style="margin-top:10px" href="' + esc(srcUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(T('dOpenSrc')) + '</a>' : '') + '</div>';
    }
    if (file) h += '<a class="cnh-btn primary block" style="margin:0 0 12px" href="' + esc(file) + '" target="_blank" rel="noopener noreferrer">' + icon(ctx, 'book') + esc(T('dFile')) + (d.fileName ? ' · ' + esc(d.fileName) : '') + '</a>';
    if (d.body) h += '<div class="cnh-eyebrow">' + esc(T('dText')) + '</div><div class="cnh-lb-text">' + esc(d.body) + '</div>';
    if (d.questions && d.questions.length) {
      var saved = loadSaved();
      h += '<div class="cnh-card" style="margin:16px 0 0"><div class="cnh-row"><span class="cnh-dom">' + icon(ctx, 'quiz') + '</span><div class="cnh-grow"><b>' + esc(T('dTestT')) + '</b><div class="cnh-sub">' + esc(T('dTestS', { n: d.questions.length, m: d.timeLimit })) + '</div></div></div>' +
        (d.myBest ? '<p class="cnh-sub" style="margin:10px 0 0">' + esc(T('dBest', { s: d.myBest.best, a: d.myBest.attempts })) + '</p>' : '') + '</div>';
      body(h); foot('<button type="button" class="cnh-btn primary block" data-lb="start">' + icon(ctx, 'quiz') + esc(saved ? T('dResume') : T('dStart')) + '</button>');
      return;
    }
    if (!d.body && !file) h += notice('', icon(ctx, 'note') + '<span>' + esc(T('dNoAccess')) + '</span>');
    body(h); foot('');
  }

  /* ---------- 4. test chronométré ---------- */
  function skey() { return 'cn_exlib_' + (ST && ST.doc ? ST.doc.id : ''); }
  function loadSaved() {
    try {
      var v = JSON.parse(sessionStorage.getItem(skey()) || 'null');
      if (v && v.a && ST.doc && v.a.length === ST.doc.questions.length && v.endAt > Date.now() + 2000) return v;
    } catch (e) { /* ignore */ }
    return null;
  }
  function saveProgress() { try { if (ST && ST.test) sessionStorage.setItem(skey(), JSON.stringify({ a: ST.test.ans, i: ST.test.i, endAt: ST.test.endAt })); } catch (e) { /* ignore */ } }
  function clearSaved() { try { sessionStorage.removeItem(skey()); } catch (e) { /* ignore */ } }
  function clearTimer() { if (ST) { clearInterval(ST.timer); ST.timer = null; } clockShow(false); }

  function startTest(fresh) {
    var d = ST.doc; if (!d || !d.questions || !d.questions.length) return;
    var sv = fresh ? null : loadSaved(), mins = Math.max(1, d.timeLimit || Math.ceil(d.questions.length * 1.5));
    ST.test = { ans: sv ? sv.a.map(function (x) { return typeof x === 'number' ? x : null; }) : d.questions.map(function () { return null; }), i: sv ? Math.min(d.questions.length - 1, sv.i | 0) : 0, endAt: sv ? sv.endAt : Date.now() + mins * 60000, startAt: Date.now(), busy: false };
    if (sv) ST.test.startAt = sv.endAt - mins * 60000;
    ST.view = 'test'; setBack(false); clockShow(true); saveProgress();
    clearInterval(ST.timer); ST.timer = setInterval(tick, 1000); tick(); renderQ();
  }
  function tick() {
    if (!ST || !ST.test || ST.view !== 'test') return;
    var left = (ST.test.endAt - Date.now()) / 1000, c = el('cnh-lb-c');
    if (c) { c.textContent = mmss(left); c.className = 'cnh-exo-clock' + (left <= 60 ? ' low' : ''); c.setAttribute('aria-label', T('qTime')); }
    if (left <= 0) { ST.test.timeUp = true; sendTest(true); }
  }
  function answered() { var n = 0, a = ST.test.ans; for (var i = 0; i < a.length; i++) if (typeof a[i] === 'number') n++; return n; }
  function renderQ() {
    if (!ST || !ST.test) return;
    ST.view = 'test'; setBack(false);
    var d = ST.doc, t = ST.test, q = d.questions[t.i], n = d.questions.length, h = '';
    title(T('qN', { a: t.i + 1, b: n })); prog(answered(), n); clockShow(true);
    h += '<p class="cnh-q-t cnh-exo-q">' + inline(q.q) + '</p>';
    q.options.forEach(function (o, oi) {
      h += '<button type="button" class="cnh-opt' + (t.ans[t.i] === oi ? ' on' : '') + '" data-lb="opt" data-q="' + t.i + '" data-o="' + oi + '"><span class="k">' + String.fromCharCode(65 + oi) + '</span><span>' + inline(o) + '</span></button>';
    });
    body(h);
    var last = t.i === n - 1;
    foot('<div class="cnh-row" style="gap:10px"><button type="button" class="cnh-btn" data-lb="prev"' + (t.i === 0 ? ' disabled' : '') + ' style="flex:1">' + esc(T('qPrev')) + '</button>' +
      (last ? '<button type="button" class="cnh-btn primary" data-lb="send" style="flex:2">' + esc(T('qSubmit')) + '</button>' : '<button type="button" class="cnh-btn primary" data-lb="next" style="flex:2">' + esc(T('qNext')) + '</button>') + '</div>' +
      (!last ? '<button type="button" class="cnh-btn ghost block" data-lb="send" style="margin-top:6px">' + esc(T('qSubmit')) + '</button>' : ''));
  }
  function pick(q, o) { if (!ST || !ST.test || ST.test.busy || q !== ST.test.i) return; ST.test.ans[q] = o; saveProgress(); renderQ(); }
  function goQ(i) { if (!ST || !ST.test || i < 0 || i >= ST.doc.questions.length) return; ST.test.i = i; saveProgress(); renderQ(); }
  function trySend() {
    var miss = ST.doc.questions.length - answered();
    if (!miss) { sendTest(false); return; }
    body(notice('', icon(ST.ctx, 'alert') + '<span>' + esc(T('qSkip', { n: miss })) + '</span>'));
    foot('<button type="button" class="cnh-btn primary block" data-lb="keep">' + esc(T('qKeep')) + '</button><button type="button" class="cnh-btn block" style="margin-top:8px" data-lb="send2">' + esc(T('qSend')) + '</button>');
  }
  function confirmLeave() {
    body('<h2 class="cnh-h cnh-h2" style="margin:0 0 8px">' + esc(T('qQuit')) + '</h2><p class="cnh-sub">' + esc(T('qQuitS')) + '</p>');
    foot('<button type="button" class="cnh-btn primary block" data-lb="stay">' + esc(T('qStay')) + '</button><button type="button" class="cnh-btn block" style="margin-top:8px" data-lb="leave">' + esc(T('qLeave')) + '</button>');
  }
  function leaveTest() { clearTimer(); if (ST) ST.test = null; showDoc(); }

  // Envoi au serveur. En cas de coupure réseau, les réponses restent en mémoire : on propose de réessayer, rien n'est perdu.
  function sendTest(auto, retry) {
    if (!ST || !ST.test || ST.test.busy) return;
    var t = ST.test, ctx = ST.ctx, ov = ST.ov, d = ST.doc;
    t.busy = true; clearInterval(ST.timer); ST.timer = null; clockShow(false);
    body('<div class="cnh-load"><div class="cnh-spin"></div><p class="cnh-sub">' + esc(T('qSending')) + '</p></div>'); foot('');
    var answers = []; for (var ai = 0; ai < d.questions.length; ai++) answers.push(typeof t.ans[ai] === 'number' ? t.ans[ai] : -1);
    var elapsed = Math.max(0, Math.round((Math.min(Date.now(), t.endAt) - t.startAt) / 1000));
    ctx.call('exam_lib', { op: 'grade', id: d.id, answers: answers, elapsedSec: elapsed }).then(function (r) {
      if (!ST || ST.ov !== ov) return;
      t.busy = false; clearSaved();
      d.myBest = { best: r.best, attempts: r.attempts };
      showResult(r, answers, !!t.timeUp);
    }).catch(function (e) {
      if (!ST || ST.ov !== ov) return;
      t.busy = false;
      body(notice('bad', icon(ctx, 'alert') + '<span>' + esc(T('qFail')) + '</span>'));
      foot('<button type="button" class="cnh-btn primary block" data-lb="retrys">' + esc(T('lbRetry')) + '</button>');
    });
  }

  /* ---------- 5. résultat corrigé ---------- */
  function showResult(r, answers, timeUp) {
    ST.view = 'result'; setBack(false); title(T('rT')); prog(0, 0);
    var ctx = ST.ctx, d = ST.doc, h = '';
    if (timeUp) h += notice('warn', icon(ctx, 'clock') + '<span>' + esc(T('qUp')) + '</span>');
    h += '<div class="cnh-empty" style="padding:6px 0 14px"><span class="cnh-dom">' + icon(ctx, r.passed ? 'check' : 'book') + '</span>' +
      '<div class="cnh-score" style="margin:4px 0 8px"><b>' + esc(String(r.scorePct)) + ' %</b></div><p class="cnh-sub" style="margin:0 0 6px">' + esc(T(r.correct === 1 || (r.correct === 0 && lang() === 'fr') ? 'rScore1' : 'rScore', { a: r.correct, b: r.total })) + '</p>' +
      '<p class="cnh-sub" style="margin:0 0 6px"><b>' + esc(T(r.passed ? 'rPass' : 'rFail')) + '</b></p><p class="cnh-sub" style="margin:0">' + esc(T('rBest', { s: r.best, a: r.attempts })) + '</p></div>';
    (r.review || []).forEach(function (rv, i) {
      var q = d.questions[i]; if (!q) return;
      var mine = answers[i], hasMine = typeof mine === 'number' && mine >= 0 && mine < q.options.length;
      h += '<div class="cnh-card cnh-lb-rev ' + (rv.ok ? 'ok' : 'ko') + '"><div class="cnh-eyebrow" style="margin:0 0 6px">' + esc(T('qN', { a: i + 1, b: r.total })) + (rv.ok ? ' · ' + esc(T('rOk')) : '') + '</div>' +
        '<p class="cnh-q-t" style="margin:0 0 8px">' + inline(q.q) + '</p>';
      if (rv.ok) h += '<div class="cnh-opt good"><span class="k">' + icon(ctx, 'check') + '</span><span>' + inline(q.options[mine]) + '</span></div>';
      else {
        h += '<div class="cnh-opt bad"><span class="k">' + icon(ctx, 'x') + '</span><span><span class="cnh-sub" style="display:block">' + esc(T('rYour')) + '</span>' + (hasMine ? inline(q.options[mine]) : esc(T('rNone'))) + '</span></div>';
        if (typeof rv.answer === 'number' && q.options[rv.answer] !== undefined) h += '<div class="cnh-opt good"><span class="k">' + icon(ctx, 'check') + '</span><span><span class="cnh-sub" style="display:block">' + esc(T('rRight')) + '</span>' + inline(q.options[rv.answer]) + '</span></div>';
      }
      if (rv.why) h += '<p class="cnh-sub" style="margin:8px 0 0"><b>' + esc(T('rWhy')) + ' :</b> ' + inline(rv.why) + '</p>';
      h += '</div>';
    });
    body(h);
    foot('<button type="button" class="cnh-btn primary block" data-lb="again">' + icon(ctx, 'refresh') + esc(T('rAgain')) + '</button><button type="button" class="cnh-btn block" style="margin-top:10px" data-lb="todoc">' + esc(T('rToDoc')) + '</button>');
  }

  window.CNAcadExamLib = { open: open, stop: stop, T: T, D: D, LG: LG };
})();
