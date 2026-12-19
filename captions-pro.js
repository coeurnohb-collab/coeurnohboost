/* Coeurnoh Universe — Légendes pour publications (fichier chargé à la demande par le générateur de hashtags).
   Écrit des textes prêts à coller sous une photo ou une vidéo, dans les 8 langues de l'application, avec 4 tons
   (chaleureux, professionnel, inspirant, promotion), 3 longueurs et la limite de caractères du réseau choisi.
   Tout se fait dans le téléphone : aucune donnée n'est envoyée. Les phrases ne contiennent ni chiffre inventé,
   ni faux avis, ni promesse de résultat chiffrée.
   API : window.CNCaptions.make({ lang, tone, len, topic, city, platform, tags, seed, count }) -> [{ text, chars, limit }] */
(function (root) {
  'use strict';
  if (root.CNCaptions) return;

  var LANGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  var TONES = ['warm', 'pro', 'insp', 'promo'];
  var LENS = ['s', 'm', 'l'];
  var LIMIT = { instagram: 2200, tiktok: 2200, facebook: 2200, x: 280, youtube: 5000, linkedin: 3000 };

  /* Chaque langue : un sujet par défaut (def), 4 ouvertures par ton, 6 phrases, 6 appels à l'action, 2 phrases de lieu. {t} = sujet, {c} = ville. */
  var D = {
    fr: {
      def: "notre actualité",
      warm: ["Bonjour la famille ! Aujourd'hui, on parle de {t}.", "Un petit mot pour vous, avec le coeur : {t}.", "Ça fait du bien de partager ça avec vous : {t}.", "Merci d'être là. Voici ce qui nous tient à coeur : {t}."],
      pro: ["{t} : l'essentiel en quelques lignes.", "Notre expertise au service de votre projet : {t}.", "Vous cherchez {t} ? Voici ce que nous proposons.", "{t} : qualité, sérieux et résultats."],
      insp: ["{t} : chaque grand pas commence par une décision.", "Crois en ton projet. {t} peut changer ton quotidien.", "Ne renonce pas : {t} est à ta portée.", "Aujourd'hui, choisis d'avancer. {t}."],
      promo: ["Nouveau : {t}, disponible dès maintenant.", "Une offre à ne pas manquer : {t}.", "Les places sont limitées : {t}.", "Profitez-en vite : {t} à prix accessible."],
      body: ["Nous mettons tout notre savoir-faire pour vous offrir un service fiable.", "Chaque détail est soigné, du premier contact jusqu'au résultat.", "Un travail sérieux, fait avec passion.", "Simple, rapide et accessible à tous.", "Nous sommes à votre écoute à chaque étape.", "Notre priorité : votre satisfaction."],
      cta: ["Écrivez-nous en message privé pour en savoir plus.", "Appelez-nous dès aujourd'hui.", "Partagez cette publication avec un ami que ça peut aider.", "Enregistrez cette publication pour ne pas l'oublier.", "Dites-nous en commentaire ce que vous en pensez.", "Abonnez-vous pour ne rien manquer."],
      city: ["Retrouvez-nous à {c}.", "Disponible à {c} et aux alentours."]
    },
    en: {
      def: "our news",
      warm: ["Hello everyone! Today we're talking about {t}.", "A little note from the heart: {t}.", "It feels good to share this with you: {t}.", "Thank you for being here. Here's what matters to us: {t}."],
      pro: ["{t}: the essentials in a few lines.", "Our expertise at the service of your project: {t}.", "Looking for {t}? Here is what we offer.", "{t}: quality, seriousness and results."],
      insp: ["{t}: every great step starts with a decision.", "Believe in your project. {t} can change your daily life.", "Don't give up: {t} is within your reach.", "Today, choose to move forward. {t}."],
      promo: ["New: {t}, available now.", "An offer you don't want to miss: {t}.", "Spots are limited: {t}.", "Hurry and take advantage: {t} at an affordable price."],
      body: ["We put all our know-how into offering you a reliable service.", "Every detail is taken care of, from the first contact to the result.", "Serious work, done with passion.", "Simple, fast and accessible to everyone.", "We listen to you at every step.", "Our priority: your satisfaction."],
      cta: ["Send us a private message to learn more.", "Call us today.", "Share this post with a friend it could help.", "Save this post so you don't forget it.", "Tell us in the comments what you think.", "Follow us so you don't miss anything."],
      city: ["Find us in {c}.", "Available in {c} and nearby."]
    },
    es: {
      def: "nuestras novedades",
      warm: ["¡Hola, familia! Hoy hablamos de {t}.", "Un mensajito con cariño: {t}.", "Qué bien compartir esto con ustedes: {t}.", "Gracias por estar aquí. Esto es lo que nos importa: {t}."],
      pro: ["{t}: lo esencial en pocas líneas.", "Nuestra experiencia al servicio de su proyecto: {t}.", "¿Busca {t}? Esto es lo que ofrecemos.", "{t}: calidad, seriedad y resultados."],
      insp: ["{t}: todo gran paso empieza con una decisión.", "Cree en tu proyecto. {t} puede cambiar tu día a día.", "No te rindas: {t} está a tu alcance.", "Hoy, elige avanzar. {t}."],
      promo: ["Novedad: {t}, disponible ahora.", "Una oferta que no te puedes perder: {t}.", "Las plazas son limitadas: {t}.", "Aprovecha ya: {t} a un precio accesible."],
      body: ["Ponemos todo nuestro saber hacer para ofrecerte un servicio fiable.", "Cada detalle está cuidado, desde el primer contacto hasta el resultado.", "Un trabajo serio, hecho con pasión.", "Simple, rápido y accesible para todos.", "Te escuchamos en cada etapa.", "Nuestra prioridad: tu satisfacción."],
      cta: ["Escríbenos por mensaje privado para saber más.", "Llámanos hoy mismo.", "Comparte esta publicación con un amigo al que pueda ayudar.", "Guarda esta publicación para no olvidarla.", "Cuéntanos en los comentarios qué piensas.", "Síguenos para no perderte nada."],
      city: ["Encuéntranos en {c}.", "Disponibles en {c} y alrededores."]
    },
    it: {
      def: "le nostre novità",
      warm: ["Ciao a tutti! Oggi parliamo di {t}.", "Un piccolo messaggio dal cuore: {t}.", "Fa bene condividere questo con voi: {t}.", "Grazie di essere qui. Ecco ciò che ci sta a cuore: {t}."],
      pro: ["{t}: l'essenziale in poche righe.", "La nostra esperienza al servizio del tuo progetto: {t}.", "Cerchi {t}? Ecco cosa offriamo.", "{t}: qualità, serietà e risultati."],
      insp: ["{t}: ogni grande passo inizia con una decisione.", "Credi nel tuo progetto. {t} può cambiare la tua quotidianità.", "Non arrenderti: {t} è alla tua portata.", "Oggi scegli di andare avanti. {t}."],
      promo: ["Novità: {t}, disponibile da subito.", "Un'offerta da non perdere: {t}.", "I posti sono limitati: {t}.", "Approfittane subito: {t} a un prezzo accessibile."],
      body: ["Mettiamo tutto il nostro know-how per offrirti un servizio affidabile.", "Ogni dettaglio è curato, dal primo contatto al risultato.", "Un lavoro serio, fatto con passione.", "Semplice, veloce e accessibile a tutti.", "Ti ascoltiamo in ogni fase.", "La nostra priorità: la tua soddisfazione."],
      cta: ["Scrivici in privato per saperne di più.", "Chiamaci oggi stesso.", "Condividi questo post con un amico che potrebbe trarne beneficio.", "Salva questo post per non dimenticarlo.", "Dicci nei commenti cosa ne pensi.", "Seguici per non perdere nulla."],
      city: ["Trovaci a {c}.", "Disponibili a {c} e dintorni."]
    },
    pt: {
      def: "as nossas novidades",
      warm: ["Olá, família! Hoje falamos sobre {t}.", "Um recado com carinho: {t}.", "Faz bem compartilhar isto com vocês: {t}.", "Obrigado por estarem aqui. Isto é o que nos importa: {t}."],
      pro: ["{t}: o essencial em poucas linhas.", "A nossa experiência ao serviço do seu projeto: {t}.", "Procura {t}? Veja o que oferecemos.", "{t}: qualidade, seriedade e resultados."],
      insp: ["{t}: todo grande passo começa com uma decisão.", "Acredite no seu projeto. {t} pode mudar o seu dia a dia.", "Não desista: {t} está ao seu alcance.", "Hoje, escolha avançar. {t}."],
      promo: ["Novidade: {t}, disponível agora.", "Uma oferta imperdível: {t}.", "As vagas são limitadas: {t}.", "Aproveite já: {t} a um preço acessível."],
      body: ["Colocamos todo o nosso know-how para oferecer um serviço confiável.", "Cada detalhe é cuidado, do primeiro contato ao resultado.", "Um trabalho sério, feito com paixão.", "Simples, rápido e acessível a todos.", "Estamos atentos a você em cada etapa.", "Nossa prioridade: a sua satisfação."],
      cta: ["Envie-nos uma mensagem privada para saber mais.", "Ligue-nos hoje mesmo.", "Compartilhe esta publicação com um amigo que possa ser ajudado.", "Salve esta publicação para não esquecer.", "Conte-nos nos comentários o que pensa.", "Siga-nos para não perder nada."],
      city: ["Encontre-nos em {c}.", "Disponíveis em {c} e arredores."]
    },
    de: {
      def: "unsere Neuigkeiten",
      warm: ["Hallo zusammen! Heute sprechen wir über {t}.", "Ein kleines Wort von Herzen: {t}.", "Es tut gut, das mit euch zu teilen: {t}.", "Danke, dass ihr da seid. Das liegt uns am Herzen: {t}."],
      pro: ["{t}: das Wichtigste in wenigen Zeilen.", "Unsere Erfahrung für Ihr Projekt: {t}.", "Sie suchen {t}? Das bieten wir an.", "{t}: Qualität, Seriosität und Ergebnisse."],
      insp: ["{t}: Jeder große Schritt beginnt mit einer Entscheidung.", "Glaub an dein Projekt. {t} kann deinen Alltag verändern.", "Gib nicht auf: {t} ist in deiner Reichweite.", "Entscheide dich heute, weiterzugehen. {t}."],
      promo: ["Neu: {t}, ab sofort verfügbar.", "Ein Angebot, das Sie nicht verpassen sollten: {t}.", "Die Plätze sind begrenzt: {t}.", "Jetzt zugreifen: {t} zu einem fairen Preis."],
      body: ["Wir setzen unser ganzes Können ein, um Ihnen einen zuverlässigen Service zu bieten.", "Jedes Detail wird sorgfältig behandelt, vom ersten Kontakt bis zum Ergebnis.", "Seriöse Arbeit, mit Leidenschaft gemacht.", "Einfach, schnell und für alle zugänglich.", "Wir hören Ihnen bei jedem Schritt zu.", "Unsere Priorität: Ihre Zufriedenheit."],
      cta: ["Schreiben Sie uns eine Privatnachricht, um mehr zu erfahren.", "Rufen Sie uns noch heute an.", "Teilen Sie diesen Beitrag mit einem Freund, dem er helfen kann.", "Speichern Sie diesen Beitrag, damit Sie ihn nicht vergessen.", "Sagen Sie uns in den Kommentaren, was Sie denken.", "Folgen Sie uns, um nichts zu verpassen."],
      city: ["Sie finden uns in {c}.", "Verfügbar in {c} und Umgebung."]
    },
    sw: {
      def: "habari zetu",
      warm: ["Habari wapendwa! Leo tunazungumzia {t}.", "Ujumbe mdogo kutoka moyoni: {t}.", "Inafurahisha kushiriki hili nanyi: {t}.", "Asanteni kwa kuwa hapa. Haya ndiyo yanayotuhusu: {t}."],
      pro: ["{t}: mambo muhimu kwa mistari michache.", "Utaalamu wetu kwa huduma ya mradi wako: {t}.", "Unatafuta {t}? Haya ndiyo tunayotoa.", "{t}: ubora, uaminifu na matokeo."],
      insp: ["{t}: kila hatua kubwa huanza na uamuzi.", "Amini mradi wako. {t} inaweza kubadilisha maisha yako ya kila siku.", "Usikate tamaa: {t} iko mikononi mwako.", "Leo, chagua kusonga mbele. {t}."],
      promo: ["Mpya: {t}, inapatikana sasa.", "Ofa usiyopaswa kuikosa: {t}.", "Nafasi ni chache: {t}.", "Tumia fursa sasa: {t} kwa bei nafuu."],
      body: ["Tunaweka ujuzi wetu wote kukupa huduma ya kuaminika.", "Kila undani huangaliwa, kuanzia mawasiliano ya kwanza hadi matokeo.", "Kazi ya uhakika, inayofanywa kwa shauku.", "Rahisi, haraka na kwa kila mtu.", "Tunakusikiliza kila hatua.", "Kipaumbele chetu: kuridhika kwako."],
      cta: ["Tutumie ujumbe wa faragha kujua zaidi.", "Tupigie simu leo.", "Shiriki chapisho hili na rafiki anayeweza kusaidika.", "Hifadhi chapisho hili usilisahau.", "Tuambie kwenye maoni unachofikiria.", "Tufuate usikose chochote."],
      city: ["Tunapatikana {c}.", "Tunahudumia {c} na maeneo jirani."]
    },
    ln: {
      def: "sango na biso",
      warm: ["Mbote bino nyonso! Lelo tozali kosolola na ntina ya {t}.", "Nsango moke uta na motema: {t}.", "Esengo kokabola oyo elongo na bino: {t}.", "Matondi mpo bozali awa. Oyo ezali na motema na biso: {t}."],
      pro: ["{t} : eloko ya ntina na mwa mikanda moke.", "Mayele na biso mpo na projet na yo: {t}.", "Ozali koluka {t} ? Tala oyo tobongisi.", "{t} : qualité, bosembo mpe ba résultats."],
      insp: ["{t} : etambe nyonso monene ebandaka na mokano.", "Tia motema na projet na yo. {t} ekoki kobongola mokolo na yo.", "Kolɛmba te : {t} ezali na lobɔkɔ na yo.", "Lelo, pona kokende liboso. {t}."],
      promo: ["Sika : {t}, ezali sikoyo.", "Offre oyo okoki kobunga te : {t}.", "Bisika ezali moke : {t}.", "Salela yango noki : {t} na ntalo ya pɛtɛɛ."],
      body: ["Totiaka mayele nyonso na biso mpo na kopesa bino service ya kondima.", "Eloko nyonso ebateli malamu, uta liboso ya kosolola kino na résultat.", "Mosala ya solo, esalami na bolingo.", "Pɛtɛɛ, noki mpe mpo na bato nyonso.", "Tokoyokaka yo na etambe nyonso.", "Eloko ya liboso na biso : esengo na yo."],
      cta: ["Tinda biso message ya sekele mpo na koyeba mingi.", "Benga biso lelo.", "Kabola publication oyo na moninga oyo ekoki kosalisa.", "Bomba publication oyo mpo obosana yango te.", "Loba biso na ba commentaires makanisi na yo.", "Landa biso mpo obunga eloko moko te."],
      city: ["Boluka biso na {c}.", "Tozali na {c} mpe zingazinga."]
    }
  };

  function rot(a, n) { n = Math.floor(n) || 0; return a[((n % a.length) + a.length) % a.length]; }
  function cap1(s) { return s.replace(/^(\s*)(\S)/, function (m, sp, ch) { return sp + ch.toUpperCase(); }); }
  function fill(s, topic, city) { return s.split('{t}').join(topic).split('{c}').join(city); }
  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function langOf(l) { return D[l] ? l : 'en'; }

  /* Une légende : ouverture + phrases + (lieu) + appel à l'action + hashtags, réduite si le réseau impose une limite. */
  function compose(parts, tags, limit) {
    function join(p, tg) {
      var blocks = [p.hook];
      if (p.body.length) blocks.push(p.body.join(' '));
      var last = clean((p.city ? p.city + ' ' : '') + (p.cta || '')); if (last) blocks.push(last);
      var text = blocks.join('\n\n');
      if (tg && tg.length) text += '\n\n' + tg.join(' ');
      return text;
    }
    var p = { hook: parts.hook, body: parts.body.slice(), city: parts.city, cta: parts.cta };
    var text = join(p, []);
    while (text.length > limit && p.body.length) { p.body.pop(); text = join(p, []); }
    if (text.length > limit && p.city) { p.city = ''; text = join(p, []); }
    if (text.length > limit && p.cta) { p.cta = ''; text = join(p, []); }
    if (text.length > limit) text = text.slice(0, Math.max(1, limit - 1)).replace(/\s+\S*$/, '') + '…';
    var added = [];
    (tags || []).forEach(function (t) {
      var next = join(p, added.concat([t]));
      if (next.length <= limit) added.push(t);
    });
    return added.length ? join(p, added) : text;
  }

  function make(o) {
    o = o || {};
    var L = D[langOf(o.lang)], tone = TONES.indexOf(o.tone) >= 0 ? o.tone : 'warm', len = LENS.indexOf(o.len) >= 0 ? o.len : 'm';
    var topic = clean(o.topic).slice(0, 60), city = clean(o.city).slice(0, 40), limit = LIMIT[o.platform] || 2200;
    var seed = Math.max(0, Math.floor(o.seed) || 0), n = Math.max(1, Math.min(6, Math.floor(o.count) || 3));
    var tags = Array.isArray(o.tags) ? o.tags.filter(function (t) { return typeof t === 'string' && t.length > 1; }).slice(0, 40) : [];
    if (!topic) topic = L.def;
    var out = [];
    for (var i = 0; i < n; i++) {
      var k = seed * n + i;
      var hook = cap1(fill(rot(L[tone], k), topic, city));
      var body = [];
      if (len === 'm') body.push(rot(L.body, k));
      if (len === 'l') { body.push(rot(L.body, k)); body.push(rot(L.body, k + 2)); body.push(rot(L.body, k + 4)); }
      var cityLine = len === 'l' && city ? fill(rot(L.city, k), topic, city) : '';
      var cta = rot(L.cta, k + 1);
      var text = compose({ hook: hook, body: body, city: cityLine, cta: cta }, tags, limit);
      out.push({ text: text, chars: text.length, limit: limit });
    }
    return out;
  }

  var api = { make: make, TONES: TONES, LENS: LENS, LIMIT: LIMIT, _D: D, LANGS: LANGS };
  root.CNCaptions = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
