/* =====================================================================
   academy-pack.js — Académie : « Télécharger le cours complet » (payant, prix réglé dans l'admin)
   et certificat de fin de parcours (vérifiable, imprimable, partageable).

   Chargé à la demande par academy-hub.js (jamais au démarrage). Si ce fichier ne charge pas, la leçon reste
   entièrement utilisable : seuls ces deux boutons se rabattent sur l'ancien comportement.

   Le serveur (api/_lib/academy-study.js) reste seul juge : prix, solde, droit de téléchargement (op « pack_buy »),
   certificat unique par parcours avec code vérifiable (op « cert »). Ici : interface + fabrication du fichier.
   ===================================================================== */
(function () {
  'use strict';
  if (window.CNAcadPack) return;

  var LG = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  // Chaque clé : [fr, en, es, it, pt, de, sw, ln]
  var D = {
    packT: ['Télécharger le cours complet', 'Download the full course', 'Descargar el curso completo', 'Scarica il corso completo', 'Baixar o curso completo', 'Gesamten Kurs herunterladen', 'Pakua kozi kamili', 'Kozwa mateya nyonso'],
    packIntro: [
      "Reçois tout le parcours dans un seul fichier : les {n} leçons, le vocabulaire, les exercices, les flashcards et les questions d'auto-évaluation. À lire sans connexion ou à imprimer en PDF.",
      'Get the whole path in a single file: all {n} lessons, vocabulary, exercises, flashcards and self-check questions. Read it offline or print it as a PDF.',
      'Recibe todo el curso en un solo archivo: las {n} lecciones, el vocabulario, los ejercicios, las tarjetas y las preguntas de autoevaluación. Léelo sin conexión o imprímelo en PDF.',
      "Ricevi l'intero percorso in un solo file: le {n} lezioni, il vocabolario, gli esercizi, le flashcard e le domande di autovalutazione. Da leggere offline o stampare in PDF.",
      'Receba o curso inteiro num só arquivo: as {n} lições, o vocabulário, os exercícios, os flashcards e as perguntas de autoavaliação. Leia sem internet ou imprima em PDF.',
      'Erhalte den ganzen Kurs in einer Datei: alle {n} Lektionen, Vokabeln, Übungen, Lernkarten und Fragen zur Selbstkontrolle. Offline lesen oder als PDF drucken.',
      'Pata kozi nzima katika faili moja: masomo yote {n}, msamiati, mazoezi, kadi za kujikumbusha na maswali ya kujipima. Isome bila mtandao au uchapishe kama PDF.',
      'Zwa mateya {n} nyonso na fichier moko, na maloba, mimekano mpe mituna. Yekola na internet te to pimela PDF.'
    ],
    packPriceL: ['Prix du cours complet', 'Full course price', 'Precio del curso completo', 'Prezzo del corso completo', 'Preço do curso completo', 'Preis des gesamten Kurses', 'Bei ya kozi kamili', 'Ntalo ya mateya nyonso'],
    packFree: ['Gratuit pour toi', 'Free for you', 'Gratis para ti', 'Gratis per te', 'Grátis para você', 'Kostenlos für dich', 'Bure kwako', 'Ya ofele mpo na yo'],
    packOwned: ['Déjà acheté : télécharge-le quand tu veux, sans payer une deuxième fois.', 'Already purchased: download it any time without paying again.', 'Ya comprado: descárgalo cuando quieras, sin pagar otra vez.', 'Già acquistato: scaricalo quando vuoi, senza pagare di nuovo.', 'Já comprado: baixe quando quiser, sem pagar de novo.', 'Bereits gekauft: lade ihn jederzeit herunter, ohne erneut zu zahlen.', 'Umeshanunua: pakua wakati wowote bila kulipa tena.', 'Osombi yango: kozwa yango ntango nyonso, kofuta lisusu te.'],
    packBal: ['Ton solde : {b} $', 'Your balance: {b} $', 'Tu saldo: {b} $', 'Il tuo saldo: {b} $', 'Seu saldo: {b} $', 'Dein Guthaben: {b} $', 'Salio lako: {b} $', 'Mbongo na yo: {b} $'],
    packBuy: ['Payer {p} $ et télécharger', 'Pay {p} $ and download', 'Pagar {p} $ y descargar', 'Paga {p} $ e scarica', 'Pagar {p} $ e baixar', '{p} $ zahlen und herunterladen', 'Lipa {p} $ na upakue', 'Futa {p} $ mpe kozwa'],
    packGo: ['Télécharger le cours', 'Download the course', 'Descargar el curso', 'Scarica il corso', 'Baixar o curso', 'Kurs herunterladen', 'Pakua kozi', 'Kozwa mateya'],
    packFreeGo: ['Télécharger gratuitement', 'Download for free', 'Descargar gratis', 'Scarica gratis', 'Baixar grátis', 'Kostenlos herunterladen', 'Pakua bure', 'Kozwa ofele'],
    packLow: ['Solde insuffisant : il te faut {p} $. Recharge ton portefeuille.', 'Not enough balance: you need {p} $. Top up your wallet.', 'Saldo insuficiente: necesitas {p} $. Recarga tu billetera.', 'Saldo insufficiente: servono {p} $. Ricarica il portafoglio.', 'Saldo insuficiente: você precisa de {p} $. Recarregue sua carteira.', 'Guthaben reicht nicht: du brauchst {p} $. Lade dein Wallet auf.', 'Salio halitoshi: unahitaji {p} $. Weka pesa kwenye pochi yako.', 'Mbongo ekoki te: osengeli na {p} $. Tika mbongo na portefeuille.'],
    packOff: ["Le téléchargement du cours complet n'est pas disponible pour le moment.", 'Full course download is not available right now.', 'La descarga del curso completo no está disponible por ahora.', 'Il download del corso completo non è disponibile al momento.', 'O download do curso completo não está disponível no momento.', 'Der Download des gesamten Kurses ist derzeit nicht verfügbar.', 'Kupakua kozi kamili hakupatikani kwa sasa.', 'Kozwa mateya nyonso ekoki te sikoyo.'],
    packPrep: ['Préparation du cours : leçon {a} sur {b}', 'Preparing the course: lesson {a} of {b}', 'Preparando el curso: lección {a} de {b}', 'Preparazione del corso: lezione {a} di {b}', 'Preparando o curso: lição {a} de {b}', 'Kurs wird vorbereitet: Lektion {a} von {b}', 'Kuandaa kozi: somo {a} kati ya {b}', 'Kobongisa mateya: {a} na {b}'],
    packPrepS: [
      'Garde cette page ouverte. Les leçons déjà créées reviennent tout de suite, et tu ne paies jamais deux fois.',
      'Keep this page open. Lessons already created load instantly, and you never pay twice.',
      'Mantén esta página abierta. Las lecciones ya creadas se cargan al instante y nunca pagas dos veces.',
      'Tieni aperta questa pagina. Le lezioni già create si caricano subito e non paghi mai due volte.',
      'Mantenha esta página aberta. As lições já criadas carregam na hora e você nunca paga duas vezes.',
      'Lass diese Seite geöffnet. Bereits erstellte Lektionen laden sofort, und du zahlst nie doppelt.',
      'Acha ukurasa huu wazi. Masomo yaliyoundwa tayari hufunguka mara moja, na hulipi mara mbili.',
      'Tika lokasa oyo efungwama. Mateya esilaki kosalama ekoya noki, mpe ofutaka mbala mibale te.'
    ],
    packReady: ['Ton cours est prêt', 'Your course is ready', 'Tu curso está listo', 'Il tuo corso è pronto', 'Seu curso está pronto', 'Dein Kurs ist fertig', 'Kozi yako iko tayari', 'Mateya na yo ebongisami'],
    packReadyS: ['{n} leçons réunies dans un seul fichier, à lire sans connexion.', '{n} lessons gathered in a single file, readable offline.', '{n} lecciones reunidas en un solo archivo, para leer sin conexión.', '{n} lezioni riunite in un solo file, da leggere offline.', '{n} lições reunidas num só arquivo, para ler sem internet.', '{n} Lektionen in einer Datei, offline lesbar.', 'Masomo {n} katika faili moja, yanasomeka bila mtandao.', 'Mateya {n} na fichier moko, ekoki kotangama na internet te.'],
    packFile: ['Télécharger le fichier', 'Download the file', 'Descargar el archivo', 'Scarica il file', 'Baixar o arquivo', 'Datei herunterladen', 'Pakua faili', 'Kozwa fichier'],
    packPdf: ['Imprimer ou enregistrer en PDF', 'Print or save as PDF', 'Imprimir o guardar en PDF', 'Stampa o salva in PDF', 'Imprimir ou salvar em PDF', 'Drucken oder als PDF speichern', 'Chapisha au hifadhi kama PDF', 'Pimela to bomba na PDF'],
    packFail: ["{n} leçon(s) n'ont pas pu être préparées. Réessaie pour les compléter.", '{n} lesson(s) could not be prepared. Try again to complete them.', '{n} lección(es) no se pudieron preparar. Inténtalo de nuevo para completarlas.', '{n} lezione/i non sono state preparate. Riprova per completarle.', '{n} lição(ões) não puderam ser preparadas. Tente de novo para completá-las.', '{n} Lektion(en) konnten nicht erstellt werden. Versuche es erneut, um sie zu ergänzen.', 'Somo {n} halikuweza kuandaliwa. Jaribu tena kuvikamilisha.', 'Lisolo {n} ebongisamaki te. Meka lisusu mpo na kosilisa.'],
    packShare: ['Partager ou envoyer le fichier', 'Share or send the file', 'Compartir o enviar el archivo', 'Condividi o invia il file', 'Compartilhar ou enviar o arquivo', 'Datei teilen oder senden', 'Shiriki au tuma faili', 'Kabola to tinda fichier'],
    packOpen: ['Ouvrir pour lire', 'Open to read', 'Abrir para leer', 'Apri per leggere', 'Abrir para ler', 'Zum Lesen öffnen', 'Fungua kusoma', 'Fungola mpo na kotanga'],
    packKeep: ["Garder dans l'application", 'Keep inside the app', 'Guardar en la aplicación', "Tieni nell'app", 'Guardar no aplicativo', 'In der App behalten', 'Hifadhi ndani ya programu', 'Bomba na application'],
    packKept: ["{n} leçons gardées dans l'application, lisibles sans connexion.", '{n} lessons kept in the app, readable offline.', '{n} lecciones guardadas en la aplicación, legibles sin conexión.', "{n} lezioni salvate nell'app, leggibili offline.", '{n} lições guardadas no aplicativo, legíveis sem internet.', '{n} Lektionen in der App gespeichert, offline lesbar.', 'Masomo {n} yamehifadhiwa ndani ya programu, yanasomeka bila mtandao.', 'Mateya {n} ebombami na application, ekotangama na internet te.'],
    packKeptPart: ["Espace limité : {n} leçons gardées sur {t}. Le fichier complet reste disponible.", 'Limited space: {n} of {t} lessons kept. The full file is still available.', 'Espacio limitado: {n} de {t} lecciones guardadas. El archivo completo sigue disponible.', 'Spazio limitato: {n} lezioni su {t} salvate. Il file completo resta disponibile.', 'Espaço limitado: {n} de {t} lições guardadas. O arquivo completo continua disponível.', 'Wenig Platz: {n} von {t} Lektionen gespeichert. Die ganze Datei bleibt verfügbar.', 'Nafasi ndogo: masomo {n} kati ya {t} yamehifadhiwa. Faili kamili bado ipo.', 'Esika moke: mateya {n} na {t} ebombami. Fichier mobimba ezali naino.'],
    packKeptNone: ["Impossible de garder les leçons ici : l'espace de l'appareil est plein. Utilise le fichier.", 'Could not keep the lessons here: device storage is full. Use the file instead.', 'No se pudieron guardar aquí: el espacio del dispositivo está lleno. Usa el archivo.', 'Impossibile salvarle qui: lo spazio del dispositivo è pieno. Usa il file.', 'Não foi possível guardar aqui: o espaço do aparelho está cheio. Use o arquivo.', 'Hier nicht speicherbar: der Gerätespeicher ist voll. Nutze die Datei.', 'Haiwezekani kuhifadhi hapa: nafasi ya simu imejaa. Tumia faili.', 'Ekoki te kobomba awa: esika ya telefone etondi. Salela fichier.'],
    packBuilding: ['Préparation du fichier…', 'Preparing the file…', 'Preparando el archivo…', 'Preparazione del file…', 'Preparando o arquivo…', 'Datei wird vorbereitet…', 'Inaandaa faili…', 'Ezali kobongisa fichier…'],
    packOpenFail: ['Ton téléphone a bloqué l\'ouverture. Autorise les fenêtres ou utilise « Télécharger le fichier ».', 'Your phone blocked the page. Allow pop-ups or use "Download the file".', 'Tu teléfono bloqueó la apertura. Permite ventanas emergentes o usa «Descargar el archivo».', 'Il telefono ha bloccato l\'apertura. Consenti i popup o usa «Scarica il file».', 'O celular bloqueou a abertura. Permita pop-ups ou use «Baixar o arquivo».', 'Dein Handy hat das Öffnen blockiert. Erlaube Pop-ups oder nutze «Datei herunterladen».', 'Simu imezuia kufungua. Ruhusu madirisha au tumia «Pakua faili».', 'Telefone ekangi kofungola. Pesa ndingisa to salela «Télécharger le fichier».'],
    packPartial: ['Continuer avec les leçons déjà prêtes', 'Continue with the lessons already ready', 'Continuar con las lecciones ya listas', 'Continua con le lezioni già pronte', 'Continuar com as lições já prontas', 'Mit den fertigen Lektionen weitermachen', 'Endelea na masomo yaliyo tayari', 'Kokoba na mateya oyo ebongisami'],
    packRetry: ['Réessayer', 'Try again', 'Reintentar', 'Riprova', 'Tentar de novo', 'Erneut versuchen', 'Jaribu tena', 'Meka lisusu'],
    packPartial: ['Télécharger ce qui est prêt', 'Download what is ready', 'Descargar lo que está listo', 'Scarica ciò che è pronto', 'Baixar o que está pronto', 'Fertiges herunterladen', 'Pakua kilicho tayari', 'Kozwa oyo ebongisami'],
    packStop: ['Arrêter', 'Stop', 'Detener', 'Ferma', 'Parar', 'Stopp', 'Simamisha', 'Telema'],
    packStopped: ["Préparation arrêtée. Tes leçons déjà créées sont gardées : tu peux reprendre quand tu veux, sans repayer.", 'Preparation stopped. Lessons already created are kept: resume any time, without paying again.', 'Preparación detenida. Las lecciones ya creadas se conservan: reanuda cuando quieras, sin pagar de nuevo.', 'Preparazione interrotta. Le lezioni già create sono conservate: riprendi quando vuoi, senza pagare di nuovo.', 'Preparação interrompida. As lições já criadas ficam guardadas: retome quando quiser, sem pagar de novo.', 'Vorbereitung gestoppt. Bereits erstellte Lektionen bleiben erhalten: setze jederzeit fort, ohne erneut zu zahlen.', 'Maandalizi yamesimamishwa. Masomo yaliyoundwa yamehifadhiwa: endelea wakati wowote bila kulipa tena.', 'Kobongisa etelemi. Mateya esilaki kosalama ebombami: kokoba ntango olingi, kofuta lisusu te.'],
    packSaved: ['Fichier du cours téléchargé.', 'Course file downloaded.', 'Archivo del curso descargado.', 'File del corso scaricato.', 'Arquivo do curso baixado.', 'Kursdatei heruntergeladen.', 'Faili ya kozi imepakuliwa.', 'Fichier ya mateya ekozwami.'],
    dCover: ['Cours complet', 'Complete course', 'Curso completo', 'Corso completo', 'Curso completo', 'Gesamtkurs', 'Kozi kamili', 'Mateya nyonso'],
    dToc: ['Sommaire', 'Contents', 'Contenido', 'Indice', 'Sumário', 'Inhalt', 'Yaliyomo', 'Makambo ya mokanda'],
    dModule: ['Module {n}', 'Module {n}', 'Módulo {n}', 'Modulo {n}', 'Módulo {n}', 'Modul {n}', 'Moduli {n}', 'Module {n}'],
    dLesson: ['Leçon {n}', 'Lesson {n}', 'Lección {n}', 'Lezione {n}', 'Lição {n}', 'Lektion {n}', 'Somo {n}', 'Leçon {n}'],
    dLessonsN: ['{n} leçons', '{n} lessons', '{n} lecciones', '{n} lezioni', '{n} lições', '{n} Lektionen', 'Masomo {n}', 'Mateya {n}'],
    dQuiz: ["Questions d'auto-évaluation", 'Self-check questions', 'Preguntas de autoevaluación', 'Domande di autovalutazione', 'Perguntas de autoavaliação', 'Fragen zur Selbstkontrolle', 'Maswali ya kujipima', 'Mituna ya komipimela'],
    dQuizNote: ["Les corrigés sont dans l'application, après validation du quiz de chaque leçon.", 'Answers are in the app, after you submit each lesson quiz.', 'Las respuestas están en la aplicación, tras validar el quiz de cada lección.', "Le risposte sono nell'app, dopo aver inviato il quiz di ogni lezione.", 'As respostas estão no aplicativo, depois de validar o quiz de cada lição.', 'Die Lösungen findest du in der App, nachdem du das Quiz jeder Lektion abgegeben hast.', 'Majibu yako kwenye programu, baada ya kuwasilisha jaribio la kila somo.', 'Biyano ezali na application, nsima ya kosala quiz ya lisolo na lisolo.'],
    dBy: ['Préparé pour {n}', 'Prepared for {n}', 'Preparado para {n}', 'Preparato per {n}', 'Preparado para {n}', 'Erstellt für {n}', 'Imeandaliwa kwa {n}', 'Ebongisami mpo na {n}'],
    dPhoto: ['Image : Wikipédia (licence libre)', 'Image: Wikipedia (free licence)', 'Imagen: Wikipedia (licencia libre)', 'Immagine: Wikipedia (licenza libera)', 'Imagem: Wikipédia (licença livre)', 'Bild: Wikipedia (freie Lizenz)', 'Picha: Wikipedia (leseni huru)', 'Elilingi: Wikipedia (licence ya ofele)'],
    cBrand: ['Académie', 'Academy', 'Academia', 'Accademia', 'Academia', 'Akademie', 'Akademia', 'Akademi'],
    cTitle: ['Certificat de réussite', 'Certificate of Achievement', 'Certificado de logro', 'Certificato di merito', 'Certificado de conclusão', 'Erfolgszertifikat', 'Cheti cha mafanikio', 'Satifika ya elonga'],
    cGiven: ['Ce certificat est décerné à', 'This certificate is awarded to', 'Este certificado se otorga a', 'Questo certificato è conferito a', 'Este certificado é concedido a', 'Dieses Zertifikat wird verliehen an', 'Cheti hiki kinatolewa kwa', 'Satifika oyo epesami na'],
    cFor: ['pour avoir terminé avec succès le cours', 'for successfully completing the course', 'por completar con éxito el curso', 'per aver completato con successo il corso', 'por concluir com sucesso o curso', 'für den erfolgreichen Abschluss des Kurses', 'kwa kumaliza kwa mafanikio kozi ya', 'mpo na kosilisa malamu mateya ya'],
    cLevel: ['Niveau', 'Level', 'Nivel', 'Livello', 'Nível', 'Niveau', 'Kiwango', 'Level'],
    cDomain: ['Domaine', 'Field', 'Área', 'Ambito', 'Área', 'Fachgebiet', 'Fani', 'Domaine'],
    cLessons: ['Leçons', 'Lessons', 'Lecciones', 'Lezioni', 'Lições', 'Lektionen', 'Masomo', 'Mateya'],
    cHours: ['Durée', 'Duration', 'Duración', 'Durata', 'Duração', 'Dauer', 'Muda', 'Ntango'],
    cScore: ['Moyenne aux quiz', 'Quiz average', 'Promedio en los quiz', 'Media nei quiz', 'Média nos quizzes', 'Quiz-Durchschnitt', 'Wastani wa maswali', 'Moyenne ya quiz'],
    cDate: ['Délivré le {d}', 'Issued on {d}', 'Emitido el {d}', 'Rilasciato il {d}', 'Emitido em {d}', 'Ausgestellt am {d}', 'Imetolewa {d}', 'Epesami {d}'],
    cSkills: ['Compétences validées', 'Validated skills', 'Competencias validadas', 'Competenze acquisite', 'Competências validadas', 'Erworbene Kompetenzen', 'Ujuzi uliothibitishwa', 'Bokoki ezali endimami'],
    cSign: ["Direction de l'Académie", 'Academy Management', 'Dirección de la Academia', "Direzione dell'Accademia", 'Direção da Academia', 'Leitung der Akademie', 'Uongozi wa Akademia', 'Bokambi ya Akademi'],
    cExam: ['Examen final', 'Final exam', 'Examen final', 'Esame finale', 'Exame final', 'Abschlussprüfung', 'Mtihani wa mwisho', 'Ndenge ya nsuka'],
    cMention: ['Mention', 'Grade', 'Mención', 'Giudizio', 'Menção', 'Prädikat', 'Daraja', 'Mention'],
    cM1: ['Excellent', 'Excellent', 'Sobresaliente', 'Eccellente', 'Excelente', 'Ausgezeichnet', 'Bora kabisa', 'Malamu mingi'],
    cM2: ['Très bien', 'Very good', 'Notable', 'Molto buono', 'Muito bom', 'Sehr gut', 'Nzuri sana', 'Malamu'],
    cM3: ['Réussite', 'Passed', 'Aprobado', 'Superato', 'Aprovado', 'Bestanden', 'Amefaulu', 'Olongi'],
    cSecure: ['Délivré après un examen final chronométré, couvrant les leçons étudiées par le titulaire.', 'Issued after a timed final exam covering the lessons the holder studied.', 'Emitido tras un examen final cronometrado sobre las lecciones que estudió el titular.', 'Rilasciato dopo un esame finale a tempo sulle lezioni studiate dal titolare.', 'Emitido após um exame final cronometrado sobre as lições estudadas pelo titular.', 'Ausgestellt nach einer zeitlich begrenzten Abschlussprüfung über die vom Inhaber gelernten Lektionen.', 'Imetolewa baada ya mtihani wa mwisho wa muda unaohusu masomo aliyosoma mwenye cheti.', 'Epesami nsima ya ndenge ya nsuka na ntango, na mateya oyo mokambi ayekolaki.'],
    cScan: ['Scanne le QR code ou saisis le code sur coeurnohuniverse.com pour vérifier ce certificat.', 'Scan the QR code or enter the code at coeurnohuniverse.com to verify this certificate.', 'Escanea el código QR o introduce el código en coeurnohuniverse.com para verificar este certificado.', 'Scansiona il QR code o inserisci il codice su coeurnohuniverse.com per verificare questo certificato.', 'Escaneie o QR code ou digite o código em coeurnohuniverse.com para verificar este certificado.', 'Scanne den QR-Code oder gib den Code auf coeurnohuniverse.com ein, um dieses Zertifikat zu prüfen.', 'Skani msimbo wa QR au weka msimbo kwenye coeurnohuniverse.com kuthibitisha cheti hiki.', 'Skani QR code to tia code na coeurnohuniverse.com mpo na kotala satifika oyo.'],
    cPng: ["Télécharger l'image (PNG)", 'Download image (PNG)', 'Descargar imagen (PNG)', 'Scarica immagine (PNG)', 'Baixar imagem (PNG)', 'Bild herunterladen (PNG)', 'Pakua picha (PNG)', 'Kozwa elilingi (PNG)'],
    cShare: ['Partager', 'Share', 'Compartir', 'Condividi', 'Compartilhar', 'Teilen', 'Shiriki', 'Kokabola'],
    cCopy: ['Copier le lien de vérification', 'Copy the verification link', 'Copiar el enlace de verificación', 'Copia il link di verifica', 'Copiar o link de verificação', 'Prüf-Link kopieren', 'Nakili kiungo cha uthibitisho', 'Kopi lien ya kotala'],
    cCopied: ['Lien copié.', 'Link copied.', 'Enlace copiado.', 'Link copiato.', 'Link copiado.', 'Link kopiert.', 'Kiungo kimenakiliwa.', 'Lien ekopamaki.'],
    cPngOk: ['Image du certificat téléchargée.', 'Certificate image downloaded.', 'Imagen del certificado descargada.', 'Immagine del certificato scaricata.', 'Imagem do certificado baixada.', 'Zertifikatsbild heruntergeladen.', 'Picha ya cheti imepakuliwa.', 'Elilingi ya satifika ekozwami.'],
    cGet: ['Obtenir mon certificat', 'Get my certificate', 'Obtener mi certificado', 'Ottieni il mio certificato', 'Obter meu certificado', 'Mein Zertifikat erhalten', 'Pata cheti changu', 'Zwa satifika na ngai'],
    cGetPaid: ['Obtenir mon certificat ({p} $)', 'Get my certificate ({p} $)', 'Obtener mi certificado ({p} $)', 'Ottieni il mio certificato ({p} $)', 'Obter meu certificado ({p} $)', 'Mein Zertifikat erhalten ({p} $)', 'Pata cheti changu ({p} $)', 'Zwa satifika na ngai ({p} $)'],
    cView: ['Voir mon certificat', 'View my certificate', 'Ver mi certificado', 'Vedi il mio certificato', 'Ver meu certificado', 'Mein Zertifikat ansehen', 'Tazama cheti changu', 'Tala satifika na ngai'],
    cCong: ['Félicitations !', 'Congratulations!', '¡Felicidades!', 'Congratulazioni!', 'Parabéns!', 'Glückwunsch!', 'Hongera!', 'Bravo !'],
    cCongS: ['Tu as terminé toutes les leçons de « {t} ». Ton certificat t\'attend.', 'You finished every lesson of "{t}". Your certificate is waiting.', 'Terminaste todas las lecciones de «{t}». Tu certificado te espera.', 'Hai completato tutte le lezioni di «{t}». Il tuo certificato ti aspetta.', 'Você concluiu todas as lições de «{t}». Seu certificado está esperando.', 'Du hast alle Lektionen von «{t}» abgeschlossen. Dein Zertifikat wartet.', 'Umemaliza masomo yote ya «{t}». Cheti chako kinakusubiri.', 'Osilisi mateya nyonso ya «{t}». Satifika na yo ezali kozela yo.'],
    cConfirm: ['Obtenir le certificat pour {p} $ ? Ce montant sera débité de ton portefeuille.', 'Get the certificate for {p} $? This amount will be taken from your wallet.', '¿Obtener el certificado por {p} $? Este importe se descontará de tu billetera.', 'Ottenere il certificato per {p} $? Importo addebitato dal tuo portafoglio.', 'Obter o certificado por {p} $? Esse valor será debitado da sua carteira.', 'Zertifikat für {p} $ erhalten? Der Betrag wird deinem Wallet abgezogen.', 'Kupata cheti kwa {p} $? Kiasi hiki kitakatwa kwenye pochi yako.', 'Zwa satifika na {p} $ ? Mbongo oyo ekobima na portefeuille na yo.'],
    cWork: ['Création du certificat…', 'Creating the certificate…', 'Creando el certificado…', 'Creazione del certificato…', 'Criando o certificado…', 'Zertifikat wird erstellt…', 'Inaunda cheti…', 'Kosala satifika…'],
    cDone: ['Parcours terminé', 'Course completed', 'Curso completado', 'Percorso completato', 'Percurso concluído', 'Kurs abgeschlossen', 'Kozi imekamilika', 'Mateya esili'],
    cLater: ['Plus tard', 'Later', 'Más tarde', 'Più tardi', 'Mais tarde', 'Später', 'Baadaye', 'Sima']
  };
  function lang() { try { if (typeof currentLang !== 'undefined' && currentLang) return String(currentLang); } catch (e) { /* ignore */ } return 'fr'; }
  function li() { var i = LG.indexOf(lang()); return i < 0 ? 1 : i; }
  function T(k, v) {
    var a = D[k], s = (a && (a[li()] || a[1] || a[0])) || '';
    if (v) for (var n in v) if (Object.prototype.hasOwnProperty.call(v, n)) s = s.split('{' + n + '}').join(v[n]);
    return s;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return (Math.round((Number(n) || 0) * 100) / 100).toFixed(2); }
  function el(id) { return document.getElementById(id); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function icon(ctx, n, cls) { return ctx && ctx.ic ? ctx.ic(n, cls) : ''; }

  /* =====================================================================
     1. COURS COMPLET
     ===================================================================== */
  var CACHE = {};            // pathId -> { id: lesson } : évite de redemander les leçons déjà reçues pendant la session
  var RUN = null;            // exécution en cours (une seule à la fois)

  function flat(path) {
    var out = [];
    (path.modules || []).forEach(function (m, mi) { (m.lessons || []).forEach(function (l, li2) { out.push({ id: l.id, title: l.title, summary: l.summary || '', mi: mi, li: li2 }); }); });
    return out;
  }

  function packSheet(ctx, body, foot) { return ctx.sheet(T('packT'), body, foot); }

  function introHtml(ctx, st) {
    var n = flat(ctx.path).length, owned = !!ctx.path.packOwned, price = Number(st.price) || 0, bal = ctx.balance();
    var h = '<p class="cnh-sub" style="margin:0 0 14px">' + esc(T('packIntro', { n: n })) + '</p>';
    if (st.enabled === false && !owned) return h + '<div class="cnh-notice bad">' + icon(ctx, 'alert') + '<span>' + esc(T('packOff')) + '</span></div>';
    h += '<div class="cnh-card" style="margin:0 0 12px"><div class="cnh-row cnh-between"><span class="cnh-sub">' + esc(T('packPriceL')) + '</span><b class="cnh-h cnh-h2" style="margin:0">' + esc(owned ? T('packFree') : (price > 0 ? money(price) + ' $' : T('packFree'))) + '</b></div>';
    if (owned) h += '<p class="cnh-sub" style="margin:10px 0 0">' + esc(T('packOwned')) + '</p>';
    else if (price > 0 && bal !== null) h += '<p class="cnh-sub" style="margin:10px 0 0">' + esc(T('packBal', { b: money(bal) })) + '</p>';
    h += '</div>';
    var low = !owned && price > 0 && bal !== null && bal + 1e-9 < price;
    if (low) h += '<div class="cnh-notice bad" style="margin:0 0 12px">' + icon(ctx, 'alert') + '<span>' + esc(T('packLow', { p: money(price) })) + '</span></div>';
    h += '<div id="cnp-msg"></div>';
    if (low) h += '<button type="button" class="cnh-btn primary block" data-pk="recharge">' + esc(ctx.tx('recharge')) + '</button>';
    else h += '<button type="button" class="cnh-btn primary block" data-pk="go">' + icon(ctx, 'download') + esc(owned ? T('packGo') : price > 0 ? T('packBuy', { p: money(price) }) : T('packFreeGo')) + '</button>';
    return h;
  }

  function open(ctx) {
    var st = { enabled: ctx.pack ? ctx.pack.enabled !== false : true, price: ctx.pack ? Number(ctx.pack.price) || 0 : 0 };
    var ov = packSheet(ctx, introHtml(ctx, st));
    ov.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-pk]'); if (!b) return;
      var act = b.getAttribute('data-pk');
      if (act === 'recharge') { ctx.closeSheet(); if (ctx.recharge) ctx.recharge(); }
      else if (act === 'go') start(ctx, st, ov);
      else if (act === 'file') saveFile(ctx);
      else if (act === 'share') shareFile(ctx);
      else if (act === 'open') openFile(ctx);
      else if (act === 'keep') keepApp(ctx);
      else if (act === 'partial') finishView(ctx);
      else if (act === 'print') printCourse(ctx);
      else if (act === 'stop') { if (RUN) RUN.stop = true; }
      else if (act === 'retry') start(ctx, st, ov);
    });
  }

  function msg(html) { var m = el('cnp-msg'); if (m) m.innerHTML = html || ''; }
  function body(html) { var b = el('cnh-sheet-b'); if (b) b.innerHTML = html; }
  function alive() { return !!el('cnh-sheet-b'); }

  async function start(ctx, st, ov) {
    if (RUN && RUN.busy) return;
    var path = ctx.path, owned = !!path.packOwned;
    var btn = ov.querySelector('[data-pk="go"],[data-pk="retry"]'); if (btn) btn.disabled = true;
    msg('');
    try {
      if (!owned) {
        var r = await ctx.call('academy_study', { op: 'pack_buy', pathId: path.id });
        path.packOwned = true; owned = true;
        if (typeof r.newBalance === 'number') ctx.setBalance(r.newBalance);
      }
    } catch (e) {
      if (btn) btn.disabled = false;
      msg('<div class="cnh-notice bad" style="margin:0 0 12px">' + icon(ctx, 'alert') + '<span>' + esc(ctx.errMsg(e)) + '</span></div>');
      return;
    }
    await generate(ctx);
  }

  // Seules ces réponses arrêtent tout (réessayer ne servirait à rien). Le reste (réseau lent, assistant occupé…) est retenté.
  function isFatal(e) {
    var m = e && e.message ? String(e.message) : '';
    if (m === 'login') return true;
    return /^\[ESSAI\]|solde insuffisant|acad[ée]mie plus|momentan[ée]ment ferm|limite du jour|d[ée]bloque cette cat/i.test(m);
  }
  async function fetchLesson(ctx, path, it, run) {
    var last = null;
    for (var t = 0; t < 3; t++) {
      if (run.stop) return null;
      try {
        var r = await ctx.call('academy_study', { op: 'lesson', pathId: path.id, lessonId: it.id, pack: true });
        if (r && r.lesson) return r.lesson;
        last = new Error('empty');
      } catch (e) {
        if (isFatal(e)) throw e;
        last = e;
      }
      if (t < 2) await sleep(1500 + t * 1500);
    }
    throw last || new Error('fail');
  }

  async function generate(ctx) {
    var path = ctx.path, list = flat(path), total = list.length;
    var cache = CACHE[path.id] = CACHE[path.id] || {};
    var run = RUN = { busy: true, stop: false, failed: [], docReady: false };
    function paint(done) {
      if (!alive()) return;
      var p = Math.round(done / Math.max(1, total) * 100);
      body('<div class="cnh-load" style="padding:18px 0"><div class="cnh-spin"></div><h3 class="cnh-h cnh-h2" style="margin:0 0 6px">' + esc(T('packPrep', { a: Math.min(done + 1, total), b: total })) + '</h3><p class="cnh-sub" style="margin:0 0 14px">' + esc(T('packPrepS')) + '</p>' +
        '<div class="cnh-bar" style="margin:0 0 14px"><i style="width:' + p + '%"></i></div><button type="button" class="cnh-btn" data-pk="stop">' + esc(T('packStop')) + '</button></div>');
    }
    var pending = list.filter(function (x) { return !cache[x.id]; }), done = total - pending.length, fatal = null, idx = 0;
    paint(done);
    async function worker() {
      while (!run.stop && !fatal && alive()) {
        var it = pending[idx++]; if (!it) return;
        try {
          var l = await fetchLesson(ctx, path, it, run);
          if (l) {
            cache[it.id] = l;
            if ((path.generated || []).indexOf(it.id) < 0) (path.generated = path.generated || []).push(it.id);
          }
        } catch (e) {
          if (isFatal(e)) fatal = e; else run.failed.push(it.id);
        }
        done++; paint(done);
      }
    }
    await Promise.all([worker(), worker()]);
    run.busy = false;
    if (!alive()) return;
    if (fatal) { body('<div class="cnh-notice bad">' + icon(ctx, 'alert') + '<span>' + esc(ctx.errMsg(fatal)) + '</span></div><button type="button" class="cnh-btn primary block" style="margin-top:12px" data-pk="retry">' + esc(T('packRetry')) + '</button>' + (readyCount(ctx) > 0 ? '<button type="button" class="cnh-btn block" style="margin-top:10px" data-pk="partial">' + esc(T('packPartial')) + '</button>' : '')); return; }
    if (run.stop) { body('<div class="cnh-notice">' + icon(ctx, 'alert') + '<span>' + esc(T('packStopped')) + '</span></div><button type="button" class="cnh-btn primary block" style="margin-top:12px" data-pk="retry">' + esc(T('packRetry')) + '</button>'); return; }
    run.docReady = true;
    finishView(ctx);
  }

  function readyCount(ctx) { var c = CACHE[ctx.path.id] || {}; return flat(ctx.path).filter(function (x) { return c[x.id]; }).length; }

  function finishView(ctx) {
    var total = flat(ctx.path).length, have = readyCount(ctx), failed = total - have;
    if (!have) { body('<div class="cnh-notice bad">' + icon(ctx, 'alert') + '<span>' + esc(T('packFail', { n: total })) + '</span></div><button type="button" class="cnh-btn primary block" style="margin-top:12px" data-pk="retry">' + esc(T('packRetry')) + '</button>'); return; }
    var h = '<div class="cnh-empty" style="padding:6px 0 14px"><span class="cnh-dom">' + icon(ctx, 'check') + '</span><h3 class="cnh-h cnh-h2" style="margin:0 0 4px">' + esc(T('packReady')) + '</h3><p class="cnh-sub" style="margin:0">' + esc(T('packReadyS', { n: have })) + '</p></div>';
    if (failed > 0) h += '<div class="cnh-notice" style="margin:0 0 12px">' + icon(ctx, 'alert') + '<span>' + esc(T('packFail', { n: failed })) + '</span></div><button type="button" class="cnh-btn block" style="margin:0 0 10px" data-pk="retry">' + esc(T('packRetry')) + '</button>';
    h += '<button type="button" class="cnh-btn primary block" data-pk="file">' + icon(ctx, 'download') + esc(T('packFile')) + '</button>';
    if (canShareFiles()) h += '<button type="button" class="cnh-btn block" style="margin-top:10px" data-pk="share">' + icon(ctx, 'share') + esc(T('packShare')) + '</button>';
    h += '<button type="button" class="cnh-btn block" style="margin-top:10px" data-pk="open">' + icon(ctx, 'eye') + esc(T('packOpen')) + '</button>' +
      '<button type="button" class="cnh-btn block" style="margin-top:10px" data-pk="print">' + icon(ctx, 'print') + esc(T('packPdf')) + '</button>';
    if (typeof ctx.keepOffline === 'function') h += '<button type="button" class="cnh-btn block" style="margin-top:10px" data-pk="keep">' + icon(ctx, 'bookmark') + esc(T('packKeep')) + '</button>';
    body(h);
  }

  /* --- Fabrication du fichier : une seule page HTML autonome (sommaire, leçons, auto-évaluation) --- */
  var CSS = 'body{font-family:Georgia,"Times New Roman",serif;color:#111;line-height:1.6;margin:0;background:#fff}article{max-width:780px;margin:0 auto;padding:28px 22px}' +
    '.cover{min-height:70vh;display:flex;flex-direction:column;justify-content:center;border-bottom:3px solid #28374f;padding-bottom:28px;margin-bottom:28px;break-after:page}' +
    '.cover .kick{font:700 12px/1 Arial,sans-serif;color:#28374f;margin:0 0 18px}.cover h1{font:700 34px/1.2 Arial,sans-serif;margin:0 0 10px;color:#14263f}.cover .sub{font:15px Arial,sans-serif;color:#475569;margin:0 0 6px}' +
    '.cover .pillrow{margin:14px 0 0;font:600 12px Arial,sans-serif;color:#28374f}.cover .pillrow span{display:inline-block;border:1px solid #c9d2de;border-radius:99px;padding:4px 10px;margin:0 6px 6px 0}' +
    '.toc{break-after:page}.toc h2{font:700 20px Arial,sans-serif;color:#14263f;margin:0 0 12px}.toc h3{font:700 13px Arial,sans-serif;color:#28374f;margin:16px 0 6px}.toc ol{margin:0;padding-left:22px;font:14px Arial,sans-serif}.toc a{color:#1d4f91;text-decoration:none}' +
    '.lesson{break-before:page;padding-top:4px}.lesson .lt{font:700 24px/1.25 Arial,sans-serif;color:#14263f;margin:0 0 4px}.lesson .lm{font:13px Arial,sans-serif;color:#555;margin:0 0 16px;padding-bottom:10px;border-bottom:2px solid #28374f}' +
    '.fig{margin:0 0 16px;text-align:center}.fig img,.fig svg{max-width:100%;height:auto;border-radius:6px}.fig figcaption{font:12px Arial,sans-serif;color:#555;margin-top:4px}' +
    '.qz{margin:6px 0}.qz p{margin:0 0 4px;font-weight:700}.qz ol{margin:0 0 8px;padding-left:22px;list-style:upper-alpha}' +
    'h2{font:700 15px Arial,sans-serif;color:#28374f;margin:22px 0 8px}h3{font:700 14px Arial,sans-serif;margin:14px 0 6px}h4{font:700 16px Arial,sans-serif;margin:16px 0 6px}p{margin:0 0 10px}ul,ol{margin:0 0 10px;padding-left:22px}' +
    'table{border-collapse:collapse;width:100%;margin:6px 0 12px;font:13px Arial,sans-serif}th,td{border:1px solid #c9d2de;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eef3f9}' +
    '.obj{background:#eef1f6;border-left:4px solid #28374f;padding:10px 12px;margin:0 0 14px;font-style:italic}.sol{background:#e8f4ec;padding:8px 12px;border-radius:6px;margin-top:8px}pre{background:#f3f4f6;padding:10px;overflow:auto;font-size:12px}code{font-family:Menlo,monospace}' +
    'footer{margin-top:30px;padding-top:10px;border-top:1px solid #ccc;font:11px Arial,sans-serif;color:#666}@page{margin:16mm}@media print{article{padding:0}section{break-inside:avoid}a{color:inherit}}';

  function quizHtml(l) {
    var q = (l.quiz || []).filter(function (x) { return x && x.q && x.options && x.options.length; });
    if (!q.length) return '';
    return '<section><h2>' + esc(T('dQuiz')) + '</h2>' + q.map(function (x, i) {
      return '<div class="qz"><p>' + (i + 1) + '. ' + esc(String(x.q).replace(/\*\*/g, '')) + '</p><ol>' + x.options.map(function (o) { return '<li>' + esc(String(o).replace(/\*\*/g, '')) + '</li>'; }).join('') + '</ol></div>';
    }).join('') + '<p style="font:12px Arial,sans-serif;color:#555">' + esc(T('dQuizNote')) + '</p></section>';
  }

  // Image de la leçon : la photo déjà trouvée (convertie en image intégrée pour rester visible hors connexion) sinon le schéma.
  function figureFor(ctx, l) {
    var V = window.CNVisual, out = '';
    try {
      var d = l.diagram && V && V.diagramSvg ? V.diagramSvg(l.diagram) : '';
      if (!d && V && V.autoDiagram && V.diagramSvg) { var ad = V.autoDiagram(l); d = ad ? V.diagramSvg(ad, { single: true }) : ''; }
      if (d) out += '<figure class="fig">' + d + '</figure>';
    } catch (e) { /* ignore */ }
    return out;
  }
  function toDataUrl(url) {
    return new Promise(function (resolve) {
      try {
        var im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer';
        var tm = setTimeout(function () { resolve(''); }, 9000);
        im.onload = function () {
          clearTimeout(tm);
          try {
            var w = Math.min(640, im.naturalWidth || 640), hgt = Math.round(w * (im.naturalHeight || 1) / (im.naturalWidth || 1)), c = document.createElement('canvas');
            c.width = w; c.height = hgt; c.getContext('2d').drawImage(im, 0, 0, w, hgt);
            resolve(c.toDataURL('image/jpeg', 0.78));
          } catch (e) { resolve(''); }
        };
        im.onerror = function () { clearTimeout(tm); resolve(''); };
        im.src = url;
      } catch (e) { resolve(''); }
    });
  }
  async function photoFor(ctx, l) {
    var V = window.CNVisual;
    try {
      if (!(V && V.photo && l.visual && l.visual.query)) return '';
      var r = await V.photo(l.visual.query, 'en', false); if (!r || !V.okPage(r.page, r.code)) return '';
      var du = await toDataUrl(r.url); if (!du) return '';
      return '<figure class="fig"><img src="' + du + '" alt="' + esc(l.visual.caption || r.title) + '"><figcaption>' + esc(l.visual.caption || r.title) + ' · ' + esc(T('dPhoto')) + '</figcaption></figure>';
    } catch (e) { return ''; }
  }

  // Les photos sont cherchées 4 par 4 avec 25 secondes au total : une photo lente ne bloque plus jamais le fichier (le schéma la remplace).
  async function prefetchPhotos(ctx, list, cache) {
    var out = {}, idx = 0, deadline = Date.now() + 25000;
    async function w() {
      while (Date.now() < deadline) {
        var m = list[idx++]; if (!m) return;
        var l = cache[m.id]; if (!l) continue;
        var f = await Promise.race([photoFor(ctx, l), sleep(Math.max(500, deadline - Date.now())).then(function () { return ''; })]);
        if (f) out[m.id] = f;
      }
    }
    await Promise.all([w(), w(), w(), w()]);
    return out;
  }

  var BUILT = {};            // pathId -> html (dernière fabrication)
  async function buildHtml(ctx) {
    var path = ctx.path, cache = CACHE[path.id] || {}, list = flat(path), now = ctx.fmtDate(Date.now());
    var toc = '', lessons = '', n = 0;
    (path.modules || []).forEach(function (m, mi) {
      var items = '';
      (m.lessons || []).forEach(function (l) { if (cache[l.id]) { n++; items += '<li value="' + n + '"><a href="#L' + n + '">' + esc(l.title) + '</a></li>'; } });
      if (items) toc += '<h3>' + esc(T('dModule', { n: mi + 1 })) + ' — ' + esc(m.title) + '</h3><ol>' + items + '</ol>';
    });
    n = 0;
    var photos = await prefetchPhotos(ctx, list, cache);
    for (var i = 0; i < list.length; i++) {
      var meta = list[i], l = cache[meta.id]; if (!l) continue;
      n++;
      var fig = (photos[meta.id] || '') + figureFor(ctx, l);
      var inner = ctx.docInner({ l: l, title: l.title || meta.title, pathTitle: path.title });
      lessons += '<section class="lesson" id="L' + n + '"><h1 class="lt">' + esc(T('dLesson', { n: n })) + ' — ' + esc(l.title || meta.title) + '</h1><div class="lm">' + esc(T('dModule', { n: meta.mi + 1 })) + ' · ' + esc(path.modules[meta.mi].title) + '</div>' + fig + inner + quizHtml(l) + '</section>';
    }
    var pills = '<span>' + esc(ctx.levelLabel) + '</span>' + (ctx.domainLabel ? '<span>' + esc(ctx.domainLabel) + '</span>' : '') + '<span>' + esc(T('dLessonsN', { n: n })) + '</span>';
    var html = '<!doctype html><html lang="' + esc(lang()) + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(path.title) + '</title><style>' + CSS + '</style></head><body><article>' +
      '<div class="cover"><div class="kick">Coeurnoh Universe · ' + esc(T('cBrand')) + '</div><h1>' + esc(path.title) + '</h1><p class="sub">' + esc(path.summary || '') + '</p><p class="sub">' + esc(T('dCover')) + ' · ' + esc(now) + '</p>' +
      (ctx.userName ? '<p class="sub">' + esc(T('dBy', { n: ctx.userName })) + '</p>' : '') + '<div class="pillrow">' + pills + '</div></div>' +
      '<nav class="toc"><h2>' + esc(T('dToc')) + '</h2>' + toc + '</nav>' + lessons +
      '<footer>coeurnohuniverse.com · ' + esc(ctx.docFoot) + '</footer></article></body></html>';
    BUILT[path.id] = html;
    return html;
  }

  async function ensureBuilt(ctx) {
    if (BUILT[ctx.path.id] && readyCount(ctx) === (BUILT[ctx.path.id + ':n'] || -1)) return BUILT[ctx.path.id];
    var h = await buildHtml(ctx); BUILT[ctx.path.id + ':n'] = readyCount(ctx); return h;
  }
  function fileName(ctx) { return 'cours-' + ctx.slug(ctx.path.title) + '-complet.html'; }
  async function makeBlob(ctx) { var html = await ensureBuilt(ctx); return new Blob([html], { type: 'text/html;charset=utf-8' }); }
  function revokeLater(url, ms) { setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, ms); }
  function canShareFiles() {
    try {
      if (!navigator.share || !navigator.canShare || typeof File !== 'function') return false;
      return !!navigator.canShare({ files: [new File(['x'], 'a.html', { type: 'text/html' })] });
    } catch (e) { return false; }
  }
  // Bouton occupé : le texte change pendant la fabrication (qui peut durer quelques secondes) puis revient.
  async function busy(sel, label, fn) {
    var b = document.querySelector(sel), keep = b ? b.innerHTML : '';
    if (b) { if (b.disabled) return; b.disabled = true; b.textContent = label; }
    try { await fn(); } finally { var nb = document.querySelector(sel); if (nb) { nb.disabled = false; nb.innerHTML = keep; } }
  }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
    revokeLater(url, 90000);
  }
  // Renvoie true si le partage a eu lieu (ou si la personne l'a fermé), false si le téléphone ne sait pas partager un fichier.
  async function shareBlob(ctx, blob, name) {
    if (!canShareFiles()) return false;
    try {
      await navigator.share({ files: [new File([blob], name, { type: 'text/html' })], title: ctx.path.title });
      return true;
    } catch (e) { return !!(e && e.name === 'AbortError'); }
  }
  function openBlob(ctx, blob) {
    var url = URL.createObjectURL(blob), w = null;
    try { w = window.open(url, '_blank'); } catch (e) { w = null; }
    if (!w) { try { location.href = url; return; } catch (e2) { /* ignore */ } ctx.toast(T('packOpenFail'), 'error'); }
    revokeLater(url, 600000);
  }
  async function saveFile(ctx) {
    await busy('[data-pk="file"]', T('packBuilding'), async function () {
      try {
        var blob = await makeBlob(ctx), name = fileName(ctx);
        if (!('download' in document.createElement('a'))) {
          if (await shareBlob(ctx, blob, name)) return;
          openBlob(ctx, blob); return;
        }
        downloadBlob(blob, name);
        ctx.toast(T('packSaved'), 'success');
      } catch (e) { ctx.toast(ctx.errMsg(e), 'error'); }
    });
  }
  async function shareFile(ctx) {
    await busy('[data-pk="share"]', T('packBuilding'), async function () {
      try {
        var blob = await makeBlob(ctx), name = fileName(ctx);
        if (!(await shareBlob(ctx, blob, name))) downloadBlob(blob, name);
      } catch (e) { ctx.toast(ctx.errMsg(e), 'error'); }
    });
  }
  async function openFile(ctx) {
    await busy('[data-pk="open"]', T('packBuilding'), async function () {
      try { openBlob(ctx, await makeBlob(ctx)); } catch (e) { ctx.toast(ctx.errMsg(e), 'error'); }
    });
  }
  // Copie dans l'application : les leçons restent lisibles sans connexion (liste « Mes cours enregistrés »).
  function keepApp(ctx) {
    var r = null;
    try { r = ctx.keepOffline(CACHE[ctx.path.id] || {}); } catch (e) { r = null; }
    if (!r || !r.kept) ctx.toast(T('packKeptNone'), 'error');
    else if (r.kept < r.total) ctx.toast(T('packKeptPart', { n: r.kept, t: r.total }), 'info');
    else ctx.toast(T('packKept', { n: r.kept }), 'success');
  }
  async function printCourse(ctx) {
    try {
      var html = await ensureBuilt(ctx), f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0';
      document.body.appendChild(f);
      var w = f.contentWindow, d = w.document; d.open(); d.write(html); d.close();
      setTimeout(function () { try { w.focus(); w.print(); } catch (e) { saveFile(ctx); } setTimeout(function () { try { f.remove(); } catch (e) { /* ignore */ } }, 120000); }, 700);
    } catch (e) { ctx.toast(ctx.errMsg(e), 'error'); }
  }

  /* =====================================================================
     2. CERTIFICAT
     ===================================================================== */
  var W = 1123, H = 794;
  function wrapLines(text, max, maxLines) {
    var words = String(text || '').split(/\s+/).filter(Boolean), lines = [], cur = '';
    words.forEach(function (w) {
      if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
    });
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
    return lines;
  }
  function verifyUrl(code) { return 'https://coeurnohuniverse.com/?cert=' + encodeURIComponent(code); }

  // c = { code, studentName, courseTitle, issuedAt, quizAvg, lessons, level, domainLabel, hours, ownerName, levelLabel }
  function certSvg(c, o) {
    o = o || {};
    var NAVY = '#14263f', SLATE = '#28374f', GOLD = '#9a7b2f', GREY = '#5b6778';
    var name = String(c.studentName || '').trim() || '—';
    var title = String(c.courseTitle || '');
    var nameSize = name.length > 34 ? 34 : name.length > 26 ? 42 : 52;
    var tSize = title.length > 96 ? 24 : title.length > 62 ? 27 : 32, tl = wrapLines(title, title.length > 96 ? 62 : title.length > 62 ? 54 : 46, 3);
    var d = new Date(c.issuedAt), date = isNaN(d) ? '' : d.toLocaleDateString(lang(), { day: 'numeric', month: 'long', year: 'numeric' });
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '"' + (o.size ? ' width="' + W + '" height="' + H + '"' : ' width="100%"') + ' role="img" aria-label="' + esc(T('cTitle') + ' — ' + name) + '" font-family="Georgia, \'Times New Roman\', serif">';
    s += '<rect width="' + W + '" height="' + H + '" fill="#ffffff"/>';
    s += '<g fill="none" stroke="#e8edf4" stroke-width="1.4"><circle cx="' + W / 2 + '" cy="430" r="300"/><circle cx="' + W / 2 + '" cy="430" r="282"/><circle cx="' + W / 2 + '" cy="430" r="264"/><circle cx="' + W / 2 + '" cy="430" r="246" stroke-dasharray="2 7"/></g>';
    s += '<rect x="22" y="22" width="' + (W - 44) + '" height="' + (H - 44) + '" fill="none" stroke="' + NAVY + '" stroke-width="7"/>';
    s += '<rect x="40" y="40" width="' + (W - 80) + '" height="' + (H - 80) + '" fill="none" stroke="' + GOLD + '" stroke-width="1.6"/>';
    [[40, 40], [W - 40, 40], [40, H - 40], [W - 40, H - 40]].forEach(function (p) { s += '<rect x="' + (p[0] - 7) + '" y="' + (p[1] - 7) + '" width="14" height="14" fill="' + GOLD + '"/>'; });
    [[40, 40, 1, 1], [W - 40, 40, -1, 1], [40, H - 40, 1, -1], [W - 40, H - 40, -1, -1]].forEach(function (q) {
      s += '<path d="M' + (q[0] + q[2] * 44) + ' ' + q[1] + ' A44 44 0 0 ' + (q[2] * q[3] > 0 ? 1 : 0) + ' ' + q[0] + ' ' + (q[1] + q[3] * 44) + '" fill="none" stroke="' + GOLD + '" stroke-width="1.2"/>';
    });
    // marque
    s += '<text x="' + W / 2 + '" y="92" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" letter-spacing="4" fill="' + SLATE + '">' + esc(('Coeurnoh Universe · ' + T('cBrand')).toUpperCase()) + '</text>';
    // sceau : rosette dorée, rubans et diplôme
    var rp = []; for (var k = 0; k < 48; k++) { var ag = Math.PI * 2 * k / 48, rr = k % 2 ? 35 : 39; rp.push((Math.cos(ag) * rr).toFixed(1) + ',' + (Math.sin(ag) * rr).toFixed(1)); }
    s += '<g transform="translate(' + W / 2 + ' 142)"><path d="M-20 30 L-32 58 L-19 50 L-10 61 L-4 34z" fill="' + GOLD + '"/><path d="M20 30 L32 58 L19 50 L10 61 L4 34z" fill="' + GOLD + '"/>' +
      '<polygon points="' + rp.join(' ') + '" fill="' + NAVY + '"/><circle r="30" fill="none" stroke="' + GOLD + '" stroke-width="1.4"/><circle r="27" fill="none" stroke="#ffffff" stroke-width="1"/>' +
      '<path d="M-17 -3 0 -12 17 -3 0 6z" fill="#ffffff"/><path d="M-10 2v9c0 3 5 6 10 6s10-3 10-6V2L0 9z" fill="#ffffff"/><path d="M17 -3v13" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/></g>';
    s += '<text x="' + W / 2 + '" y="260" text-anchor="middle" font-size="46" font-weight="700" fill="' + NAVY + '">' + esc(T('cTitle')) + '</text>';
    s += '<text x="' + W / 2 + '" y="304" text-anchor="middle" font-size="19" font-style="italic" fill="' + GREY + '">' + esc(T('cGiven')) + '</text>';
    s += '<text x="' + W / 2 + '" y="372" text-anchor="middle" font-size="' + nameSize + '" font-weight="700" fill="' + NAVY + '">' + esc(name) + '</text>';
    s += '<line x1="270" y1="390" x2="' + (W - 270) + '" y2="390" stroke="' + GOLD + '" stroke-width="1.6"/>';
    s += '<text x="' + W / 2 + '" y="428" text-anchor="middle" font-size="19" font-style="italic" fill="' + GREY + '">' + esc(T('cFor')) + '</text>';
    tl.forEach(function (ln, i) { s += '<text x="' + W / 2 + '" y="' + (474 + i * (tSize + 8)) + '" text-anchor="middle" font-size="' + tSize + '" font-weight="700" fill="' + SLATE + '">' + esc(ln) + '</text>'; });
    // compétences validées (les titres des modules) : seulement si le titre tient sur 2 lignes
    if (c.skills && c.skills.length && tl.length <= 2) {
      var sk = c.skills.slice(0, 4).map(function (x) { x = String(x || '').trim(); return x.length > 34 ? x.slice(0, 33) + '…' : x; }).filter(Boolean).join('  ·  ');
      if (sk) s += '<text x="' + W / 2 + '" y="552" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" fill="' + GREY + '"><tspan font-weight="700" fill="' + SLATE + '">' + esc(T('cSkills')) + ' : </tspan>' + esc(sk.length > 120 ? sk.slice(0, 119) + '…' : sk) + '</text>';
    }
    // faits
    var facts = [];
    if (c.levelLabel) facts.push([T('cLevel'), c.levelLabel]);
    if (c.domainLabel) facts.push([T('cDomain'), c.domainLabel]);
    if (c.lessons) facts.push([T('cLessons'), String(c.lessons)]);
    if (c.hours) facts.push([T('cHours'), '≈ ' + c.hours + ' h']);
    if (c.quizAvg != null && c.quizAvg !== '') facts.push([T('cScore'), c.quizAvg + ' %']);
    if (c.examScore != null && c.examScore !== '' && Number(c.examScore) > 0) {
      var ex = Number(c.examScore);
      facts.push([T('cExam'), ex + ' %']);
      facts.push([T('cMention'), T(ex >= 90 ? 'cM1' : ex >= 80 ? 'cM2' : 'cM3')]);
    }
    if (facts.length > 6) facts = facts.filter(function (f) { return f[0] !== T('cHours'); });   // 7 faits ne tiennent pas dans le cadre
    var gap = facts.length > 5 ? 165 : 190, x0 = W / 2 - (facts.length - 1) * gap / 2;
    facts.forEach(function (f, i) {
      var x = x0 + i * gap;
      s += '<text x="' + x + '" y="578" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="700" letter-spacing="1.5" fill="' + GREY + '">' + esc(f[0].toUpperCase()) + '</text>';
      s += '<text x="' + x + '" y="604" text-anchor="middle" font-size="' + (f[1].length > 26 ? 12.5 : f[1].length > 20 ? 14 : f[1].length > 14 ? 16 : 19) + '" font-weight="700" fill="' + NAVY + '">' + esc(f[1].length > 34 ? f[1].slice(0, 33) + '…' : f[1]) + '</text>';
    });
    // signature
    s += '<text x="190" y="680" text-anchor="middle" font-size="27" font-style="italic" font-family="\'Brush Script MT\',\'Segoe Script\',\'Lucida Handwriting\',cursive" fill="' + NAVY + '">Coeurnoh Universe</text>';
    s += '<text x="190" y="734" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" fill="' + GREY + '">' + esc(T('cDate', { d: date })) + '</text>';
    s += '<line x1="90" y1="690" x2="290" y2="690" stroke="' + SLATE + '" stroke-width="1.2"/>';
    s += '<text x="190" y="712" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" fill="' + GREY + '">' + esc(T('cSign')) + '</text>';
    if (c.examScore != null && Number(c.examScore) > 0) s += '<text x="' + W / 2 + '" y="634" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12.5" font-style="italic" fill="' + GREY + '">' + esc(T('cSecure')) + '</text>';
    // vérification
    var sc = wrapLines(T('cScan'), 58, 3);
    sc.forEach(function (ln, i) { s += '<text x="' + (W / 2 - 40) + '" y="' + (660 + i * 18) + '" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" fill="' + GREY + '">' + esc(ln) + '</text>'; });
    // QR
    var qr = '';
    try { if (window.CNQR && window.CNQR.svg && c.code) qr = window.CNQR.svg(verifyUrl(c.code), { fg: NAVY, bg: '#ffffff', margin: 1 }); } catch (e) { qr = ''; }
    if (qr) s += qr.replace('<svg ', '<svg x="' + (W - 188) + '" y="630" width="88" height="88" ');
    s += '<text x="' + (W - 144) + '" y="736" text-anchor="middle" font-family="Menlo, Consolas, monospace" font-size="12" font-weight="700" fill="' + NAVY + '">' + esc(c.code || '') + '</text>';
    s += '</svg>';
    return s;
  }
  function loadQr(cb) {
    if (window.CNQR) { cb(); return; }
    var sc = document.querySelector('script[data-cn-qr]');
    if (!sc) {
      sc = document.createElement('script'); sc.src = 'qr-lite.js?v=20261215'; sc.async = true; sc.setAttribute('data-cn-qr', '1');
      sc.onerror = function () { cb(); };
      document.head.appendChild(sc);
    }
    sc.addEventListener('load', function () { cb(); }); sc.addEventListener('error', function () { cb(); });
    setTimeout(cb, 4000);
  }

  function certPrintHtml(svg, title) {
    return '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>@page{size:A4 landscape;margin:0}html,body{margin:0;background:#fff}svg{display:block;width:100vw;height:auto;max-height:100vh}</style></head><body>' + svg + '</body></html>';
  }
  function printCert(c) {
    var svg = certSvg(c), f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0';
    document.body.appendChild(f);
    var w = f.contentWindow, d = w.document; d.open(); d.write(certPrintHtml(svg, T('cTitle'))); d.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) { /* ignore */ } setTimeout(function () { try { f.remove(); } catch (e) { /* ignore */ } }, 120000); }, 500);
  }
  function pngCert(c, toast) {
    var svg = certSvg(c, { size: true }), im = new Image();
    im.onload = function () {
      try {
        var cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
        var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
        cv.toBlob(function (b) {
          if (!b) return;
          var u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = 'certificat-' + String(c.code || 'coeurnoh').toLowerCase() + '.png';
          document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); toast(T('cPngOk'), 'success');
        }, 'image/png');
      } catch (e) { printCert(c); }
    };
    im.onerror = function () { printCert(c); };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  // Fenêtre de présentation du certificat (aperçu + actions). Sert aussi pour les cours de créateurs (academy-studio.js).
  function showCert(ctx, c) {
    loadQr(function () {
      var link = verifyUrl(c.code), canShare = !!navigator.share;
      var h = '<div class="cnh-cert">' + certSvg(c) + '</div>' +
        '<button type="button" class="cnh-btn primary block" data-ct="print" style="margin-top:14px">' + icon(ctx, 'print') + esc(T('packPdf')) + '</button>' +
        '<button type="button" class="cnh-btn block" data-ct="png" style="margin-top:10px">' + icon(ctx, 'download') + esc(T('cPng')) + '</button>' +
        '<div class="cnh-row" style="margin-top:10px;gap:10px"><button type="button" class="cnh-btn grow" data-ct="copy" style="flex:1">' + icon(ctx, 'copy') + esc(T('cCopy')) + '</button>' + (canShare ? '<button type="button" class="cnh-btn" data-ct="share">' + icon(ctx, 'share') + esc(T('cShare')) + '</button>' : '') + '</div>';
      var ov = ctx.sheet(T('cTitle'), h);
      ov.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-ct]'); if (!b) return;
        var a = b.getAttribute('data-ct');
        if (a === 'print') printCert(c);
        else if (a === 'png') pngCert(c, ctx.toast);
        else if (a === 'copy') { try { navigator.clipboard.writeText(link).then(function () { ctx.toast(T('cCopied'), 'success'); }, function () { window.prompt('', link); }); } catch (x) { window.prompt('', link); } }
        else if (a === 'share') { try { navigator.share({ title: T('cTitle'), text: c.courseTitle, url: link }); } catch (x) { /* annulé */ } }
      });
    });
  }

  // Parcours terminé : crée (une seule fois) ou relit le certificat, puis l'affiche.
  async function certificate(ctx, opts) {
    opts = opts || {};
    var price = Number(ctx.certPrice) || 0;
    if (!ctx.path.certCode && price > 0 && !opts.skipConfirm) {
      if (!window.confirm(T('cConfirm', { p: money(price) }))) return;
    }
    ctx.toast(T('cWork'), 'info');
    try {
      var r = await ctx.call('academy_study', { op: 'cert', pathId: ctx.path.id });
      ctx.path.certCode = r.code;
      if (!r.already && price > 0 && typeof r.newBalance === 'number') ctx.setBalance(r.newBalance);
      showCert(ctx, { code: r.code, studentName: r.studentName, courseTitle: r.courseTitle, issuedAt: r.issuedAt, quizAvg: r.quizAvg, examScore: r.examScore, lessons: r.lessons, level: r.level, levelLabel: ctx.levelLabel, domainLabel: r.domainLabel || ctx.domainLabel, hours: r.hours, skills: (ctx.path.modules || []).map(function (m) { return m && m.title; }).filter(Boolean).slice(0, 4) });
    } catch (e) { ctx.toast(ctx.errMsg(e), 'error'); }
  }

  // Félicitations à la fin du dernier cours.
  function celebrate(ctx) {
    var price = Number(ctx.certPrice) || 0, has = !!ctx.path.certCode;
    var h = '<div class="cnh-empty" style="padding:8px 0 16px"><span class="cnh-dom">' + icon(ctx, 'cap') + '</span><h3 class="cnh-h cnh-h2" style="margin:0 0 6px">' + esc(T('cCong')) + '</h3><p class="cnh-sub" style="margin:0">' + esc(T('cCongS', { t: ctx.path.title })) + '</p></div>' +
      '<button type="button" class="cnh-btn primary block" data-ce="get">' + icon(ctx, 'cap') + esc(has ? T('cView') : price > 0 ? T('cGetPaid', { p: money(price) }) : T('cGet')) + '</button>' +
      '<button type="button" class="cnh-btn block" style="margin-top:10px" data-ce="later">' + esc(T('cLater')) + '</button>';
    var ov = ctx.sheet(T('cDone'), h);
    ov.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-ce]'); if (!b) return;
      if (b.getAttribute('data-ce') === 'get') { ctx.closeSheet(); certificate(ctx, { skipConfirm: false }); } else ctx.closeSheet();
    });
  }

  window.CNAcadPack = { isFatal: isFatal, open: open, certificate: certificate, celebrate: celebrate, showCert: showCert, certSvg: certSvg, T: T, D: D, LG: LG, verifyUrl: verifyUrl, loadQr: loadQr };
})();
