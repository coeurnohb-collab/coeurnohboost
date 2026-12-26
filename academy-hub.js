/* =====================================================================
   academy-hub.js — Académie : espace « Auto-études » (IA), étudiants, cartes de cours
   Chargé par stability.js après script.js. N'écrase rien d'important : il ajoute un onglet
   à l'Académie et remplace trois affichages (liste des cours, mes cours, liste des étudiants).

   - Toute l'IA, les quotas, les notes de quiz et l'abonnement « Plus » sont décidés par le
     SERVEUR (api/payments-actions.js, actions academy_study et academy_students).
     Ce fichier n'affiche que ce que le serveur renvoie et ne déplace jamais d'argent.
   - Tout texte venant de l'IA ou d'une personne passe par esc() ou par md() (qui échappe d'abord).
   ===================================================================== */
(function () {
  'use strict';
  if (window.__cnHub) return;
  window.__cnHub = true;

  /* ---------------------------- Textes ---------------------------- */
  var HX = {
    fr: {
      tab: 'Auto-études', loginT: 'Étudie à ton rythme avec un tuteur personnel', loginS: 'Connecte-toi pour créer ton premier parcours personnalisé.', loginB: 'Se connecter',
      sStreak: 'Série', sXp: 'Points', sDone: 'Leçons', days: '{n} j',
      planFree: 'Version gratuite', planPlus: 'Académie Plus', plusUntil: "Actif jusqu'au {d}",
      plusLeft1: '1 jour restant', plusLeftN: '{n} jours restants', extendBtn: 'Prolonger mon accès', extendT: 'Mon abonnement Académie Plus',
      extendNote: "Ton accès court jusqu'au {d}. Ce que tu ajoutes s'AJOUTE à ta période restante : tu ne perds aucun jour.", extendSel: 'Prolonger pour {p} $',
      newEnd: "Nouvelle fin d'accès : {d}", plusExt: 'Accès prolongé jusqu\'au {d}.', plusExpired: 'Ton accès Plus a pris fin le {d}. Tu peux le renouveler quand tu veux.', myPerks: 'Mes avantages', goPlus: 'Passer à Plus',
      mLessons: 'Leçons d\'aujourd\'hui', mTutor: 'Questions au tuteur', mPaths: 'Parcours',
      resume: 'Reprendre', myPaths: 'Mes parcours', newPath: 'Nouveau parcours', newPathS: 'Choisis un domaine : ton tuteur construit un parcours sur mesure.',
      noPaths: 'Tu n\'as pas encore de parcours. Choisis un domaine ci-dessous pour commencer.', lessonsN: '{a}/{b} leçons', topicsN: '{n} sujets',
      createT: 'Ton parcours sur mesure', learnQ: 'Que veux-tu apprendre ?', learnPh: 'Ex. : Python, anglais des affaires…', popular: 'Idées de sujets',
      levelQ: 'Ton niveau', lv1: 'Débutant', lv2: 'Intermédiaire', lv3: 'Avancé', goalQ: 'Ton objectif (facultatif)', goalPh: 'Ex. : réussir mon examen en décembre, trouver un emploi…',
      hoursQ: 'Temps disponible par semaine', hoursV: '{n} h / semaine', createBtn: 'Créer mon parcours', advT: 'Options avancées', advS: 'Façon d’apprendre, objectif, rythme', lv1H: 'Je pars de zéro', lv2H: 'Je connais les bases', lv3H: 'Je veux approfondir', compact: 'Version gratuite : parcours compact (4 modules maximum). Académie Plus débloque les parcours complets.',
      c1: 'Analyse de ton objectif…', c2: 'Choix des notions importantes…', c3: 'Organisation en modules…', c4: 'Dernières vérifications…', creatingS: 'Cela prend 15 à 40 secondes.',
      back: 'Retour', outcomes: 'À la fin, tu sauras', pathProg: 'Progression', start: 'Commencer', continueL: 'Continuer : {t}', allDone: 'Parcours terminé, bravo !', delPath: 'Supprimer ce parcours', delConfirm: 'Supprimer ce parcours et toute sa progression ?', moduleN: 'Module {n}', ready: 'Prête', toGen: 'Sera préparée à ton premier passage',
      lessonOf: 'Leçon {a} sur {b}', prep: 'Ton tuteur prépare la leçon…', prepS: 'La première fois, cela prend 15 à 40 secondes. Ensuite elle est enregistrée et s\'ouvre tout de suite.',
      keyT: 'À retenir', exT: 'Exemple', exerciseT: 'À toi de jouer', hint: 'Indice', solution: 'Voir la correction', cardsT: 'Flashcards', flipHint: 'Touche la carte pour la retourner', prevC: 'Précédente', nextC: 'Suivante',
      quizT: 'Quiz de la leçon', validate: 'Valider mes réponses', retry: 'Refaire le quiz', scoreOk: 'Bravo ! {n} %', scoreNo: '{n} % — relis la leçon puis réessaie (il faut {p} %).', answerAll: 'Réponds à toutes les questions.',
      complete: 'Terminer la leçon', completed: 'Leçon terminée', nextL: 'Suivante', askT: 'Tuteur', gained: '+{n} points', streakNow: 'Série : {n} jour(s)',
      tutorT: 'Ton tuteur', tutorPh: 'Pose ta question…', tutorHi: 'Bonjour ! Je suis ton tuteur. Pose-moi une question sur cette leçon, demande un exemple ou un exercice supplémentaire.', send: 'Envoyer',
      plusT: 'Académie Plus', plusS: 'Apprends sans te limiter : parcours complets, plus de leçons et de questions chaque jour.', pFree: 'Gratuit', pPlus: 'Plus',
      lim1: '{n} leçon(s) / jour', lim2: '{n} question(s) au tuteur / jour', lim3: '{n} parcours', lim4: 'Parcours complets (8 modules)', lim5: 'Parcours compact (4 modules)', perMonth: 'pour {d} jours', activate: 'Activer pour {p} $', balance: 'Ton solde : {b} $',
      plusOn: 'Académie Plus est activé. Bonnes études !', recharge: 'Recharger mon portefeuille', plusNA: "L'abonnement n'est pas disponible pour le moment.",
      aiOff: "Le tuteur n'est pas encore activé sur cette application. Tu peux déjà explorer, mais la création de parcours sera possible dès que l'administrateur l'aura configuré.", closed: 'Les auto-études sont momentanément fermées.',
      fail: 'Une erreur est survenue. Réessaie dans un instant.', slow: "Le tuteur met trop de temps à répondre. Réessaie dans un instant.", retryB: 'Réessayer', loadFail: 'Impossible de charger pour le moment.', close: 'Fermer',
      stuT: 'Étudiants', stuCount: 'Inscrits', stuAvg: 'Progression moyenne', stuFin: 'Ont terminé', stuPaid: 'Payé par les étudiants', stuSearch: 'Rechercher un étudiant', fAll: 'Tous', fRun: 'En cours', fFin: 'Terminés', fNew: 'Pas commencé',
      stuEmpty: 'Aucun étudiant pour le moment', stuEmptyS: 'Partage le lien de ton cours : chaque inscription apparaîtra ici avec sa progression.', stuNone: 'Aucun résultat.', cert: 'Certificat', freeW: 'Gratuit', joined: 'Inscrit le {d}', chapN: '{a}/{b} chapitres',
      allC: 'Tous', chaptersN: '{n} chapitres', chapterOne: '{n} chapitre', studentsN: '{n} inscrits', studentOne: '{n} inscrit', cont: 'Continuer', myEmpty: "Tu n'es inscrit(e) à aucun cours pour l'instant.", myEmptyB: 'Découvrir les cours', myLogin: 'Connecte-toi pour voir tes cours.', emptyCourses: 'Aucun cours dans cette catégorie pour le moment.',
      cEnrolled: 'Cours suivis', cRunning: 'En cours', cFinished: 'Terminés', byOwner: 'par {n}',
      catsT: 'Explore les domaines', catsS: 'Choisis une catégorie, puis un domaine, puis ton sujet.', groupsN: '{n} domaines', pickDomain: 'Choisis un domaine', pickTopic: 'Choisis ton sujet', searchG: 'Rechercher un domaine', searchAll: 'Rechercher un domaine, un métier, une langue…', resG: 'Domaines', resT: 'Sujets', ownCreate: "Ton domaine n'est pas dans la liste ?", ownCreateS: "Écris-le : l'Académie crée un cours sur ton sujet exact.", ownCreateB: 'Créer un cours sur « {q} »', pickCatT: 'Dans quel domaine ranger « {q} » ?', pickCatS: 'Choisis la boîte la plus proche. Ton cours sera créé sur ton sujet exact.', searchT: 'Rechercher un sujet', noResult: 'Aucun résultat.',
      otherT: 'Un autre sujet', otherS: 'Écris exactement ce que tu veux apprendre.', contB: 'Continuer', createS: 'Un parcours détaillé, adapté à ton niveau et à ton temps.',
      lv1L: 'Débutant (A1–A2)', lv2L: 'Intermédiaire (B1–B2)', lv3L: 'Avancé (C1–C2)', levelQL: 'Ton niveau (échelle CECRL)',
      styleQ: 'Ta façon d\'apprendre', st1: 'Équilibré', st2: 'Pratique', st3: 'Théorie', st4: 'Examen', stH_balanced: 'Explications claires et exercices en proportion égale.', stH_practice: 'Moins de théorie, beaucoup d\'exercices et de cas concrets.', stH_theory: 'Comprendre en profondeur les principes et les raisons.', stH_exam: 'Points clés, sujets types, pièges et méthode pour réussir une épreuve.',
      accClosedB: 'Fermé', accClosedT: 'Cette catégorie est momentanément fermée.', accPlusT: 'Réservé aux membres Plus', accPlusS: 'Passe à Académie Plus pour accéder à cette catégorie et à tous ses domaines.',
      accPaidT: 'Catégorie premium', accPaidS: 'Débloque-la une fois pour {p} $ : accès pendant {d} jours à tous ses domaines.', accUnlock: 'Débloquer pour {p} $', accActive: 'Accès actif jusqu\'au {d}',
      unlockConfirm: 'Débloquer « {c} » pour {p} $ ? Ce montant sera débité de ton portefeuille.', unlocked: 'Catégorie débloquée. Bonne étude !',
      trialT: 'Essai gratuit', trialS: '{a} leçons et {b} questions au tuteur offertes pour découvrir la méthode. Ensuite, choisis la formule qui te convient.', trialLessons: 'Leçons offertes', trialTutor: 'Questions offertes', trialOver: 'Ton essai gratuit est terminé. Choisis une formule pour continuer à étudier.', seeOffers: 'Voir les formules', dailyLessons: "Leçons aujourd'hui", dailyTutor: "Questions aujourd'hui",
      ownPh: 'Écris ton sujet…', deleted: 'Parcours supprimé.', formS: 'Un programme détaillé, construit pour ton niveau et ton temps disponible.', freeNote: 'Essai gratuit : {a} leçons et {b} questions au tuteur offertes. Ensuite, une formule est nécessaire.',
      plansT: "Formules d'étude", plansS: "Des cours complets, sans limite de sujet, avec un tuteur à chaque leçon. Choisis la durée qui te convient.", pk1: 'Parcours complets : jusqu\'à 12 modules et 72 leçons', pk2: '{a} leçons et {b} questions au tuteur par jour', pk3: "Jusqu'à {n} parcours en parallèle", pk4: 'Quiz corrigés, flashcards, notes personnelles et attestation de parcours', pk5: "Tous les domaines ouverts à l'abonnement",
      pMonth: '1 mois', pQuarter: '3 mois (trimestre)', pSemester: '6 mois (semestre)', pYear: '1 an', perMo: 'soit {p} $ par mois', bestV: 'Meilleur prix', activateSel: 'Activer pour {p} $', daysN: '{n} jours',
      notesT: 'Mes notes', notesPh: 'Écris ce que tu veux retenir de cette leçon…', notesSaved: 'Notes enregistrées', reviewB: 'Réviser les flashcards', reviewT: 'Révision', reviewEmpty: "Ouvre quelques leçons : leurs flashcards apparaîtront ici pour réviser.", cardN: 'Carte {a} sur {b}', shuffleB: 'Mélanger',
      certB: 'Mon certificat', attestB: "Attestation de parcours", attestT: 'Attestation de suivi', attestBody: 'atteste avoir suivi et terminé le parcours', attestMeta: '{n} leçons · niveau {l}', attestDate: 'Délivrée le {d}', attestPrint: 'Imprimer ou enregistrer en PDF', attestNote: "Document de suivi personnel délivré par l'Académie. Ce n'est pas un diplôme officiel.",
      paywallT: 'Ton essai gratuit est terminé', paywallS: 'Continue à étudier avec une formule : cours complets, tuteur disponible chaque jour, sans limite de sujet.',
      listen: 'Écouter', saveL: 'Enregistrer', savedL: 'Enregistré', exportL: 'Exporter', exportT: 'Exporter la leçon', savedT: 'Cours enregistrés', savedRow: 'Cours enregistrés', savedRowS: '{n} sur cet appareil, lisibles sans connexion',
      savedS: "Ces cours sont gardés sur ton téléphone et s'ouvrent même sans connexion.", savedEmpty: "Aucun cours enregistré pour l'instant. Touche « Enregistrer » dans une leçon pour la garder sur ton téléphone, même sans connexion.",
      savedOk: 'Cours enregistré sur cet appareil.', savedRemoved: 'Cours retiré des enregistrés.', savedFull: "Espace plein sur cet appareil : retire d'anciens cours enregistrés.", savedOffline: 'Hors connexion : voici la copie enregistrée.', remove: 'Retirer',
      exPdf: 'PDF (imprimer ou enregistrer)', exPdfS: "Dans la fenêtre d'impression, choisis « Enregistrer au format PDF ».", exFile: 'Fichier de cours', exFileS: 'Une page à garder, partager ou ouvrir sans connexion.', exCopy: 'Copier le texte', exCopyS: 'Pour le coller dans tes notes ou un message.', exShare: 'Partager', exShareS: 'Envoyer le cours à un ami ou à une application.',
      copied: 'Texte copié.', printFail: "Impression indisponible ici : le fichier de cours est téléchargé à la place.", dlOk: 'Fichier de cours téléchargé.', docFoot: "Cours généré par l'Académie. À vérifier avec d'autres sources pour un usage officiel.",
      vocabT: 'Vocabulaire', phrasesT: 'Phrases à écouter et répéter', tableT: 'Tableau', mnemoT: 'Astuce de mémorisation', summaryT: 'Résumé de la leçon', termT: 'Terme', meaningT: 'Sens', phoneticT: 'Prononciation', exampleT: 'Exemple', phraseT: 'Phrase',
      speed: 'Vitesse', voiceBtn: 'Voix', slow: 'Lent', normal: 'Normal', hideTr: 'Masquer les traductions', repeatB: 'Répéter la phrase', listening: "Je t'écoute… dis la phrase.", heard: 'Entendu', pronOk: 'Très bien !', pronMid: 'Bien, continue.', pronLow: 'Réessaie en articulant.',
      micDenied: "Le micro est refusé. Autorise-le dans les réglages du navigateur pour ce site.", noSpeech: "Je n'ai rien entendu. Réessaie plus près du micro.", recFail: "La reconnaissance vocale n'est pas disponible ici.", noRec: "Le micro n'est pas disponible dans ce navigateur. Ouvre l'application dans Chrome ou Safari pour t'entraîner à prononcer.",
      ttsNo: "La lecture vocale n'est pas disponible sur ce navigateur.", noVoice: "Aucune voix « {l} » sur cet appareil : la prononciation peut être approximative. Installe-la dans Réglages, Langue, Synthèse vocale."
    },
    en: {
      tab: 'Self-study', loginT: 'Study at your own pace with a personal tutor', loginS: 'Sign in to create your first personalised learning path.', loginB: 'Sign in',
      sStreak: 'Streak', sXp: 'Points', sDone: 'Lessons', days: '{n} d',
      planFree: 'Free plan', planPlus: 'Academy Plus', plusUntil: 'Active until {d}',
      plusLeft1: '1 day left', plusLeftN: '{n} days left', extendBtn: 'Extend my access', extendT: 'My Academy Plus subscription',
      extendNote: 'Your access runs until {d}. Whatever you add is ADDED to your remaining time: you lose no day.', extendSel: 'Extend for {p} $',
      newEnd: 'New access end: {d}', plusExt: 'Access extended until {d}.', plusExpired: 'Your Plus access ended on {d}. You can renew it any time.', myPerks: 'My benefits', goPlus: 'Upgrade to Plus',
      mLessons: "Today's lessons", mTutor: 'Tutor questions', mPaths: 'Paths',
      resume: 'Resume', myPaths: 'My paths', newPath: 'New path', newPathS: 'Pick a field: your tutor builds a path made for you.',
      noPaths: "You don't have a path yet. Pick a field below to get started.", lessonsN: '{a}/{b} lessons', topicsN: '{n} topics',
      createT: 'Your tailor-made path', learnQ: 'What do you want to learn?', learnPh: 'E.g. Python, business English…', popular: 'Topic ideas',
      levelQ: 'Your level', lv1: 'Beginner', lv2: 'Intermediate', lv3: 'Advanced', goalQ: 'Your goal (optional)', goalPh: 'E.g. pass my exam in December, get a job…',
      hoursQ: 'Time available per week', hoursV: '{n} h / week', createBtn: 'Create my path', advT: 'Advanced options', advS: 'Learning style, goal, pace', lv1H: 'I am starting from zero', lv2H: 'I know the basics', lv3H: 'I want to go deeper', compact: 'Free plan: compact path (4 modules max). Academy Plus unlocks full paths.',
      c1: 'Analysing your goal…', c2: 'Choosing the key concepts…', c3: 'Organising modules…', c4: 'Final checks…', creatingS: 'This takes 15 to 40 seconds.',
      back: 'Back', outcomes: 'By the end you will be able to', pathProg: 'Progress', start: 'Start', continueL: 'Continue: {t}', allDone: 'Path completed, well done!', delPath: 'Delete this path', delConfirm: 'Delete this path and all its progress?', moduleN: 'Module {n}', ready: 'Ready', toGen: 'Will be prepared when you open it',
      lessonOf: 'Lesson {a} of {b}', prep: 'Your tutor is preparing the lesson…', prepS: 'The first time takes 15 to 40 seconds. Then it is saved and opens instantly.',
      keyT: 'Key points', exT: 'Example', exerciseT: 'Your turn', hint: 'Hint', solution: 'Show the answer', cardsT: 'Flashcards', flipHint: 'Tap the card to flip it', prevC: 'Previous', nextC: 'Next',
      quizT: 'Lesson quiz', validate: 'Check my answers', retry: 'Retake the quiz', scoreOk: 'Well done! {n} %', scoreNo: '{n} % — reread the lesson and try again ({p} % needed).', answerAll: 'Answer every question.',
      complete: 'Finish lesson', completed: 'Lesson completed', nextL: 'Next', askT: 'Tutor', gained: '+{n} points', streakNow: 'Streak: {n} day(s)',
      tutorT: 'Your tutor', tutorPh: 'Ask your question…', tutorHi: 'Hello! I am your tutor. Ask me about this lesson, or request another example or exercise.', send: 'Send',
      plusT: 'Academy Plus', plusS: 'Learn without limits: full paths, more lessons and questions every day.', pFree: 'Free', pPlus: 'Plus',
      lim1: '{n} lesson(s) / day', lim2: '{n} tutor question(s) / day', lim3: '{n} path(s)', lim4: 'Full paths (8 modules)', lim5: 'Compact path (4 modules)', perMonth: 'for {d} days', activate: 'Activate for {p} $', balance: 'Your balance: {b} $',
      plusOn: 'Academy Plus is active. Happy studying!', recharge: 'Top up my wallet', plusNA: 'The subscription is not available right now.',
      aiOff: 'The tutor is not enabled on this app yet. You can explore, but creating paths will work once the administrator sets it up.', closed: 'Self-study is temporarily closed.',
      fail: 'Something went wrong. Please try again in a moment.', slow: 'The tutor is taking too long. Please try again in a moment.', retryB: 'Try again', loadFail: 'Could not load right now.', close: 'Close',
      stuT: 'Students', stuCount: 'Enrolled', stuAvg: 'Average progress', stuFin: 'Finished', stuPaid: 'Paid by students', stuSearch: 'Search a student', fAll: 'All', fRun: 'In progress', fFin: 'Finished', fNew: 'Not started',
      stuEmpty: 'No students yet', stuEmptyS: 'Share your course link: every enrolment will appear here with its progress.', stuNone: 'No result.', cert: 'Certificate', freeW: 'Free', joined: 'Enrolled on {d}', chapN: '{a}/{b} chapters',
      allC: 'All', chaptersN: '{n} chapters', chapterOne: '{n} chapter', studentsN: '{n} enrolled', studentOne: '{n} enrolled', cont: 'Continue', myEmpty: "You're not enrolled in any course yet.", myEmptyB: 'Browse courses', myLogin: 'Sign in to see your courses.', emptyCourses: 'No course in this category yet.',
      cEnrolled: 'Courses followed', cRunning: 'In progress', cFinished: 'Finished', byOwner: 'by {n}',
      catsT: 'Explore the fields', catsS: 'Pick a category, then a field, then your topic.', groupsN: '{n} fields', pickDomain: 'Pick a field', pickTopic: 'Pick your topic', searchG: 'Search a field', searchT: 'Search a topic', searchAll: 'Search a field, a trade, a language…', resG: 'Fields', resT: 'Topics', ownCreate: 'Your field is not in the list?', ownCreateS: 'Type it: the Academy builds a course on your exact subject.', ownCreateB: 'Create a course on “{q}”', pickCatT: 'Which category fits “{q}”?', pickCatS: 'Pick the closest box. Your course will be built on your exact subject.', noResult: 'No result.',
      otherT: 'Another topic', otherS: 'Write exactly what you want to learn.', contB: 'Continue', createS: 'A detailed path, adapted to your level and your time.',
      lv1L: 'Beginner (A1–A2)', lv2L: 'Intermediate (B1–B2)', lv3L: 'Advanced (C1–C2)', levelQL: 'Your level (CEFR scale)',
      styleQ: 'How you like to learn', st1: 'Balanced', st2: 'Practical', st3: 'Theory', st4: 'Exam', stH_balanced: 'Clear explanations and exercises in equal measure.', stH_practice: 'Less theory, plenty of exercises and real cases.', stH_theory: 'Understand principles and reasons in depth.', stH_exam: 'Key points, typical questions, pitfalls and method to pass a test.',
      accClosedB: 'Closed', accClosedT: 'This category is temporarily closed.', accPlusT: 'Plus members only', accPlusS: 'Upgrade to Academy Plus to access this category and all its fields.',
      accPaidT: 'Premium category', accPaidS: 'Unlock it once for {p} $: access for {d} days to all its fields.', accUnlock: 'Unlock for {p} $', accActive: 'Access active until {d}',
      unlockConfirm: 'Unlock "{c}" for {p} $? This amount will be taken from your wallet.', unlocked: 'Category unlocked. Happy studying!',
      trialT: 'Free trial', trialS: '{a} lessons and {b} tutor questions to discover the method. Then pick the plan that suits you.', trialLessons: 'Free lessons', trialTutor: 'Free questions', trialOver: 'Your free trial is over. Choose a plan to keep studying.', seeOffers: 'See plans', dailyLessons: "Today's lessons", dailyTutor: "Today's questions",
      ownPh: 'Write your topic…', deleted: 'Path deleted.', formS: 'A detailed programme built for your level and your available time.', freeNote: 'Free trial: {a} lessons and {b} tutor questions included. A plan is needed after that.',
      plansT: 'Study plans', plansS: 'Complete courses, any subject, with a tutor on every lesson. Pick the duration that suits you.', pk1: 'Full paths: up to 12 modules and 72 lessons', pk2: '{a} lessons and {b} tutor questions per day', pk3: 'Up to {n} paths at the same time', pk4: 'Graded quizzes, flashcards, personal notes and a completion certificate', pk5: 'Every field open to subscribers',
      pMonth: '1 month', pQuarter: '3 months (quarter)', pSemester: '6 months (semester)', pYear: '1 year', perMo: 'about {p} $ per month', bestV: 'Best value', activateSel: 'Activate for {p} $', daysN: '{n} days',
      notesT: 'My notes', notesPh: 'Write what you want to remember from this lesson…', notesSaved: 'Notes saved', reviewB: 'Review flashcards', reviewT: 'Review', reviewEmpty: 'Open a few lessons: their flashcards will appear here for review.', cardN: 'Card {a} of {b}', shuffleB: 'Shuffle',
      certB: 'My certificate', attestB: 'Completion certificate', attestT: 'Certificate of completion', attestBody: 'has followed and completed the learning path', attestMeta: '{n} lessons · {l} level', attestDate: 'Issued on {d}', attestPrint: 'Print or save as PDF', attestNote: 'Personal progress document issued by the Academy. It is not an official diploma.',
      paywallT: 'Your free trial is over', paywallS: 'Keep studying with a plan: complete courses, a tutor every day, any subject.',
      listen: 'Listen', saveL: 'Save', savedL: 'Saved', exportL: 'Export', exportT: 'Export the lesson', savedT: 'Saved lessons', savedRow: 'Saved lessons', savedRowS: '{n} on this device, readable offline',
      savedS: 'These lessons are kept on your phone and open even without a connection.', savedEmpty: 'No saved lessons yet. Tap "Save" in a lesson to keep it on your phone, even offline.',
      savedOk: 'Lesson saved on this device.', savedRemoved: 'Lesson removed from saved.', savedFull: 'Storage full on this device: remove some saved lessons.', savedOffline: 'Offline: here is the saved copy.', remove: 'Remove',
      exPdf: 'PDF (print or save)', exPdfS: 'In the print window, choose "Save as PDF".', exFile: 'Lesson file', exFileS: 'A page to keep, share or open offline.', exCopy: 'Copy the text', exCopyS: 'Paste it into your notes or a message.', exShare: 'Share', exShareS: 'Send the lesson to a friend or an app.',
      copied: 'Text copied.', printFail: 'Printing is unavailable here: the lesson file was downloaded instead.', dlOk: 'Lesson file downloaded.', docFoot: 'Lesson generated by the Academy. Check other sources for official use.',
      vocabT: 'Vocabulary', phrasesT: 'Phrases to listen to and repeat', tableT: 'Table', mnemoT: 'Memory tip', summaryT: 'Lesson summary', termT: 'Term', meaningT: 'Meaning', phoneticT: 'Pronunciation', exampleT: 'Example', phraseT: 'Phrase',
      speed: 'Speed', voiceBtn: 'Voice', slow: 'Slow', normal: 'Normal', hideTr: 'Hide translations', repeatB: 'Repeat the phrase', listening: 'Listening… say the phrase.', heard: 'Heard', pronOk: 'Very good!', pronMid: 'Good, keep going.', pronLow: 'Try again, speak clearly.',
      micDenied: 'Microphone access is denied. Allow it in the browser settings for this site.', noSpeech: "I didn't hear anything. Try again closer to the microphone.", recFail: 'Speech recognition is not available here.', noRec: 'The microphone is not available in this browser. Open the app in Chrome or Safari to practise pronunciation.',
      ttsNo: 'Voice playback is not available in this browser.', noVoice: 'No "{l}" voice on this device: pronunciation may be approximate. Install it in Settings, Language, Text-to-speech.'
    }
  };
  // « Je n'ai pas compris » : 8 langues pour l'interface ; la question envoyée au tuteur est en français ou en anglais (le tuteur répond dans la langue du cours).
  var DOUBT = {
    doubtT: ["Tu n'as pas compris un passage ?", "Didn't understand a part?", '¿No entendiste algún pasaje?', 'Non hai capito un passaggio?', 'Não entendeu algum trecho?', 'Etwas nicht verstanden?', 'Hukuelewa sehemu fulani?', 'Oyokaki ndenge moko te?'],
    doubtS: ['Pose ta question au tuteur : il répond à partir de cette leçon, aussi simplement que nécessaire, autant de fois que tu veux.', 'Ask the tutor: it answers from this lesson, as simply as needed, as many times as you want.', 'Pregunta al tutor: responde a partir de esta lección, tan sencillo como haga falta, las veces que quieras.', 'Chiedi al tutor: risponde a partire da questa lezione, nel modo più semplice, quante volte vuoi.', 'Pergunte ao tutor: ele responde a partir desta lição, de forma simples, quantas vezes quiser.', 'Frag den Tutor: Er antwortet auf Basis dieser Lektion, so einfach wie nötig, so oft du willst.', 'Muulize mkufunzi: anajibu kutokana na somo hili, kwa urahisi, mara nyingi uwezavyo.', 'Tuna mokambi: azali kopesa eyano na mateya oyo, na pete, mbala nyonso olingi.'],
    doubtSimple: ['Explique-moi plus simplement', 'Explain it more simply', 'Explícamelo más fácil', 'Spiegamelo più semplice', 'Explique de forma mais simples', 'Erkläre es einfacher', 'Nieleze kwa urahisi zaidi', 'Limbolela ngai na pete'],
    doubtEx: ['Donne-moi un autre exemple', 'Give me another example', 'Dame otro ejemplo', 'Dammi un altro esempio', 'Dê outro exemplo', 'Gib mir ein anderes Beispiel', 'Nipe mfano mwingine', 'Pesa ngai ndakisa mosusu'],
    doubtOwn: ['Poser ma propre question', 'Ask my own question', 'Hacer mi propia pregunta', 'Fare la mia domanda', 'Fazer minha pergunta', 'Eigene Frage stellen', 'Uliza swali langu', 'Kotuna motuna na ngai'],
    doubtQ: ['Je ne comprends pas cette réponse', "I don't understand this answer", 'No entiendo esta respuesta', 'Non capisco questa risposta', 'Não entendo esta resposta', 'Ich verstehe diese Antwort nicht', 'Sielewi jibu hili', 'Nayebi eyano oyo te']
  };
  var REVH = {
    revRow: ['Révisions', 'Reviews', 'Repasos', 'Ripassi', 'Revisões', 'Wiederholung', 'Marudio', 'Kozongela'],
    revRowS: ['Revois tes cours au bon moment', 'Review your courses at the right time', 'Repasa tus cursos en el momento justo', 'Ripassa i tuoi corsi al momento giusto', 'Reveja seus cursos na hora certa', 'Wiederhole deine Kurse zur richtigen Zeit', 'Rudia kozi zako wakati sahihi', 'Zongela mateya na yo na ntango ekoki'],
    libRow: ["Bibliothèque d'examens", 'Exam library', 'Biblioteca de exámenes', 'Biblioteca degli esami', 'Biblioteca de exames', 'Prüfungsbibliothek', 'Maktaba ya mitihani', 'Bibliotɛkɛ ya ba examen'],
    libRowS: ['Anciens sujets, corrigés et tests par pays', 'Past papers, answers and tests by country', 'Exámenes anteriores, soluciones y tests por país', 'Prove passate, soluzioni e test per paese', 'Provas anteriores, correções e testes por país', 'Frühere Prüfungen, Lösungen und Tests nach Land', 'Mitihani ya zamani, majibu na majaribio kwa nchi', 'Ba examen ya kala, biyano mpe ba test na mboka'],
    revRowDue: ["{n} carte(s) à revoir aujourd'hui", '{n} card(s) to review today', '{n} tarjeta(s) por repasar hoy', '{n} carta/e da ripassare oggi', '{n} cartão(ões) para rever hoje', '{n} Karte(n) heute zu wiederholen', 'Kadi {n} za kurudia leo', 'Karte {n} mpo na kozongela lelo']
  };
  (function () { var LGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln']; Object.keys(REVH).forEach(function (k) { LGS.forEach(function (lg, i) { HX[lg] = HX[lg] || {}; if (!HX[lg][k]) HX[lg][k] = REVH[k][i]; }); }); })();
  var DOUBT_P = {
    fr: { simple: 'Je n\'ai pas compris la leçon « {t} ». Explique-la-moi plus simplement, étape par étape, avec un exemple de la vie de tous les jours.', example: 'Donne-moi un autre exemple concret pour bien comprendre la leçon « {t} ».', quiz: 'Dans le quiz de la leçon « {t} », je ne comprends pas cette question : « {q} ». Explique-moi la bonne réponse et pourquoi les autres sont fausses.' },
    en: { simple: 'I did not understand the lesson "{t}". Explain it more simply, step by step, with an everyday example.', example: 'Give me another concrete example so I understand the lesson "{t}".', quiz: 'In the quiz of the lesson "{t}", I do not understand this question: "{q}". Explain the right answer and why the others are wrong.' }
  };
  (function () { var LGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln']; Object.keys(DOUBT).forEach(function (k) { LGS.forEach(function (lg, i) { HX[lg] = HX[lg] || {}; if (!HX[lg][k]) HX[lg][k] = DOUBT[k][i]; }); }); })();
  function doubtPrompt(kind, vars) {
    var t = (DOUBT_P[lang()] || DOUBT_P.en)[kind] || '';
    for (var n in vars) if (Object.prototype.hasOwnProperty.call(vars, n)) t = t.split('{' + n + '}').join(vars[n]);
    return t;
  }
  function lang() { try { if (typeof currentLang !== 'undefined' && currentLang) return currentLang; } catch (e) { /* ignore */ } return 'fr'; }
  function tx(k, v) {
    var l = lang(), s = (HX[l] && HX[l][k]) || (l === 'fr' ? '' : HX.en[k]) || HX.fr[k] || '';
    if (v) for (var n in v) s = s.split('{' + n + '}').join(v[n]);
    return s;
  }
  // Accord correct : en français 0 et 1 restent au singulier, en anglais seul 1.
  function txN(many, one, n) {
    n = Number(n) || 0;
    var single = lang() === 'fr' ? n < 2 : n === 1;
    return tx(single ? one : many, { n: n });
  }
  function safeCover(u) { u = String(u || ''); return /^https:\/\//i.test(u) ? u : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, type) { try { if (typeof showToast === 'function') showToast(m, type || 'info'); } catch (e) { /* ignore */ } }
  function me() { try { return (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null; } catch (e) { return null; } }
  function $(id) { return document.getElementById(id); }
  function fmtDate(v) { try { var d = typeof v === 'number' ? new Date(v) : new Date(v); if (isNaN(d)) return ''; return d.toLocaleDateString(lang(), { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  function pct(a, b) { return b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0; }
  function safeT(key, fb) { try { var s = typeof t === 'function' ? t(key) : ''; return s && s !== key ? s : fb; } catch (e) { return fb; } }

  /* ---------------------------- Icônes ---------------------------- */
  var P = {
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>', code: '<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',
    spark: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z"/>', brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>', coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2.5 0 0 0-2.5-1.5c-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2A2.7 2.7 0 0 1 9.5 15M12 6v1.5M12 16.5V18"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 19a1.6 1.6 0 0 0 1.4 2.4h12.2a1.6 1.6 0 0 0 1.4-2.4L14 9V3M7.5 15h9"/>', sigma: '<path d="M18 5H6l6 7-6 7h12"/>',
    cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5M22 9v6"/>', tie: '<path d="M9 3h6l-1.5 3 2 11L12 21l-3.5-4 2-11z"/>',
    brush: '<path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L11 15.8 8 16l.2-3zM7.5 16.5C6 16.5 5 18 5 19.5S4 21 3 21c1.5 1 5 1.5 6.5 0S10.5 16.5 7.5 16.5z"/>', music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>', scale: '<path d="M12 3v18M5 21h14M5 7l-3 8a4 4 0 0 0 6 0zM19 7l-3 8a4 4 0 0 0 6 0zM5 7h14"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    flame: '<path d="M12 22c4 0 7-2.7 7-6.7 0-3-1.8-5-3.4-6.6-.5 1.4-1.4 2.2-2.6 2.6.5-3.4-1-6.2-3.5-8.3C9.5 6.3 5 9 5 15.3 5 19.3 8 22 12 22z"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.2 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>', check: '<path d="M20 6 9 17l-5-5"/>', book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5zM4 21.5V4.5M8 7h8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>', bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/>',
    cards: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 6V4a1 1 0 0 1 1-1h11a2 2 0 0 1 2 2v11a1 1 0 0 1-1 1h-2"/>', quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>', plus: '<path d="M12 5v14M5 12h14"/>', crown: '<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>', arrow: '<path d="m15 18-6-6 6-6"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2M17 11a3 3 0 1 0 0-6M22 21v-1a5 5 0 0 0-4-4.9"/>', alert: '<path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    sport: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/>', print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/>', note: '<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 13h8M8 17h5"/>', refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>', shield: '<path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    volume: '<path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>', download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>', eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', right: '<path d="m9 6 6 6-6 6"/>'
  };
  function ic(name, cls) { return '<svg class="cnh-ico ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>'; }
  var TINTS = ['#28374f', '#1d4f91', '#14263f', '#2f4a75', '#3b5378', '#334a6b', '#26435f', '#1f3f6e', '#3d4f8f', '#2b3f5c', '#36506e', '#2a3a52'];
  function hash(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function tintOf(s) { return TINTS[hash(s) % TINTS.length]; }

  /* ---------------------------- Texte de leçon sûr (Markdown simplifié) ---------------------------- */
  function inline(t) { return esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>'); }
  function md(src) {
    var parts = String(src == null ? '' : src).replace(/\r/g, '').split('```'), out = [];
    parts.forEach(function (b, i) {
      if (i % 2 === 1) { out.push('<pre><code>' + esc(b.replace(/^[A-Za-z0-9+#-]*\n/, '').replace(/\n$/, '')) + '</code></pre>'); return; }
      var html = '', list = null;
      function close() { if (list) { html += '</' + list + '>'; list = null; } }
      var bl = b.split('\n');
      for (var li = 0; li < bl.length; li++) {
        var line = bl[li], s = line.trim();
        if (!s) { close(); continue; }
        if (s.charAt(0) === '|' && s.indexOf('|', 1) > 0) {
          var rows = [];
          while (li < bl.length && bl[li].trim().charAt(0) === '|') { rows.push(bl[li].trim()); li++; }
          li--;
          close();
          var cells = function (r) { return r.replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); }); };
          var head = null, body = rows.filter(function (r) { return !/^\|?\s*:?-{2,}/.test(r); });
          if (rows.length > 1 && /^\|?\s*:?-{2,}/.test(rows[1])) { head = cells(rows[0]); body = body.slice(1); }
          html += '<div class="cnh-scroll"><table class="cnh-tbl">' + (head ? '<thead><tr>' + head.map(function (c) { return '<th>' + inline(c) + '</th>'; }).join('') + '</tr></thead>' : '') +
            '<tbody>' + body.map(function (r) { return '<tr>' + cells(r).map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
          continue;
        }
        var bq = /^>\s?(.*)$/.exec(s);
        if (bq) { close(); html += '<blockquote>' + inline(bq[1]) + '</blockquote>'; continue; }
        var h = /^#{1,4}\s+(.*)$/.exec(s);
        if (h) { close(); html += '<h4>' + inline(h[1]) + '</h4>'; continue; }
        var u = /^[-*•]\s+(.*)$/.exec(s), o = /^\d+[.)]\s+(.*)$/.exec(s);
        if (u || o) { var k = u ? 'ul' : 'ol'; if (list !== k) { close(); html += '<' + k + '>'; list = k; } html += '<li>' + inline((u || o)[1]) + '</li>'; continue; }
        close(); html += '<p>' + inline(s) + '</p>';
      }
      close(); out.push(html);
    });
    return out.join('');
  }

  /* ---------------------------- Appel serveur ---------------------------- */
  async function call1(action, payload) {
    var u = (typeof auth !== 'undefined' && auth) ? auth.currentUser : null;
    if (!u) throw new Error('login');
    var token = await u.getIdToken();
    var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 70000);
    try {
      var r = await fetch('/api/payments-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ idToken: token, action: action }, payload)), signal: ctl.signal });
      var j = null; try { j = await r.json(); } catch (e) { /* corps vide */ }
      if (!j) throw new Error(tx('fail'));
      if (!j.success) throw new Error(j.error || tx('fail'));
      return j;
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error(tx('slow'));
      throw e;
    } finally { clearTimeout(tm); }
  }
  // Réponse du tuteur en direct : le serveur envoie le texte au fur et à mesure (lignes JSON). Si le serveur répond d'un bloc
  // (ancienne version, réseau qui regroupe tout), on lit simplement la réponse complète : rien ne casse.
  async function callStream(action, payload, onDelta) {
    var u = (typeof auth !== 'undefined' && auth) ? auth.currentUser : null;
    if (!u) throw new Error('login');
    var token = await u.getIdToken();
    var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 70000);
    try {
      var r = await fetch('/api/payments-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ idToken: token, action: action, stream: true }, payload)), signal: ctl.signal });
      var type = String((r.headers && r.headers.get && r.headers.get('content-type')) || '');
      if (!/ndjson/i.test(type) || !r.body || !r.body.getReader) {
        var j = null; try { j = await r.json(); } catch (e) { /* corps vide */ }
        if (!j) throw new Error(tx('fail'));
        if (!j.success) throw new Error(j.error || tx('fail'));
        return j;
      }
      var rd = r.body.getReader(), dec = new TextDecoder(), buf = '', fin = null;
      function line(t) {
        t = t.trim(); if (!t) return;
        var o = null; try { o = JSON.parse(t); } catch (e) { return; }
        if (o && o.t === 'd' && typeof o.x === 'string') { if (onDelta) onDelta(o.x); }
        else if (o && o.t === 'end') fin = o;
      }
      for (;;) {
        var x = await rd.read();
        if (x.done) break;
        buf += dec.decode(x.value, { stream: true });
        var parts = buf.split('\n'); buf = parts.pop();
        parts.forEach(line);
      }
      line(buf + dec.decode());
      if (!fin) throw new Error(tx('fail'));
      if (!fin.success) throw new Error(fin.error || tx('fail'));
      return fin;
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error(tx('slow'));
      throw e;
    } finally { clearTimeout(tm); }
  }
  // Reessai automatique (2 fois, avec pause) quand le tuteur est momentanement surcharge : le serveur ne decompte rien en cas d'echec.
  async function call(action, payload) {
    var waits = [2500, 5000];
    for (var i = 0; ; i++) {
      try { return await call1(action, payload); }
      catch (e) {
        var m = e && e.message ? e.message : '';
        var transient = action === 'academy_study' && payload && /^(lesson|create_path|tutor|quiz)$/.test(payload.op || '') && /sollicit|incompl|indisponible|pas pu r|trop de temps/i.test(m) && !/^\[ESSAI\]/.test(m);
        if (!transient || i >= waits.length) throw e;
        await new Promise(function (r) { setTimeout(r, waits[i]); });
      }
    }
  }
  function errMsg(e) { var m = (e && e.message && e.message !== 'login' && e.message !== 'Failed to fetch') ? e.message : tx('fail'); return m.replace(/^\[ESSAI\]\s*/, ''); }
  // Le serveur commence par [ESSAI] quand l'essai gratuit est épuisé, et cite « Académie Plus » quand une catégorie est réservée aux abonnés.
  function isPaywall(e) { var m = e && e.message ? e.message : ''; return /^\[ESSAI\]/.test(m) || /Académie Plus/.test(m); }
  function hasOffers() { return !!(S.cfg && S.cfg.plus && S.cfg.plus.offers && S.cfg.plus.offers.length); }
  function paywallHtml(msg) {
    return '<div class="cnh-card"><div class="cnh-trial"><span class="cnh-dom">' + ic('lock') + '</span><div class="cnh-grow"><b class="cnh-h cnh-h3">' + esc(tx('paywallT')) + '</b><p class="cnh-sub" style="margin:4px 0 14px">' + esc(msg || tx('paywallS')) + '</p>' +
      (hasOffers() ? '<button type="button" class="cnh-btn primary block" data-act="plus">' + ic('crown') + esc(tx('seeOffers')) + '</button>' : '') + '</div></div></div>';
  }

  /* ---------------------------- État ---------------------------- */
  var root = null, S = { cfg: null, cat: null, paths: [], path: null, lessonId: null, lesson: null, form: null, chat: [], quiz: null, card: 0, cards: [], stack: [], fs: null, view: 'home', hist: false, ignorePop: false };

  function L2(o) { return (o && (o[lang()] || o.en || o.fr)) || ''; }
  function catOf(id) { var c = S.cat || []; for (var i = 0; i < c.length; i++) if (c[i].id === id) return { c: c[i], i: i }; return { c: { id: id, icon: 'book', label: {}, desc: {}, groups: [] }, i: 0 }; }
  function groupOf(catId, gid) { var g = catOf(catId).c.groups || []; for (var i = 0; i < g.length; i++) if (g[i].id === gid) return g[i]; return null; }
  function dLabel(d) { return L2(d.label) || d.id; }
  function domIcon(id) { var x = catOf(id); return '<span class="cnh-dom" style="--t:' + TINTS[x.i % TINTS.length] + '">' + ic(x.c.icon) + '</span>'; }
  function ring(p) {
    var r = 22, c = 2 * Math.PI * r, off = c * (1 - p / 100);
    return '<span class="cnh-ring"><svg width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r="' + r + '" fill="none" stroke="var(--cnh-soft)" stroke-width="6"/><circle cx="28" cy="28" r="' + r + '" fill="none" stroke="var(--cnh-brand)" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg><b>' + p + '%</b></span>';
  }
  function levelName(l, domain) {
    var lang_ = domain === 'languages';
    return tx(l === 'advanced' ? (lang_ ? 'lv3L' : 'lv3') : l === 'intermediate' ? (lang_ ? 'lv2L' : 'lv2') : (lang_ ? 'lv1L' : 'lv1'));
  }
  function accOf(id) { var a = S.cfg && S.cfg.access && S.cfg.access[id]; return a || { mode: 'free', open: true, enabled: true, price: 0, days: 90, untilMs: 0 }; }
  function art(id, cls) { try { if (window.CNArt) return window.CNArt.art(id, cls); } catch (e) { /* ignore */ } return '<span class="cnh-art ' + (cls || '') + '"></span>'; }
  function box() { return S.fs ? $('cnh-fs-body') : root; }
  // Module « lecteur audio guidé, schémas, photos » : chargé à la demande, jamais bloquant (si le chargement échoue, la leçon reste complète).
  var VIS_JS = 'academy-visual.js?v=20261202';
  function withVisual(cb) {
    if (window.CNVisual) { cb(window.CNVisual); return; }
    var sc = document.querySelector('script[data-cn-av]');
    if (!sc) {
      sc = document.createElement('script');
      sc.src = VIS_JS; sc.async = true; sc.setAttribute('data-cn-av', '1');
      sc.onerror = function () { if (sc.parentNode) sc.parentNode.removeChild(sc); cb(null); };
      document.head.appendChild(sc);
    }
    sc.addEventListener('load', function () { cb(window.CNVisual || null); });
  }
  // Module « cours complet + certificat » : chargé à la demande, comme le module d'images.
  var PACK_JS = 'academy-pack.js?v=20261225';
  var PACK_LBL = ['Télécharger le cours complet', 'Download the full course', 'Descargar el curso completo', 'Scarica il corso completo', 'Baixar o curso completo', 'Gesamten Kurs herunterladen', 'Pakua kozi kamili', 'Kozwa mateya nyonso'];
  var PACK_LG = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  function packLabel() { var i = PACK_LG.indexOf(lang()); return PACK_LBL[i < 0 ? 1 : i]; }
  function withPack(cb) {
    if (window.CNAcadPack) { cb(window.CNAcadPack); return; }
    var sc = document.querySelector('script[data-cn-ap]');
    if (!sc) {
      sc = document.createElement('script');
      sc.src = PACK_JS; sc.async = true; sc.setAttribute('data-cn-ap', '1');
      sc.onerror = function () { if (sc.parentNode) sc.parentNode.removeChild(sc); cb(null); };
      document.head.appendChild(sc);
    }
    sc.addEventListener('load', function () { cb(window.CNAcadPack || null); });
  }
  // Module « examen final sécurisé » : chargé à la demande.
  var EXAM_JS = 'academy-exam-ui.js?v=20261218';
  function withExam(cb) {
    if (window.CNAcadExam) { cb(window.CNAcadExam); return; }
    var sc = document.querySelector('script[data-cn-ax]');
    if (!sc) {
      sc = document.createElement('script');
      sc.src = EXAM_JS; sc.async = true; sc.setAttribute('data-cn-ax', '1');
      sc.onerror = function () { if (sc.parentNode) sc.parentNode.removeChild(sc); cb(null); };
      document.head.appendChild(sc);
    }
    sc.addEventListener('load', function () { cb(window.CNAcadExam || null); });
  }
  function examCtx() {
    var p = S.path;
    return { path: p, call: call, errMsg: errMsg, toast: toast, ic: ic, sheet: sheet, closeSheet: closeSheet, certificate: openCert, refresh: function () { if (S.path) openPath(S.path.id); } };
  }
  var REVIEW_JS = 'academy-review-ui.js?v=20261218';
  function withReview(cb) {
    if (window.CNAcadReview) { cb(window.CNAcadReview); return; }
    var sc = document.querySelector('script[data-cn-arv]');
    if (!sc) {
      sc = document.createElement('script');
      sc.src = REVIEW_JS; sc.async = true; sc.setAttribute('data-cn-arv', '1');
      sc.onerror = function () { if (sc.parentNode) sc.parentNode.removeChild(sc); cb(null); };
      document.head.appendChild(sc);
    }
    sc.addEventListener('load', function () { cb(window.CNAcadReview || null); });
  }
  function revCtx() { return { call: call, errMsg: errMsg, toast: toast, ic: ic, onDone: function () { if (S.view === 'home') loadRevBadge(); } }; }
  function openRev(pathId) { withReview(function (R) { if (R) R.open(revCtx(), { pathId: pathId || '' }); else toast(tx('fail'), 'error'); }); }
  // Bibliothèque internationale d'examens : module chargé à la demande.
  var LIB_JS = 'academy-exams.js?v=20261218';
  function withLib(cb) {
    if (window.CNAcadExamLib) { cb(window.CNAcadExamLib); return; }
    var sc = document.querySelector('script[data-cn-alb]');
    if (!sc) {
      sc = document.createElement('script');
      sc.src = LIB_JS; sc.async = true; sc.setAttribute('data-cn-alb', '1');
      sc.onerror = function () { if (sc.parentNode) sc.parentNode.removeChild(sc); cb(null); };
      document.head.appendChild(sc);
    }
    sc.addEventListener('load', function () { cb(window.CNAcadExamLib || null); });
  }
  function openLib() { withLib(function (X) { if (X) X.open({ call: call, errMsg: errMsg, toast: toast, ic: ic }); else toast(tx('fail'), 'error'); }); }
  function revSub() { return S.revDue > 0 ? tx('revRowDue', { n: S.revDue }) : tx('revRowS'); }
  // Nombre de cartes déjà vues et à revoir : lecture légère (un seul document), sans bloquer l'accueil.
  function loadRevBadge() {
    if (!S.paths || !S.paths.length) return;
    call('academy_study', { op: 'review_stats' }).then(function (r) {
      S.revDue = Number(r && r.dueSeen) || 0;
      var e = $('cnh-rev-sub'); if (e) e.textContent = revSub();
    }).catch(function () { /* ignore */ });
  }
  function openExam() { if (!S.path) return; withExam(function (X) { if (X) X.open(examCtx()); else toast(tx('fail'), 'error'); }); }
  function packInfo() { var c = S.cfg && S.cfg.pack ? S.cfg.pack : {}, g = S.packInfo || {}; return { enabled: (g.enabled !== undefined ? g.enabled : c.enabled) !== false, price: g.price !== undefined ? g.price : (c.price || 0) }; }
  function packCtx() {
    var p = S.path, cat = catOf(p.domain).c;
    return {
      path: p, pack: packInfo(), certPrice: S.cfg && S.cfg.certPrice ? S.cfg.certPrice : 0,
      call: call, tx: tx, sheet: sheet, closeSheet: closeSheet, ic: ic, errMsg: errMsg, toast: toast, fmtDate: fmtDate, slug: slug, docInner: docInner, docFoot: tx('docFoot'),
      levelLabel: levelName(p.level, p.domain), domainLabel: L2(cat.label) || '', userName: (me() && (me().name || me().username)) || '',
      balance: function () { return me() && typeof me().balance === 'number' ? me().balance : null; },
      setBalance: function (n) { try { if (me()) me().balance = n; var w = $('wallet-balance'); if (w) w.textContent = Number(n).toFixed(2) + '$'; } catch (e) { /* ignore */ } },
      recharge: function () { try { showDashTab('wallet'); } catch (e) { /* ignore */ } },
      keepOffline: function (cache) { return keepPathLessons(p, cache); }
    };
  }
  function openPack() { if (!S.path) return; withPack(function (P) { if (P) P.open(packCtx()); else toast(tx('fail'), 'error'); }); }
  function openCert() {
    if (!S.path) return;
    withPack(function (P) { if (P) P.certificate(packCtx()); else openAttest(); });
  }
  function setRoot(html) {
    var b = box();
    if (!b) return;
    stopSpeech();
    b.innerHTML = html;
    if (S.fs) b.scrollTop = 0;
    else { try { var y = root.getBoundingClientRect().top + (window.pageYOffset || 0) - 84; if (y < (window.pageYOffset || 0)) window.scrollTo(0, Math.max(0, y)); } catch (e) { /* ignore */ } }
  }
  function skeleton(n) { var s = ''; for (var i = 0; i < (n || 3); i++) s += '<div class="cnh-skel"></div>'; return s; }
  function errorBox(msg, act) { return '<div class="cnh-empty">' + '<span class="cnh-dom">' + ic('alert') + '</span><p style="margin:0 0 14px">' + esc(msg) + '</p><button type="button" class="cnh-btn primary" data-act="' + act + '">' + esc(tx('retryB')) + '</button></div>'; }

  /* ---------------------------- Navigation plein écran ---------------------------- */
  // Pile de pages : catégorie > domaine > sujet > formulaire > parcours > leçon. La flèche et le bouton retour du téléphone dépilent.
  function fsOpen() {
    if (S.fs) return;
    var el = document.createElement('div');
    el.id = 'cnh-fs'; el.className = 'cnh-root cnh-fs';
    el.innerHTML = '<div class="cnh-fs-top"><button type="button" class="cnh-fs-back" data-act="back" aria-label="' + esc(tx('back')) + '">' + ic('arrow') + '</button><div class="cnh-fs-title" id="cnh-fs-title"></div></div><div class="cnh-fs-body" id="cnh-fs-body"></div>';
    el.addEventListener('click', onClick); el.addEventListener('input', onInput);
    document.body.appendChild(el);
    document.documentElement.classList.add('cnh-fs-open');
    S.fs = el;
    try { history.pushState({ cnhFs: 1 }, '', window.location.href); S.hist = true; } catch (e) { S.hist = false; }
  }
  function fsClose(viaPop) {
    if (!S.fs) return;
    stopSpeech();
    S.fs.remove(); S.fs = null;
    document.documentElement.classList.remove('cnh-fs-open');
    if (S.hist && !viaPop) { S.ignorePop = true; try { history.back(); } catch (e) { S.ignorePop = false; } }
    S.hist = false;
  }
  function closeAll(viaPop) {
    S.stack = []; fsClose(viaPop); S.view = 'home';
    if (me()) loadHome(true);
  }
  function setTop(t) { var el = $('cnh-fs-title'); if (el) el.textContent = t || ''; }
  function go(view, args) {
    S.stack.push({ view: view, args: args || {} });
    if (!S.fs) fsOpen();
    renderEntry();
  }
  function replaceTop(view, args) { S.stack[S.stack.length ? S.stack.length - 1 : 0] = { view: view, args: args || {} }; renderEntry(); }
  function back() {
    if (S.stack.length > 1) { S.stack.pop(); renderEntry(); } else closeAll(false);
  }
  function renderEntry() {
    var e = S.stack[S.stack.length - 1];
    stopSpeech();
    if (!e) { closeAll(); return; }
    var a = e.args; S.view = e.view; S.q = '';
    switch (e.view) {
      case 'cat': renderCat(a.id); break;
      case 'group': renderGroup(a.c, a.g); break;
      case 'create': renderCreate(a.c, a.g, a.topic); break;
      case 'pickcat': renderPickCat(a.q); break;
      case 'path': if (S.path && S.path.id === a.id) renderPath(); else openPath(a.id); break;
      case 'lesson': if (S.lesson && S.lessonId === a.id && S.path) renderLesson(); else openLesson(a.id); break;
      case 'review': openReview(); break;
      default: closeAll();
    }
  }
  // Bouton retour du téléphone : on dépile au lieu de quitter l'Académie. Capture : passe avant le piège de retour de l'application.
  window.addEventListener('popstate', function (e) {
    if (S.ignorePop) { S.ignorePop = false; e.stopImmediatePropagation(); return; }
    if (!S.fs) return;
    e.stopImmediatePropagation();
    if (S.stack.length > 1) { S.stack.pop(); try { history.pushState({ cnhFs: 1 }, '', window.location.href); } catch (x) { S.hist = false; } renderEntry(); }
    else { S.hist = false; closeAll(true); }
  }, true);

  /* ---------------------------- Accueil ---------------------------- */
  async function loadHome(silent) {
    if (!silent) setRoot(skeleton(4));
    try {
      var r = await Promise.all([call('academy_study', { op: 'config' }), call('academy_study', { op: 'paths' }), S.cat ? Promise.resolve(null) : call('academy_study', { op: 'catalog' })]);
      S.cfg = r[0]; S.paths = r[1].paths || []; if (r[2]) S.cat = r[2].categories || [];
      if (S.fs) { if (S.view === 'cat' || S.view === 'create') renderEntry(); return; }
      if (!silent || S.view === 'home') { S.view = 'home'; renderHome(); loadRevBadge(); }
    } catch (e) { if (!silent) setRoot(errorBox(errMsg(e) === tx('fail') ? tx('loadFail') : errMsg(e), 'reload')); }
  }
  function meter(label, used, max) {
    var p = max > 0 ? pct(used, max) : 100;
    return '<div class="cnh-quota"><div class="cnh-quota-h"><span>' + esc(label) + '</span><b>' + used + ' / ' + max + '</b></div><div class="cnh-bar"><i style="width:' + p + '%"></i></div></div>';
  }
  function accBadge(id) {
    var a = accOf(id);
    if (a.enabled === false) return '<span class="cnh-accb">' + esc(tx('accClosedB')) + '</span>';
    if (a.mode === 'plus' && !a.open) return '<span class="cnh-accb plus">' + ic('crown', 'xs') + 'Plus</span>';
    if (a.mode === 'paid') return a.open ? '<span class="cnh-accb ok">' + ic('check', 'xs') + '</span>' : '<span class="cnh-accb">' + ic('lock', 'xs') + esc(a.price) + ' $</span>';
    return '';
  }
  function planCard(c) {
    var plus = c.plus.active, tr = c.trial, offers = hasOffers();
    if (plus) {
      var left = Number(c.plus.daysLeft) || 0;
      return '<div class="cnh-card"><div class="cnh-row cnh-between"><span class="cnh-pill ok">' + ic('crown', 'sm') + esc(tx('planPlus')) + '</span><span class="cnh-sub">' + esc(tx('plusUntil', { d: fmtDate(c.plus.untilMs) })) + '</span></div>' +
        (left ? '<p class="cnh-sub" style="margin:8px 0 0">' + esc(txN('plusLeftN', 'plusLeft1', left)) + '</p>' : '') +
        meter(tx('dailyLessons'), c.usage.lessons, c.limits.lessons) + meter(tx('dailyTutor'), c.usage.tutor, c.limits.tutor) +
        (offers ? '<button type="button" class="cnh-btn soft block" style="margin-top:14px" data-act="plus">' + ic('crown') + esc(tx('extendBtn')) + '</button>' : '') + '</div>';
    }
    var h = '<div class="cnh-card"><div class="cnh-trial"><span class="cnh-dom">' + ic('bulb') + '</span><div class="cnh-grow"><b class="cnh-h cnh-h3">' + esc(tx('trialT')) + '</b>';
    if (tr.over) h += '<p class="cnh-sub" style="margin:4px 0 0">' + esc(tx('trialOver')) + '</p>';
    else h += '<p class="cnh-sub" style="margin:4px 0 0">' + esc(tx('trialS', { a: tr.lessons.max, b: tr.tutor.max })) + '</p>';
    h += '</div></div>' + meter(tx('trialLessons'), Math.min(tr.lessons.used, tr.lessons.max), tr.lessons.max) + meter(tx('trialTutor'), Math.min(tr.tutor.used, tr.tutor.max), tr.tutor.max);
    if (c.plus.lastUntilMs > 0) h += '<p class="cnh-sub" style="margin:10px 0 0">' + esc(tx('plusExpired', { d: fmtDate(c.plus.lastUntilMs) })) + '</p>';
    if (offers) h += '<button type="button" class="cnh-btn ' + (tr.over ? 'primary' : 'soft') + ' block" style="margin-top:14px" data-act="plus">' + ic('crown') + esc(tx('seeOffers')) + '</button>';
    return h + '</div>';
  }
  function renderHome() {
    var c = S.cfg, h = '', searching = String(S.gq || '').trim().length > 1;
    h += '<input type="search" class="cnh-input" data-f="gall" placeholder="' + esc(tx('searchAll')) + '" value="' + esc(S.gq || '') + '" style="margin:0 0 12px" autocomplete="off" enterkeyhint="search"><div id="cnh-gres">' + (searching ? globalResults(S.gq) : '') + '</div><div id="cnh-home-rest"' + (searching ? ' hidden' : '') + '>';
    h += '<div class="cnh-stats">' +
      '<div class="cnh-stat"><b>' + ic('flame') + (c.stats.streak || 0) + '</b><span>' + esc(tx('sStreak')) + '</span></div>' +
      '<div class="cnh-stat"><b>' + ic('star') + (c.stats.xp || 0) + '</b><span>' + esc(tx('sXp')) + '</span></div>' +
      '<div class="cnh-stat"><b>' + ic('book') + (c.stats.lessonsDone || 0) + '</b><span>' + esc(tx('sDone')) + '</span></div></div>';
    if (!c.enabled) h += '<div class="cnh-notice bad">' + ic('alert') + '<span>' + esc(tx('closed')) + '</span></div>';
    else if (!c.aiReady) h += '<div class="cnh-notice warn">' + ic('alert') + '<span>' + esc(tx('aiOff')) + '</span></div>';
    var last = S.paths[0];
    if (last) {
      var p0 = pct(last.done, last.lessonsTotal);
      h += '<div class="cnh-resume"><div class="cnh-eyebrow">' + esc(tx('resume')) + '</div><button type="button" class="cnh-card cnh-path" data-act="path" data-id="' + esc(last.id) + '">' + ring(p0) +
        '<span class="cnh-grow"><b class="cnh-ellipsis" style="display:block">' + esc(last.title) + '</b><span class="cnh-sub cnh-ellipsis" style="display:block">' + esc(tx('lessonsN', { a: last.done, b: last.lessonsTotal })) + '</span></span><span class="cnh-btn primary sm" style="pointer-events:none">' + esc(tx('resume')) + '</span></button></div>';
    }
    h += planCard(c);
    h += '<button type="button" class="cnh-card cnh-path" data-act="lib"><span class="cnh-dom">' + ic('book') + '</span><span class="cnh-grow"><b style="display:block">' + esc(tx('libRow')) + '</b><span class="cnh-sub" style="display:block">' + esc(tx('libRowS')) + '</span></span>' + ic('right') + '</button>';
    if (S.paths.length) h += '<button type="button" class="cnh-card cnh-path" data-act="rev"><span class="cnh-dom">' + ic('cards') + '</span><span class="cnh-grow"><b style="display:block">' + esc(tx('revRow')) + '</b><span class="cnh-sub" id="cnh-rev-sub" style="display:block">' + esc(revSub()) + '</span></span>' + ic('right') + '</button>';
    h += '<button type="button" class="cnh-card cnh-path" data-act="saved"><span class="cnh-dom">' + ic('bookmark') + '</span><span class="cnh-grow"><b style="display:block">' + esc(tx('savedRow')) + '</b><span class="cnh-sub" style="display:block">' + esc(tx('savedRowS', { n: savedList().length })) + '</span></span>' + ic('right') + '</button>';
    if (S.paths.length > 1) {
      h += '<div class="cnh-eyebrow">' + esc(tx('myPaths')) + '</div>';
      S.paths.slice(1).forEach(function (p) {
        h += '<button type="button" class="cnh-card cnh-path" data-act="path" data-id="' + esc(p.id) + '">' + domIcon(p.domain) +
          '<span class="cnh-grow"><b class="cnh-ellipsis" style="display:block">' + esc(p.title) + '</b><span class="cnh-sub cnh-ellipsis" style="display:block">' + esc(levelName(p.level, p.domain)) + ' · ' + esc(tx('lessonsN', { a: p.done, b: p.lessonsTotal })) + '</span><span class="cnh-bar" style="margin-top:8px;display:block"><i style="width:' + pct(p.done, p.lessonsTotal) + '%"></i></span></span></button>';
      });
    }
    h += '<div class="cnh-eyebrow">' + esc(tx('catsT')) + '</div><p class="cnh-sub" style="margin:-4px 0 12px">' + esc(tx('catsS')) + '</p>';
    if (!S.paths.length) h += '<p class="cnh-sub" style="margin:0 0 12px">' + esc(tx('noPaths')) + '</p>';
    h += '<div class="cnh-tiles">';
    (S.cat || []).forEach(function (d, i) {
      h += '<button type="button" class="cnh-tile" data-act="cat" data-id="' + esc(d.id) + '">' + art(d.id) + '<span class="b"><strong>' + esc(dLabel(d)) + '</strong><small>' + esc(tx('groupsN', { n: d.groups.length })) + '</small></span>' + accBadge(d.id) + '</button>';
    });
    h += '</div></div>';
    setRoot(h);
  }

  /* ---------------------------- Recherche dans tous les domaines ---------------------------- */
  function nrm(x) { return String(x == null ? '' : x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function globalMatches(q) {
    var toks = nrm(q).split(' ').filter(function (w) { return w.length > 1 || /^\d$/.test(w); }), out = { groups: [], topics: [] };
    if (!toks.length) return out;
    function hit(txt) { var h = nrm(txt); return toks.every(function (w) { return h.indexOf(w) >= 0; }); }
    (S.cat || []).forEach(function (c, ci) {
      (c.groups || []).forEach(function (g, gi) {
        var lbl = (g.label && (g.label.fr || '') + ' ' + (g.label.en || '')) || '';
        if (hit(lbl)) out.groups.push({ c: c, g: g, ci: ci, gi: gi });
        (g.topics || []).forEach(function (tp, ti) { if (out.topics.length < 40 && hit((tp.fr || '') + ' ' + (tp.en || '') + ' ' + lbl)) out.topics.push({ c: c, g: g, tp: tp }); });
      });
    });
    return out;
  }
  function globalResults(q) {
    q = String(q || '').trim();
    if (q.length < 2) return '';
    var m = globalMatches(q), h = '';
    if (m.groups.length) {
      h += '<div class="cnh-eyebrow">' + esc(tx('resG')) + '</div><div class="cnh-glist">' + m.groups.slice(0, 8).map(function (r) {
        var lb = L2(r.g.label);
        return '<button type="button" class="cnh-grp" style="--t:' + TINTS[(r.ci + r.gi) % TINTS.length] + '" data-act="group" data-c="' + esc(r.c.id) + '" data-id="' + esc(r.g.id) + '"><span class="l">' + esc(lb.charAt(0).toUpperCase()) + '</span><span class="cnh-grow"><b>' + esc(lb) + '</b><small>' + esc(dLabel(r.c)) + ' · ' + esc(tx('topicsN', { n: r.g.topics.length })) + '</small></span>' + ic('right') + '</button>';
      }).join('') + '</div>';
    }
    var seen = {}, tl = m.topics.filter(function (r) { var k = r.g.id + '/' + r.tp.id; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 10);
    if (tl.length) {
      h += '<div class="cnh-eyebrow" style="margin-top:12px">' + esc(tx('resT')) + '</div>' + tl.map(function (r) {
        return '<button type="button" class="cnh-topic" data-act="topic-pick" data-c="' + esc(r.c.id) + '" data-g="' + esc(r.g.id) + '" data-id="' + esc(r.tp.id) + '"><span class="n">' + ic('book', 'xs') + '</span><span>' + esc(L2(r.tp)) + '<small class="cnh-sub" style="display:block">' + esc(L2(r.g.label)) + '</small></span>' + ic('right') + '</button>';
      }).join('');
    }
    if (!m.groups.length && !tl.length) h += '<p class="cnh-sub" style="text-align:center;padding:10px 0 4px">' + esc(tx('noResult')) + '</p>';
    // Le domaine n'existe pas : l'élève l'écrit et l'Académie crée le cours sur son sujet exact.
    h += '<div class="cnh-card cnh-own" style="margin:14px 0 16px"><b class="cnh-h cnh-h3">' + esc(tx('ownCreate')) + '</b><p class="cnh-sub" style="margin:4px 0 12px">' + esc(tx('ownCreateS')) + '</p><button type="button" class="cnh-btn primary block" data-act="gcreate" data-q="' + esc(q.slice(0, 80)) + '">' + ic('spark') + esc(tx('ownCreateB', { q: q.slice(0, 60) })) + '</button></div>';
    return h;
  }
  function renderPickCat(q) {
    S.view = 'pickcat'; setTop(tx('createT'));
    var h = '<div class="cnh-formhead"><div class="cnh-grow"><h3 class="cnh-h cnh-h2">' + esc(tx('pickCatT', { q: q })) + '</h3><p class="cnh-sub">' + esc(tx('pickCatS')) + '</p></div></div><div class="cnh-tiles">';
    (S.cat || []).forEach(function (d) {
      h += '<button type="button" class="cnh-tile" data-act="own-cat" data-c="' + esc(d.id) + '" data-q="' + esc(q) + '">' + art(d.id) + '<span class="b"><strong>' + esc(dLabel(d)) + '</strong><small>' + esc(tx('groupsN', { n: d.groups.length })) + '</small></span></button>';
    });
    setRoot(h + '</div>');
  }

  /* ---------------------------- Catégorie > domaines ---------------------------- */
  function accessBar(id) {
    var a = accOf(id), label = dLabel(catOf(id).c);
    if (a.enabled === false) return '<div class="cnh-accbar lock"><b>' + esc(tx('accClosedT')) + '</b></div>';
    if (a.open && a.mode === 'paid') return '<div class="cnh-accbar ok">' + ic('check') + '<b>' + esc(tx('accActive', { d: fmtDate(a.untilMs) })) + '</b></div>';
    if (a.open) return '';
    if (a.mode === 'plus') return '<div class="cnh-accbar lock"><b>' + esc(tx('accPlusT')) + '</b><p class="cnh-sub" style="margin:4px 0 12px">' + esc(tx('accPlusS')) + '</p><button type="button" class="cnh-btn primary block" data-act="plus">' + ic('crown') + esc(tx('goPlus')) + '</button></div>';
    return '<div class="cnh-accbar lock"><b>' + esc(tx('accPaidT')) + '</b><p class="cnh-sub" style="margin:4px 0 12px">' + esc(tx('accPaidS', { p: a.price, d: a.days })) + '</p><button type="button" class="cnh-btn primary block" data-act="unlock" data-id="' + esc(id) + '">' + ic('lock') + esc(tx('accUnlock', { p: a.price })) + '</button></div>';
  }
  function groupsHtml(c, q, gi) {
    var qq = (q || '').trim().toLowerCase(), out = '', n = 0;
    c.groups.forEach(function (g, i) {
      var lb = L2(g.label);
      if (qq && lb.toLowerCase().indexOf(qq) < 0) return;
      n++;
      out += '<button type="button" class="cnh-grp" style="--t:' + TINTS[(gi + i) % TINTS.length] + '" data-act="group" data-c="' + esc(c.id) + '" data-id="' + esc(g.id) + '"><span class="l">' + esc(lb.charAt(0).toUpperCase()) + '</span><span class="cnh-grow"><b>' + esc(lb) + '</b><small>' + esc(tx('topicsN', { n: g.topics.length })) + '</small></span>' + ic('right') + '</button>';
    });
    return out || '<p class="cnh-sub" style="text-align:center;padding:18px 0">' + esc(tx('noResult')) + '</p>';
  }
  function renderCat(id) {
    var x = catOf(id), c = x.c, h = '';
    S.view = 'cat'; setTop(dLabel(c));
    h += '<div class="cnh-banner">' + art(id, 'wide') + '<div class="cap"><h2 class="cnh-h cnh-h1">' + esc(dLabel(c)) + '</h2><p class="cnh-sub">' + esc(L2(c.desc)) + '</p></div></div>';
    h += accessBar(id);
    h += '<div class="cnh-eyebrow" style="margin-top:4px">' + esc(tx('pickDomain')) + ' · ' + esc(tx('groupsN', { n: c.groups.length })) + '</div>';
    if (c.groups.length > 7) h += '<input type="search" class="cnh-input" data-f="gsearch" placeholder="' + esc(tx('searchG')) + '" style="margin:0 0 12px" autocomplete="off">';
    h += '<div id="cnh-glist">' + groupsHtml(c, '', x.i) + '</div>';
    setRoot(h);
  }

  /* ---------------------------- Domaine > sujets ---------------------------- */
  function topicText(g, tp) {
    var t = L2(tp), txt = g.kind === 'language' ? L2(g.label) + ' : ' + t : t;
    return txt.slice(0, 80);
  }
  function topicsHtml(cid, g, q) {
    var qq = (q || '').trim().toLowerCase(), out = '', n = 0;
    g.topics.forEach(function (tp, i) {
      var lb = L2(tp);
      if (qq && lb.toLowerCase().indexOf(qq) < 0) return;
      n++;
      out += '<button type="button" class="cnh-topic" data-act="topic-pick" data-c="' + esc(cid) + '" data-g="' + esc(g.id) + '" data-id="' + esc(tp.id) + '"><span class="n">' + (i + 1) + '</span><span>' + esc(lb) + '</span>' + ic('right') + '</button>';
    });
    return out || '<p class="cnh-sub" style="text-align:center;padding:18px 0">' + esc(tx('noResult')) + '</p>';
  }
  function renderGroup(cid, gid) {
    var x = catOf(cid), g = groupOf(cid, gid), h = '';
    if (!g) { back(); return; }
    S.view = 'group'; setTop(L2(g.label));
    h += '<div class="cnh-crumb"><span>' + esc(dLabel(x.c)) + '</span>' + ic('right', 'xs') + '<b>' + esc(L2(g.label)) + '</b></div>';
    h += accessBar(cid);
    h += '<div class="cnh-card cnh-own" style="margin-bottom:16px"><b class="cnh-h cnh-h3">' + esc(tx('otherT')) + '</b><p class="cnh-sub" style="margin:4px 0 12px">' + esc(tx('otherS')) + '</p><div class="cnh-inline"><input class="cnh-input" data-f="own" maxlength="80" autocomplete="off" placeholder="' + esc(tx('ownPh')) + '"><button type="button" class="cnh-btn primary" data-act="own" data-c="' + esc(cid) + '" data-g="' + esc(gid) + '">' + esc(tx('contB')) + '</button></div></div>';
    h += '<div class="cnh-eyebrow" style="margin-top:4px">' + esc(tx('pickTopic')) + ' · ' + esc(tx('topicsN', { n: g.topics.length })) + '</div>';
    if (g.topics.length > 10) h += '<input type="search" class="cnh-input" data-f="tsearch" placeholder="' + esc(tx('searchT')) + '" style="margin:0 0 12px" autocomplete="off">';
    h += '<div id="cnh-tlist">' + topicsHtml(cid, g, '') + '</div>';
    setRoot(h);
  }

  /* ---------------------------- Création d'un parcours ---------------------------- */
  function renderCreate(cid, gid, topic) {
    var x = catOf(cid), g = gid ? groupOf(cid, gid) : null, c = S.cfg, acc = accOf(cid);
    if (!S.form || S.form.domain !== cid || S.form.group !== (gid || '') || (topic != null && S.form.seed !== topic)) S.form = { domain: cid, group: gid || '', topic: topic || '', seed: topic, level: 'beginner', goal: '', hours: 4, style: 'balanced' };
    var f = S.form, h = '', isLang = cid === 'languages';
    S.view = 'create'; setTop(tx('createT'));
    h += '<div class="cnh-crumb"><span>' + esc(dLabel(x.c)) + '</span>' + (g ? ic('right', 'xs') + '<b>' + esc(L2(g.label)) + '</b>' : '') + '</div>';
    h += '<div class="cnh-formhead">' + domIcon(cid) + '<div class="cnh-grow"><h3 class="cnh-h cnh-h2">' + esc(g ? L2(g.label) : dLabel(x.c)) + '</h3><p class="cnh-sub">' + esc(tx('formS')) + '</p></div></div>';
    h += '<div id="cnh-create-err"></div>';
    h += '<label class="cnh-field"><span class="cnh-label">' + esc(tx('learnQ')) + '</span><input class="cnh-input" data-f="topic" maxlength="80" autocomplete="off" placeholder="' + esc(tx('ownPh')) + '" value="' + esc(f.topic) + '"></label>';
    h += '<div class="cnh-field"><span class="cnh-label">' + esc(isLang ? tx('levelQL') : tx('levelQ')) + '</span><div class="cnh-seg">' +
      [['beginner', 'lv1'], ['intermediate', 'lv2'], ['advanced', 'lv3']].map(function (l) { return '<button type="button" data-act="level" data-v="' + l[0] + '" class="' + (f.level === l[0] ? 'on' : '') + '">' + esc(tx(isLang ? l[1] + 'L' : l[1])) + '</button>'; }).join('') + '</div></div>';
    h += '<p class="cnh-hint" id="cnh-lv-h" style="margin:-6px 0 14px">' + esc(tx({ beginner: 'lv1H', intermediate: 'lv2H', advanced: 'lv3H' }[f.level] || 'lv1H')) + '</p>';
    h += '<details class="cnv-adv"><summary><span>' + esc(tx('advT')) + '</span><small>' + esc(tx('advS')) + '</small></summary>';
    h += '<div class="cnh-field"><span class="cnh-label">' + esc(tx('styleQ')) + '</span><div class="cnh-seg four">' +
      [['balanced', 'st1'], ['practice', 'st2'], ['theory', 'st3'], ['exam', 'st4']].map(function (l) { return '<button type="button" data-act="style" data-v="' + l[0] + '" class="' + (f.style === l[0] ? 'on' : '') + '">' + esc(tx(l[1])) + '</button>'; }).join('') + '</div><p class="cnh-hint" id="cnh-style-h">' + esc(tx('stH_' + f.style)) + '</p></div>';
    h += '<label class="cnh-field"><span class="cnh-label">' + esc(tx('goalQ')) + '</span><textarea class="cnh-input" data-f="goal" maxlength="240" placeholder="' + esc(tx('goalPh')) + '">' + esc(f.goal) + '</textarea></label>';
    h += '<label class="cnh-field"><span class="cnh-label-row"><span>' + esc(tx('hoursQ')) + '</span><b id="cnh-hours-v">' + esc(tx('hoursV', { n: f.hours })) + '</b></span><input class="cnh-range" type="range" data-f="hours" min="1" max="20" step="1" value="' + f.hours + '"></label>';
    h += '</details>';
    if (!c.plus.active) h += '<div class="cnh-notice">' + ic('bulb') + '<span>' + esc(tx('freeNote', { a: c.trial.lessons.max, b: c.trial.tutor.max })) + '</span></div>';
    if (!acc.open) h += accessBar(cid);
    h += '<button type="button" class="cnh-btn primary block" data-act="create"' + (c.enabled && c.aiReady && acc.open ? '' : ' disabled') + '>' + ic('spark') + esc(tx('createBtn')) + '</button>';
    setRoot(h);
  }
  async function doCreate() {
    var f = S.form;
    if (!f || f.topic.trim().length < 2) { var e0 = $('cnh-create-err'); if (e0) e0.innerHTML = '<div class="cnh-notice bad">' + ic('alert') + '<span>' + esc(tx('learnQ')) + '</span></div>'; return; }
    var msgs = [tx('c1'), tx('c2'), tx('c3'), tx('c4')], i = 0;
    setRoot('<div class="cnh-load"><div class="cnh-spin"></div><h3 class="cnh-h cnh-h2" id="cnh-ld" style="margin:0 0 6px">' + esc(msgs[0]) + '</h3><p class="cnh-sub">' + esc(tx('creatingS')) + '</p></div>');
    var tm = setInterval(function () { i = Math.min(i + 1, msgs.length - 1); var el = $('cnh-ld'); if (el) el.textContent = msgs[i]; }, 5500);
    try {
      var r = await call('academy_study', { op: 'create_path', domain: f.domain, group: f.group, style: f.style, topic: f.topic, level: f.level, goal: f.goal, hoursPerWeek: f.hours, lang: lang() });
      clearInterval(tm);
      S.path = r.path; S.form = null; S.chat = []; S.lesson = null;
      replaceTop('path', { id: r.path.id });
    } catch (e) {
      clearInterval(tm);
      renderCreate(f.domain, f.group, null);
      var el = $('cnh-create-err');
      if (el) el.innerHTML = isPaywall(e) ? paywallHtml(errMsg(e)) : '<div class="cnh-notice bad">' + ic('alert') + '<span>' + esc(errMsg(e)) + '</span></div>';
    }
  }
  async function doUnlock(id) {
    var a = accOf(id);
    if (!window.confirm(tx('unlockConfirm', { c: dLabel(catOf(id).c), p: a.price }))) return;
    try {
      var r = await call('academy_study', { op: 'unlock', domain: id });
      try { if (me() && typeof r.newBalance === 'number') { me().balance = r.newBalance; var w = $('wallet-balance'); if (w) w.textContent = r.newBalance.toFixed(2) + '$'; } } catch (e) { /* ignore */ }
      toast(tx('unlocked'), 'success');
      S.cfg = await call('academy_study', { op: 'config' });
      renderEntry();
    } catch (e) {
      var m = errMsg(e); toast(m, 'error');
      if (/solde/i.test(m)) { try { showDashTab('wallet'); } catch (x) { /* ignore */ } }
    }
  }

  /* ---------------------------- Parcours ---------------------------- */
  function flatLessons(p) { var out = []; (p.modules || []).forEach(function (m, mi) { (m.lessons || []).forEach(function (l, li) { out.push({ id: l.id, title: l.title, mi: mi, li: li, module: m }); }); }); return out; }
  function nextLessonOf(p) { var fl = flatLessons(p), done = p.completed || []; for (var i = 0; i < fl.length; i++) if (done.indexOf(fl[i].id) < 0) return fl[i]; return null; }
  async function openPath(id) {
    setRoot(skeleton(4)); S.view = 'path';
    try { var r = await call('academy_study', { op: 'get_path', pathId: id }); S.path = r.path; S.packInfo = r.pack || null; S.chat = []; withExam(function () { if (S.view === 'path' && S.path && S.path.id === id) renderPath(); }); }
    catch (e) { setRoot(errorBox(errMsg(e), 'back')); }
  }
  function renderPath() {
    var p = S.path, h = '', fl = flatLessons(p), done = p.completed || [], gen = p.generated || [], nx = nextLessonOf(p), pc = pct(done.length, fl.length);
    S.view = 'path';
    setTop(p.title);
    h += '<div class="cnh-row cnh-wrap" style="margin:0 0 6px">' + domIcon(p.domain) + '<span class="cnh-pill">' + esc(levelName(p.level, p.domain)) + '</span>' + (p.groupLabel ? '<span class="cnh-pill">' + esc(p.groupLabel) + '</span>' : '') + '</div>';
    h += '<h2 class="cnh-h cnh-h1" style="margin:8px 0 6px">' + esc(p.title) + '</h2><p class="cnh-sub" style="margin:0 0 14px">' + esc(p.summary) + '</p>';
    h += '<div class="cnh-card"><div class="cnh-row">' + ring(pc) + '<div class="cnh-grow"><b>' + esc(tx('pathProg')) + '</b><div class="cnh-sub">' + esc(tx('lessonsN', { a: done.length, b: fl.length })) + '</div></div></div>';
    if (nx) h += '<button type="button" class="cnh-btn primary block" style="margin-top:14px" data-act="lesson" data-id="' + esc(nx.id) + '">' + ic('right') + esc(done.length ? tx('continueL', { t: nx.title }) : tx('start')) + '</button>';
    else h += '<div class="cnh-notice ok" style="margin:14px 0 0">' + ic('check') + '<span>' + esc(tx('allDone')) + '</span></div>';
    h += '</div>';
    if (fl.length && window.CNAcadExam && p.exam) h += window.CNAcadExam.cardHtml(examCtx());
    if (p.outcomes && p.outcomes.length) h += '<div class="cnh-card"><b class="cnh-h cnh-h3">' + esc(tx('outcomes')) + '</b><ul class="cnh-outcomes">' + p.outcomes.map(function (o) { return '<li>' + ic('check') + '<span>' + esc(o) + '</span></li>'; }).join('') + '</ul></div>';
    (p.modules || []).forEach(function (m, mi) {
      var md0 = (m.lessons || []).filter(function (l) { return done.indexOf(l.id) >= 0; }).length;
      h += '<div class="cnh-mod"><div class="cnh-mod-h"><span class="cnh-mod-n">' + (mi + 1) + '</span><div class="cnh-grow"><b class="cnh-ellipsis" style="display:block">' + esc(m.title) + '</b><span class="cnh-sub">' + esc(tx('lessonsN', { a: md0, b: m.lessons.length })) + '</span></div></div>';
      m.lessons.forEach(function (l) {
        var isDone = done.indexOf(l.id) >= 0, isGen = gen.indexOf(l.id) >= 0;
        h += '<button type="button" class="cnh-lrow" data-act="lesson" data-id="' + esc(l.id) + '"><span class="cnh-dot ' + (isDone ? 'done' : isGen ? 'gen' : '') + '">' + (isDone ? ic('check') : '') + '</span><span class="cnh-grow"><b class="cnh-ellipsis" style="display:block;font-size:.93rem">' + esc(l.title) + '</b><span class="cnh-sub cnh-ellipsis" style="display:block;font-size:.8rem">' + esc(l.summary) + '</span></span>' + ic('right') + '</button>';
      });
      h += '</div>';
    });
    h += '<div class="cnh-eyebrow">' + esc(tx('askT')) + '</div><div class="cnh-todo">' +
      '<button type="button" class="cnh-btn soft" data-act="tutor">' + ic('chat') + esc(tx('tutorT')) + '</button>' +
      '<button type="button" class="cnh-btn soft" data-act="review">' + ic('cards') + esc(tx('reviewB')) + '</button>' +
      (done.length > 0 ? '<button type="button" class="cnh-btn soft" data-act="rev" data-id="' + esc(p.id) + '">' + ic('refresh') + esc(tx('revRow')) + '</button>' : '') +
      (fl.length && (packInfo().enabled || p.packOwned) ? '<button type="button" class="cnh-btn soft" data-act="pack">' + ic('download') + esc(packLabel()) + '</button>' : '') +
      (!nx && fl.length && (!window.CNAcadExam || !p.exam || p.exam.passed) ? '<button type="button" class="cnh-btn primary" data-act="cert">' + ic('cap') + esc(tx('certB')) + '</button>' : '') +
      '<button type="button" class="cnh-btn danger" data-act="delete">' + ic('trash') + esc(tx('delPath')) + '</button></div>';
    setRoot(h);
  }
  /* ---------- Révision des flashcards ---------- */
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t0 = a[i]; a[i] = a[j]; a[j] = t0; } return a; }
  async function openReview() {
    setRoot(skeleton(2)); S.view = 'review'; setTop(tx('reviewT'));
    try { var r = await call('academy_study', { op: 'review', pathId: S.path.id }); S.cards = shuffle(r.cards || []); S.card = 0; renderReview(); }
    catch (e) { setRoot(errorBox(errMsg(e), 'back')); }
  }
  function renderReview() {
    if (!S.cards.length) { setRoot('<div class="cnh-empty"><span class="cnh-dom">' + ic('cards') + '</span><p style="margin:0">' + esc(tx('reviewEmpty')) + '</p></div>'); return; }
    setRoot('<p class="cnh-sub" id="cnh-fc-l" style="margin:0 0 10px"></p><div class="cnh-fc" id="cnh-fc"><div class="cnh-fc-in" data-act="flip"><div class="cnh-fc-f" id="cnh-fc-f"></div><div class="cnh-fc-b" id="cnh-fc-b"></div></div></div>' +
      '<div class="cnh-row cnh-between" style="margin:6px 0"><button type="button" class="cnh-btn sm" data-act="prevc">' + ic('arrow') + esc(tx('prevC')) + '</button><span class="cnh-sub" id="cnh-fc-n"></span><button type="button" class="cnh-btn sm" data-act="nextc">' + esc(tx('nextC')) + ic('right') + '</button></div>' +
      '<p class="cnh-hint" style="text-align:center">' + esc(tx('flipHint')) + '</p><button type="button" class="cnh-btn soft block" style="margin-top:14px" data-act="shuffle">' + ic('refresh') + esc(tx('shuffleB')) + '</button>');
    paintCard();
  }
  /* ---------- Attestation de parcours (document de suivi personnel) ---------- */
  function attestData() {
    var p = S.path, fl = flatLessons(p);
    return { name: (me() && (me().name || me().email)) || '', title: p.title, line: tx('attestMeta', { n: fl.length, l: levelName(p.level, p.domain) }), date: tx('attestDate', { d: fmtDate(Date.now()) }) };
  }
  function openAttest() {
    var a = attestData();
    sheet(tx('attestT'), '<div class="cnh-attest">' + ic('cap') + '<h3 class="cnh-h">' + esc(tx('attestT')) + '</h3><p class="cnh-sub">' + esc(a.name) + '</p><p class="cnh-sub" style="margin:10px 0 0">' + esc(tx('attestBody')) + '</p><p class="cnh-h cnh-h2" style="margin:6px 0">' + esc(a.title) + '</p><p class="cnh-sub">' + esc(a.line) + '</p><p class="cnh-sub">' + esc(a.date) + '</p></div><p class="cnh-hint">' + esc(tx('attestNote')) + '</p>',
      '<button type="button" class="cnh-btn primary block" data-act="attest-print">' + ic('print') + esc(tx('attestPrint')) + '</button>');
  }
  function printAttest() {
    var a = attestData(), w = null;
    try { w = window.open('', '_blank'); } catch (e) { w = null; }
    if (!w) return;
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(tx('attestT')) + '</title><style>body{font-family:Georgia,"Times New Roman",serif;margin:0;padding:32px;color:#111;background:#fff}.b{border:3px double #28374f;padding:56px 32px;text-align:center;max-width:760px;margin:0 auto}h1{font-size:30px;letter-spacing:.01em;text-transform:none;color:#28374f;margin:0 0 30px}p{font-size:17px;line-height:1.6;margin:8px 0}.n{font-size:30px;margin:16px 0}.t{font-size:24px;font-weight:bold;margin:14px 0}.s{color:#555;font-size:13px;margin-top:36px}</style></head><body><div class="b"><h1>' + esc(tx('attestT')) + '</h1><p class="n">' + esc(a.name) + '</p><p>' + esc(tx('attestBody')) + '</p><p class="t">' + esc(a.title) + '</p><p>' + esc(a.line) + '</p><p>' + esc(a.date) + '</p><p class="s">' + esc(tx('attestNote')) + '</p></div></body></html>');
    w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) { /* ignore */ } }, 400);
  }
  async function doDelete() {
    if (!window.confirm(tx('delConfirm'))) return;
    try { await call('academy_study', { op: 'delete_path', pathId: S.path.id }); S.path = null; S.lesson = null; toast(tx('deleted'), 'success'); back(); } catch (e) { toast(errMsg(e), 'error'); }
  }

  /* ---------------------------- Leçon ---------------------------- */
  async function openLesson(lessonId) {
    var p = S.path, fl = flatLessons(p), idx = -1;
    fl.forEach(function (x, i) { if (x.id === lessonId) idx = i; });
    if (idx < 0) return;
    S.view = 'lesson'; S.lessonId = lessonId; S.lesson = null; S.quiz = { answers: [], result: null }; S.card = 0;
    var cached = (p.generated || []).indexOf(lessonId) >= 0;
    setTop(fl[idx].title);
    setRoot('<div class="cnh-load"><div class="cnh-spin"></div><h3 class="cnh-h cnh-h2" style="margin:0 0 6px">' + esc(cached ? fl[idx].title : tx('prep')) + '</h3>' + (cached ? '' : '<p class="cnh-sub">' + esc(tx('prepS')) + '</p>') + '</div>');
    try {
      var r = await call('academy_study', { op: 'lesson', pathId: p.id, lessonId: lessonId });
      S.lesson = r.lesson; S.lesson.done = r.done; S.lesson.best = r.best; S.lesson.note = r.note || '';
      if (!r.cached) { (p.generated = p.generated || []).push(lessonId); call('academy_study', { op: 'config' }).then(function (c) { S.cfg = c; }).catch(function () { /* ignore */ }); }
      renderLesson();
    } catch (e) {
      var svd = savedFind(p.id, lessonId);
      if (svd && (navigator.onLine === false || /fetch|network|load failed/i.test(String(e && e.message)))) { S.lesson = Object.assign({ quiz: [], done: false, best: null }, svd.lesson); toast(tx('savedOffline'), 'info'); renderLesson(); return; }
      if (isPaywall(e)) { call('academy_study', { op: 'config' }).then(function (c) { S.cfg = c; }).catch(function () { /* ignore */ }); setRoot(paywallHtml(errMsg(e))); }
      else setRoot('<div class="cnh-notice bad">' + ic('alert') + '<span>' + esc(errMsg(e)) + '</span></div><button type="button" class="cnh-btn block" data-act="back">' + esc(tx('back')) + '</button>');
    }
  }
  function renderLesson() {
    var p = S.path, l = S.lesson, fl = flatLessons(p), idx = 0, h = '';
    fl.forEach(function (x, i) { if (x.id === S.lessonId) idx = i; });
    var meta = fl[idx];
    S.cards = l.flashcards || [];
    setTop(l.title || meta.title);
    h += '<div class="cnh-sub" style="font-weight:600;margin:0 0 6px">' + esc(tx('moduleN', { n: meta.mi + 1 })) + ' · ' + esc(tx('lessonOf', { a: idx + 1, b: fl.length })) + '</div>';
    h += '<h2 class="cnh-h cnh-h1" style="margin:0 0 10px">' + esc(l.title || meta.title) + '</h2>';
    h += toolbarHtml(!!savedFind(p.id, S.lessonId));
    h += lessonBodyHtml(l);
    h += doubtBlock();
    if (S.cards.length) {
      h += '<div class="cnh-eyebrow cnh-row">' + ic('cards', 'sm') + esc(tx('cardsT')) + '</div>' +
        '<div class="cnh-fc" id="cnh-fc"><div class="cnh-fc-in" data-act="flip"><div class="cnh-fc-f" id="cnh-fc-f"></div><div class="cnh-fc-b" id="cnh-fc-b"></div></div></div>' +
        '<div class="cnh-row cnh-between" style="margin-bottom:6px"><button type="button" class="cnh-btn sm" data-act="prevc">' + esc(tx('prevC')) + '</button><span class="cnh-sub" id="cnh-fc-n"></span><button type="button" class="cnh-btn sm" data-act="nextc">' + esc(tx('nextC')) + '</button></div>' + (l.speechLang ? '<div style="text-align:center;margin-bottom:6px"><button type="button" class="cnh-chip" data-act="speak-card">' + ic('volume', 'sm') + '<span>' + esc(tx('listen')) + '</span></button></div>' : '') + '<p class="cnh-hint" style="text-align:center">' + esc(tx('flipHint')) + '</p>';
    }
    h += '<div class="cnh-eyebrow cnh-row">' + ic('note', 'sm') + esc(tx('notesT')) + '<span class="cnh-sub" id="cnh-note-s" style="margin-left:auto;text-transform:none;letter-spacing:0;font-weight:500"></span></div><textarea class="cnh-input cnh-note" data-f="note" maxlength="2000" placeholder="' + esc(tx('notesPh')) + '">' + esc(l.note || '') + '</textarea>';
    if ((l.quiz || []).length) h += '<div class="cnh-eyebrow cnh-row">' + ic('quiz', 'sm') + esc(tx('quizT')) + '</div><div id="cnh-quiz"></div>';
    h += '<div class="cnh-lbar"><button type="button" class="cnh-btn soft cnh-iconbtn" style="flex:0 0 46px;width:46px;padding:0" data-act="tutor" aria-label="' + esc(tx('askT')) + '">' + ic('chat') + '</button>' +
      '<button type="button" class="cnh-btn ' + (l.done ? 'soft' : 'primary') + '" id="cnh-complete" data-act="complete">' + ic('check') + '<span>' + esc(l.done ? tx('completed') : tx('complete')) + '</span></button>' +
      '<button type="button" class="cnh-btn" data-act="next-lesson" style="flex:0 0 auto"><span>' + esc(tx('nextL')) + '</span>' + ic('right') + '</button></div>';
    setRoot(h);
    paintCard(); if ((l.quiz || []).length) paintQuiz();
    var lid = S.lessonId;
    withVisual(function (Vz) { if (Vz && S.view === 'lesson' && S.lessonId === lid && S.lesson === l) Vz.hydrate(box(), { lesson: l, scope: 'fs', domain: p.domain }); });
    withVoice(function () { /* le moteur de voix (voix pro, micro) se prépare pendant que l'élève lit : le premier clic est alors immédiat */ });
  }
  function paintCard() {
    var c = S.cards[S.card]; if (!c) return;
    var f = $('cnh-fc-f'), b = $('cnh-fc-b'), n = $('cnh-fc-n'), box = $('cnh-fc');
    if (!f) return;
    if (box) box.classList.remove('flip');
    f.textContent = c.front; b.textContent = c.back; n.textContent = (S.card + 1) + ' / ' + S.cards.length;
    var ll = $('cnh-fc-l'); if (ll) ll.textContent = c.lesson || '';
  }
  function paintQuiz() {
    var host = $('cnh-quiz'), q = S.lesson.quiz || [], st = S.quiz, h = '';
    if (!host) return;
    var res = st.result;
    if (res) h += '<div class="cnh-score ' + (res.passed ? 'ok' : 'no') + '"><b>' + res.score + '%</b><span>' + esc(res.passed ? tx('scoreOk', { n: res.score }) : tx('scoreNo', { n: res.score, p: res.passMark })) + '</span></div>';
    q.forEach(function (x, qi) {
      h += '<div class="cnh-q"><p class="cnh-q-t">' + (qi + 1) + '. ' + inline(x.q) + '</p>';
      x.options.forEach(function (o, oi) {
        var cls = '';
        if (res) { var rv = res.review[qi]; if (oi === rv.answer) cls = 'good'; else if (st.answers[qi] === oi) cls = 'bad'; }
        else if (st.answers[qi] === oi) cls = 'on';
        h += '<button type="button" class="cnh-opt ' + cls + '" data-act="qopt" data-q="' + qi + '" data-o="' + oi + '"' + (res ? ' disabled' : '') + '><span class="k">' + String.fromCharCode(65 + oi) + '</span><span>' + inline(o) + '</span></button>';
      });
      if (res && res.review[qi].why) h += '<p class="cnh-why">' + inline(res.review[qi].why) + '</p>';
      if (res && st.answers[qi] !== res.review[qi].answer) h += '<button type="button" class="cnh-btn ghost sm" data-act="doubt" data-k="quiz" data-qi="' + qi + '">' + ic('chat') + esc(tx('doubtQ')) + '</button>';
      h += '</div>';
    });
    h += res ? '<button type="button" class="cnh-btn block" data-act="qretry">' + esc(tx('retry')) + '</button>' : '<button type="button" class="cnh-btn primary block" data-act="qsubmit">' + esc(tx('validate')) + '</button>';
    host.innerHTML = h;
  }
  async function submitQuiz() {
    var q = S.lesson.quiz || [], st = S.quiz;
    for (var i = 0; i < q.length; i++) if (typeof st.answers[i] !== 'number') { toast(tx('answerAll'), 'info'); return; }
    try {
      var r = await call('academy_study', { op: 'quiz', pathId: S.path.id, lessonId: S.lessonId, answers: st.answers });
      st.result = r; paintQuiz();
      S.path.scores = S.path.scores || {}; S.path.scores[S.lessonId] = Math.max(S.path.scores[S.lessonId] || 0, r.score);
      if (r.xpGained) toast(tx('gained', { n: r.xpGained }), 'success');
    } catch (e) { toast(errMsg(e), 'error'); }
  }
  function saveNote(pathId, lessonId, text) {
    call('academy_study', { op: 'note', pathId: pathId, lessonId: lessonId, text: text }).then(function () { var el = $('cnh-note-s'); if (el && S.lessonId === lessonId) el.textContent = tx('notesSaved'); }).catch(function (e) { toast(errMsg(e), 'error'); });
  }
  async function completeLesson() {
    var btn = $('cnh-complete'); if (!btn || btn.disabled) return;
    var undo = !!S.lesson.done;
    btn.disabled = true;
    try {
      var r = await call('academy_study', { op: 'complete', pathId: S.path.id, lessonId: S.lessonId, undo: undo });
      var done = S.path.completed = S.path.completed || [], k = done.indexOf(S.lessonId);
      if (r.done) { if (k < 0) done.push(S.lessonId); S.lesson.done = true; } else { if (k >= 0) done.splice(k, 1); S.lesson.done = false; }
      btn.className = 'cnh-btn ' + (S.lesson.done ? 'soft' : 'primary');
      btn.querySelector('span').textContent = S.lesson.done ? tx('completed') : tx('complete');
      if (r.done && r.xpGained) toast(tx('gained', { n: r.xpGained }) + ' · ' + tx('streakNow', { n: r.streak }), 'success');
      if (r.pathDone) {
        toast(tx('allDone'), 'success');
        if (S.path && S.path.exam) S.path.exam.missing = 0;
        withExam(function (X) { if (X && S.path) setTimeout(function () { X.celebrate(examCtx()); }, 700); else withPack(function (P) { if (P && S.path) setTimeout(function () { P.celebrate(packCtx()); }, 700); }); });
      }
      loadHome(true);
    } catch (e) { toast(errMsg(e), 'error'); }
    btn.disabled = false;
  }

  /* =====================================================================
     SUPPORTS DE COURS : voix, vocabulaire, phrases, tableaux, sauvegarde, export
     ===================================================================== */
  var UI_TAGS = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', it: 'it-IT', pt: 'pt-PT', de: 'de-DE', sw: 'sw-KE', ln: 'fr-CD' };
  var VO = { rate: 0.9, slow: false, tok: 0, on: null, warned: {}, rec: null, hideTr: false };
  function baseRate() { return window.CNVoice ? window.CNVoice.rate() : 0.9; }
  function curRate() { return VO.slow ? 0.7 : baseRate(); }
  // Moteur de voix partagé (voix professionnelles, micro, choix de la voix) : chargé à la demande, jamais bloquant.
  function withVoice(cb) {
    if (window.CNVoice) { cb(window.CNVoice); return; }
    var sc = document.querySelector('script[data-cn-voice]');
    if (!sc) { sc = document.createElement('script'); sc.src = 'academy-voice.js?v=20261218'; sc.async = true; sc.setAttribute('data-cn-voice', '1'); document.head.appendChild(sc); }
    sc.addEventListener('load', function () { cb(window.CNVoice || null); });
    sc.addEventListener('error', function () { cb(null); });
  }
  // Le haut-parleur est proposé partout : voix professionnelle (lecteur audio) ou, à défaut, voix du téléphone.
  function devTts() { try { return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); } catch (e) { return false; } }
  function ttsOk() { return devTts() || typeof Audio === 'function'; }
  function pickVoice(tag) {
    try {
      var vs = window.speechSynthesis.getVoices() || [], t0 = String(tag || '').toLowerCase().replace('_', '-'), b = t0.split('-')[0], best = null, score = -1;
      vs.forEach(function (v) {
        var l = String(v.lang || '').toLowerCase().replace('_', '-'), s = -1;
        if (l === t0) s = 3; else if (l.split('-')[0] === b) s = 2;
        if (s < 0) return;
        if (/google|natural|neural|online/i.test(v.name || '')) s += 0.5;
        // voix robotiques ou de fantaisie : jamais choisies si une autre voix de la langue existe
        if (/espeak|compact|festival|flite|mbrola|robot|\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox)\b/i.test(v.name || '')) s -= 1.5;
        if (s > score) { score = s; best = v; }
      });
      return { voice: best, any: vs.length > 0 };
    } catch (e) { return { voice: null, any: false }; }
  }
  function speechText(t) { return String(t == null ? '' : t).replace(/```[\s\S]*?```/g, ' ').replace(/[*_`#>|]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function speechChunks(t) {
    var out = [], cur = '';
    speechText(t).replace(/([.!?…:;])\s+/g, '$1\u0001').split('\u0001').forEach(function (s) {
      if (cur && (cur + ' ' + s).length > 170) { out.push(cur); cur = s; } else cur = cur ? cur + ' ' + s : s;
    });
    if (cur) out.push(cur);
    return out;
  }
  function markSpeaking(btn) {
    [].forEach.call(document.querySelectorAll('.cnh-spk.on,.cnh-spk.wait,.cnh-chip.on[data-act="speak-lesson"]'), function (b) { b.classList.remove('on'); b.classList.remove('wait'); });
    VO.on = btn || null;
    if (btn) btn.classList.add('on');
  }
  function stopSpeech() {
    VO.tok++;
    try { if (window.CNVoice) window.CNVoice.stop(); else if (devTts()) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    markSpeaking(null);
    try { if (window.CNVisual) window.CNVisual.stop(); } catch (e) { /* ignore */ }
  }
  // Secours : le moteur partagé ne s'est pas chargé (hors ligne, erreur) -> voix du téléphone seule.
  function speakDevice(text, tag, btn) {
    if (!devTts()) { toast(tx('ttsNo'), 'info'); return; }
    var vtag = tag || UI_TAGS[lang()] || 'fr-FR', parts = speechChunks(text);
    if (!parts.length) return;
    var pv = pickVoice(vtag), token = VO.tok, i = 0;
    markSpeaking(btn);
    (function next() {
      if (token !== VO.tok) return;
      if (i >= parts.length) { markSpeaking(null); return; }
      var u = new SpeechSynthesisUtterance(parts[i++]);
      u.lang = pv.voice && pv.voice.lang ? pv.voice.lang : vtag;
      u.rate = curRate();
      if (pv.voice) u.voice = pv.voice;
      u.onend = next;
      u.onerror = function () { if (token === VO.tok) markSpeaking(null); };
      try { window.speechSynthesis.speak(u); } catch (e) { markSpeaking(null); }
    })();
  }
  function speak(text, tag, btn, noCache) {
    var CV = window.CNVoice, wasOn = !!btn && btn === VO.on;
    stopSpeech();
    if (wasOn) return;
    var vtag = tag || UI_TAGS[lang()] || 'fr-FR';
    if (!CV) {
      // Le moteur partagé arrive : on lit dès qu'il est là (voix du téléphone si le chargement échoue).
      var wait = ++VO.tok; markSpeaking(btn);
      withVoice(function (cv) { if (wait !== VO.tok) return; VO.tok++; if (cv) speak(text, tag, btn, noCache); else { markSpeaking(null); speakDevice(text, tag, btn); } });
      return;
    }
    if (!CV.can()) { toast(tx('ttsNo'), 'info'); return; }
    var token = ++VO.tok;
    markSpeaking(btn);
    CV.speak(text, vtag, {
      src: 'hub', rate: curRate(), cache: !noCache && String(text).length <= 90,
      onwait: function () { if (token === VO.tok && btn) btn.classList.add('wait'); },
      onplan: function (engine) {
        if (engine !== 'device' || !tag || VO.warned[tag] || token !== VO.tok) return;
        var pv = CV.pick(vtag);
        if (pv.any && !pv.voice) { VO.warned[tag] = 1; toast(tx('noVoice', { l: tag }), 'info'); }
      },
      onstart: function () { if (token === VO.tok && btn) btn.classList.remove('wait'); },
      onend: function () { if (token === VO.tok) markSpeaking(null); }
    });
  }
  // Un autre lecteur (lecteur guidé, assistant du cours) prend la voix : on s'arrête sans bruit.
  document.addEventListener('cnvoice:claim', function (e) { if (e.detail && e.detail.src !== 'hub') { VO.tok++; markSpeaking(null); } });
  if (devTts()) { try { window.speechSynthesis.getVoices(); window.speechSynthesis.addEventListener('voiceschanged', function () { /* voix chargées */ }); } catch (e) { /* ignore */ } }

  // Exercice de prononciation : micro (reconnaissance du navigateur, ou enregistrement envoyé au serveur si elle n'existe pas),
  // note de 0 à 100 et mots justes / à reprendre.
  function recOk() {
    if (window.CNVoice) return window.CNVoice.micOk();
    try { return !!(window.SpeechRecognition || window.webkitSpeechRecognition || (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (window.AudioContext || window.webkitAudioContext))); } catch (e) { return false; }
  }
  function pronHtml(res, CV) {
    var sc = Math.max(0, Math.min(100, Math.round(res.score || 0)));
    var words = (res.words || []).map(function (w) { return '<span class="pw ' + (w.ok ? 'ok' : 'bad') + '">' + esc(w.w) + '</span>'; }).join(' ');
    var tip = res.tip || (CV ? CV.tip(res) : '');
    return '<b>' + sc + ' %</b> · ' + esc(tx('heard')) + ' : « ' + esc(res.text || '') + ' »' + (words ? '<span class="cnh-pw">' + words + '</span>' : '') + (tip ? '<span class="cnh-pt2">' + esc(tip) + '</span>' : '');
  }
  function listenTo(text, tag, outEl, btn) {
    if (!outEl) return;
    var CV = window.CNVoice;
    if (!CV) {
      outEl.className = 'cnh-pron'; outEl.textContent = tx('listening');
      withVoice(function (cv) { if (cv) listenTo(text, tag, outEl, btn); else { outEl.className = 'cnh-pron low'; outEl.textContent = tx('recFail'); } });
      return;
    }
    var cur = VO.rec;
    if (cur) { var same = cur.btn === btn; if (same) { cur.h.stop(); return; } cur.h.cancel(); if (cur.btn) cur.btn.classList.remove('on'); VO.rec = null; }
    stopSpeech();
    var rec = { btn: btn, h: null };
    if (btn) btn.classList.add('on');
    outEl.className = 'cnh-pron'; outEl.textContent = tx('listening');
    function clear() { if (VO.rec === rec) VO.rec = null; if (btn) btn.classList.remove('on'); }
    rec.h = CV.listen({
      lang: tag || 'en-US', expected: text,
      onState: function (s) { if (s === 'listening') outEl.textContent = CV.T('micOn'); else if (s === 'analyzing') outEl.textContent = CV.T('micWork'); else outEl.textContent = tx('listening'); },
      onInterim: function (t) { if (t) outEl.textContent = '… ' + t; },
      onDone: function (res) { clear(); var sc = res.score || 0; outEl.className = 'cnh-pron ' + (sc >= 80 ? 'ok' : sc >= 55 ? 'mid' : 'low'); outEl.innerHTML = pronHtml(res, CV); },
      onError: function (err) { clear(); outEl.className = 'cnh-pron low'; outEl.textContent = err && err.message ? err.message : tx('recFail'); }
    });
    VO.rec = rec;
  }

  /* ---------------------------- Cours enregistrés (sur cet appareil) ---------------------------- */
  var SAVE_KEY = 'cnh_saved_v1', SAVE_MAX = 300;
  function uidKey() { var u = me(); return u && u.uid ? u.uid : 'anon'; }
  function savedAll() { try { var j = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; } }
  function savedList() { var l = savedAll()[uidKey()]; return Array.isArray(l) ? l : []; }
  function savedWrite(list) { try { var all = savedAll(); all[uidKey()] = list; localStorage.setItem(SAVE_KEY, JSON.stringify(all)); return true; } catch (e) { return false; } }
  function savedIndex(list, pid, lid) { for (var i = 0; i < list.length; i++) if (list[i].pathId === pid && list[i].lessonId === lid) return i; return -1; }
  function savedFind(pid, lid) { var l = savedList(), i = savedIndex(l, pid, lid); return i >= 0 ? l[i] : null; }
  function slimLesson(l) { var o = {}; for (var k in l) if (Object.prototype.hasOwnProperty.call(l, k) && k !== 'quiz' && k !== 'done' && k !== 'best') o[k] = l[k]; return o; }
  // Garde plusieurs leçons d'un coup (bouton « Garder dans l'application » du cours complet). Si l'espace manque, on réduit au lieu de refuser.
  function keepPathLessons(p, cache) {
    var fresh = [], seen = {};
    (p.modules || []).forEach(function (m) {
      (m.lessons || []).forEach(function (l) {
        var les = cache && cache[l.id]; if (!les || seen[l.id]) return; seen[l.id] = 1;
        fresh.push({ pathId: p.id, lessonId: l.id, title: les.title || l.title || '', pathTitle: p.title || '', domain: p.domain || '', savedAt: Date.now(), lesson: slimLesson(les) });
      });
    });
    if (!fresh.length) return { kept: 0, total: 0 };
    var others = savedList().filter(function (x) { return !(x.pathId === p.id && seen[x.lessonId]); });
    var keepO = Math.min(others.length, Math.max(0, SAVE_MAX - fresh.length)), nf = fresh.length;
    for (var guard = 0; guard < 14; guard++) {
      if (savedWrite(fresh.slice(0, nf).concat(others.slice(0, keepO)))) { paintSaveBtn(); return { kept: nf, total: fresh.length }; }
      if (keepO > 0) keepO = Math.floor(keepO / 2); else if (nf > 0) nf = Math.floor(nf / 2); else break;
    }
    return { kept: 0, total: fresh.length };
  }
  function paintSaveBtn() {
    var b = $('cnh-save-btn'); if (!b || !S.path) return;
    var on = !!savedFind(S.path.id, S.lessonId);
    b.classList.toggle('on', on);
    var sp = b.querySelector('span'); if (sp) sp.textContent = tx(on ? 'savedL' : 'saveL');
  }
  function toggleSave() {
    var p = S.path, l = S.lesson; if (!p || !l) return;
    var list = savedList(), i = savedIndex(list, p.id, S.lessonId);
    if (i >= 0) { list.splice(i, 1); savedWrite(list); toast(tx('savedRemoved'), 'info'); }
    else {
      list.unshift({ pathId: p.id, lessonId: S.lessonId, title: l.title || '', pathTitle: p.title || '', domain: p.domain || '', savedAt: Date.now(), lesson: slimLesson(l) });
      if (!savedWrite(list.slice(0, SAVE_MAX))) { toast(tx('savedFull'), 'error'); return; }
      toast(tx('savedOk'), 'success');
    }
    paintSaveBtn();
  }

  /* ---------------------------- Blocs didactiques ---------------------------- */
  function spkBtn(text, tag, extra, noCache) {
    return '<button type="button" class="cnh-spk' + (extra ? ' ' + extra : '') + '" data-act="speak" data-s="' + esc(text) + '" data-l="' + esc(tag || '') + '"' + (noCache ? ' data-nc="1"' : '') + ' aria-label="' + esc(tx('listen')) + '">' + ic('volume') + '</button>';
  }
  function micBtn(text, tag, extra) {
    return '<button type="button" class="cnh-spk mic' + (extra ? ' ' + extra : '') + '" data-act="rec" data-s="' + esc(text) + '" data-l="' + esc(tag || '') + '" aria-label="' + esc(tx('repeatB')) + '">' + ic('mic') + '</button>';
  }
  function tablesHtml(l) {
    return (l.tables || []).map(function (t) {
      return '<div class="cnh-box"><div class="cnh-box-t">' + ic('book') + esc(t.title || tx('tableT')) + '</div><div class="cnh-scroll"><table class="cnh-tbl"><thead><tr>' +
        t.headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        t.rows.map(function (r) { r = r.c || r; return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></div>';
    }).join('');
  }
  // Vocabulaire : chaque mot et chaque exemple a son haut-parleur ; dans un cours de langue, chacun a aussi son micro (note de prononciation).
  function vocabHtml(l) {
    if (!l.vocabulary || !l.vocabulary.length) return '';
    var tag = l.speechLang || '', canRec = tag && recOk();
    return '<div class="cnh-eyebrow cnh-row">' + ic('book', 'sm') + esc(tx('vocabT')) + '</div><div class="cnh-vocab">' + l.vocabulary.map(function (v) {
      var head = tag ? '<span class="cnh-pbtns">' + spkBtn(v.term, tag) + (canRec ? micBtn(v.term, tag) : '') + '</span>' : spkBtn(v.term + '. ' + v.meaning, '');
      return '<div class="cnh-vi"><div class="cnh-vi-h"><div class="cnh-grow"><b class="cnh-vt">' + esc(v.term) + '</b>' + (v.phonetic ? ' <span class="cnh-ph">/' + esc(v.phonetic) + '/</span>' : '') + '</div>' + head + '</div>' +
        '<div class="cnh-tr">' + esc(v.meaning) + '</div>' +
        (v.example ? '<div class="cnh-ve"><span class="cnh-ve-t">' + esc(v.example) + '</span>' + (tag ? ' <span class="cnh-pbtns">' + spkBtn(v.example, tag, 'sm') + (canRec ? micBtn(v.example, tag, 'sm') : '') + '</span>' : '') + '</div>' : '') +
        (tag && canRec ? '<div class="cnh-pron" aria-live="polite"></div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function phrasesHtml(l) {
    if (!l.phrases || !l.phrases.length) return '';
    var tag = l.speechLang || '', canRec = tag && recOk();
    return '<div class="cnh-eyebrow cnh-row">' + ic('volume', 'sm') + esc(tx('phrasesT')) + '</div>' +
      '<div class="cnh-ctl"><span class="cnh-sub">' + esc(tx('speed')) + '</span>' +
      '<button type="button" class="cnh-chip' + (VO.slow ? ' on' : '') + '" data-act="rate" data-v="0.7">' + esc(tx('slow')) + '</button>' +
      '<button type="button" class="cnh-chip' + (!VO.slow ? ' on' : '') + '" data-act="rate" data-v="0.9">' + esc(tx('normal')) + '</button>' +
      (tag ? '<button type="button" class="cnh-chip" data-act="voice" data-l="' + esc(tag) + '">' + esc(tx('voiceBtn')) + '</button>' : '') +
      '<button type="button" class="cnh-chip' + (VO.hideTr ? ' on' : '') + '" data-act="trtoggle" style="margin-left:auto">' + esc(tx('hideTr')) + '</button></div>' +
      '<div class="cnh-phr' + (VO.hideTr ? ' cnh-hidetr' : '') + '" id="cnh-phr">' + l.phrases.map(function (p) {
        return '<div class="cnh-pi"><div class="cnh-pi-h"><div class="cnh-pt">' + esc(p.text) + '</div><div class="cnh-pbtns">' + (tag ? spkBtn(p.text, tag) : '') + (canRec ? micBtn(p.text, tag) : '') + '</div></div>' +
          (p.phonetic ? '<div class="cnh-ph">' + esc(p.phonetic) + '</div>' : '') + (p.translation ? '<div class="cnh-tr">' + esc(p.translation) + '</div>' : '') + '<div class="cnh-pron" aria-live="polite"></div></div>';
      }).join('') + '</div>' + (tag && !recOk() ? '<p class="cnh-hint">' + esc(tx('noRec')) + '</p>' : '');
  }
  // Tout le matériel d'étude d'une leçon, de l'objectif au résumé (sans quiz, notes ni cartes interactives).
  function lessonBodyHtml(l) {
    var h = '';
    if (l.objective) h += '<div class="cnh-notice">' + ic('bulb') + '<span>' + esc(l.objective) + '</span></div>';
    h += '<div class="cnh-md" style="margin:0 0 16px">' + md(l.content) + '</div>';
    if (l.keyPoints && l.keyPoints.length) h += '<div class="cnh-box key"><div class="cnh-box-t">' + ic('star') + esc(tx('keyT')) + '</div><ul>' + l.keyPoints.map(function (k) { return '<li>' + inline(k) + '</li>'; }).join('') + '</ul></div>';
    h += tablesHtml(l) + vocabHtml(l) + phrasesHtml(l);
    if (l.example) h += '<div class="cnh-box ex"><div class="cnh-box-t">' + ic('bulb') + esc(tx('exT')) + '</div><div class="cnh-md" style="font-size:.95rem">' + md(l.example) + '</div></div>';
    if (l.mnemonic) h += '<div class="cnh-notice">' + ic('spark') + '<span><b>' + esc(tx('mnemoT')) + ' : </b>' + esc(l.mnemonic) + '</span></div>';
    if (l.exercise && l.exercise.prompt) {
      h += '<div class="cnh-box"><div class="cnh-box-t">' + ic('code') + esc(tx('exerciseT')) + '</div><div class="cnh-md" style="font-size:.95rem">' + md(l.exercise.prompt) + '</div><div class="cnh-row cnh-wrap" style="margin-top:10px">' +
        (l.exercise.hint ? '<button type="button" class="cnh-btn soft sm" data-act="reveal" data-t="cnh-hint">' + esc(tx('hint')) + '</button>' : '') +
        (l.exercise.solution ? '<button type="button" class="cnh-btn soft sm" data-act="reveal" data-t="cnh-sol">' + esc(tx('solution')) + '</button>' : '') + '</div>' +
        (l.exercise.hint ? '<div id="cnh-hint" hidden class="cnh-notice" style="margin:10px 0 0">' + ic('bulb') + '<span>' + esc(l.exercise.hint) + '</span></div>' : '') +
        (l.exercise.solution ? '<div id="cnh-sol" hidden class="cnh-md" style="margin-top:10px;padding:12px;border-radius:12px;background:var(--cnh-ok-bg)">' + md(l.exercise.solution) + '</div>' : '') + '</div>';
    }
    if (l.summary) h += '<div class="cnh-box sum"><div class="cnh-box-t">' + ic('check') + esc(tx('summaryT')) + '</div><div class="cnh-md" style="font-size:.95rem">' + md(l.summary) + '</div></div>';
    return h;
  }
  function toolbarHtml(saved) {
    return '<div class="cnh-tools">' +
      '<button type="button" class="cnh-chip" id="cnh-listen-btn" data-act="speak-lesson">' + ic('volume', 'sm') + '<span>' + esc(tx('listen')) + '</span></button>' +
      '<button type="button" class="cnh-chip' + (saved ? ' on' : '') + '" id="cnh-save-btn" data-act="save-lesson">' + ic('bookmark', 'sm') + '<span>' + esc(tx(saved ? 'savedL' : 'saveL')) + '</span></button>' +
      '<button type="button" class="cnh-chip" data-act="export">' + ic('download', 'sm') + '<span>' + esc(tx('exportL')) + '</span></button>' +
      (S.path && !S.sv && (packInfo().enabled || S.path.packOwned) ? '<button type="button" class="cnh-chip" data-act="pack">' + ic('book', 'sm') + '<span>' + esc(packLabel()) + '</span></button>' : '') + '</div>';
  }
  function lessonReadText(l) {
    var parts = [l.title, l.objective, l.content];
    if (l.keyPoints && l.keyPoints.length) parts.push(tx('keyT') + '. ' + l.keyPoints.join('. '));
    if (l.summary) parts.push(tx('summaryT') + '. ' + l.summary);
    return parts.filter(Boolean).join('. ');
  }

  /* ---------------------------- Export : texte, fichier, PDF ---------------------------- */
  function curDoc() {
    if (S.sv) return { l: S.sv.lesson, title: S.sv.title, pathTitle: S.sv.pathTitle };
    if (S.lesson) return { l: S.lesson, title: S.lesson.title || '', pathTitle: S.path ? S.path.title : '' };
    return null;
  }
  function plainText(d) {
    var l = d.l, o = [];
    o.push((d.title || '').toUpperCase()); if (d.pathTitle) o.push(d.pathTitle); o.push('');
    if (l.objective) o.push(l.objective, '');
    o.push(String(l.content || '').replace(/\*\*/g, '').replace(/^#{1,4}\s+/gm, '').trim(), '');
    if (l.keyPoints && l.keyPoints.length) { o.push(tx('keyT').toUpperCase()); l.keyPoints.forEach(function (k) { o.push('- ' + k); }); o.push(''); }
    (l.tables || []).forEach(function (t) { o.push((t.title || tx('tableT')).toUpperCase()); o.push(t.headers.join(' | ')); t.rows.forEach(function (r) { o.push((r.c || r).join(' | ')); }); o.push(''); });
    if (l.vocabulary && l.vocabulary.length) { o.push(tx('vocabT').toUpperCase()); l.vocabulary.forEach(function (v) { o.push('- ' + v.term + (v.phonetic ? ' /' + v.phonetic + '/' : '') + ' : ' + v.meaning + (v.example ? ' (' + v.example + ')' : '')); }); o.push(''); }
    if (l.phrases && l.phrases.length) { o.push(tx('phrasesT').toUpperCase()); l.phrases.forEach(function (p) { o.push('- ' + p.text + (p.phonetic ? ' [' + p.phonetic + ']' : '') + (p.translation ? ' = ' + p.translation : '')); }); o.push(''); }
    if (l.example) o.push(tx('exT').toUpperCase(), String(l.example).replace(/\*\*/g, ''), '');
    if (l.mnemonic) o.push(tx('mnemoT') + ' : ' + l.mnemonic, '');
    if (l.exercise && l.exercise.prompt) { o.push(tx('exerciseT').toUpperCase(), l.exercise.prompt); if (l.exercise.solution) o.push(tx('solution') + ' : ' + l.exercise.solution); o.push(''); }
    if (l.summary) o.push(tx('summaryT').toUpperCase(), l.summary, '');
    if (l.flashcards && l.flashcards.length) { o.push(tx('cardsT').toUpperCase()); l.flashcards.forEach(function (c) { o.push('- ' + c.front + ' : ' + c.back); }); o.push(''); }
    if (l.note) o.push(tx('notesT').toUpperCase(), l.note, '');
    o.push('Coeurnoh Universe · Académie');
    return o.join('\n');
  }
  function docInner(d) {
    var l = d.l, esc2 = esc;
    function sec(title, body) { return body ? '<section><h2>' + esc2(title) + '</h2>' + body + '</section>' : ''; }
    var tables = (l.tables || []).map(function (t) { return '<h3>' + esc2(t.title || tx('tableT')) + '</h3><table><thead><tr>' + t.headers.map(function (h) { return '<th>' + esc2(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + t.rows.map(function (r) { r = r.c || r; return '<tr>' + r.map(function (c) { return '<td>' + esc2(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'; }).join('');
    var vocab = l.vocabulary && l.vocabulary.length ? '<table><thead><tr><th>' + esc2(tx('termT')) + '</th><th>' + esc2(tx('phoneticT')) + '</th><th>' + esc2(tx('meaningT')) + '</th><th>' + esc2(tx('exampleT')) + '</th></tr></thead><tbody>' + l.vocabulary.map(function (v) { return '<tr><td><b>' + esc2(v.term) + '</b></td><td>' + esc2(v.phonetic || '') + '</td><td>' + esc2(v.meaning) + '</td><td>' + esc2(v.example || '') + '</td></tr>'; }).join('') + '</tbody></table>' : '';
    var phr = l.phrases && l.phrases.length ? '<table><thead><tr><th>' + esc2(tx('phraseT')) + '</th><th>' + esc2(tx('phoneticT')) + '</th><th>' + esc2(tx('meaningT')) + '</th></tr></thead><tbody>' + l.phrases.map(function (p) { return '<tr><td><b>' + esc2(p.text) + '</b></td><td>' + esc2(p.phonetic || '') + '</td><td>' + esc2(p.translation || '') + '</td></tr>'; }).join('') + '</tbody></table>' : '';
    var cards = l.flashcards && l.flashcards.length ? '<table><tbody>' + l.flashcards.map(function (c) { return '<tr><td><b>' + esc2(c.front) + '</b></td><td>' + esc2(c.back) + '</td></tr>'; }).join('') + '</tbody></table>' : '';
    var ex = l.exercise && l.exercise.prompt ? '<div class="md">' + md(l.exercise.prompt) + '</div>' + (l.exercise.hint ? '<p><i>' + esc2(tx('hint')) + ' : ' + esc2(l.exercise.hint) + '</i></p>' : '') + (l.exercise.solution ? '<div class="sol"><b>' + esc2(tx('solution')) + '</b><div class="md">' + md(l.exercise.solution) + '</div></div>' : '') : '';
    return (l.objective ? '<div class="obj">' + esc2(l.objective) + '</div>' : '') + '<div class="md">' + md(l.content) + '</div>' +
      sec(tx('keyT'), l.keyPoints && l.keyPoints.length ? '<ul>' + l.keyPoints.map(function (k) { return '<li>' + inline(k) + '</li>'; }).join('') + '</ul>' : '') +
      sec(tx('tableT'), tables) + sec(tx('vocabT'), vocab) + sec(tx('phrasesT'), phr) + sec(tx('exT'), l.example ? '<div class="md">' + md(l.example) + '</div>' : '') +
      sec(tx('mnemoT'), l.mnemonic ? '<p>' + esc2(l.mnemonic) + '</p>' : '') + sec(tx('exerciseT'), ex) + sec(tx('summaryT'), l.summary ? '<div class="md">' + md(l.summary) + '</div>' : '') +
      sec(tx('cardsT'), cards) + sec(tx('notesT'), l.note ? '<p>' + esc2(l.note) + '</p>' : '');
  }
  var DOC_CSS = 'body{font-family:Georgia,"Times New Roman",serif;color:#111;line-height:1.6;margin:0;background:#fff}article{max-width:760px;margin:0 auto;padding:28px 22px}' +
      '.kick{font:700 11px/1 Arial,sans-serif;letter-spacing:.01em;text-transform:none;color:#28374f;margin:0 0 10px}h1{font:700 26px/1.25 Arial,sans-serif;margin:0 0 4px}.meta{font:13px Arial,sans-serif;color:#555;margin:0 0 18px;padding-bottom:12px;border-bottom:2px solid #28374f}' +
      'h2{font:700 15px Arial,sans-serif;text-transform:none;letter-spacing:.01em;color:#28374f;margin:22px 0 8px}h3{font:700 14px Arial,sans-serif;margin:14px 0 6px}h4{font:700 16px Arial,sans-serif;margin:16px 0 6px}p{margin:0 0 10px}ul,ol{margin:0 0 10px;padding-left:22px}' +
      'table{border-collapse:collapse;width:100%;margin:6px 0 12px;font:13px Arial,sans-serif}th,td{border:1px solid #c9d2de;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eef3f9}' +
      '.obj{background:#eef1f6;border-left:4px solid #28374f;padding:10px 12px;margin:0 0 14px;font-style:italic}.sol{background:#e8f4ec;padding:8px 12px;border-radius:6px;margin-top:8px}pre{background:#f3f4f6;padding:10px;overflow:auto;font-size:12px}code{font-family:Menlo,monospace}' +
      'footer{margin-top:28px;padding-top:10px;border-top:1px solid #ccc;font:11px Arial,sans-serif;color:#666}@page{margin:16mm}@media print{article{padding:0}section{break-inside:avoid}}';
  function docHtml(d) {
    var esc2 = esc;
    return '<!doctype html><html lang="' + esc2(lang()) + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc2(d.title || 'Cours') + '</title><style>' + DOC_CSS + '</style></head><body><article>' +
      '<div class="kick">Coeurnoh Universe · Académie</div><h1>' + esc2(d.title || '') + '</h1><div class="meta">' + esc2(d.pathTitle || '') + ' · ' + esc2(fmtDate(Date.now())) + '</div>' +
      docInner(d) +
      '<footer>coeurnohuniverse.com · ' + esc2(tx('docFoot')) + '</footer></article></body></html>';
  }
  function slug(s) { return String(s || 'cours').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'cours'; }
  function downloadDoc(d) {
    try {
      var blob = new Blob([docHtml(d)], { type: 'text/html;charset=utf-8' }), url = URL.createObjectURL(blob), a = document.createElement('a');
      if (!('download' in a)) { var wn = window.open(url, '_blank'); if (!wn) return false; setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 600000); toast(tx('dlOk'), 'success'); return true; }
      a.href = url; a.download = 'cours-' + slug(d.title) + '.html'; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 60000);
      toast(tx('dlOk'), 'success'); return true;
    } catch (e) { return false; }
  }
  function printDoc(d) {
    try {
      var f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0';
      document.body.appendChild(f);
      var w = f.contentWindow, doc = w.document;
      doc.open(); doc.write(docHtml(d)); doc.close();
      setTimeout(function () {
        try { w.focus(); w.print(); } catch (e) { toast(tx('printFail'), 'info'); downloadDoc(d); }
        setTimeout(function () { try { f.remove(); } catch (e) { /* ignore */ } }, 90000);
      }, 450);
    } catch (e) { toast(tx('printFail'), 'info'); downloadDoc(d); }
  }
  function copyText(txt) {
    function fallback() {
      try { var ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(tx('copied'), 'success'); } catch (e) { toast(tx('fail'), 'error'); }
    }
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast(tx('copied'), 'success'); }, fallback); else fallback(); } catch (e) { fallback(); }
  }
  function openExport() {
    var d = curDoc(); if (!d) return;
    S.exDoc = d;
    var row = function (act, icn, t, s) { return '<button type="button" class="cnh-xrow" data-act="' + act + '"><span class="cnh-dom">' + ic(icn) + '</span><span class="cnh-grow"><b>' + esc(t) + '</b><small>' + esc(s) + '</small></span></button>'; };
    var h = '<div class="cnh-xlist">' + row('ex-pdf', 'print', tx('exPdf'), tx('exPdfS')) + row('ex-file', 'download', tx('exFile'), tx('exFileS')) + row('ex-copy', 'copy', tx('exCopy'), tx('exCopyS')) +
      (navigator.share ? row('ex-share', 'share', tx('exShare'), tx('exShareS')) : '') + '</div>';
    sheet(tx('exportT'), h);
  }
  function savedRowHtml(e) {
    return '<div class="cnh-srow"><button type="button" class="cnh-xrow" data-act="saved-open" data-id="' + esc(e.pathId + '|' + e.lessonId) + '"><span class="cnh-dom" style="--t:' + tintOf(e.domain) + '">' + ic('book') + '</span><span class="cnh-grow"><b class="cnh-ellipsis" style="display:block">' + esc(e.title || '') + '</b><small>' + esc(e.pathTitle || '') + ' · ' + esc(fmtDate(e.savedAt)) + '</small></span></button>' +
      '<button type="button" class="cnh-btn ghost cnh-iconbtn" data-act="saved-del" data-id="' + esc(e.pathId + '|' + e.lessonId) + '" aria-label="' + esc(tx('remove')) + '">' + ic('trash') + '</button></div>';
  }
  function openSaved() {
    S.sv = null;
    var list = savedList();
    var h = list.length ? '<p class="cnh-sub" style="margin:0 0 12px">' + esc(tx('savedS')) + '</p><div class="cnh-xlist">' + list.map(savedRowHtml).join('') + '</div>' : '<div class="cnh-empty" style="padding:24px 8px"><span class="cnh-dom">' + ic('bookmark') + '</span><p style="margin:0">' + esc(tx('savedEmpty')) + '</p></div>';
    sheet(tx('savedT'), h);
  }
  function openSavedEntry(key) {
    var parts = String(key).split('|'), e = savedFind(parts[0], parts[1]); if (!e) return;
    S.sv = e;
    var h = '<button type="button" class="cnh-btn ghost" data-act="saved-back" style="margin:-6px 0 6px -8px">' + ic('arrow') + esc(tx('back')) + '</button>' +
      '<h2 class="cnh-h cnh-h1" style="margin:0 0 4px">' + esc(e.title) + '</h2><p class="cnh-sub" style="margin:0 0 10px">' + esc(e.pathTitle) + '</p>' +
      '<div class="cnh-tools"><button type="button" class="cnh-chip" data-act="speak-lesson">' + ic('volume', 'sm') + '<span>' + esc(tx('listen')) + '</span></button><button type="button" class="cnh-chip" data-act="export">' + ic('download', 'sm') + '<span>' + esc(tx('exportL')) + '</span></button></div>' +
      lessonBodyHtml(e.lesson) +
      ((e.lesson.flashcards || []).length ? '<div class="cnh-eyebrow cnh-row">' + ic('cards', 'sm') + esc(tx('cardsT')) + '</div>' + e.lesson.flashcards.map(function (c) { return '<div class="cnh-box"><b>' + esc(c.front) + '</b><div class="cnh-sub" style="margin-top:4px">' + esc(c.back) + '</div></div>'; }).join('') : '');
    var b = $('cnh-sheet-b'); if (b) { b.innerHTML = h; b.scrollTop = 0; }
    withVisual(function (Vz) { var bb = $('cnh-sheet-b'); if (Vz && bb && S.sv === e) Vz.hydrate(bb, { lesson: e.lesson, scope: 'sheet', domain: e.domain }); });
  }
  function savedBackToList() {
    var list = savedList(), b = $('cnh-sheet-b'); S.sv = null; if (!b) return;
    b.innerHTML = list.length ? '<p class="cnh-sub" style="margin:0 0 12px">' + esc(tx('savedS')) + '</p><div class="cnh-xlist">' + list.map(savedRowHtml).join('') + '</div>' : '<div class="cnh-empty" style="padding:24px 8px"><span class="cnh-dom">' + ic('bookmark') + '</span><p style="margin:0">' + esc(tx('savedEmpty')) + '</p></div>';
  }


  /* ---------------------------- Fenêtres ---------------------------- */
  function sheet(title, bodyHtml, footHtml) {
    closeSheet();
    var ov = document.createElement('div');
    ov.className = 'cnh-ov cnh-root'; ov.id = 'cnh-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="cnh-sheet"><div class="cnh-sheet-h"><b class="cnh-h cnh-h2">' + esc(title) + '</b><button type="button" class="cnh-btn ghost cnh-iconbtn" data-act="close" aria-label="' + esc(tx('close')) + '">' + ic('x') + '</button></div><div class="cnh-sheet-b" id="cnh-sheet-b">' + bodyHtml + '</div>' + (footHtml ? '<div class="cnh-sheet-f">' + footHtml + '</div>' : '') + '</div>';
    ov.addEventListener('click', function (e) { if (e.target === ov) closeSheet(); });
    ov.addEventListener('click', onClick);
    document.body.appendChild(ov);
    return ov;
  }
  function closeSheet() { var o = $('cnh-ov'); if (o) o.remove(); S.sv = null; try { if (window.CNVisual) window.CNVisual.stop('sheet'); } catch (e) { /* ignore */ } }

  function openTutor(prefill, autoSend) {
    var h = '<div id="cnh-chat"></div>';
    var foot = '<form id="cnh-chat-f" class="cnh-inline"><input class="cnh-input" id="cnh-chat-i" maxlength="1200" autocomplete="off" placeholder="' + esc(tx('tutorPh')) + '"><button type="submit" class="cnh-btn primary cnh-iconbtn" aria-label="' + esc(tx('send')) + '">' + ic('send') + '</button></form>';
    var ov = sheet(tx('tutorT'), h, foot);
    withVisual(function (Vz) { if (Vz && $('cnh-ov') === ov) Vz.tutorChips(ov); });
    function paint() {
      var el = $('cnh-chat'); if (!el) return;
      var x = '<div class="cnh-msg ai"><div class="cnh-md">' + md(tx('tutorHi')) + '</div></div>';
      S.chat.forEach(function (m) { x += m.role === 'user' ? '<div class="cnh-msg me">' + esc(m.text) + '</div>' : '<div class="cnh-msg ai"><div class="cnh-md">' + md(m.text) + '</div>' + (ttsOk() ? spkBtn(m.text, '', 'sm', true) : '') + '</div>'; });
      if (S.chatBusy) x += '<div class="cnh-msg ai cnh-typing"><i></i><i></i><i></i></div>';
      el.innerHTML = x;
      var b = $('cnh-sheet-b'); if (b) b.scrollTop = b.scrollHeight;
    }
    paint();
    ov.querySelector('#cnh-chat-f').addEventListener('submit', async function (e) {
      e.preventDefault();
      var inp = $('cnh-chat-i'), msg = inp.value.trim();
      if (!msg || S.chatBusy) return;
      var hist = S.chat.slice(-6);
      S.chat.push({ role: 'user', text: msg }); inp.value = ''; S.chatBusy = true; paint();
      var acc = '', liveBox = null, raf = 0;
      // La réponse s'écrit à l'écran mot après mot dès que le tuteur commence (md() échappe tout le texte avant de l'afficher).
      function live(d) {
        acc += d;
        if (!liveBox) {
          var box0 = $('cnh-chat'); if (!box0) return;
          var dots = box0.querySelector('.cnh-typing'); if (dots) dots.remove();
          var m = document.createElement('div'); m.className = 'cnh-msg ai'; m.innerHTML = '<div class="cnh-md"></div>'; box0.appendChild(m); liveBox = m.firstChild;
        }
        if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (liveBox) { liveBox.innerHTML = md(acc); var b0 = $('cnh-sheet-b'); if (b0) b0.scrollTop = b0.scrollHeight; } });
      }
      var body = { op: 'tutor', pathId: S.path.id, lessonId: S.view === 'lesson' ? S.lessonId : null, message: msg, history: hist };
      try {
        var r;
        try { r = await callStream('academy_study', body, live); }
        catch (e1) {
          // Panne passagère avant le premier mot : on réessaie une fois en mode classique (le serveur n'a rien décompté).
          var m1 = e1 && e1.message ? e1.message : '';
          if (acc || !/sollicit|incompl|indisponible|pas pu r|trop de temps/i.test(m1) || /^\[ESSAI\]/.test(m1)) throw e1;
          r = await call('academy_study', body);
        }
        S.chat.push({ role: 'assistant', text: r.reply });
        call('academy_study', { op: 'config' }).then(function (c) { S.cfg = c; }).catch(function () { /* ignore */ });
      } catch (err) { S.chat.pop(); inp.value = msg; toast(errMsg(err), 'error'); if (isPaywall(err) && hasOffers()) { call('academy_study', { op: 'config' }).then(function (c) { S.cfg = c; }).catch(function () { /* ignore */ }); S.chatBusy = false; closeSheet(); openPlus(); return; } }
      S.chatBusy = false; paint();
    });
    setTimeout(function () {
      var i = $('cnh-chat-i'), f = $('cnh-chat-f'); if (!i) return;
      if (prefill) { i.value = prefill; if (autoSend && f) { try { f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); } catch (x) { /* ignore */ } return; } }
      i.focus();
    }, 250);
  }
  // Bloc « Je n'ai pas compris » : questions prêtes pour le tuteur, ou question libre.
  function doubtBlock() {
    return '<div class="cnh-card cnh-doubt"><div class="cnh-row">' + ic('chat') + '<div class="cnh-grow"><b>' + esc(tx('doubtT')) + '</b><div class="cnh-sub">' + esc(tx('doubtS')) + '</div></div></div>' +
      '<div class="cnh-todo" style="margin-top:12px"><button type="button" class="cnh-btn soft" data-act="doubt" data-k="simple">' + esc(tx('doubtSimple')) + '</button>' +
      '<button type="button" class="cnh-btn soft" data-act="doubt" data-k="example">' + esc(tx('doubtEx')) + '</button>' +
      '<button type="button" class="cnh-btn" data-act="doubt" data-k="own">' + esc(tx('doubtOwn')) + '</button></div></div>';
  }
  function doubt(kind, qi) {
    var t = (S.lesson && S.lesson.title) || '';
    if (kind === 'own') { openTutor(); return; }
    if (kind === 'quiz') { var q = ((S.lesson && S.lesson.quiz) || [])[qi]; openTutor(doubtPrompt('quiz', { t: t, q: q ? String(q.q).replace(/\*\*/g, '') : '' }), true); return; }
    openTutor(doubtPrompt(kind, { t: t }), true);
  }

  var PLAN_KEY = { month: 'pMonth', quarter: 'pQuarter', semester: 'pSemester', year: 'pYear' };
  function perMonth(o) { return Math.round(o.price / (o.days / 30) * 100) / 100; }
  function offerBtn(o, sel, best) {
    return '<button type="button" class="cnh-offer' + (o.plan === sel ? ' on' : '') + '" data-act="plan-pick" data-plan="' + esc(o.plan) + '">' + (best ? '<span class="tag">' + esc(tx('bestV')) + '</span>' : '') + '<span class="r">' + ic('check') + '</span>' +
      '<span><b>' + esc(tx(PLAN_KEY[o.plan])) + '</b><small>' + esc(tx('daysN', { n: o.days })) + (o.days > 30 ? ' · ' + esc(tx('perMo', { p: perMonth(o) })) : '') + '</small></span><span class="p">' + esc(String(o.price)) + ' $</span></button>';
  }
  function openPlus() {
    var c = S.cfg; if (!c) return;
    var offers = c.plus.offers || [], bal = me() && typeof me().balance === 'number' ? me().balance : null, pl = c.plusLimits;
    var ok = offers.some(function (o) { return o.plan === S.planSel; });
    if (!ok) { var q = offers.filter(function (o) { return o.plan === 'quarter'; })[0]; S.planSel = (q || offers[0] || {}).plan; }
    var best = null;
    if (offers.length > 1) offers.forEach(function (o) { if (!best || perMonth(o) < perMonth(best)) best = o; });
    var active = !!(c.plus && c.plus.active);
    var h = (active ? '<div class="cnh-notice ok">' + ic('crown') + '<span>' + esc(tx('extendNote', { d: fmtDate(c.plus.untilMs) })) + '</span></div>' : '') +
      '<p class="cnh-sub" style="margin:0 0 14px">' + esc(tx('plansS')) + '</p>' +
      '<ul class="cnh-perks">' + [tx('pk1'), tx('pk2', { a: pl.lessons, b: pl.tutor }), tx('pk3', { n: pl.paths }), tx('pk4'), tx('pk5')].map(function (t0) { return '<li>' + ic('check') + '<span>' + esc(t0) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="cnh-offers" id="cnh-offers">' + offers.map(function (o) { return offerBtn(o, S.planSel, best && best.plan === o.plan); }).join('') + '</div>' +
      (bal !== null ? '<p class="cnh-sub" style="text-align:center;margin:0">' + esc(tx('balance', { b: bal.toFixed(2) })) + '</p>' : '') + (active ? '<p class="cnh-sub" id="cnh-newend" style="text-align:center;margin:8px 0 0;font-weight:700">' + esc(newEndText(S.planSel)) + '</p>' : '') + '<div id="cnh-plus-msg" style="margin-top:12px"></div>';
    var foot = offers.length ? '<button type="button" class="cnh-btn primary block" id="cnh-plus-go" data-act="plus-go" data-plan="' + esc(S.planSel) + '">' + ic('crown') + '<span>' + esc(tx(active ? 'extendSel' : 'activateSel', { p: priceOfPlan(S.planSel) })) + '</span></button>' : '<p class="cnh-sub">' + esc(tx('plusNA')) + '</p>';
    sheet(tx(active ? 'extendT' : 'plansT'), h, foot);
  }
  // Date de fin après achat : même calcul que le serveur (la nouvelle durée s'ajoute à ce qui reste).
  function newEndText(plan) {
    var c = S.cfg, days = 0; ((c && c.plus.offers) || []).forEach(function (o) { if (o.plan === plan) days = o.days; });
    if (!days) return '';
    return tx('newEnd', { d: fmtDate(Math.max(Date.now(), Number(c.plus.untilMs) || 0) + days * 86400000) });
  }
  function priceOfPlan(plan) { var r = ''; ((S.cfg && S.cfg.plus.offers) || []).forEach(function (o) { if (o.plan === plan) r = o.price; }); return r; }
  function pickPlan(plan) {
    S.planSel = plan;
    [].forEach.call(document.querySelectorAll('#cnh-offers .cnh-offer'), function (b) { b.classList.toggle('on', b.getAttribute('data-plan') === plan); });
    var go = $('cnh-plus-go'); if (go) { go.setAttribute('data-plan', plan); var sp = go.querySelector('span'); if (sp) sp.textContent = tx(S.cfg && S.cfg.plus && S.cfg.plus.active ? 'extendSel' : 'activateSel', { p: priceOfPlan(plan) }); }
    var ne = $('cnh-newend'); if (ne) ne.textContent = newEndText(plan);
  }
  async function doPlus(plan, btn) {
    var msg = $('cnh-plus-msg'); if (!btn || btn.disabled) return;
    btn.disabled = true;
    try {
      var r = await call('academy_study', { op: 'subscribe', plan: plan });
      try { if (me() && typeof r.newBalance === 'number') { me().balance = r.newBalance; var w = $('wallet-balance'); if (w) w.textContent = r.newBalance.toFixed(2) + '$'; } } catch (e) { /* ignore */ }
      closeSheet(); toast(r && r.extended && r.untilMs ? tx('plusExt', { d: fmtDate(r.untilMs) }) : tx('plusOn'), 'success'); S.cfg = await call('academy_study', { op: 'config' }); if (S.fs) renderEntry(); else renderHome();
    } catch (e) {
      var m = errMsg(e), low = /solde/i.test(m);
      if (msg) msg.innerHTML = '<div class="cnh-notice bad">' + ic('alert') + '<span>' + esc(m) + '</span></div>' + (low ? '<button type="button" class="cnh-btn soft block" data-act="recharge">' + esc(tx('recharge')) + '</button>' : '');
      try { if (msg) msg.scrollIntoView({ block: 'nearest' }); } catch (x) { /* ignore */ }
      btn.disabled = false;
    }
  }

  /* ---------------------------- Clics ---------------------------- */
  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act'), id = el.getAttribute('data-id');
    if (el.tagName === 'A') e.preventDefault();
    switch (act) {
      case 'reload': loadHome(); break;
      case 'home': closeAll(false); break;
      case 'back': back(); break;
      case 'login': try { openAuth('register'); } catch (x) { /* ignore */ } break;
      case 'plus': openPlus(); break;
      case 'plus-go': doPlus(el.getAttribute('data-plan') || 'month', el); break;
      case 'plan-pick': pickPlan(el.getAttribute('data-plan')); break;
      case 'review': go('review', { id: S.path && S.path.id }); break;
      case 'shuffle': S.cards = shuffle(S.cards); S.card = 0; paintCard(); break;
      case 'attest': openAttest(); break;
      case 'pack': openPack(); break;
      case 'cert': openCert(); break;
      case 'exam': openExam(); break;
      case 'attest-print': printAttest(); break;
      case 'unlock': doUnlock(id); break;
      case 'recharge': closeSheet(); try { showDashTab('wallet'); } catch (x) { /* ignore */ } break;
      case 'close': closeSheet(); break;
      case 'cat': S.form = null; go('cat', { id: id }); break;
      case 'group': go('group', { c: el.getAttribute('data-c'), g: id }); break;
      case 'topic-pick':
        var cg = groupOf(el.getAttribute('data-c'), el.getAttribute('data-g')), tpk = null;
        if (cg) cg.topics.forEach(function (x) { if (x.id === id) tpk = x; });
        if (cg && tpk) go('create', { c: el.getAttribute('data-c'), g: cg.id, topic: topicText(cg, tpk) });
        break;
      case 'gcreate': var gq = String(el.getAttribute('data-q') || '').trim(); if (gq.length >= 2) go('pickcat', { q: gq.slice(0, 80) }); break;
      case 'own-cat': S.form = null; go('create', { c: el.getAttribute('data-c'), g: '', topic: String(el.getAttribute('data-q') || '').slice(0, 80) }); break;
      case 'own':
        var own = (S.own || '').trim();
        if (own.length < 2) { var oi = $('cnh-fs-body') && $('cnh-fs-body').querySelector('[data-f="own"]'); if (oi) oi.focus(); break; }
        go('create', { c: el.getAttribute('data-c'), g: el.getAttribute('data-g'), topic: own.slice(0, 80) });
        break;
      case 'level': if (S.form) { S.form.level = el.getAttribute('data-v'); [].forEach.call(el.parentNode.querySelectorAll('button'), function (b) { b.classList.toggle('on', b === el); }); var lh = $('cnh-lv-h'); if (lh) lh.textContent = tx({ beginner: 'lv1H', intermediate: 'lv2H', advanced: 'lv3H' }[S.form.level] || 'lv1H'); } break;
      case 'style': if (S.form) { S.form.style = el.getAttribute('data-v'); [].forEach.call(el.parentNode.querySelectorAll('button'), function (b) { b.classList.toggle('on', b === el); }); var sh = $('cnh-style-h'); if (sh) sh.textContent = tx('stH_' + S.form.style); } break;
      case 'create': doCreate(); break;
      case 'path': go('path', { id: id }); break;
      case 'delete': doDelete(); break;
      case 'lesson': go('lesson', { id: id }); break;
      case 'tutor': openTutor(); break;
      case 'doubt': doubt(el.getAttribute('data-k'), +el.getAttribute('data-qi')); break;
      case 'speak': speak(el.getAttribute('data-s'), el.getAttribute('data-l') || '', el, el.hasAttribute('data-nc')); break;
      case 'speak-lesson':
        var cd = curDoc() || (S.sv ? { l: S.sv.lesson } : null);
        if (!cd) break;
        var lessonObj = Object.assign({ title: cd.title }, cd.l);
        if (window.CNVisual && window.CNVisual.ttsOk()) { stopSpeech(); window.CNVisual.playLesson(lessonObj, { scope: S.sv ? 'sheet' : 'fs' }); }
        else speak(lessonReadText(lessonObj), '', el);
        break;
      case 'speak-card': var sc = S.cards[S.card]; if (sc) speak(sc.front, S.lesson && S.lesson.speechLang || '', el); break;
      case 'rec': var po = el.closest('.cnh-pi, .cnh-vi'); listenTo(el.getAttribute('data-s'), el.getAttribute('data-l'), po && po.querySelector('.cnh-pron'), el); break;
      case 'rate': VO.slow = (+el.getAttribute('data-v') || 0.9) < 0.8; [].forEach.call(el.parentNode.querySelectorAll('[data-act="rate"]'), function (b) { b.classList.toggle('on', b === el); }); break;
      case 'voice': (function (lt) { withVoice(function (CV) { if (CV) CV.open({ tags: [UI_TAGS[lang()], lt] }); }); })(el.getAttribute('data-l') || ''); break;
      case 'trtoggle': VO.hideTr = !VO.hideTr; el.classList.toggle('on', VO.hideTr); var ph = $('cnh-phr'); if (ph) ph.classList.toggle('cnh-hidetr', VO.hideTr); break;
      case 'save-lesson': toggleSave(); break;
      case 'export': openExport(); break;
      case 'ex-pdf': if (S.exDoc) printDoc(S.exDoc); break;
      case 'ex-file': if (S.exDoc) downloadDoc(S.exDoc); break;
      case 'ex-copy': if (S.exDoc) copyText(plainText(S.exDoc)); break;
      case 'ex-share': if (S.exDoc && navigator.share) { try { navigator.share({ title: S.exDoc.title || 'Cours', text: plainText(S.exDoc) }).catch(function () { /* annulé */ }); } catch (x) { /* ignore */ } } break;
      case 'saved': openSaved(); break;
      case 'rev': openRev(id); break;
      case 'lib': openLib(); break;
      case 'saved-open': openSavedEntry(id); break;
      case 'saved-back': savedBackToList(); break;
      case 'saved-del': var kd = String(id).split('|'), ll = savedList(), ki = savedIndex(ll, kd[0], kd[1]); if (ki >= 0) { ll.splice(ki, 1); savedWrite(ll); } savedBackToList(); loadHome(true); break;
      case 'reveal': var t0 = $(el.getAttribute('data-t')); if (t0) t0.hidden = !t0.hidden; break;
      case 'flip': var fc = $('cnh-fc'); if (fc) fc.classList.toggle('flip'); break;
      case 'prevc': S.card = (S.card - 1 + S.cards.length) % S.cards.length; paintCard(); break;
      case 'nextc': S.card = (S.card + 1) % S.cards.length; paintCard(); break;
      case 'qopt': if (!S.quiz.result) { S.quiz.answers[+el.getAttribute('data-q')] = +el.getAttribute('data-o'); paintQuiz(); } break;
      case 'qsubmit': submitQuiz(); break;
      case 'qretry': S.quiz = { answers: [], result: null }; paintQuiz(); break;
      case 'complete': completeLesson(); break;
      case 'next-lesson':
        var fl = flatLessons(S.path), k = -1; fl.forEach(function (x, i) { if (x.id === S.lessonId) k = i; });
        if (k >= 0 && k + 1 < fl.length) replaceTop('lesson', { id: fl[k + 1].id }); else back();
        break;
      default: break;
    }
  }
  function onInput(e) {
    var f = e.target.getAttribute && e.target.getAttribute('data-f');
    if (!f) return;
    var cur = S.stack[S.stack.length - 1];
    if (f === 'gall') { S.gq = e.target.value; var gr = $('cnh-gres'), tl2 = $('cnh-home-rest'); if (gr) gr.innerHTML = globalResults(S.gq); if (tl2) tl2.hidden = String(S.gq || '').trim().length > 1; return; }
    if (f === 'gsearch' && cur && cur.view === 'cat') { var x = catOf(cur.args.id), gl = $('cnh-glist'); if (gl) gl.innerHTML = groupsHtml(x.c, e.target.value, x.i); return; }
    if (f === 'tsearch' && cur && cur.view === 'group') { var g = groupOf(cur.args.c, cur.args.g), tl = $('cnh-tlist'); if (g && tl) tl.innerHTML = topicsHtml(cur.args.c, g, e.target.value); return; }
    if (f === 'own') { S.own = e.target.value; return; }
    if (f === 'note') { var pid = S.path && S.path.id, lid = S.lessonId, val = e.target.value; clearTimeout(S.noteT); var st = $('cnh-note-s'); if (st) st.textContent = ''; S.noteT = setTimeout(function () { saveNote(pid, lid, val); }, 900); return; }
    if (!S.form) return;
    if (f === 'hours') { S.form.hours = +e.target.value; var v = $('cnh-hours-v'); if (v) v.textContent = tx('hoursV', { n: S.form.hours }); }
    else S.form[f] = e.target.value;
  }

  /* ---------------------------- Montage dans l'Académie ---------------------------- */
  function openHub() {
    if (!root) return;
    withVisual(function () { /* préchargement */ });
    if (!me()) {
      setRoot('<div class="cnh-empty"><span class="cnh-dom">' + ic('cap') + '</span><h3 class="cnh-h cnh-h2" style="margin:0 0 6px">' + esc(tx('loginT')) + '</h3><p style="margin:0 0 16px">' + esc(tx('loginS')) + '</p><button type="button" class="cnh-btn primary" data-act="login">' + esc(tx('loginB')) + '</button></div>');
      return;
    }
    loadHome();
  }
  function mount() {
    var scr = $('menu-screen-academy'), tabs = $('academy-content-type-tabs');
    if (!scr || !tabs || $('academy-study-section')) return !!$('academy-study-section');
    var sec = document.createElement('div');
    sec.id = 'academy-study-section'; sec.className = 'hidden cnh-root';
    scr.appendChild(sec); root = sec;
    sec.addEventListener('click', onClick); sec.addEventListener('input', onInput);
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('data-content-type', 'study'); b.setAttribute('onclick', "setAcademyContentType('study')");
    b.textContent = tx('tab');
    tabs.appendChild(b);
    var orig = window.setAcademyContentType;
    if (typeof orig === 'function') {
      window.setAcademyContentType = function (type) {
        var r = orig.apply(this, arguments);
        sec.classList.toggle('hidden', type !== 'study');
        if (type === 'study') openHub();
        return r;
      };
    }
    return true;
  }

  /* =====================================================================
     LISTE DES ÉTUDIANTS (remplace l'ancien écran qui affichait « Missing or insufficient permissions »)
     La liste vient maintenant du serveur : aucune règle Firestore n'est nécessaire.
     ===================================================================== */
  var avColor = function (n) { return 'hsl(' + (hash(n) % 360) + ',52%,42%)'; };
  window.openCourseStudents = async function (courseId) {
    var body = $('course-detail-body'); if (!body) return;
    var head = '<div class="cnh-root"><button type="button" class="cnh-btn ghost" data-st="back" style="margin:-6px 0 8px -8px">' + ic('arrow') + esc(tx('back')) + '</button><h3 class="cnh-h cnh-h1" style="margin:0 0 14px">' + esc(tx('stuT')) + '</h3><div id="cnh-stu-body">' + skeleton(4) + '</div></div>';
    body.innerHTML = head;
    var rootEl = body.firstChild;
    rootEl.addEventListener('click', function (e) { var b = e.target.closest('[data-st]'); if (!b) return; if (b.getAttribute('data-st') === 'back') { try { openCourseDetail(courseId); } catch (x) { /* ignore */ } } else if (b.getAttribute('data-st') === 'retry') window.openCourseStudents(courseId); });
    var host = function () { return body.querySelector('#cnh-stu-body'); };
    try {
      var r = await call('academy_students', { courseId: courseId });
      var all = r.students, filter = 'all', q = '';
      var st = r.stats;
      var h = '<div class="cnh-stats four">' +
        '<div class="cnh-stat"><b>' + st.count + '</b><span>' + esc(tx('stuCount')) + '</span></div>' +
        '<div class="cnh-stat"><b>' + st.avgProgress + '%</b><span>' + esc(tx('stuAvg')) + '</span></div>' +
        '<div class="cnh-stat"><b>' + st.finished + '</b><span>' + esc(tx('stuFin')) + '</span></div>' +
        '<div class="cnh-stat"><b>' + Number(st.revenue).toFixed(2) + ' $</b><span>' + esc(tx('stuPaid')) + '</span></div></div>';
      if (!all.length) { host().innerHTML = h + '<div class="cnh-empty"><span class="cnh-dom">' + ic('users') + '</span><b style="display:block;color:var(--cnh-ink);margin-bottom:6px">' + esc(tx('stuEmpty')) + '</b><p style="margin:0">' + esc(tx('stuEmptyS')) + '</p></div>'; return; }
      h += '<input type="search" class="cnh-input" id="cnh-stu-q" placeholder="' + esc(tx('stuSearch')) + '" style="margin:0 0 10px"><div class="cnh-chips" id="cnh-stu-f">' +
        [['all', 'fAll'], ['run', 'fRun'], ['fin', 'fFin'], ['new', 'fNew']].map(function (f) { return '<button type="button" class="cnh-chip' + (f[0] === 'all' ? ' on' : '') + '" data-f="' + f[0] + '">' + esc(tx(f[1])) + '</button>'; }).join('') + '</div><div id="cnh-stu-list"></div>';
      host().innerHTML = h;
      var total = r.course.chapters;
      function paint() {
        var list = all.filter(function (s) {
          if (q && s.name.toLowerCase().indexOf(q) < 0) return false;
          if (filter === 'fin') return s.progress >= 100;
          if (filter === 'new') return s.progress === 0;
          if (filter === 'run') return s.progress > 0 && s.progress < 100;
          return true;
        });
        var el = body.querySelector('#cnh-stu-list');
        el.innerHTML = list.length ? list.map(function (s) {
          return '<div class="cnh-stu"><span class="cnh-av" style="background:' + avColor(s.name) + '">' + esc((s.name.trim().charAt(0) || '?').toUpperCase()) + '</span><div class="cnh-grow"><div class="cnh-row cnh-between"><span class="cnh-stu-n cnh-ellipsis">' + esc(s.name) + '</span><b style="font-size:.85rem">' + s.progress + '%</b></div>' +
            '<div class="cnh-bar' + (s.progress >= 100 ? ' ok' : '') + '" style="margin:7px 0 6px"><i style="width:' + s.progress + '%"></i></div>' +
            '<div class="cnh-stu-m cnh-row cnh-wrap" style="gap:4px 10px"><span>' + esc(tx('chapN', { a: s.doneChapters, b: total })) + '</span><span>' + esc(tx('joined', { d: fmtDate(s.joinedAt) })) + '</span>' +
            (s.quizAvg != null ? '<span class="cnh-pill">Quiz ' + esc(s.quizAvg) + '%</span>' : '') + (s.finalScore != null ? '<span class="cnh-pill ' + (s.finalScore >= 70 ? 'ok' : 'warn') + '">Examen ' + esc(s.finalScore) + '%</span>' : '') + (s.certificate ? '<span class="cnh-pill ok">' + esc(tx('cert')) + '</span>' : '') + '<span class="cnh-pill">' + (s.paid > 0 ? esc(Number(s.paid).toFixed(2)) + ' $' : esc(tx('freeW'))) + '</span></div></div></div>';
        }).join('') : '<p class="cnh-sub" style="text-align:center;padding:18px 0">' + esc(tx('stuNone')) + '</p>';
      }
      paint();
      body.querySelector('#cnh-stu-q').addEventListener('input', function (e) { q = e.target.value.trim().toLowerCase(); paint(); });
      body.querySelector('#cnh-stu-f').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; filter = b.getAttribute('data-f'); [].forEach.call(body.querySelectorAll('#cnh-stu-f .cnh-chip'), function (c) { c.classList.toggle('on', c === b); }); paint(); });
    } catch (e) {
      var h2 = host(); if (h2) h2.innerHTML = '<div class="cnh-empty"><span class="cnh-dom">' + ic('alert') + '</span><p style="margin:0 0 14px">' + esc(errMsg(e)) + '</p><button type="button" class="cnh-btn primary" data-st="retry">' + esc(tx('retryB')) + '</button></div>';
    }
  };

  /* =====================================================================
     CARTES DE COURS + CATÉGORIES (remplace l'affichage de la liste « Découvrir »)
     ===================================================================== */
  var catFilter = '';
  function levelOfCourse(c) { var m = null; try { m = COURSE_LEVEL_LABELS[c.level]; } catch (e) { /* ignore */ } return m ? safeT(m, '') : ''; }
  function priceOf(c) { return Number(c.price) > 0 ? Number(c.price).toFixed(Number(c.price) % 1 ? 2 : 0) + ' $' : safeT('course_free', tx('freeW')); }
  function paintCats(list) {
    var host = $('cnh-cats'), tab = $('academy-tab-browse'), listEl = $('academy-browse-list');
    if (!tab || !listEl) return;
    if (!host) { host = document.createElement('div'); host.id = 'cnh-cats'; host.className = 'cnh-chips cnh-root'; tab.insertBefore(host, listEl); host.addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (!b) return; catFilter = b.getAttribute('data-cat'); try { runAcademyFilter(); } catch (x) { /* ignore */ } }); }
    var counts = {}; list.forEach(function (c) { var k = (c.category || '').trim(); if (k) counts[k] = (counts[k] || 0) + 1; });
    var cats = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 12);
    if (catFilter && cats.indexOf(catFilter) < 0) catFilter = '';
    host.style.display = cats.length ? '' : 'none';
    host.innerHTML = '<button type="button" class="cnh-chip' + (catFilter ? '' : ' on') + '" data-cat="">' + esc(tx('allC')) + '</button>' + cats.map(function (k) { return '<button type="button" class="cnh-chip' + (catFilter === k ? ' on' : '') + '" data-cat="' + esc(k) + '">' + esc(k) + '</button>'; }).join('');
  }
  function courseCard(c) {
    var n = (c.chapters || []).length;
    var img = safeCover(c.coverImage);
    return '<button type="button" class="cnh-course" data-course="' + esc(c.id) + '"><div class="cnh-cover' + (img ? ' has-img' : '') + '" style="--t:' + tintOf(c.category || c.title) + '">' +
      (img ? '<img class="cnh-cover-img" src="' + esc(img) + '" alt="" loading="lazy" decoding="async">' : ic('cap', 'bg').replace('class="cnh-ico bg"', 'class="bg"')) +
      '<span class="cnh-pill">' + esc(c.category || '—') + '</span><span class="cnh-price-tag">' + esc(priceOf(c)) + '</span></div><div class="cnh-course-b"><h3 class="cnh-course-t">' + esc(c.title || safeT('course_default_title', '—')) + '</h3>' +
      (c.ownerName ? '<p class="cnh-sub cnh-ellipsis">' + esc(tx('byOwner', { n: c.ownerName })) + '</p>' : '') +
      '<div class="cnh-meta">' + (levelOfCourse(c) ? '<span>' + ic('star') + esc(levelOfCourse(c)) + '</span>' : '') + '<span>' + ic('book') + esc(txN('chaptersN', 'chapterOne', n)) + '</span><span>' + ic('users') + esc(txN('studentsN', 'studentOne', c.studentsCount || 0)) + '</span></div></div></button>';
  }
  function bindCourseClicks(el) {
    if (el.__cnhBound) return; el.__cnhBound = true;
    el.addEventListener('click', function (e) { var b = e.target.closest('[data-course]'); if (b) { try { openCourseDetail(b.getAttribute('data-course')); } catch (x) { /* ignore */ } } });
  }
  window.renderAcademyBrowseList = function (list) {
    var el = $('academy-browse-list'); if (!el) return;
    var visible = list.filter(function (c) { try { return !blockedSet.has(c.ownerUid); } catch (e) { return true; } });
    paintCats(visible);
    var shown = catFilter ? visible.filter(function (c) { return (c.category || '').trim() === catFilter; }) : visible;
    bindCourseClicks(el);
    if (!shown.length) { el.innerHTML = '<div class="cnh-empty cnh-root"><span class="cnh-dom">' + ic('book') + '</span><p style="margin:0">' + esc(safeT('course_empty_browse', tx('emptyCourses'))) + '</p></div>'; return; }
    el.innerHTML = '<div class="cnh-courses cnh-root">' + shown.map(courseCard).join('') + '</div>';
  };

  window.loadMyEnrolledCourses = async function () {
    var el = $('academy-mycourses-list'); if (!el) return;
    var u = me();
    if (!u) { el.innerHTML = '<div class="cnh-empty cnh-root"><span class="cnh-dom">' + ic('lock') + '</span><p style="margin:0 0 14px">' + esc(tx('myLogin')) + '</p><button type="button" class="cnh-btn primary" data-act="login">' + esc(tx('loginB')) + '</button></div>'; bindCourseClicks(el); el.onclick = function (e) { if (e.target.closest('[data-act="login"]')) { try { openAuth('register'); } catch (x) { /* ignore */ } } }; return; }
    el.innerHTML = '<div class="cnh-root">' + skeleton(3) + '</div>';
    try {
      var snap = await db.collection('course_enrollments').where('studentUid', '==', u.uid).limit(100).get();
      var enr = snap.docs.map(function (d) { return d.data(); });
      enr.sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
      if (!enr.length) { el.innerHTML = '<div class="cnh-empty cnh-root"><span class="cnh-dom">' + ic('cap') + '</span><p style="margin:0 0 14px">' + esc(tx('myEmpty')) + '</p><button type="button" class="cnh-btn primary" data-go="browse">' + esc(tx('myEmptyB')) + '</button></div>'; el.onclick = function (e) { if (e.target.closest('[data-go]')) { try { setAcademyTab('browse'); } catch (x) { /* ignore */ } } }; return; }
      var courses = await Promise.all(enr.map(function (e) { return db.collection('courses').doc(e.courseId).get().then(function (s) { return s.exists ? s.data() : null; }).catch(function () { return null; }); }));
      var fin = 0, run = 0, cards = '';
      enr.forEach(function (e, i) {
        var c = courses[i], total = c && c.chapters ? c.chapters.length : 0, done = (e.completedChapters || []).length, p = total ? pct(done, total) : 0;
        if (p >= 100) fin++; else run++;
        cards += '<button type="button" class="cnh-card cnh-path" data-course="' + esc(e.courseId) + '">' + ring(p) + '<span class="cnh-grow"><b class="cnh-ellipsis" style="display:block">' + esc(e.courseTitle || (c && c.title) || '') + '</b><span class="cnh-sub cnh-ellipsis" style="display:block">' + esc(tx('byOwner', { n: (c && c.ownerName) || '—' })) + ' · ' + esc(tx('chapN', { a: done, b: total || '?' })) + '</span></span><span class="cnh-btn ' + (p >= 100 ? 'soft' : 'primary') + ' sm" style="pointer-events:none">' + esc(tx('cont')) + '</span></button>';
      });
      el.innerHTML = '<div class="cnh-root"><div class="cnh-stats"><div class="cnh-stat"><b>' + enr.length + '</b><span>' + esc(tx('cEnrolled')) + '</span></div><div class="cnh-stat"><b>' + run + '</b><span>' + esc(tx('cRunning')) + '</span></div><div class="cnh-stat"><b>' + fin + '</b><span>' + esc(tx('cFinished')) + '</span></div></div>' + cards + '</div>';
      el.onclick = null; bindCourseClicks(el);
    } catch (e) {
      el.innerHTML = '<div class="cnh-empty cnh-root"><span class="cnh-dom">' + ic('alert') + '</span><p style="margin:0">' + esc(errMsg(e) === tx('fail') ? tx('loadFail') : errMsg(e)) + '</p></div>';
    }
  };

  /* ---------------------------- Démarrage ---------------------------- */
  var tries = 0;
  (function boot() { try { if (mount()) { try { if (typeof academyCache !== 'undefined' && academyCache && $('academy-tab-browse')) window.renderAcademyBrowseList(academyCache); } catch (e) { /* ignore */ } return; } } catch (e) { /* ignore */ } if (++tries < 40) setTimeout(boot, 300); })();
})();
