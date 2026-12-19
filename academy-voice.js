/* =====================================================================
   academy-voice.js — Académie : moteur de voix partagé + fenêtre « Ma voix » + micro.  Expose window.CNVoice.
   Chargé à la demande par academy-hub.js (cours générés), academy-visual.js (lecteur de leçons) et academy-learn.js (assistant des cours).

   Ce que ça fait :
   - VOIX PROFESSIONNELLES (serveur, action « academy_voice ») : 12 voix naturelles différentes (femmes et hommes), qui respectent
     l'accent de la langue (français de France, anglais américain ou britannique, espagnol, etc.). Si le serveur n'a pas de clé, si le réseau
     manque, si le quota du jour est atteint ou si la langue n'existe pas (swahili, lingala), la voix du téléphone prend le relais SANS COUPURE ;
   - voix de l'appareil : liste nettoyée (une même voix n'apparaît qu'une seule fois, noms lisibles, femme / homme quand c'est connu) ;
   - l'élève choisit sa voix par langue, l'écoute avant de la garder, règle la vitesse, et peut économiser ses données ;
   - MICRO : reconnaissance du navigateur (résultats en direct, nouvelle tentative automatique) ; si elle n'existe pas ou échoue
     (iPhone, Firefox, navigateurs intégrés…), enregistrement 16 kHz envoyé au serveur qui note la prononciation ;
   - note de prononciation mot par mot, tolérante (accents, petites erreurs de reconnaissance) ;
   - prépare le texte pour une lecture fluide : symboles dits en toutes lettres (% & € °C…), liens et emojis retirés, phrases courtes ;
   - mémoire : les phrases déjà entendues sont gardées sur l'appareil (Cache API « cn-tts-v1 »), donc instantanées et sans données.
   Tout texte affiché passe par esc() ou textContent. Aucun emoji, aucun dégradé (couleurs = variables --cnh-* de academy-ui.css).
   Textes en 8 langues (fr, en, es, it, pt, de, sw, ln).
   ===================================================================== */
(function () {
  'use strict';
  if (window.CNVoice) return;

  var KEY = 'cnvoice_v2';
  var TTS_CACHE = 'cn-tts-v1';
  var DICT = {
    fr: { title: 'Ma voix', sub: 'Choisis la voix qui te guide dans les leçons et les réponses. Les voix « Professionnelles » sont les plus naturelles.', auto: 'Automatique', autoS: 'La meilleure voix de cet appareil', listen: 'Écouter', stopB: 'Arrêter', speed: 'Vitesse de lecture', slow: 'Lent', fast: 'Rapide', qhd: 'Naturelle', qstd: 'Standard', qbasic: 'Basique', fem: 'Femme', mal: 'Homme', none: 'Aucune voix pour cette langue sur cet appareil.', helpT: 'Envie d’une voix encore plus naturelle sur ton téléphone ?', helpS: 'Sur Android : Paramètres, Système, Langues, Synthèse vocale, moteur Google, puis « Installer les données vocales » (choisis une voix réseau). Sur iPhone : Réglages, Accessibilité, Contenu énoncé, Voix.', done: 'Terminé', voiceN: 'Voix {n}', close: 'Fermer', loading: 'Recherche des voix…', noTts: 'La lecture vocale n’est pas disponible sur ce navigateur.', testing: 'Écoute en cours',
      proH: 'Voix professionnelles', devH: 'Voix de cet appareil', chipPro: 'Pro', saverT: 'Économiser mes données', saverS: 'Utilise la voix de ton téléphone au lieu des voix professionnelles, qui téléchargent un petit fichier audio.', quotaS: 'Voix professionnelles aujourd’hui : {a} sur {b}', proOff: 'Les voix professionnelles ne répondent pas pour le moment : la voix du téléphone prend le relais.', proQuota: 'Tu as écouté toutes tes voix professionnelles du jour : la voix du téléphone prend le relais jusqu’à demain.', proLoad: 'Préparation de la voix…',
      pA: 'Excellent ! Ta prononciation est très claire.', pB: 'Très bien. Reprends surtout : {w}.', pC: 'Presque ! Écoute encore, puis reprends : {w}.', pD: 'Écoute la phrase lentement, puis réessaie.',
      eDenied: 'Le micro est bloqué. Autorise-le dans les réglages du navigateur pour ce site, puis réessaie.', eNoSpeech: 'Je n’ai rien entendu. Rapproche-toi du micro et réessaie.', eUnsupported: 'Le micro ne peut pas être utilisé ici. Ouvre l’application dans Chrome ou Safari, puis réessaie.', eNoMic: 'Aucun micro n’a été trouvé sur cet appareil.', eFailed: 'Impossible d’écouter pour le moment. Réessaie dans un instant.', micOn: 'Je t’écoute… parle maintenant.', micWork: 'J’analyse ta voix…' },
    en: { title: 'My voice', sub: 'Pick the voice that guides you in lessons and answers. “Professional” voices are the most natural.', auto: 'Automatic', autoS: 'The best voice on this device', listen: 'Listen', stopB: 'Stop', speed: 'Reading speed', slow: 'Slow', fast: 'Fast', qhd: 'Natural', qstd: 'Standard', qbasic: 'Basic', fem: 'Female', mal: 'Male', none: 'No voice for this language on this device.', helpT: 'Want an even more natural voice on your phone?', helpS: 'On Android: Settings, System, Languages, Text-to-speech, Google engine, then “Install voice data” (pick a network voice). On iPhone: Settings, Accessibility, Spoken Content, Voices.', done: 'Done', voiceN: 'Voice {n}', close: 'Close', loading: 'Looking for voices…', noTts: 'Voice playback is not available in this browser.', testing: 'Playing',
      proH: 'Professional voices', devH: 'Voices on this device', chipPro: 'Pro', saverT: 'Save my data', saverS: 'Uses your phone’s voice instead of the professional voices, which download a small audio file.', quotaS: 'Professional voices today: {a} of {b}', proOff: 'Professional voices are not responding right now: your phone’s voice takes over.', proQuota: 'You have used all your professional voices for today: your phone’s voice takes over until tomorrow.', proLoad: 'Preparing the voice…',
      pA: 'Excellent! Your pronunciation is very clear.', pB: 'Very good. Practise mostly: {w}.', pC: 'Almost! Listen again, then practise: {w}.', pD: 'Listen to the sentence slowly, then try again.',
      eDenied: 'The microphone is blocked. Allow it in the browser settings for this site, then try again.', eNoSpeech: 'I didn’t hear anything. Move closer to the microphone and try again.', eUnsupported: 'The microphone cannot be used here. Open the app in Chrome or Safari, then try again.', eNoMic: 'No microphone was found on this device.', eFailed: 'Unable to listen right now. Try again in a moment.', micOn: 'Listening… speak now.', micWork: 'Analysing your voice…' },
    es: { title: 'Mi voz', sub: 'Elige la voz que te guía en las lecciones y las respuestas. Las voces «Profesionales» son las más naturales.', auto: 'Automática', autoS: 'La mejor voz de este dispositivo', listen: 'Escuchar', stopB: 'Detener', speed: 'Velocidad de lectura', slow: 'Lento', fast: 'Rápido', qhd: 'Natural', qstd: 'Estándar', qbasic: 'Básica', fem: 'Mujer', mal: 'Hombre', none: 'No hay voz para este idioma en este dispositivo.', helpT: '¿Quieres una voz aún más natural en tu teléfono?', helpS: 'En Android: Ajustes, Sistema, Idiomas, Síntesis de voz, motor de Google, luego «Instalar datos de voz» (elige una voz de red). En iPhone: Ajustes, Accesibilidad, Contenido hablado, Voces.', done: 'Listo', voiceN: 'Voz {n}', close: 'Cerrar', loading: 'Buscando voces…', noTts: 'La lectura en voz alta no está disponible en este navegador.', testing: 'Reproduciendo',
      proH: 'Voces profesionales', devH: 'Voces de este dispositivo', chipPro: 'Pro', saverT: 'Ahorrar mis datos', saverS: 'Usa la voz de tu teléfono en lugar de las voces profesionales, que descargan un pequeño archivo de audio.', quotaS: 'Voces profesionales hoy: {a} de {b}', proOff: 'Las voces profesionales no responden ahora: se usa la voz del teléfono.', proQuota: 'Has usado todas tus voces profesionales de hoy: la voz del teléfono sigue hasta mañana.', proLoad: 'Preparando la voz…',
      pA: '¡Excelente! Tu pronunciación es muy clara.', pB: 'Muy bien. Repite sobre todo: {w}.', pC: '¡Casi! Escucha otra vez y repite: {w}.', pD: 'Escucha la frase despacio y vuelve a intentarlo.',
      eDenied: 'El micrófono está bloqueado. Permítelo en los ajustes del navegador para este sitio y vuelve a intentarlo.', eNoSpeech: 'No he oído nada. Acércate al micrófono e inténtalo de nuevo.', eUnsupported: 'No se puede usar el micrófono aquí. Abre la aplicación en Chrome o Safari e inténtalo de nuevo.', eNoMic: 'No se ha encontrado ningún micrófono en este dispositivo.', eFailed: 'No se puede escuchar ahora. Inténtalo de nuevo en un momento.', micOn: 'Te escucho… habla ahora.', micWork: 'Analizando tu voz…' },
    it: { title: 'La mia voce', sub: 'Scegli la voce che ti guida nelle lezioni e nelle risposte. Le voci «Professionali» sono le più naturali.', auto: 'Automatica', autoS: 'La migliore voce di questo dispositivo', listen: 'Ascolta', stopB: 'Ferma', speed: 'Velocità di lettura', slow: 'Lento', fast: 'Veloce', qhd: 'Naturale', qstd: 'Standard', qbasic: 'Di base', fem: 'Donna', mal: 'Uomo', none: 'Nessuna voce per questa lingua su questo dispositivo.', helpT: 'Vuoi una voce ancora più naturale sul telefono?', helpS: 'Su Android: Impostazioni, Sistema, Lingue, Sintesi vocale, motore Google, poi «Installa dati vocali» (scegli una voce di rete). Su iPhone: Impostazioni, Accessibilità, Contenuto vocale, Voci.', done: 'Fatto', voiceN: 'Voce {n}', close: 'Chiudi', loading: 'Ricerca delle voci…', noTts: 'La lettura vocale non è disponibile in questo browser.', testing: 'In ascolto',
      proH: 'Voci professionali', devH: 'Voci di questo dispositivo', chipPro: 'Pro', saverT: 'Risparmia i miei dati', saverS: 'Usa la voce del telefono invece delle voci professionali, che scaricano un piccolo file audio.', quotaS: 'Voci professionali oggi: {a} su {b}', proOff: 'Le voci professionali non rispondono ora: si usa la voce del telefono.', proQuota: 'Hai usato tutte le voci professionali di oggi: fino a domani si usa la voce del telefono.', proLoad: 'Preparo la voce…',
      pA: 'Eccellente! La tua pronuncia è molto chiara.', pB: 'Molto bene. Ripeti soprattutto: {w}.', pC: 'Quasi! Ascolta ancora, poi ripeti: {w}.', pD: 'Ascolta la frase lentamente, poi riprova.',
      eDenied: 'Il microfono è bloccato. Consentilo nelle impostazioni del browser per questo sito, poi riprova.', eNoSpeech: 'Non ho sentito nulla. Avvicinati al microfono e riprova.', eUnsupported: 'Il microfono non può essere usato qui. Apri l’app in Chrome o Safari e riprova.', eNoMic: 'Nessun microfono trovato su questo dispositivo.', eFailed: 'Impossibile ascoltare ora. Riprova tra un attimo.', micOn: 'Ti ascolto… parla ora.', micWork: 'Analizzo la tua voce…' },
    pt: { title: 'A minha voz', sub: 'Escolhe a voz que te guia nas lições e nas respostas. As vozes «Profissionais» são as mais naturais.', auto: 'Automática', autoS: 'A melhor voz deste dispositivo', listen: 'Ouvir', stopB: 'Parar', speed: 'Velocidade de leitura', slow: 'Lento', fast: 'Rápido', qhd: 'Natural', qstd: 'Padrão', qbasic: 'Básica', fem: 'Mulher', mal: 'Homem', none: 'Não há voz para este idioma neste dispositivo.', helpT: 'Queres uma voz ainda mais natural no telemóvel?', helpS: 'No Android: Definições, Sistema, Idiomas, Síntese de voz, motor Google, depois «Instalar dados de voz» (escolhe uma voz de rede). No iPhone: Definições, Acessibilidade, Conteúdo falado, Vozes.', done: 'Concluído', voiceN: 'Voz {n}', close: 'Fechar', loading: 'A procurar vozes…', noTts: 'A leitura em voz alta não está disponível neste navegador.', testing: 'A reproduzir',
      proH: 'Vozes profissionais', devH: 'Vozes deste dispositivo', chipPro: 'Pro', saverT: 'Poupar os meus dados', saverS: 'Usa a voz do telemóvel em vez das vozes profissionais, que descarregam um pequeno ficheiro de áudio.', quotaS: 'Vozes profissionais hoje: {a} de {b}', proOff: 'As vozes profissionais não respondem agora: usa-se a voz do telemóvel.', proQuota: 'Usaste todas as vozes profissionais de hoje: a voz do telemóvel continua até amanhã.', proLoad: 'A preparar a voz…',
      pA: 'Excelente! A tua pronúncia é muito clara.', pB: 'Muito bem. Repete sobretudo: {w}.', pC: 'Quase! Ouve outra vez e repete: {w}.', pD: 'Ouve a frase devagar e tenta de novo.',
      eDenied: 'O microfone está bloqueado. Permite-o nas definições do navegador para este site e tenta de novo.', eNoSpeech: 'Não ouvi nada. Aproxima-te do microfone e tenta de novo.', eUnsupported: 'Não é possível usar o microfone aqui. Abre a aplicação no Chrome ou no Safari e tenta de novo.', eNoMic: 'Não foi encontrado nenhum microfone neste dispositivo.', eFailed: 'Não foi possível ouvir agora. Tenta de novo daqui a pouco.', micOn: 'Estou a ouvir… fala agora.', micWork: 'A analisar a tua voz…' },
    de: { title: 'Meine Stimme', sub: 'Wähle die Stimme, die dich durch Lektionen und Antworten führt. „Professionelle“ Stimmen klingen am natürlichsten.', auto: 'Automatisch', autoS: 'Die beste Stimme dieses Geräts', listen: 'Anhören', stopB: 'Stopp', speed: 'Lesetempo', slow: 'Langsam', fast: 'Schnell', qhd: 'Natürlich', qstd: 'Standard', qbasic: 'Einfach', fem: 'Frau', mal: 'Mann', none: 'Keine Stimme für diese Sprache auf diesem Gerät.', helpT: 'Eine noch natürlichere Stimme auf deinem Telefon?', helpS: 'Android: Einstellungen, System, Sprachen, Sprachausgabe, Google-Engine, dann „Sprachdaten installieren“ (Netzwerkstimme wählen). iPhone: Einstellungen, Bedienungshilfen, Gesprochene Inhalte, Stimmen.', done: 'Fertig', voiceN: 'Stimme {n}', close: 'Schließen', loading: 'Stimmen werden gesucht…', noTts: 'Das Vorlesen ist in diesem Browser nicht verfügbar.', testing: 'Wiedergabe',
      proH: 'Professionelle Stimmen', devH: 'Stimmen dieses Geräts', chipPro: 'Pro', saverT: 'Daten sparen', saverS: 'Nutzt die Stimme deines Telefons statt der professionellen Stimmen, die eine kleine Audiodatei laden.', quotaS: 'Professionelle Stimmen heute: {a} von {b}', proOff: 'Die professionellen Stimmen antworten gerade nicht: die Telefonstimme übernimmt.', proQuota: 'Du hast alle professionellen Stimmen für heute genutzt: bis morgen übernimmt die Telefonstimme.', proLoad: 'Stimme wird vorbereitet …',
      pA: 'Ausgezeichnet! Deine Aussprache ist sehr klar.', pB: 'Sehr gut. Übe vor allem: {w}.', pC: 'Fast! Hör noch einmal zu und übe: {w}.', pD: 'Hör dir den Satz langsam an und versuche es noch einmal.',
      eDenied: 'Das Mikrofon ist blockiert. Erlaube es in den Browsereinstellungen für diese Seite und versuche es erneut.', eNoSpeech: 'Ich habe nichts gehört. Geh näher an das Mikrofon und versuche es erneut.', eUnsupported: 'Das Mikrofon kann hier nicht verwendet werden. Öffne die App in Chrome oder Safari und versuche es erneut.', eNoMic: 'Auf diesem Gerät wurde kein Mikrofon gefunden.', eFailed: 'Zuhören ist gerade nicht möglich. Versuche es gleich noch einmal.', micOn: 'Ich höre zu … sprich jetzt.', micWork: 'Ich analysiere deine Stimme …' },
    sw: { title: 'Sauti yangu', sub: 'Chagua sauti inayokuongoza katika masomo na majibu. Sauti za « Kitaalamu » ndizo za asili zaidi.', auto: 'Otomatiki', autoS: 'Sauti bora ya kifaa hiki', listen: 'Sikiliza', stopB: 'Simamisha', speed: 'Kasi ya kusoma', slow: 'Polepole', fast: 'Haraka', qhd: 'Asili', qstd: 'Kawaida', qbasic: 'Ya msingi', fem: 'Mwanamke', mal: 'Mwanaume', none: 'Hakuna sauti ya lugha hii kwenye kifaa hiki.', helpT: 'Unataka sauti ya asili zaidi kwenye simu yako?', helpS: 'Kwenye Android: Mipangilio, Mfumo, Lugha, Matamshi ya maandishi, injini ya Google, kisha « Sakinisha data ya sauti ». Kwenye iPhone: Mipangilio, Ufikivu, Maudhui yanayosemwa, Sauti.', done: 'Imekwisha', voiceN: 'Sauti {n}', close: 'Funga', loading: 'Inatafuta sauti…', noTts: 'Usomaji kwa sauti haupatikani kwenye kivinjari hiki.', testing: 'Inacheza',
      proH: 'Sauti za kitaalamu', devH: 'Sauti za kifaa hiki', chipPro: 'Pro', saverT: 'Okoa data yangu', saverS: 'Hutumia sauti ya simu yako badala ya sauti za kitaalamu, ambazo hupakua faili ndogo ya sauti.', quotaS: 'Sauti za kitaalamu leo: {a} kati ya {b}', proOff: 'Sauti za kitaalamu hazijibu sasa: sauti ya simu inatumika.', proQuota: 'Umetumia sauti zote za kitaalamu za leo: sauti ya simu itatumika hadi kesho.', proLoad: 'Inaandaa sauti…',
      pA: 'Vizuri sana! Matamshi yako ni wazi kabisa.', pB: 'Vizuri. Rudia hasa: {w}.', pC: 'Karibu! Sikiliza tena, kisha rudia: {w}.', pD: 'Sikiliza sentensi polepole, kisha jaribu tena.',
      eDenied: 'Kipaza sauti kimezuiwa. Kiruhusu kwenye mipangilio ya kivinjari kwa tovuti hii, kisha jaribu tena.', eNoSpeech: 'Sijasikia chochote. Sogea karibu na kipaza sauti kisha jaribu tena.', eUnsupported: 'Kipaza sauti hakiwezi kutumika hapa. Fungua programu kwenye Chrome au Safari kisha jaribu tena.', eNoMic: 'Hakuna kipaza sauti kilichopatikana kwenye kifaa hiki.', eFailed: 'Haiwezekani kusikiliza sasa. Jaribu tena baada ya muda mfupi.', micOn: 'Nakusikiliza… ongea sasa.', micWork: 'Ninachambua sauti yako…' },
    ln: { title: 'Mongongo na ngai', sub: 'Pona mongongo oyo ekoyeisa yo na masolo mpe biyano. Mingongo « Ya mayele » eleki kitoko.', auto: 'Automatique', autoS: 'Mongongo malamu koleka ya appareil oyo', listen: 'Yoka', stopB: 'Telemisa', speed: 'Mbangu ya kotánga', slow: 'Malembe', fast: 'Noki', qhd: 'Ya solo', qstd: 'Ya pɛtɛɛ', qbasic: 'Ya liboso', fem: 'Mwasi', mal: 'Mobali', none: 'Mongongo ezali te mpo na monɔkɔ oyo na appareil oyo.', helpT: 'Mongongo ya solo koleka na telefone na yo?', helpS: 'Na Android : Paramètres, Système, Langues, Synthèse vocale, moteur Google, na sima « Installer les données vocales ». Na iPhone : Réglages, Accessibilité, Contenu énoncé, Voix.', done: 'Esili', voiceN: 'Mongongo {n}', close: 'Kanga', loading: 'Kolukaluka mingongo…', noTts: 'Kotánga na mingongo ezali te na navigateur oyo.', testing: 'Ezali kobeta',
      proH: 'Mingongo ya mayele', devH: 'Mingongo ya appareil oyo', chipPro: 'Pro', saverT: 'Kobomba data na ngai', saverS: 'Esalelaka mongongo ya telefone na yo na esika ya mingongo ya mayele, oyo ekitisaka fichier moke ya mongongo.', quotaS: 'Mingongo ya mayele lelo : {a} na {b}', proOff: 'Mingongo ya mayele ezali kopesa eyano te sikoyo : mongongo ya telefone ekozwa esika.', proQuota: 'Osaleli mingongo nyonso ya mayele ya lelo : mongongo ya telefone ekozwa esika tii lobi.', proLoad: 'Kobongisa mongongo…',
      pA: 'Malamu mingi ! Maloba na yo euti polele.', pB: 'Malamu. Zongela mingi : {w}.', pC: 'Pene ! Yoka lisusu, na sima zongela : {w}.', pD: 'Yoka nsango malembe, na sima meka lisusu.',
      eDenied: 'Micro ekangami. Pesa ndingisa na paramètres ya navigateur mpo na site oyo, na sima meka lisusu.', eNoSpeech: 'Nayoki eloko te. Pusana pene na micro mpe meka lisusu.', eUnsupported: 'Micro ekoki kosalelama awa te. Fungola application na Chrome to Safari, na sima meka lisusu.', eNoMic: 'Micro moko te ezwami na appareil oyo.', eFailed: 'Ekoki koyoka te sikoyo. Meka lisusu na mwa ntango.', micOn: 'Nazali koyoka yo… loba sikoyo.', micWork: 'Nazali kotala mongongo na yo…' }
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
  // Petit fichier audio muet : il « réveille » l'élément audio au premier geste de l'élève (obligatoire sur iPhone), ensuite les voix pro peuvent se suivre toutes seules.
  var SILENT = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';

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
  function mkErr(code, message) { var e = new Error(message || code); e.code = code; return e; }
  function fire(name, detail) { try { document.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) { /* ignore */ } }
  function toast(m, type) { try { if (typeof showToast === 'function') showToast(m, type || 'info'); } catch (e) { /* ignore */ } }

  /* ---------------------------- Réglages mémorisés ---------------------------- */
  var ST = (function () {
    var j = null;
    try { j = JSON.parse(lsGet(KEY) || '{}'); } catch (e) { j = null; }
    if (!j || typeof j !== 'object') j = {};
    if (!j.by || typeof j.by !== 'object') j.by = {};
    var r = Number(j.rate);
    j.rate = r >= 0.6 && r <= 1.4 ? r : 0.95;
    j.saver = j.saver === true;
    return j;
  })();
  function save() { lsSet(KEY, JSON.stringify(ST)); }
  function rate() { return ST.rate; }
  function setRate(r) { r = Math.round(Math.min(1.4, Math.max(0.6, Number(r) || 0.95)) * 100) / 100; ST.rate = r; save(); fire('cnvoice:change'); return r; }
  function saveData() { try { return !!(navigator.connection && navigator.connection.saveData); } catch (e) { return false; } }
  function setSaver(on) { ST.saver = !!on; save(); fire('cnvoice:change'); return ST.saver; }

  /* ---------------------------- Voix de l'appareil ---------------------------- */
  function ok() { try { return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); } catch (e) { return false; } }
  function all() { try { return window.speechSynthesis.getVoices() || []; } catch (e) { return []; } }
  function baseOf(tag) { return String(tag || '').toLowerCase().replace('_', '-').split('-')[0]; }
  function fullOf(tag) { return String(tag || '').toLowerCase().replace('_', '-'); }

  // Qualité : « hd » = voix naturelle / réseau, « std » = voix de l'appareil, « basic » = voix de synthèse ancienne.
  function tier(v) {
    var s = String(v.name || '') + ' ' + String(v.voiceURI || '');
    // « basic » = voix robotiques ou de fantaisie (celles d'Apple comme Zarvox, Bells, Whisper… chantent ou grésillent :
    // elles ne doivent JAMAIS être proposées pour lire une leçon tant qu'une vraie voix existe pour la langue).
    if (/espeak|compact|festival|flite|mbrola|robot|\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|kathy|organ|ralph|superstar|trinoids|whisper|wobble|zarvox)\b/i.test(s)) return 'basic';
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
    if (/network|online/i.test(String(v.name || '') + ' ' + String(v.voiceURI || ''))) s += 2;
    if (v.default) s += 1;
    return s;
  }
  // Une même voix peut être listée plusieurs fois (Android : « fr-fr-x-frd-local » et « fr-fr-x-frd-network » sont la MÊME voix, en version
  // locale ou réseau). La clé d'identité sert à n'en garder qu'une, la meilleure.
  function identity(v) {
    var m = /(?:^|[^a-z])([a-z]{2,3})[-_]([a-z]{2,4})[-_]x[-_]([a-z0-9]+)/i.exec(String(v.voiceURI || '') + ' ' + String(v.name || ''));
    if (m) return 'x|' + m[1].toLowerCase() + '-' + m[2].toLowerCase() + '|' + m[3].toLowerCase();
    var n = cleanName(v);
    if (n) return 'n|' + fullOf(v.lang) + '|' + norm(n);
    return 'u|' + (v.voiceURI || v.name || '') + '|' + fullOf(v.lang);
  }
  var MAX_DEVICE_VOICES = 6;
  function regionName(code) {
    try { if (window.Intl && Intl.DisplayNames) { var n = new Intl.DisplayNames([lang() === 'ln' ? 'fr' : lang()], { type: 'region' }).of(String(code).toUpperCase()); if (n && n !== String(code).toUpperCase()) return n; } } catch (e) { /* ignore */ }
    return String(code || '').toUpperCase();
  }
  // Voix classées (meilleure d'abord) pour la langue de `tag` : sans doublons, 6 au maximum, avec un nom lisible.
  function list(tag) {
    var b = baseOf(tag), best = {}, order = [];
    all().forEach(function (v) {
      if (baseOf(v.lang) !== b) return;
      var key = identity(v), id = v.voiceURI || (v.name + '|' + v.lang), sc = score(v, tag);
      var x = { v: v, id: id, tier: tier(v), score: sc, gender: genderOf(v.name), name: cleanName(v), key: key };
      if (!best[key]) { best[key] = x; order.push(key); }
      else if (sc > best[key].score) best[key] = x;
    });
    var out = order.map(function (k) { return best[k]; });
    out.sort(function (a, c) { return c.score - a.score || String(a.v.name).localeCompare(String(c.v.name)); });
    // S'il existe au moins une vraie voix pour cette langue, on n'affiche pas les voix robotiques.
    var real = out.filter(function (x) { return x.tier !== 'basic'; });
    if (real.length) out = real;
    out = out.slice(0, MAX_DEVICE_VOICES);
    var chosen = ST.by[b];
    if (chosen && !out.some(function (x) { return x.id === chosen; })) {
      // la voix choisie par l'élève reste toujours dans la liste, même si elle est classée plus bas
      order.forEach(function (k) { if (best[k].id === chosen) out[out.length - 1] = best[k]; });
    }
    var used = {}, regions = {};
    out.forEach(function (x) { regions[fullOf(x.v.lang)] = 1; });
    var multi = Object.keys(regions).length > 1;
    out.forEach(function (x, i) {
      var label = x.name || T('voiceN', { n: i + 1 });
      if (multi && fullOf(x.v.lang) !== fullOf(tag)) { var rg = String(x.v.lang || '').replace('_', '-').split('-')[1]; if (rg) label += ' (' + regionName(rg) + ')'; }
      if (used[label]) { used[label]++; label += ' ' + used[label]; } else used[label] = 1;
      x.label = label;
    });
    return out;
  }
  // Voix de l'appareil à utiliser : celle choisie par l'élève pour cette langue, sinon la meilleure.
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
    fire('cnvoice:change', { base: b });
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
  // `first` (facultatif) : taille du TOUT PREMIER groupe, plus petit pour que le son démarre plus vite avec les voix professionnelles.
  function chunks(text, max, first) {
    max = max || 190;
    var out = [], cur = '';
    function limit() { return out.length === 0 && first ? first : max; }
    String(text || '').replace(/([.!?…])\s+/g, '$1' + String.fromCharCode(1)).split(String.fromCharCode(1)).forEach(function (p) {
      p = p.trim(); if (!p) return;
      if (cur && (cur + ' ' + p).length > limit()) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p;
    });
    if (cur) out.push(cur);
    return out.reduce(function (acc, x) {
      var lim = acc.length === 0 && first ? first : max, soft = acc.length === 0 && !!first, tol = soft ? 25 : 60;
      while (x.length > lim + tol) {
        var k = -1;
        // premier groupe : on coupe de préférence à une virgule (pause naturelle), sinon à un espace
        if (soft) { var m = x.slice(0, lim + tol).search(/[,;:][^,;:]*$/); if (m >= 30) k = m + 1; }
        if (k < 0) { k = x.lastIndexOf(' ', lim); if (k < 40 && !soft) k = lim; else if (k < 15) k = lim; }
        acc.push(x.slice(0, k).trim()); x = x.slice(k).trim(); lim = max; soft = false; tol = 60;
      }
      if (x) acc.push(x);
      return acc;
    }, []);
  }

  /* ---------------------------- Serveur : voix professionnelles ---------------------------- */
  function authUser() { try { return (typeof auth !== 'undefined' && auth) ? auth.currentUser : null; } catch (e) { return null; } }
  function api(payload, timeoutMs) {
    var u = authUser();
    if (!u) return Promise.reject(mkErr('login'));
    return u.getIdToken().then(function (token) {
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = ctl ? setTimeout(function () { ctl.abort(); }, timeoutMs || 30000) : 0;
      return fetch('/api/payments-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ idToken: token, action: 'academy_voice' }, payload)), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json().catch(function () { return null; }); })
        .then(function (j) {
          clearTimeout(tm);
          if (!j || !j.success) { var m = (j && j.error) || ''; throw mkErr(/enregistrements aujourd|voix professionnelles aujourd/i.test(m) ? 'quota' : 'failed', m || 'failed'); }
          return j;
        }, function (e) { clearTimeout(tm); throw mkErr(e && e.name === 'AbortError' ? 'timeout' : 'network', e && e.message); });
    });
  }
  var PRO = { ready: null, at: 0, p: null, voices: [], langs: [], quota: null, rec: false, cool: 0, quotaOut: 0, said: {} };
  function dayStamp() { return new Date().toISOString().slice(0, 10); }
  function initPro(force) {
    if (!authUser()) return Promise.resolve(false);
    if (!force && PRO.p && Date.now() - PRO.at < (PRO.ready ? 600000 : 60000)) return PRO.p;
    PRO.at = Date.now();
    PRO.p = api({ op: 'config' }, 12000).then(function (j) {
      PRO.ready = !!j.ready; PRO.voices = Array.isArray(j.voices) ? j.voices : []; PRO.langs = Array.isArray(j.langs) ? j.langs : []; PRO.quota = j.quota || null; PRO.rec = !!(j.recording && j.recording.ready);
      fire('cnvoice:pro');
      return PRO.ready;
    }, function () { PRO.ready = false; fire('cnvoice:pro'); return false; });
    return PRO.p;
  }
  function whenPro(ms) { return Promise.race([initPro(), new Promise(function (r) { setTimeout(function () { r(false); }, ms); })]); }
  function proVoiceById(id) { if (!id) return null; for (var i = 0; i < PRO.voices.length; i++) if (PRO.voices[i].id === id) return PRO.voices[i]; return null; }
  function proLang(b) { return PRO.langs.indexOf(b) >= 0; }
  // La voix professionnelle peut-elle être tentée ? (réponse immédiate, sans réseau)
  function canTryPro(tag, hooks) {
    if (hooks && hooks.noPro) return false;
    if (typeof Audio !== 'function' || !authUser()) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    if (Date.now() < PRO.cool) return false;
    if (PRO.quotaOut === dayStamp()) return false;
    if (PRO.ready === false && Date.now() - PRO.at < 600000) return false;
    if (PRO.ready === true && (!PRO.voices.length || !proLang(baseOf(tag)))) return false;
    return true;
  }
  function defaultProVoice(tag) {
    var g = ST.by['_g'] || '';
    for (var i = 0; i < PRO.voices.length; i++) if (PRO.voices[i].id === 'g:Kore') return PRO.voices[i];
    for (var j = 0; j < PRO.voices.length; j++) if (!g || PRO.voices[j].g === g) return PRO.voices[j];
    return PRO.voices[0] || null;
  }
  // Quel moteur pour ce texte ? (après le chargement de la config)
  function planFor(tag, hooks) {
    var b = baseOf(tag);
    hooks = hooks || {};
    if (hooks.voice) return { engine: 'device', voice: hooks.voice };
    var forced = hooks.proVoice ? proVoiceById(hooks.proVoice) : null;
    if (forced && proLang(b)) return { engine: 'pro', id: forced.id };
    if (hooks.noPro || !canTryPro(tag, hooks) || PRO.ready !== true || !PRO.voices.length || !proLang(b)) return { engine: 'device' };
    var pref = ST.by[b], pro = pref ? proVoiceById(pref) : null;
    if (pref && !pro) return { engine: 'device' };   // l'élève a choisi une voix de l'appareil
    if (pro) return { engine: 'pro', id: pro.id };
    if ((ST.saver || saveData()) && list(tag).length) return { engine: 'device' };
    var d = defaultProVoice(tag);
    return d ? { engine: 'pro', id: d.id } : { engine: 'device' };
  }

  /* ----- mémoire de l'appareil (Cache API) ----- */
  function cacheUrl(k) { return (typeof location !== 'undefined' && location.origin ? location.origin : 'https://cache.local') + '/__cn_tts__/' + encodeURIComponent(k); }
  function cacheGet(k) {
    try {
      if (!window.caches) return Promise.resolve(null);
      return caches.open(TTS_CACHE).then(function (c) { return c.match(cacheUrl(k)); }).then(function (r) { return r ? r.blob() : null; }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function cachePut(k, blob) {
    try {
      if (!window.caches) return;
      caches.open(TTS_CACHE).then(function (c) {
        return c.put(cacheUrl(k), new Response(blob, { headers: { 'Content-Type': blob.type || 'audio/wav' } })).then(function () { return c.keys(); }).then(function (ks) {
          // on garde les 160 phrases les plus récentes (≈ 30 Mo au maximum)
          for (var i = 0; i < ks.length - 160; i++) c.delete(ks[i]);
        });
      }).catch(function () { /* mémoire pleine ou interdite : sans conséquence */ });
    } catch (e) { /* ignore */ }
  }
  function b64Blob(b64, mime) {
    var bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
    for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type: mime || 'audio/wav' });
  }
  // File d'attente : 2 demandes au serveur en même temps au maximum, jamais deux fois la même.
  var INFLIGHT = {}, QUEUE = [], RUNNING = 0;
  function pump() {
    while (RUNNING < 2 && QUEUE.length) {
      (function (job) {
        RUNNING++;
        job.run().then(job.ok, job.ko).then(function () { RUNNING--; pump(); }, function () { RUNNING--; pump(); });
      })(QUEUE.shift());
    }
  }
  function schedule(run) { return new Promise(function (ok2, ko) { QUEUE.push({ run: run, ok: ok2, ko: ko }); pump(); }); }
  // Une phrase en audio : mémoire de l'appareil, sinon serveur. Renvoie une promesse de Blob.
  function fetchPro(text, tag, voiceId, slow, cacheOnServer) {
    var k = ['v1', voiceId, fullOf(tag), slow ? 's' : 'n', text].join('|');
    if (INFLIGHT[k]) return INFLIGHT[k];
    var p = cacheGet(k).then(function (hit) {
      if (hit) return hit;
      return schedule(function () {
        return api({ op: 'tts', text: text, lang: tag, voice: voiceId, slow: !!slow, cache: !!cacheOnServer }, 30000);
      }).then(function (j) {
        var blob = b64Blob(j.audio, j.mime);
        if (!j.cached && PRO.quota && PRO.quota.tts && !PRO.quota.tts.unlimited) PRO.quota.tts.used++;
        cachePut(k, blob);
        return blob;
      });
    });
    INFLIGHT[k] = p;
    function clear() { delete INFLIGHT[k]; }
    p.then(clear, clear);
    return p;
  }

  /* ----- élément audio unique ----- */
  var AUD = null;
  function audioEl() {
    if (!AUD) {
      AUD = new Audio(); AUD.preload = 'auto';
      try { AUD.setAttribute('playsinline', ''); AUD.preservesPitch = true; AUD.webkitPreservesPitch = true; } catch (e) { /* ignore */ }
    }
    return AUD;
  }
  // À appeler dans le geste de l'élève (clic) : réveille l'élément audio pour la suite.
  function unlock() {
    try {
      var a = audioEl();
      if (a.__cnUnlocked) return;
      a.__cnUnlocked = true; a.src = SILENT;
      var p = a.play(); if (p && p.catch) p.catch(function () { a.__cnUnlocked = false; });
    } catch (e) { /* ignore */ }
  }
  function haltAudio() {
    try { if (AUD) { AUD.onended = null; AUD.onerror = null; AUD.pause(); if (AUD.src && AUD.src.indexOf('blob:') === 0) { try { URL.revokeObjectURL(AUD.src); } catch (e) { /* ignore */ } } AUD.removeAttribute('src'); AUD.load(); } } catch (e) { /* ignore */ }
  }

  /* ---------------------------- Lecture ---------------------------- */
  var TOK = 0;
  function claim(src) { fire('cnvoice:claim', { src: src || 'voice' }); }
  document.addEventListener('cnvoice:claim', function (e) { if (!e.detail || e.detail.src !== 'voice') TOK++; });
  function utter(text, tag, o) {
    var u = new SpeechSynthesisUtterance(speakable(text, tag));
    var v = o && o.voice ? o.voice : pick(tag).voice;
    if (v) { u.voice = v; u.lang = v.lang || tag || 'fr-FR'; } else u.lang = tag || UI_TAGS[lang()] || 'fr-FR';
    u.rate = o && o.rate ? o.rate : ST.rate;
    u.pitch = 1;
    return u;
  }
  function stop() {
    TOK++;
    try { if (ok()) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    haltAudio();
  }
  function deviceSpeak(parts, tag, hooks, token, fin, onStart) {
    var i = 0, vo = hooks.voice ? { voice: hooks.voice, rate: hooks.rate } : { rate: hooks.rate };
    if (!ok()) { fin(true); return; }
    onStart();
    (function next() {
      if (token !== TOK) { fin(); return; }
      if (i >= parts.length) { fin(); return; }
      var u = utter(parts[i++], tag, vo);
      u.onend = next;
      u.onerror = function () { fin(true); };
      try { window.speechSynthesis.speak(u); } catch (e) { fin(true); }
    })();
  }
  function proFailed(err) {
    var code = err && err.code;
    if (code === 'quota') { PRO.quotaOut = dayStamp(); if (!PRO.said.q) { PRO.said.q = 1; toast(T('proQuota'), 'info'); } }
    else if (code !== 'login') { PRO.cool = Date.now() + 90000; if (!PRO.said.o) { PRO.said.o = 1; toast(T('proOff'), 'info'); } }
  }
  function proSpeak(parts, plan, tag, hooks, token, fin, onStart) {
    var a = audioEl(), idx = 0, jobs = [], r = hooks.rate || ST.rate;
    var slow = hooks.slow === true || r < 0.85, play = slow ? 1 : Math.min(1.4, Math.max(0.7, r));
    function job(i) { if (i >= parts.length) return null; if (!jobs[i]) { jobs[i] = fetchPro(parts[i], tag, plan.id, slow, hooks.cache === true); jobs[i].catch(function () { /* traité à la lecture */ }); } return jobs[i]; }
    job(0); job(1);
    function fallback(err) {
      if (token !== TOK) return;
      proFailed(err);
      haltAudio();
      var rest = parts.slice(Math.max(0, idx - 1));
      var again = Object.assign({}, hooks, { noPro: true, voice: hooks.voice });
      deviceSpeak(rest, tag, again, token, fin, onStart);
    }
    function next() {
      if (token !== TOK) { fin(); return; }
      if (idx >= parts.length) { fin(); return; }
      var i = idx++;
      job(i + 2);
      job(i).then(function (blob) {
        if (token !== TOK) { fin(); return; }
        var url = URL.createObjectURL(blob);
        a.onended = function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } next(); };
        a.onerror = function () { fallback(mkErr('failed')); };
        a.src = url; a.defaultPlaybackRate = play; a.playbackRate = play;
        var p = a.play();
        if (p && p.then) p.then(function () { if (token === TOK) onStart(); }, function (e) { if (e && e.name === 'AbortError') return; fallback(mkErr('blocked')); });
        else onStart();
      }, function (err) { fallback(err); });
    }
    next();
  }
  // Lit un texte de bout en bout (phrase par phrase). hooks : { onwait, onstart, onend(err), rate, slow, cache, voice, proVoice, noPro, src }. Renvoie { stop }.
  function speak(text, tag, hooks) {
    hooks = hooks || {};
    claim(hooks.src || 'voice'); stop();
    var token = ++TOK, ended = false, started = false;
    function fin(err) { if (ended) return; ended = true; if (hooks.onend) hooks.onend(!!err); }
    function onStart() { if (!started) { started = true; if (hooks.onstart) hooks.onstart(); } }
    var handle = { stop: function () { if (token === TOK) stop(); fin(); } };
    var clean = speakable(text, tag);
    var tryPro = canTryPro(tag, hooks);
    if (!tryPro && !ok()) { fin(true); return handle; }
    if (!clean) { fin(); return handle; }
    function plan(engine) { if (hooks.onplan) { try { hooks.onplan(engine); } catch (e) { /* ignore */ } } }
    if (!tryPro) { plan('device'); deviceSpeak(chunks(clean), tag, hooks, token, fin, onStart); return handle; }
    unlock();
    if (hooks.onwait) { try { hooks.onwait(); } catch (e) { /* ignore */ } }
    (PRO.ready === true ? Promise.resolve(true) : whenPro(2200)).then(function () {
      if (token !== TOK) { fin(); return; }
      var pl = planFor(tag, hooks);
      plan(pl.engine);
      if (pl.engine === 'pro') proSpeak(chunks(clean, 210, 110), pl, tag, hooks, token, fin, onStart);
      else deviceSpeak(chunks(clean), tag, hooks, token, fin, onStart);
    });
    return handle;
  }
  // Prépare à l'avance (dans la mémoire de l'appareil) le début d'un texte qui va être lu : le lecteur guidé enchaîne alors sans attente.
  function warm(text, tag, hooks) {
    hooks = hooks || {};
    try {
      if (!canTryPro(tag, hooks) || PRO.ready !== true) return;
      var plan = planFor(tag, hooks); if (plan.engine !== 'pro') return;
      var r = hooks.rate || ST.rate, slow = hooks.slow === true || r < 0.85, parts = chunks(speakable(text, tag), 210, 110);
      for (var i = 0; i < Math.min(2, parts.length); i++) fetchPro(parts[i], tag, plan.id, slow, hooks.cache === true).catch(function () { /* sans conséquence */ });
    } catch (e) { /* ignore */ }
  }
  function can() { return ok() || (typeof Audio === 'function' && !!authUser()); }

  /* ---------------------------- Micro : reconnaissance + note de prononciation ---------------------------- */
  function tokens(s) {
    return norm(s).replace(/['’`]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  }
  function lev(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    if (!m) return n; if (!n) return m;
    for (i = 0; i <= m; i++) d[i] = [i];
    for (j = 1; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
    return d[m][n];
  }
  // Deux mots « se ressemblent assez » : identiques, ou presque pour les mots longs (la reconnaissance se trompe d'une lettre).
  function sameWord(a, b) {
    if (a === b) return 1;
    var L = Math.max(a.length, b.length), dist = lev(a, b);
    if (L >= 4 && dist <= 1) return 0.85;
    if (L >= 8 && dist <= 2) return 0.7;
    return 0;
  }
  // Compare la phrase attendue et ce qui a été entendu : note de 0 à 100 et liste des mots justes / à reprendre.
  function compare(expected, heard) {
    var shown = String(expected || '').split(/\s+/).map(function (w) { return w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); }).filter(Boolean);
    var E = shown.map(function (w) { return tokens(w).join(''); });
    var H = tokens(heard);
    if (!E.length) return { score: 0, words: [], heard: String(heard || '') };
    var n = E.length, m = H.length, i, j, d = [], pick2 = [];
    for (i = 0; i <= n; i++) { d[i] = []; pick2[i] = []; for (j = 0; j <= m; j++) { d[i][j] = 0; pick2[i][j] = 0; } }
    for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
      var w = E[i - 1] ? sameWord(E[i - 1], H[j - 1]) : 0, best = Math.max(d[i - 1][j], d[i][j - 1]), via = d[i - 1][j - 1] + w;
      if (w > 0 && via >= best) { d[i][j] = via; pick2[i][j] = 1; } else d[i][j] = best;
    }
    var ok2 = []; for (i = 0; i < n; i++) ok2[i] = false;
    i = n; j = m;
    while (i > 0 && j > 0) {
      if (pick2[i][j]) { ok2[i - 1] = true; i--; j--; }
      else if (d[i - 1][j] >= d[i][j - 1]) i--; else j--;
    }
    var extra = Math.max(0, m - n), sc = Math.round(100 * d[n][m] / n) - Math.min(20, extra * 4);
    sc = Math.max(0, Math.min(100, sc));
    return { score: sc, words: shown.map(function (w, k) { return { w: w, ok: ok2[k] }; }), heard: String(heard || '') };
  }
  // Meilleure des variantes proposées par la reconnaissance vocale.
  function bestOf(expected, alts) {
    var best = null;
    (alts || []).forEach(function (t) { var c = compare(expected, t); c.text = t; if (!best || c.score > best.score) best = c; });
    return best || { score: 0, words: [], heard: '', text: '' };
  }
  function tip(res) {
    if (!res) return '';
    if (res.tip) return res.tip;
    var bad = (res.words || []).filter(function (w) { return !w.ok; }).slice(0, 3).map(function (w) { return w.w; }).join(', ');
    var s = res.score || 0;
    return s >= 90 ? T('pA') : s >= 70 ? T('pB', { w: bad || '…' }) : s >= 40 ? T('pC', { w: bad || '…' }) : T('pD');
  }
  function SR() { try { return window.SpeechRecognition || window.webkitSpeechRecognition || null; } catch (e) { return null; } }
  function canRecord() { try { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (window.AudioContext || window.webkitAudioContext)); } catch (e) { return false; } }
  function micOk() { return !!SR() || canRecord(); }

  // WAV 16 kHz mono 16 bits (base64) à partir des échantillons du micro.
  function toWavB64(parts, inRate, maxSeconds) {
    var total = 0, i; parts.forEach(function (p) { total += p.length; });
    var all2 = new Float32Array(total), off = 0; parts.forEach(function (p) { all2.set(p, off); off += p.length; });
    var ratio = inRate / 16000, n = Math.floor(all2.length / ratio);
    n = Math.min(n, Math.floor(16000 * (maxSeconds || 12)));
    var pcm = new Int16Array(n);
    for (i = 0; i < n; i++) {
      var s0 = Math.floor(i * ratio), s1 = Math.max(s0 + 1, Math.floor((i + 1) * ratio)), sum = 0, c = 0;
      for (var k = s0; k < s1 && k < all2.length; k++) { sum += all2[k]; c++; }
      var v = c ? sum / c : 0; v = Math.max(-1, Math.min(1, v));
      pcm[i] = v < 0 ? v * 0x8000 : v * 0x7FFF;
    }
    var buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
    function str(o, s) { for (var q = 0; q < s.length; q++) dv.setUint8(o + q, s.charCodeAt(q)); }
    str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, 16000, true); dv.setUint32(28, 32000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 2, true);
    for (i = 0; i < n; i++) dv.setInt16(44 + i * 2, pcm[i], true);
    var u8 = new Uint8Array(buf), bin = '';
    for (i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  var LISTEN = null;
  // Écoute l'élève. opts : { lang, expected (phrase à répéter), onState(s), onInterim(t), onDone(res), onError(err) }.
  // s = 'asking' | 'listening' | 'analyzing'. res = { text, score?, words?, tip?, engine }. err = { code, message } (denied, nospeech, unsupported, nomic, quota, failed).
  function listen(opts) {
    opts = opts || {};
    if (LISTEN) LISTEN.cancel();
    stop(); claim('mic');
    var tag = opts.lang || UI_TAGS[lang()] || 'fr-FR', expected = String(opts.expected || '').trim(), finished = false, cleanups = [];
    function state(s) { if (opts.onState) { try { opts.onState(s); } catch (e) { /* ignore */ } } }
    function end() { finished = true; cleanups.forEach(function (f) { try { f(); } catch (e) { /* ignore */ } }); cleanups = []; if (LISTEN === me) LISTEN = null; }
    function fail(code, message) {
      if (finished) return; end();
      var err = { code: code, message: message && code === 'failed' ? message : T(code === 'denied' ? 'eDenied' : code === 'nospeech' ? 'eNoSpeech' : code === 'unsupported' ? 'eUnsupported' : code === 'nomic' ? 'eNoMic' : code === 'quota' ? 'eFailed' : 'eFailed') };
      if (code === 'quota' && message) err.message = message;
      if (opts.onError) { try { opts.onError(err); } catch (e) { /* ignore */ } }
    }
    function done(res) {
      if (finished) return; end();
      if (opts.onDone) { try { opts.onDone(res); } catch (e) { /* ignore */ } }
    }
    var me = { stop: function () { }, cancel: function () { if (!finished) end(); } };
    LISTEN = me;

    /* ----- 1) reconnaissance du navigateur ----- */
    function viaBrowser() {
      var Ctor = SR(), r, alts = [], interim = '', got = false, lastErr = '', tries = 0, userStop = false, guard = 0;
      try { r = new Ctor(); } catch (e) { viaRecorder(); return; }
      r.lang = tag; r.interimResults = true; r.maxAlternatives = 4; r.continuous = false;
      r.onstart = function () { state('listening'); };
      r.onresult = function (ev) {
        got = true;
        var res = ev.results[ev.results.length - 1], list2 = [];
        for (var k = 0; k < res.length; k++) list2.push(res[k].transcript);
        interim = list2[0] || interim;
        if (opts.onInterim) { try { opts.onInterim(interim); } catch (e) { /* ignore */ } }
        if (res.isFinal) alts = list2;
      };
      r.onerror = function (ev) { lastErr = (ev && ev.error) || 'error'; };
      r.onend = function () {
        clearTimeout(guard);
        if (finished) return;
        var texts = alts.length ? alts : (interim ? [interim] : []);
        if (texts.length) {
          var out = { engine: 'browser', text: texts[0], alternatives: texts };
          if (expected) { var b = bestOf(expected, texts); out.text = b.text; out.score = b.score; out.words = b.words; out.tip = ''; out.tip = tip(out); }
          done(out); return;
        }
        if (lastErr === 'not-allowed' || lastErr === 'service-not-allowed' || lastErr === 'network' || lastErr === 'language-not-supported' || lastErr === 'bad-grammar') { viaRecorder(lastErr); return; }
        if (lastErr === 'audio-capture') { fail('nomic'); return; }
        if (!got && !userStop && tries < 1 && lastErr !== 'aborted') { tries++; lastErr = ''; try { r.start(); guard = setTimeout(function () { try { r.stop(); } catch (e) { /* ignore */ } }, 9000); return; } catch (e) { /* on tombe sur l'échec */ } }
        fail('nospeech');
      };
      me.stop = function () { userStop = true; try { r.stop(); } catch (e) { /* ignore */ } };
      me.cancel = function () { if (finished) return; end(); try { r.abort(); } catch (e) { /* ignore */ } };
      cleanups.push(function () { clearTimeout(guard); });
      state('asking');
      try { r.start(); guard = setTimeout(function () { try { r.stop(); } catch (e) { /* ignore */ } }, 9000); }
      catch (e) { viaRecorder(); }
    }

    /* ----- 2) enregistrement + serveur (quand la reconnaissance du navigateur n'existe pas ou échoue) ----- */
    function viaRecorder(why) {
      if (finished) return;
      if (!canRecord()) { fail(why === 'not-allowed' || why === 'service-not-allowed' ? 'denied' : 'unsupported'); return; }
      if (!authUser()) { fail('failed', T('eFailed')); return; }
      state('asking');
      var Ctx = window.AudioContext || window.webkitAudioContext, ac = null, stream = null, proc = null, srcNode = null, parts = [], t0 = 0, heard = false, lastVoice = 0, floor = 0, floorN = 0, over = false;
      try { ac = new Ctx(); if (ac.resume) ac.resume(); } catch (e) { fail('unsupported'); return; }
      function release() {
        try { if (proc) { proc.onaudioprocess = null; proc.disconnect(); } } catch (e) { /* ignore */ }
        try { if (srcNode) srcNode.disconnect(); } catch (e) { /* ignore */ }
        try { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* ignore */ }
        try { if (ac && ac.close) ac.close(); } catch (e) { /* ignore */ }
      }
      cleanups.push(release);
      function finishRec() {
        if (over || finished) return; over = true;
        var rate2 = ac ? ac.sampleRate : 44100;
        release();
        if (!heard || !parts.length) { fail('nospeech'); return; }
        state('analyzing');
        var b64;
        try { b64 = toWavB64(parts, rate2, 12); } catch (e) { fail('failed', T('eFailed')); return; }
        parts = [];
        initPro().then(function (ready) {
          if (!PRO.rec) { fail('unsupported'); return; }
          return api(expected ? { op: 'pron', audio: b64, expected: expected, lang: tag, ui: lang() } : { op: 'stt', audio: b64, lang: tag }, 30000).then(function (j) {
            if (finished) return;
            if (expected) {
              if (!j.heard && !(j.words && j.words.length)) { fail('nospeech'); return; }
              done({ engine: 'server', text: j.heard || '', score: j.score, words: j.words || [], tip: j.tip || tip(j) });
            } else {
              if (!j.text) { fail('nospeech'); return; }
              done({ engine: 'server', text: j.text });
            }
          });
        }).catch(function (e) { fail(e && e.code === 'quota' ? 'quota' : 'failed', e && e.message && e.code !== 'network' && e.code !== 'timeout' ? e.message : T('eFailed')); });
      }
      me.stop = function () { finishRec(); };
      me.cancel = function () { if (finished) return; over = true; end(); };
      navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (s) {
        if (finished || over) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* ignore */ } return; }
        stream = s; t0 = Date.now(); lastVoice = t0;
        srcNode = ac.createMediaStreamSource(s);
        proc = ac.createScriptProcessor(4096, 1, 1);
        var mute = ac.createGain(); mute.gain.value = 0;
        proc.onaudioprocess = function (ev) {
          if (over) return;
          var d = ev.inputBuffer.getChannelData(0), copy = new Float32Array(d.length), sum = 0, i;
          for (i = 0; i < d.length; i++) { copy[i] = d[i]; sum += d[i] * d[i]; }
          parts.push(copy);
          var rms = Math.sqrt(sum / d.length), now = Date.now();
          if (now - t0 < 350) { floor += rms; floorN++; return; }
          var thr = Math.max(0.018, (floorN ? floor / floorN : 0) * 2.8);
          if (rms > thr) { heard = true; lastVoice = now; }
          if (heard && now - lastVoice > 1300) finishRec();
          else if (!heard && now - t0 > 7000) finishRec();
          else if (now - t0 > 12000) finishRec();
        };
        srcNode.connect(proc); proc.connect(mute); mute.connect(ac.destination);
        state('listening');
      }, function (e) {
        var n = e && e.name;
        fail(n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError' ? 'nomic' : n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError' ? 'denied' : 'failed', T('eFailed'));
      });
    }

    if (SR() && !opts.forceRecorder) viaBrowser(); else viaRecorder();
    return { stop: function () { me.stop(); }, cancel: function () { me.cancel(); } };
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

  function rowHtml(id, label, sub, on) {
    return '<div class="cnvo-row' + (on ? ' on' : '') + '">' +
      '<button type="button" class="cnvo-pick" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-id="' + esc(id) + '"><span class="cnvo-dot">' + ICON_DOT + '</span><span class="cnvo-tx"><b>' + esc(label) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>' +
      '<button type="button" class="cnvo-play" data-play="' + esc(id) + '" aria-label="' + esc(T('listen') + ' : ' + label) + '">' + ICON_PLAY + '</button></div>';
  }
  function traitOf(v) { var t = v && v.trait; return t ? (lang() === 'fr' ? t.fr : (t.en || t.fr)) : ''; }
  function groupHtml(tag) {
    var b = baseOf(tag), L = list(tag), cur = chosenId(tag), curPro = proVoiceById(cur), curDev = !curPro && cur && L.some(function (x) { return x.id === cur; });
    var pros = PRO.ready === true && proLang(b) ? PRO.voices : [];
    var h = '<section class="cnvo-grp" data-tag="' + esc(tag) + '"><h4 class="cnvo-gh">' + esc(langName(b)) + '</h4>';
    if (!L.length && !pros.length) return h + '<p class="cnvo-none">' + esc(all().length || PRO.ready === false ? T('none') : T('loading')) + '</p></section>';
    h += '<div class="cnvo-list" role="radiogroup" aria-label="' + esc(langName(b)) + '">';
    h += rowHtml('', T('auto'), esc(pros.length && !ST.saver ? T('proH') : T('autoS')), !curPro && !curDev);
    if (pros.length) {
      h += '<p class="cnvo-sh">' + esc(T('proH')) + '</p>';
      pros.forEach(function (v) {
        var chips = '<span class="cnvo-chip pro">' + esc(T('chipPro')) + '</span>' + (v.g ? '<span class="cnvo-chip">' + esc(T(v.g === 'f' ? 'fem' : 'mal')) + '</span>' : '') + (traitOf(v) ? '<span>' + esc(traitOf(v)) + '</span>' : '');
        h += rowHtml(v.id, v.name, chips, !!curPro && curPro.id === v.id);
      });
    }
    if (L.length) {
      h += '<p class="cnvo-sh">' + esc(T('devH')) + '</p>';
      L.forEach(function (x) {
        var chips = '<span class="cnvo-chip ' + x.tier + '">' + esc(T('q' + x.tier)) + '</span>' + (x.gender ? '<span class="cnvo-chip">' + esc(T(x.gender === 'f' ? 'fem' : 'mal')) + '</span>' : '');
        h += rowHtml(x.id, x.label, chips, !!curDev && x.id === cur);
      });
    }
    return h + '</div></section>';
  }
  function open(opts) {
    opts = opts || {};
    if (!can()) { toast(T('noTts'), 'info'); return null; }
    if (OPEN) OPEN.close();
    var tags = [], seen = {};
    (opts.tags && opts.tags.length ? opts.tags : [UI_TAGS[lang()]]).forEach(function (t) { var b = baseOf(t); if (t && !seen[b]) { seen[b] = 1; tags.push(t); } });
    var prevFocus = document.activeElement;
    var ov = document.createElement('div');
    ov.className = 'cnh-root cnh-ov cnvo-ov';
    ov.innerHTML = '<div class="cnh-sheet cnvo" role="dialog" aria-modal="true" aria-labelledby="cnvo-t"><div class="cnh-sheet-h"><b class="cnh-h cnh-h3" id="cnvo-t">' + esc(T('title')) + '</b><button type="button" class="cnh-btn ghost sm" data-cnvo="close" aria-label="' + esc(T('close')) + '">' + ICON_X + '</button></div>' +
      '<div class="cnh-sheet-b"><p class="cnh-sub cnvo-sub">' + esc(T('sub')) + '</p><div class="cnvo-groups"></div>' +
      '<div class="cnvo-speed"><label for="cnvo-rate"><b>' + esc(T('speed')) + '</b><output id="cnvo-rv"></output></label><div class="cnvo-rng"><span>' + esc(T('slow')) + '</span><input type="range" id="cnvo-rate" min="0.6" max="1.4" step="0.05"><span>' + esc(T('fast')) + '</span></div></div>' +
      '<div class="cnvo-pro" id="cnvo-pro" hidden><label class="cnvo-saver"><input type="checkbox" id="cnvo-saver"><span><b>' + esc(T('saverT')) + '</b><small>' + esc(T('saverS')) + '</small></span></label><p class="cnvo-quota" id="cnvo-quota"></p></div>' +
      '<div class="cnh-notice cnvo-help"><span><b>' + esc(T('helpT')) + '</b><br>' + esc(T('helpS')) + '</span></div></div>' +
      '<div class="cnh-sheet-f"><button type="button" class="cnh-btn primary block" data-cnvo="close">' + esc(T('done')) + '</button></div></div>';
    document.body.appendChild(ov);
    var groups = ov.querySelector('.cnvo-groups'), rng = ov.querySelector('#cnvo-rate'), rv = ov.querySelector('#cnvo-rv'), proBox = ov.querySelector('#cnvo-pro'), saver = ov.querySelector('#cnvo-saver'), quota = ov.querySelector('#cnvo-quota'), playing = null, timer = 0, tries = 0;

    function paintRate() { rv.textContent = String(ST.rate.toFixed(2)).replace('.', lang() === 'en' ? '.' : ',') + '×'; }
    function paintPro() {
      var on = PRO.ready === true && PRO.voices.length > 0;
      proBox.hidden = !on;
      if (!on) return;
      saver.checked = ST.saver;
      var q = PRO.quota && PRO.quota.tts;
      quota.textContent = q && !q.unlimited && q.max ? T('quotaS', { a: Math.min(q.used, q.max), b: q.max }) : '';
    }
    function render() { groups.innerHTML = tags.map(groupHtml).join(''); paintPro(); }
    function markPlaying() {
      [].forEach.call(ov.querySelectorAll('.cnvo-play'), function (b) {
        var on = playing && b.getAttribute('data-play') === playing.id && b.closest('.cnvo-grp').getAttribute('data-tag') === playing.tag;
        b.classList.toggle('on', !!on); b.innerHTML = on ? ICON_STOP : ICON_PLAY;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function stopPlay() { playing = null; stop(); markPlaying(); }
    function preview(tag, id) {
      if (playing && playing.id === id && playing.tag === tag) { stopPlay(); return; }
      var pro = proVoiceById(id), v = null;
      if (!pro) { var L = list(tag); for (var i = 0; i < L.length; i++) if (L[i].id === id) v = L[i].v; }
      stopPlay();
      playing = { id: id, tag: tag }; markPlaying();
      var h = { cache: true, onend: function () { if (playing && playing.id === id && playing.tag === tag) { playing = null; markPlaying(); } } };
      if (pro) h.proVoice = pro.id; else if (v) { h.voice = v; h.noPro = true; } else if (id === '') { /* automatique */ }
      speak(SAMPLE[baseOf(tag)] || SAMPLE.en, tag, h);
    }
    function close() {
      stopPlay(); clearTimeout(timer);
      document.removeEventListener('keydown', onKey); document.removeEventListener('cnvoice:claim', onClaim); document.removeEventListener('cnvoice:pro', onPro);
      if (window.speechSynthesis && window.speechSynthesis.removeEventListener) { try { window.speechSynthesis.removeEventListener('voiceschanged', onVoices); } catch (e) { /* ignore */ } }
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      OPEN = null;
      try { if (prevFocus && prevFocus.focus) prevFocus.focus(); } catch (e) { /* ignore */ }
      if (opts.onClose) { try { opts.onClose(); } catch (e) { /* ignore */ } }
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    function onClaim(e) { if (e.detail && e.detail.src !== 'voice' && playing) { playing = null; markPlaying(); } }
    function onVoices() { render(); markPlaying(); }
    function onPro() { render(); markPlaying(); }
    document.addEventListener('keydown', onKey); document.addEventListener('cnvoice:claim', onClaim); document.addEventListener('cnvoice:pro', onPro);
    try { window.speechSynthesis.addEventListener('voiceschanged', onVoices); } catch (e) { /* ignore */ }
    // Android charge ses voix un peu après l'ouverture : on réessaie quelques secondes.
    (function poll() { if (!OPEN || all().length || tries++ > 8) return; timer = setTimeout(function () { try { window.speechSynthesis.getVoices(); } catch (e) { /* ignore */ } render(); poll(); }, 450); })();
    initPro();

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
    saver.addEventListener('change', function () { setSaver(saver.checked); render(); if (opts.onChange) { try { opts.onChange(); } catch (x) { /* ignore */ } } });
    rng.value = String(ST.rate); paintRate();
    rng.addEventListener('input', function () { setRate(rng.value); paintRate(); });
    rng.addEventListener('change', function () { if (opts.onChange) { try { opts.onChange(); } catch (x) { /* ignore */ } } var t = tags[0]; if (t) { stopPlay(); preview(t, chosenId(t)); } });
    render();
    OPEN = { close: close };
    try { ov.querySelector('[data-cnvo="close"]').focus(); } catch (e) { /* ignore */ }
    return OPEN;
  }

  if (ok()) { try { window.speechSynthesis.getVoices(); } catch (e) { /* ignore */ } }
  // La configuration des voix professionnelles se charge en tâche de fond dès que l'élève est connecté : le premier « Écouter » est alors immédiat.
  try { setTimeout(function () { if (authUser()) initPro(); }, 1200); } catch (e) { /* ignore */ }

  window.CNVoice = {
    T: T, ok: ok, can: can, pick: pick, list: list, choose: choose, rate: rate, setRate: setRate, speakable: speakable, chunks: chunks, utter: utter,
    speak: speak, stop: stop, claim: claim, open: open, baseOf: baseOf, tier: tier, genderOf: genderOf, cleanName: cleanName, UI_TAGS: UI_TAGS,
    warm: warm, listen: listen, micOk: micOk, compare: compare, bestOf: bestOf, tip: tip, initPro: initPro, setSaver: setSaver, proInfo: function () { return { ready: PRO.ready === true, voices: PRO.voices.slice(), langs: PRO.langs.slice(), saver: ST.saver, quota: PRO.quota, rec: PRO.rec }; }
  };
})();
