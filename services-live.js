/* =========================================================
   SERVICES EN DIRECT — écran client « Services disponibles »
   ---------------------------------------------------------
   Ajoute, en haut de l'écran « Services disponibles », une barre « En direct » et l'onglet « Tous les services » :
   le catalogue complet par réseau, avec pour chaque service les trois qualités (Standard / Premium / VIP),
   le prix pour 1000, les quantités possibles (min – max) et la disponibilité vérifiée au même moment auprès du fournisseur.
   Un appui sur « Commander » ouvre le formulaire de commande déjà réglé sur ce service et cette qualité.

   Ce que le client voit : prix, quantités, disponibilité, heure de mise à jour. JAMAIS : nom du fournisseur, ID, prix d'achat, marge
   (le serveur n'envoie pas ces informations : voir api/_lib/auto-pilot.js, fonction live()).
   Aucune promesse qui n'existe pas dans l'application (pas de « garantie » ni de « recharge automatique » affichées).

   Fichier autonome (non compris dans app.min.js) : il enveloppe showServices() sans la remplacer.
   Si la lecture en direct échoue, l'écran reste utilisable avec les prix de l'application (clairement indiqués comme tels).
   ========================================================= */
(function () {
  'use strict';
  if (window.__cnServicesLive) return;
  window.__cnServicesLive = true;

  var POLL_MS = 60000;            // actualisation toutes les 60 s tant que l'écran est ouvert et visible
  var STALE_MS = 30000;           // en dessous de 30 s, on ne relit pas à l'ouverture
  var TICK_GAP = 20 * 60000;      // « réveil » discret du contrôle automatique côté serveur : au plus toutes les 20 min par appareil
  var S = { data: null, local: false, err: '', loading: false, mode: 'nets', plat: '', q: '', at: 0, started: false };

  /* ---------- textes (le français est la référence ; le lingála retombe sur le français comme le reste de l'application) ---------- */
  var DICT = {
    fr: { pause: 'Commandes momentanément suspendues pour vérification', susp: 'Suspendu', live: 'En direct', upd: 'Mis à jour à {t}', refresh: 'Actualiser', nets: 'Réseaux', all: 'Tous les services', search: 'Rechercher un service', every: 'Tous', per: 'pour 1000', qty: 'Quantité', order: 'Commander', na: 'Indisponible', ok: 'Disponible', cnt: '{a} services disponibles sur {n}', off: 'Lecture en direct impossible pour le moment : les prix affichés sont ceux de l’application.', stale: 'Actualisation impossible : dernières données de {t}.', unv: 'Disponibilité non vérifiée pour le moment', login: 'Connecte-toi pour voir les services en direct.', loginBtn: 'Se connecter', none: 'Aucun service trouvé.', note: 'Prix en dollars pour 1000 unités, payés depuis ton solde.', nv: 'non vérifié', load: 'Chargement…', pk: 'Packages à prix fixe', pkn: '{n} packages · dès {p} $', see: 'Voir', mon: 'Monétisation', monSub: 'Services liés à la monétisation de ton compte', open: 'Ouvrir', det: 'Détails', detT: 'Détails du service', close: 'Fermer', what: 'Ce que fait ce service', d_followers: 'Ajoute des abonnés au profil ou à la page dont tu donnes le lien.', d_likes: 'Ajoute des j’aime à la publication dont tu donnes le lien.', d_views: 'Ajoute des vues à la vidéo ou à la publication dont tu donnes le lien.', d_comments: 'Ajoute des commentaires à la publication dont tu donnes le lien.', d_shares: 'Ajoute des partages à la publication dont tu donnes le lien.', d_watchtime: 'Ajoute des heures de visionnage à la vidéo dont tu donnes le lien.', d_repins: 'Ajoute des repins à l’épingle dont tu donnes le lien.', d_other: 'S’applique au lien que tu indiques.', h_profile: 'Lien du profil ou de la page', h_content: 'Lien de la publication ou de la vidéo', linkT: 'Lien à indiquer', l_profile: 'Indique le lien de ton profil ou de ta page.', l_content: 'Indique le lien de la publication ou de la vidéo concernée.', l_public: 'Le profil ou la publication doit être public, sinon la commande ne peut pas démarrer.', pqT: 'Prix et quantités', tiers: 'Standard, Premium et VIP sont trois catégories : le prix augmente avec la catégorie.', calcT: 'Calcule ton prix', calcQ: 'Quantité', calcOut: 'Prix pour cette quantité', calcBad: 'Quantité possible : de {a} à {b}.', afterT: 'Après la commande', a1: 'Suis ta commande dans l’onglet Commandes : son état se met à jour automatiquement.', a2r: 'Si une partie ne peut pas être livrée, elle est remboursée automatiquement dans ton portefeuille.', a2m: 'Si une partie ne peut pas être livrée, notre équipe la vérifie et te rembourse.', a3: 'Pour éviter les refus, attends la fin d’une commande avant d’en passer une autre sur le même lien.', odet: 'Détails de ce service' },
    en: { pause: 'Orders temporarily paused for checks', susp: 'Paused', live: 'Live', upd: 'Updated at {t}', refresh: 'Refresh', nets: 'Networks', all: 'All services', search: 'Search a service', every: 'All', per: 'per 1,000', qty: 'Quantity', order: 'Order', na: 'Unavailable', ok: 'Available', cnt: '{a} of {n} services available', off: 'Live reading is unavailable right now: the prices shown are the app’s prices.', stale: 'Could not refresh: latest data from {t}.', unv: 'Availability not verified right now', login: 'Sign in to see live services.', loginBtn: 'Sign in', none: 'No service found.', note: 'Prices in US dollars per 1,000 units, paid from your balance.', nv: 'not verified', load: 'Loading…', pk: 'Fixed-price packages', pkn: '{n} packages · from {p} $', see: 'View', mon: 'Monetization', monSub: 'Services related to monetizing your account', open: 'Open', det: 'Details', detT: 'Service details', close: 'Close', what: 'What this service does', d_followers: 'Adds followers to the profile or page whose link you give.', d_likes: 'Adds likes to the post whose link you give.', d_views: 'Adds views to the video or post whose link you give.', d_comments: 'Adds comments to the post whose link you give.', d_shares: 'Adds shares to the post whose link you give.', d_watchtime: 'Adds watch hours to the video whose link you give.', d_repins: 'Adds repins to the pin whose link you give.', d_other: 'Applies to the link you enter.', h_profile: 'Profile or page link', h_content: 'Post or video link', linkT: 'Link to enter', l_profile: 'Enter the link of your profile or page.', l_content: 'Enter the link of the post or video concerned.', l_public: 'The profile or post must be public, otherwise the order cannot start.', pqT: 'Prices and quantities', tiers: 'Standard, Premium and VIP are three categories: the price increases with the category.', calcT: 'Work out your price', calcQ: 'Quantity', calcOut: 'Price for this quantity', calcBad: 'Possible quantity: from {a} to {b}.', afterT: 'After you order', a1: 'Follow your order in the Orders tab: its status updates automatically.', a2r: 'If part of it cannot be delivered, it is refunded automatically to your wallet.', a2m: 'If part of it cannot be delivered, our team checks it and refunds you.', a3: 'To avoid rejections, wait for an order to finish before placing another on the same link.', odet: 'Details of this service' },
    es: { pause: 'Pedidos suspendidos temporalmente para verificación', susp: 'Suspendido', live: 'En vivo', upd: 'Actualizado a las {t}', refresh: 'Actualizar', nets: 'Redes', all: 'Todos los servicios', search: 'Buscar un servicio', every: 'Todos', per: 'por 1000', qty: 'Cantidad', order: 'Pedir', na: 'No disponible', ok: 'Disponible', cnt: '{a} de {n} servicios disponibles', off: 'La lectura en directo no está disponible ahora: se muestran los precios de la aplicación.', stale: 'No se pudo actualizar: últimos datos de las {t}.', unv: 'Disponibilidad no verificada por ahora', login: 'Inicia sesión para ver los servicios en vivo.', loginBtn: 'Iniciar sesión', none: 'Ningún servicio encontrado.', note: 'Precios en dólares por 1000 unidades, pagados con tu saldo.', nv: 'sin verificar', load: 'Cargando…', pk: 'Paquetes de precio fijo', pkn: '{n} paquetes · desde {p} $', see: 'Ver', mon: 'Monetización', monSub: 'Servicios relacionados con la monetización de tu cuenta', open: 'Abrir', det: 'Detalles', detT: 'Detalles del servicio', close: 'Cerrar', what: 'Qué hace este servicio', d_followers: 'Añade seguidores al perfil o a la página cuyo enlace indiques.', d_likes: 'Añade «me gusta» a la publicación cuyo enlace indiques.', d_views: 'Añade visualizaciones al vídeo o a la publicación cuyo enlace indiques.', d_comments: 'Añade comentarios a la publicación cuyo enlace indiques.', d_shares: 'Añade compartidos a la publicación cuyo enlace indiques.', d_watchtime: 'Añade horas de reproducción al vídeo cuyo enlace indiques.', d_repins: 'Añade repins al pin cuyo enlace indiques.', d_other: 'Se aplica al enlace que indiques.', h_profile: 'Enlace del perfil o de la página', h_content: 'Enlace de la publicación o del vídeo', linkT: 'Enlace que debes indicar', l_profile: 'Indica el enlace de tu perfil o de tu página.', l_content: 'Indica el enlace de la publicación o del vídeo correspondiente.', l_public: 'El perfil o la publicación debe ser público; si no, el pedido no puede empezar.', pqT: 'Precios y cantidades', tiers: 'Standard, Premium y VIP son tres categorías: el precio aumenta con la categoría.', calcT: 'Calcula tu precio', calcQ: 'Cantidad', calcOut: 'Precio para esta cantidad', calcBad: 'Cantidad posible: de {a} a {b}.', afterT: 'Después del pedido', a1: 'Sigue tu pedido en la pestaña Pedidos: su estado se actualiza automáticamente.', a2r: 'Si una parte no se puede entregar, se reembolsa automáticamente en tu cartera.', a2m: 'Si una parte no se puede entregar, nuestro equipo la revisa y te reembolsa.', a3: 'Para evitar rechazos, espera a que termine un pedido antes de hacer otro con el mismo enlace.', odet: 'Detalles de este servicio' },
    it: { pause: 'Ordini temporaneamente sospesi per verifica', susp: 'Sospeso', live: 'Dal vivo', upd: 'Aggiornato alle {t}', refresh: 'Aggiorna', nets: 'Social', all: 'Tutti i servizi', search: 'Cerca un servizio', every: 'Tutti', per: 'per 1000', qty: 'Quantità', order: 'Ordina', na: 'Non disponibile', ok: 'Disponibile', cnt: '{a} servizi disponibili su {n}', off: 'Lettura in tempo reale non disponibile al momento: i prezzi mostrati sono quelli dell’app.', stale: 'Aggiornamento impossibile: ultimi dati delle {t}.', unv: 'Disponibilità non verificata al momento', login: 'Accedi per vedere i servizi in tempo reale.', loginBtn: 'Accedi', none: 'Nessun servizio trovato.', note: 'Prezzi in dollari per 1000 unità, pagati con il tuo saldo.', nv: 'non verificato', load: 'Caricamento…', pk: 'Pacchetti a prezzo fisso', pkn: '{n} pacchetti · da {p} $', see: 'Vedi', mon: 'Monetizzazione', monSub: 'Servizi legati alla monetizzazione del tuo account', open: 'Apri', det: 'Dettagli', detT: 'Dettagli del servizio', close: 'Chiudi', what: 'Cosa fa questo servizio', d_followers: 'Aggiunge follower al profilo o alla pagina di cui indichi il link.', d_likes: 'Aggiunge mi piace al post di cui indichi il link.', d_views: 'Aggiunge visualizzazioni al video o al post di cui indichi il link.', d_comments: 'Aggiunge commenti al post di cui indichi il link.', d_shares: 'Aggiunge condivisioni al post di cui indichi il link.', d_watchtime: 'Aggiunge ore di visualizzazione al video di cui indichi il link.', d_repins: 'Aggiunge repin al pin di cui indichi il link.', d_other: 'Si applica al link che indichi.', h_profile: 'Link del profilo o della pagina', h_content: 'Link del post o del video', linkT: 'Link da indicare', l_profile: 'Indica il link del tuo profilo o della tua pagina.', l_content: 'Indica il link del post o del video interessato.', l_public: 'Il profilo o il post deve essere pubblico, altrimenti l’ordine non può partire.', pqT: 'Prezzi e quantità', tiers: 'Standard, Premium e VIP sono tre categorie: il prezzo aumenta con la categoria.', calcT: 'Calcola il tuo prezzo', calcQ: 'Quantità', calcOut: 'Prezzo per questa quantità', calcBad: 'Quantità possibile: da {a} a {b}.', afterT: 'Dopo l’ordine', a1: 'Segui il tuo ordine nella scheda Ordini: lo stato si aggiorna automaticamente.', a2r: 'Se una parte non può essere consegnata, viene rimborsata automaticamente nel tuo portafoglio.', a2m: 'Se una parte non può essere consegnata, il nostro team la verifica e ti rimborsa.', a3: 'Per evitare rifiuti, aspetta la fine di un ordine prima di farne un altro sullo stesso link.', odet: 'Dettagli di questo servizio' },
    pt: { pause: 'Pedidos suspensos temporariamente para verificação', susp: 'Suspenso', live: 'Ao vivo', upd: 'Atualizado às {t}', refresh: 'Atualizar', nets: 'Redes', all: 'Todos os serviços', search: 'Pesquisar um serviço', every: 'Todos', per: 'por 1000', qty: 'Quantidade', order: 'Pedir', na: 'Indisponível', ok: 'Disponível', cnt: '{a} de {n} serviços disponíveis', off: 'A leitura em tempo real não está disponível agora: os preços mostrados são os do aplicativo.', stale: 'Não foi possível atualizar: últimos dados das {t}.', unv: 'Disponibilidade não verificada no momento', login: 'Entre para ver os serviços ao vivo.', loginBtn: 'Entrar', none: 'Nenhum serviço encontrado.', note: 'Preços em dólares por 1000 unidades, pagos com o seu saldo.', nv: 'não verificado', load: 'Carregando…', pk: 'Pacotes de preço fixo', pkn: '{n} pacotes · a partir de {p} $', see: 'Ver', mon: 'Monetização', monSub: 'Serviços ligados à monetização da sua conta', open: 'Abrir', det: 'Detalhes', detT: 'Detalhes do serviço', close: 'Fechar', what: 'O que faz este serviço', d_followers: 'Adiciona seguidores ao perfil ou à página cujo link indicas.', d_likes: 'Adiciona gostos à publicação cujo link indicas.', d_views: 'Adiciona visualizações ao vídeo ou à publicação cujo link indicas.', d_comments: 'Adiciona comentários à publicação cujo link indicas.', d_shares: 'Adiciona partilhas à publicação cujo link indicas.', d_watchtime: 'Adiciona horas de visualização ao vídeo cujo link indicas.', d_repins: 'Adiciona repins ao pin cujo link indicas.', d_other: 'Aplica-se ao link que indicas.', h_profile: 'Link do perfil ou da página', h_content: 'Link da publicação ou do vídeo', linkT: 'Link a indicar', l_profile: 'Indica o link do teu perfil ou da tua página.', l_content: 'Indica o link da publicação ou do vídeo em causa.', l_public: 'O perfil ou a publicação tem de ser público, senão o pedido não pode começar.', pqT: 'Preços e quantidades', tiers: 'Standard, Premium e VIP são três categorias: o preço aumenta com a categoria.', calcT: 'Calcula o teu preço', calcQ: 'Quantidade', calcOut: 'Preço para esta quantidade', calcBad: 'Quantidade possível: de {a} a {b}.', afterT: 'Depois do pedido', a1: 'Acompanha o teu pedido no separador Pedidos: o estado atualiza-se automaticamente.', a2r: 'Se uma parte não puder ser entregue, é reembolsada automaticamente na tua carteira.', a2m: 'Se uma parte não puder ser entregue, a nossa equipa verifica e reembolsa-te.', a3: 'Para evitar recusas, espera que um pedido termine antes de fazer outro no mesmo link.', odet: 'Detalhes deste serviço' },
    de: { pause: 'Bestellungen vorübergehend zur Prüfung ausgesetzt', susp: 'Ausgesetzt', live: 'Live', upd: 'Aktualisiert um {t}', refresh: 'Aktualisieren', nets: 'Netzwerke', all: 'Alle Dienste', search: 'Dienst suchen', every: 'Alle', per: 'pro 1000', qty: 'Menge', order: 'Bestellen', na: 'Nicht verfügbar', ok: 'Verfügbar', cnt: '{a} von {n} Diensten verfügbar', off: 'Live-Abfrage derzeit nicht möglich: Es werden die Preise der App angezeigt.', stale: 'Aktualisierung nicht möglich: letzte Daten von {t}.', unv: 'Verfügbarkeit derzeit nicht geprüft', login: 'Melde dich an, um die Live-Dienste zu sehen.', loginBtn: 'Anmelden', none: 'Kein Dienst gefunden.', note: 'Preise in US-Dollar pro 1000 Einheiten, bezahlt von deinem Guthaben.', nv: 'nicht geprüft', load: 'Wird geladen…', pk: 'Pakete zum Festpreis', pkn: '{n} Pakete · ab {p} $', see: 'Ansehen', mon: 'Monetarisierung', monSub: 'Dienste rund um die Monetarisierung deines Kontos', open: 'Öffnen', det: 'Details', detT: 'Details zum Dienst', close: 'Schließen', what: 'Was dieser Dienst tut', d_followers: 'Fügt dem Profil oder der Seite, deren Link du angibst, Follower hinzu.', d_likes: 'Fügt dem Beitrag, dessen Link du angibst, Likes hinzu.', d_views: 'Fügt dem Video oder Beitrag, dessen Link du angibst, Aufrufe hinzu.', d_comments: 'Fügt dem Beitrag, dessen Link du angibst, Kommentare hinzu.', d_shares: 'Fügt dem Beitrag, dessen Link du angibst, Shares hinzu.', d_watchtime: 'Fügt dem Video, dessen Link du angibst, Wiedergabestunden hinzu.', d_repins: 'Fügt dem Pin, dessen Link du angibst, Repins hinzu.', d_other: 'Gilt für den Link, den du angibst.', h_profile: 'Link zum Profil oder zur Seite', h_content: 'Link zum Beitrag oder Video', linkT: 'Anzugebender Link', l_profile: 'Gib den Link zu deinem Profil oder deiner Seite an.', l_content: 'Gib den Link zum betreffenden Beitrag oder Video an.', l_public: 'Profil oder Beitrag müssen öffentlich sein, sonst kann die Bestellung nicht starten.', pqT: 'Preise und Mengen', tiers: 'Standard, Premium und VIP sind drei Kategorien: Der Preis steigt mit der Kategorie.', calcT: 'Preis berechnen', calcQ: 'Menge', calcOut: 'Preis für diese Menge', calcBad: 'Mögliche Menge: von {a} bis {b}.', afterT: 'Nach der Bestellung', a1: 'Verfolge deine Bestellung im Tab Bestellungen: Der Status wird automatisch aktualisiert.', a2r: 'Kann ein Teil nicht geliefert werden, wird er automatisch deinem Guthaben erstattet.', a2m: 'Kann ein Teil nicht geliefert werden, prüft unser Team das und erstattet dir.', a3: 'Um Ablehnungen zu vermeiden, warte das Ende einer Bestellung ab, bevor du eine weitere auf denselben Link aufgibst.', odet: 'Details zu diesem Dienst' },
    sw: { pause: 'Oda zimesitishwa kwa muda kwa ukaguzi', susp: 'Imesitishwa', live: 'Moja kwa moja', upd: 'Imesasishwa saa {t}', refresh: 'Sasisha', nets: 'Mitandao', all: 'Huduma zote', search: 'Tafuta huduma', every: 'Zote', per: 'kwa 1000', qty: 'Kiasi', order: 'Agiza', na: 'Haipatikani', ok: 'Inapatikana', cnt: 'Huduma {a} kati ya {n} zinapatikana', off: 'Kusoma moja kwa moja hakuwezekani sasa: bei zinazoonyeshwa ni za programu.', stale: 'Haikuweza kusasisha: data ya mwisho ya saa {t}.', unv: 'Upatikanaji haujathibitishwa kwa sasa', login: 'Ingia ili kuona huduma za moja kwa moja.', loginBtn: 'Ingia', none: 'Hakuna huduma iliyopatikana.', note: 'Bei ni kwa dola za Marekani kwa vitengo 1000, zinalipwa kutoka salio lako.', nv: 'haijathibitishwa', load: 'Inapakia…', pk: 'Vifurushi vya bei maalum', pkn: 'Vifurushi {n} · kuanzia {p} $', see: 'Tazama', mon: 'Uchumaji wa mapato', monSub: 'Huduma zinazohusu kuchuma mapato kwenye akaunti yako', open: 'Fungua', det: 'Maelezo', detT: 'Maelezo ya huduma', close: 'Funga', what: 'Huduma hii hufanya nini', d_followers: 'Huongeza wafuasi kwenye wasifu au ukurasa ambao kiungo chake unakitoa.', d_likes: 'Huongeza likes kwenye chapisho ambalo kiungo chake unakitoa.', d_views: 'Huongeza mitazamo kwenye video au chapisho ambalo kiungo chake unakitoa.', d_comments: 'Huongeza maoni kwenye chapisho ambalo kiungo chake unakitoa.', d_shares: 'Huongeza mashiriki kwenye chapisho ambalo kiungo chake unakitoa.', d_watchtime: 'Huongeza saa za kutazama kwenye video ambayo kiungo chake unakitoa.', d_repins: 'Huongeza repins kwenye pin ambayo kiungo chake unakitoa.', d_other: 'Inatumika kwenye kiungo unachotoa.', h_profile: 'Kiungo cha wasifu au ukurasa', h_content: 'Kiungo cha chapisho au video', linkT: 'Kiungo cha kuweka', l_profile: 'Weka kiungo cha wasifu au ukurasa wako.', l_content: 'Weka kiungo cha chapisho au video husika.', l_public: 'Wasifu au chapisho lazima liwe la umma, vinginevyo oda haiwezi kuanza.', pqT: 'Bei na kiasi', tiers: 'Standard, Premium na VIP ni madaraja matatu: bei huongezeka kulingana na daraja.', calcT: 'Hesabu bei yako', calcQ: 'Kiasi', calcOut: 'Bei ya kiasi hiki', calcBad: 'Kiasi kinachowezekana: kuanzia {a} hadi {b}.', afterT: 'Baada ya oda', a1: 'Fuatilia oda yako kwenye kichupo cha Oda: hali yake husasishwa kiotomatiki.', a2r: 'Sehemu ikishindwa kutolewa, hurudishwa kiotomatiki kwenye pochi yako.', a2m: 'Sehemu ikishindwa kutolewa, timu yetu inaikagua na kukurudishia pesa.', a3: 'Ili kuepuka kukataliwa, subiri oda imalize kabla ya kuweka nyingine kwenye kiungo hicho hicho.', odet: 'Maelezo ya huduma hii' }
  };
  function lang() { try { return (typeof currentLang !== 'undefined' && currentLang) || 'fr'; } catch (e) { return 'fr'; } }
  function L() { return DICT[lang()] || DICT.fr; }
  function tx(k, v) { var s = L()[k] || DICT.fr[k] || k; if (v) Object.keys(v).forEach(function (n) { s = s.replace('{' + n + '}', v[n]); }); return s; }
  function loc() { var l = lang(); return l === 'ln' ? 'fr' : l; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n, d) { try { return Number(n).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }); } catch (e) { return String(Number(n).toFixed(d)); } }
  function hhmm(iso) { var d = iso ? new Date(iso) : new Date(); if (isNaN(d.getTime())) d = new Date(); try { return d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }); } catch (e) { return d.toTimeString().slice(0, 5); } }

  /* ---------- style (couleurs unies, aucune image de fond, aucun dégradé) ---------- */
  function injectCss() {
    if (document.getElementById('sl-css')) return;
    var st = document.createElement('style'); st.id = 'sl-css';
    st.textContent = [
      '#sl-box{margin:0 0 16px}',
      '.sl-bar{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:10px 12px;border:1px solid var(--line,#e2e6ee);border-radius:14px;background:#fff;font-size:.82rem;color:var(--ink-2,#38435a);line-height:1.35}',
      '.sl-bar b{color:var(--ink,#141a26)}',
      '.sl-txt{flex:1 1 180px;min-width:0}',
      '.sl-dot{width:9px;height:9px;border-radius:50%;background:#15693a;flex:none}',
      '.sl-dot.warn{background:#b7791f}.sl-dot.off{background:#8a94a6}',
      '.sl-ref{margin-left:auto;flex:none;appearance:none;-webkit-appearance:none;border:1px solid var(--line-2,#cfd6e2);background:#fff;color:var(--slate,#28374f);border-radius:10px;min-height:36px;padding:0 12px;font:inherit;font-weight:600;cursor:pointer}',
      '.sl-ref:disabled{opacity:.6;cursor:default}',
      '.sl-warn{flex-basis:100%;color:#7a4a00;background:#fcf1d8;border:1px solid #f0d58e;border-radius:10px;padding:6px 10px;font-size:.78rem}',
      '.sl-tabs{display:flex;gap:8px;margin:12px 0}',
      '.sl-tab{flex:1;min-height:46px;border:1px solid var(--line-2,#cfd6e2);background:#fff;color:var(--slate,#28374f);border-radius:12px;font:inherit;font-weight:600;cursor:pointer}',
      '.sl-tab[aria-selected="true"]{background:var(--night,#14263f);border-color:var(--night,#14263f);color:#fff}',
      '.sl-tab:focus-visible,.sl-chip:focus-visible,.sl-ref:focus-visible,.sl-go:focus-visible{outline:2px solid var(--action,#1d4f91);outline-offset:2px}',
      '.sl-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 10px;-webkit-overflow-scrolling:touch;scrollbar-width:thin}',
      '.sl-chip{flex:none;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line-2,#cfd6e2);background:#fff;color:var(--slate,#28374f);font:inherit;font-size:.84rem;font-weight:600;cursor:pointer;white-space:nowrap}',
      '.sl-chip[aria-pressed="true"]{background:var(--night,#14263f);border-color:var(--night,#14263f);color:#fff}',
      '.sl-q{width:100%;min-height:46px;margin:0 0 6px;box-sizing:border-box}',
      '.sl-p{margin:16px 0 8px;display:flex;align-items:center;gap:10px}',
      '.sl-p h3{margin:0;font-size:1rem;color:var(--ink,#141a26)}',
      '.sl-ico .p-icon{width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center}',
      '.sl-ico .p-icon svg{width:55%;height:55%}',
      '.sl-svc{border:1px solid var(--line,#e2e6ee);background:#fff;border-radius:14px;padding:12px 12px 4px;margin:0 0 10px}',
      '.sl-svc h4{margin:0 0 4px;font-size:.95rem;color:var(--ink,#141a26)}',
      '.sl-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:2px 10px;align-items:center;padding:10px 0;border-top:1px solid var(--line,#e2e6ee)}',
      '.sl-qn{font-weight:700;color:var(--ink,#141a26);font-size:.88rem}',
      '.sl-qd{display:block;font-size:.72rem;color:var(--muted,#5d6779);line-height:1.3;margin-top:2px}',
      '.sl-qd .sl-ok{color:#15693a;font-weight:600}.sl-qd .sl-nv{color:#7a4a00;font-weight:600}',
      '.sl-pr{font-weight:700;color:var(--ink,#141a26);text-align:right;white-space:nowrap}',
      '.sl-pr small{display:block;font-weight:500;color:var(--muted,#5d6779);font-size:.68rem}',
      '.sl-go{min-height:42px;padding:0 14px;font-size:.82rem;border-radius:10px}',
      '.sl-na{display:inline-block;min-height:42px;line-height:42px;padding:0 10px;font-size:.78rem;font-weight:600;color:var(--muted,#5d6779);text-align:center}',
      '.sl-more{border:1px solid var(--line,#e2e6ee);background:#fff;border-radius:14px;padding:12px;margin:14px 0 0}',
      '.sl-more h4{margin:0 0 4px;font-size:.95rem;color:var(--ink,#141a26)}',
      '.sl-mr{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid var(--line,#e2e6ee)}',
      '.sl-mr:first-of-type{border-top:0}',
      '.sl-mr b{display:block;font-size:.88rem;color:var(--ink,#141a26)}.sl-mr span{display:block;font-size:.76rem;color:var(--muted,#5d6779);line-height:1.3}',
      '.sl-sm{min-height:40px;padding:0 14px;font-size:.8rem;flex:none}',
      '.sl-sm:focus-visible{outline:2px solid var(--action,#1d4f91);outline-offset:2px}',
      '.sl-note,.sl-empty{margin:10px 2px;font-size:.78rem;color:var(--muted,#5d6779)}',
      '.sl-login{padding:14px;border:1px solid var(--line,#e2e6ee);border-radius:14px;background:#fff;text-align:center}',
      '.sl-login p{margin:0 0 10px}',
      '.sl-sh{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}',
      '.sl-hint{margin:0 0 6px;font-size:.74rem;color:var(--muted,#5d6779);line-height:1.35}',
      '.sl-det{flex:none;appearance:none;-webkit-appearance:none;border:1px solid var(--line-2,#cfd6e2);background:#fff;color:var(--slate,#28374f);border-radius:10px;min-height:36px;padding:0 12px;font:inherit;font-size:.78rem;font-weight:700;cursor:pointer}',
      '.sl-det:focus-visible,.sl-x:focus-visible,.sl-odet:focus-visible{outline:2px solid var(--action,#1d4f91);outline-offset:2px}',
      '.sl-odet{display:inline-block;margin:8px 0 0;appearance:none;-webkit-appearance:none;border:0;background:none;padding:6px 0;font:inherit;font-size:.84rem;font-weight:700;color:var(--action,#1d4f91);text-decoration:underline;cursor:pointer}',
      '.sl-back{position:fixed;inset:0;z-index:100050;background:rgba(20,38,63,.55)}',
      '.sl-sheet{position:fixed;left:0;right:0;bottom:0;z-index:100051;max-height:90vh;max-height:90dvh;overflow:auto;-webkit-overflow-scrolling:touch;background:var(--cream,#fff);color:var(--ink,#141a26);border-radius:20px 20px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));box-shadow:0 -6px 30px rgba(20,38,63,.25);outline:0}',
      '@media (min-width:720px){.sl-sheet{left:50%;right:auto;bottom:auto;top:50%;width:560px;max-height:86vh;transform:translate(-50%,-50%);border-radius:20px}}',
      '.sl-sh-head{display:flex;align-items:center;gap:12px;margin:0 0 6px}',
      '.sl-sh-head>div{flex:1;min-width:0}',
      '.sl-sh-net{margin:0;font-size:.74rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,#5d6779)}',
      '.sl-sh-head h3{margin:0;font-size:1.12rem;color:var(--ink,#141a26);line-height:1.25}',
      '.sl-x{flex:none;width:40px;height:40px;appearance:none;-webkit-appearance:none;border:1px solid var(--line-2,#cfd6e2);background:#fff;color:var(--slate,#28374f);border-radius:12px;font-size:1.4rem;line-height:1;cursor:pointer}',
      '.sl-sec{margin:14px 0 0;padding:12px 0 0;border-top:1px solid var(--line,#e2e6ee)}',
      '.sl-sh-head+.sl-sec{border-top:0;padding-top:0}',
      '.sl-sec h5{margin:0 0 6px;font-size:.78rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--ink-2,#38435a)}',
      '.sl-sec p{margin:0 0 6px;font-size:.88rem;line-height:1.5;color:var(--ink-2,#38435a)}',
      '.sl-sec p.sl-mut{font-size:.78rem;color:var(--muted,#5d6779)}',
      '.sl-sec .sl-svc{margin:0;padding:0 12px 4px;background:var(--soft,#f3f5f9)}',
      '.sl-sec .sl-row:first-child{border-top:0}',
      '.sl-cin{width:100%;min-height:46px;box-sizing:border-box;margin:4px 0 10px}',
      '.sl-ct{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:8px 12px;margin:0 0 6px;border-radius:10px;background:var(--soft,#f3f5f9);border:1px solid var(--line,#e2e6ee);font-size:.86rem}',
      '.sl-ct span{color:var(--ink-2,#38435a);font-weight:600}',
      '.sl-ct b{font-variant-numeric:tabular-nums;color:var(--night,#14263f)}',
      '.sl-ct b.bad{font-weight:500;font-size:.74rem;color:#7a4a00;text-align:right}',
      '.sl-steps{margin:0;padding:0;list-style:none;display:grid;gap:8px}',
      '.sl-steps li{position:relative;padding:0 0 0 18px;font-size:.86rem;line-height:1.45;color:var(--ink-2,#38435a)}',
      '.sl-steps li:before{content:"";position:absolute;left:2px;top:.55em;width:7px;height:7px;border-radius:50%;background:var(--slate,#28374f)}',
      '@media (prefers-reduced-motion:no-preference){.sl-tab,.sl-chip{transition:background-color .15s ease,color .15s ease,border-color .15s ease}}'
    ].join('');
    document.head.appendChild(st);
  }

  /* ---------- données ---------- */
  function guest() { try { return typeof currentUser === 'undefined' || !currentUser || typeof auth === 'undefined' || !auth || !auth.currentUser; } catch (e) { return true; } }
  /* Repli : les prix et quantités de l'application elle-même, présentés comme tels (jamais comme une lecture en direct). */
  function localData() {
    var total = 0, plats = [];
    (typeof PLATFORMS !== 'undefined' ? PLATFORMS : []).forEach(function (p) {
      var services = ((typeof SERVICE_CATALOG !== 'undefined' && SERVICE_CATALOG[p.id]) || []).map(function (s) {
        var q = {};
        QUALITY_TIERS.forEach(function (t) { total++; q[t.id] = { price: s.price[t.id], available: true, verified: false, min: s.min, max: s.max }; });
        return { type: s.type, label: s.label, qualities: q };
      });
      if (services.length) plats.push({ id: p.id, name: p.name, services: services });
    });
    return { success: true, updatedAt: null, source: 'none', platforms: plats, summary: { total: total, available: total, unavailable: 0, unverified: total } };
  }
  /* Le formulaire de commande lit SERVICE_CATALOG : on y recopie les prix reçus, pour que « prix affiché » = « prix payé » même si l'admin vient de les changer. */
  function syncPrices(d) {
    try {
      d.platforms.forEach(function (p) {
        var list = SERVICE_CATALOG[p.id]; if (!list) return;
        p.services.forEach(function (s) {
          var local = list.filter(function (x) { return x.type === s.type; })[0]; if (!local) return;
          Object.keys(s.qualities).forEach(function (q) {
            var v = Number(s.qualities[q].price);
            if (isFinite(v) && v > 0 && local.price) local.price[q] = v;
          });
        });
      });
    } catch (e) { /* le catalogue local reste tel quel */ }
  }
  function refresh() {
    if (S.loading) return;
    if (guest()) { S.err = 'guest'; renderAll(); return; }
    S.loading = true; S.err = ''; renderBar();
    var tok;
    auth.currentUser.getIdToken().then(function (t) {
      tok = t;
      return fetch('/api/payments-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: tok, action: 'services_live' }) });
    }).then(function (r) { return r.json().catch(function () { return null; }); }).then(function (d) {
      if (!d || !d.success || !Array.isArray(d.platforms)) throw new Error('bad');
      S.data = d; S.local = false; S.err = ''; syncPrices(d);
    }).catch(function () {
      S.err = 'offline';
      if (!S.data) { S.data = localData(); S.local = true; }
    }).then(function () { S.loading = false; S.at = Date.now(); renderAll(); });
  }
  /* Réveil discret du contrôle automatique côté serveur (visite d'un client) : au plus une fois toutes les 20 min et par appareil. */
  function tick() {
    if (guest()) return;
    var now = Date.now();
    try { var last = Number(localStorage.getItem('cn_sl_tick') || 0); if (now - last < TICK_GAP) return; localStorage.setItem('cn_sl_tick', String(now)); } catch (e) { /* stockage bloqué : le serveur limite de toute façon */ }
    auth.currentUser.getIdToken().then(function (t) { return fetch('/api/payments-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: t, action: 'services_tick' }) }); }).catch(function () { /* facultatif */ });
  }

  /* ---------- dessin ---------- */
  function box() { return document.getElementById('sl-box'); }
  function ensureBox() {
    var view = document.getElementById('view-services'); if (!view) return null;
    var b = box(); if (b) return b;
    var wrap = view.querySelector('.wrap'); if (!wrap) return null;
    injectCss();
    b = document.createElement('div'); b.id = 'sl-box';
    b.innerHTML = '<div id="sl-bar" class="sl-bar" role="status" aria-live="polite"></div><div id="sl-tabs" class="sl-tabs" role="tablist"></div><div id="sl-panel" hidden></div>';
    var search = document.getElementById('platform-search');
    wrap.insertBefore(b, search && search.parentNode === wrap ? search : null);
    b.addEventListener('click', onClick);
    b.addEventListener('input', onInput);
    return b;
  }
  function liveMode() { return !!(S.data && !S.local && S.data.source === 'live' && S.err !== 'offline'); }
  function isPaused() { return !!(S.data && !S.local && S.data.summary && S.data.summary.paused); }
  function visibleServices(p) { return p.services.filter(function (s) { return liveMode() ? QUALITY_TIERS.some(function (t) { return s.qualities[t.id] && s.qualities[t.id].available; }) : true; }); }
  function renderBar() {
    var el = document.getElementById('sl-bar'); if (!el) return;
    var d = S.data, h;
    if (!d) { el.innerHTML = '<span class="sl-dot off"></span><span class="sl-txt"><b>' + esc(tx('live')) + '</b> · ' + esc(tx('load')) + '</span>'; return; }
    var live = !S.local && d.source === 'live' && S.err !== 'offline';
    var dot = live ? '' : (S.local ? ' off' : ' warn');
    h = '<span class="sl-dot' + dot + '"></span><span class="sl-txt"><b>' + esc(tx('live')) + '</b>';
    if (!S.local) {
      h += ' · ' + esc(tx('upd', { t: hhmm(d.updatedAt) }));
      if (d.summary && d.summary.total) h += ' · ' + esc(tx('cnt', { a: d.summary.available, n: d.summary.total }));
    }
    h += '</span><button type="button" class="sl-ref" data-sl-refresh="1"' + (S.loading ? ' disabled' : '') + '>' + esc(S.loading ? tx('load') : tx('refresh')) + '</button>';
    if (S.local) h += '<span class="sl-warn">' + esc(tx('off')) + '</span>';
    else if (S.err === 'offline') h += '<span class="sl-warn">' + esc(tx('stale', { t: hhmm(d.updatedAt) })) + '</span>';
    else if (d.source !== 'live') h += '<span class="sl-warn">' + esc(tx('unv')) + '</span>';
    if (!S.local && d.summary && d.summary.paused) h += '<span class="sl-warn">' + esc(tx('pause')) + '</span>';
    el.innerHTML = h;
  }
  function renderTabs() {
    var el = document.getElementById('sl-tabs'); if (!el) return;
    el.innerHTML = [['nets', tx('nets')], ['all', tx('all')]].map(function (x) { return '<button type="button" role="tab" class="sl-tab" data-sl-tab="' + x[0] + '" aria-selected="' + (S.mode === x[0]) + '">' + esc(x[1]) + '</button>'; }).join('');
  }
  function platName(id, fallback) { var p = (typeof PLATFORMS !== 'undefined' ? PLATFORMS : []).filter(function (x) { return x.id === id; })[0]; return p ? p.name : fallback; }
  function platIcon(id) { var p = (typeof PLATFORMS !== 'undefined' ? PLATFORMS : []).filter(function (x) { return x.id === id; })[0]; return p && typeof platformBadgeHTML === 'function' ? platformBadgeHTML(p) : ''; }
  function svcLabel(pid, s) { var l = ((typeof SERVICE_CATALOG !== 'undefined' && SERVICE_CATALOG[pid]) || []).filter(function (x) { return x.type === s.type; })[0]; return l ? l.label : s.label; }
  function rowHtml(pid, s, tier) {
    var q = s.qualities[tier.id]; if (!q) return '';
    if (!q.available && liveMode()) return '';   // lecture en direct : seuls les services réellement disponibles et vérifiés sont montrés
    var avail = q.available && !isPaused(), desc;
    if (!avail) desc = esc(tx('qty')) + ' ' + num(q.min, 0) + ' – ' + num(q.max, 0);
    else desc = esc(tx('qty')) + ' ' + num(q.min, 0) + ' – ' + num(q.max, 0) + ' · ' + (q.verified ? '<span class="sl-ok">' + esc(tx('ok')) + '</span>' : '<span class="sl-nv">' + esc(tx('nv')) + '</span>');
    return '<div class="sl-row"><div><span class="sl-qn">' + esc(tier.name) + '</span><span class="sl-qd">' + desc + '</span></div>' +
      '<div class="sl-pr">' + num(q.price, 2) + ' $<small>' + esc(tx('per')) + '</small></div>' +
      (avail ? '<button type="button" class="btn btn-primary sl-go" data-sl-order="' + esc(pid + '|' + s.type + '|' + tier.id) + '" aria-label="' + esc(tx('order') + ' ' + svcLabel(pid, s) + ' ' + tier.name) + '">' + esc(tx('order')) + '</button>' : '<span class="sl-na">' + esc(isPaused() && q.available ? tx('susp') : tx('na')) + '</span>') + '</div>';
  }
  function renderPanel() {
    var el = document.getElementById('sl-panel'); if (!el) return;
    var show = S.mode === 'all';
    el.hidden = !show;
    var search = document.getElementById('platform-search'), grid = document.getElementById('platform-grid'), empty = grid && grid.parentElement ? grid.parentElement.querySelector('.platform-search-empty') : null;
    if (search) search.style.display = show ? 'none' : '';
    if (grid) grid.style.display = show ? 'none' : '';
    if (empty) empty.style.display = show ? 'none' : '';
    var sub = document.querySelector('#view-services [data-i18n="platforms_pick_sub"]'); if (sub) sub.style.display = show ? 'none' : '';
    if (!show) return;
    if (S.err === 'guest') {
      el.innerHTML = '<div class="sl-login"><p>' + esc(tx('login')) + '</p><button type="button" class="btn btn-primary" data-sl-login="1">' + esc(tx('loginBtn')) + '</button></div>';
      return;
    }
    var d = S.data;
    if (!d) { el.innerHTML = '<p class="sl-empty">' + esc(tx('load')) + '</p>'; return; }
    if (!document.getElementById('sl-q')) {
      el.innerHTML = '<div id="sl-chips" class="sl-chips"></div><input type="search" id="sl-q" class="text-input sl-q" autocomplete="off" placeholder="' + esc(tx('search')) + '" aria-label="' + esc(tx('search')) + '"><div id="sl-list"></div><div id="sl-more"></div><p class="sl-note">' + esc(tx('note')) + '</p>';
    }
    var chips = document.getElementById('sl-chips');
    chips.innerHTML = '<button type="button" class="sl-chip" data-sl-plat="" aria-pressed="' + (S.plat === '') + '">' + esc(tx('every')) + '</button>' +
      d.platforms.filter(function (p) { return visibleServices(p).length; }).map(function (p) { return '<button type="button" class="sl-chip" data-sl-plat="' + esc(p.id) + '" aria-pressed="' + (S.plat === p.id) + '">' + esc(platName(p.id, p.name)) + '</button>'; }).join('');
    renderList();
  }
  function renderList() {
    var list = document.getElementById('sl-list'), d = S.data; if (!list || !d) return;
    var q = S.q.trim().toLowerCase(), out = '';
    d.platforms.forEach(function (p) {
      if (S.plat && S.plat !== p.id) return;
      var pn = platName(p.id, p.name), services = visibleServices(p).filter(function (s) { return !q || (svcLabel(p.id, s) + ' ' + pn).toLowerCase().indexOf(q) >= 0; });
      if (!services.length) return;
      out += '<div class="sl-p"><span class="sl-ico">' + platIcon(p.id) + '</span><h3>' + esc(pn) + '</h3></div>' +
        services.map(function (s) {
          return '<div class="sl-svc"><div class="sl-sh"><div><h4>' + esc(svcLabel(p.id, s)) + '</h4><p class="sl-hint">' + esc(tx(linkKind(s.type) === 'profile' ? 'h_profile' : 'h_content')) + '</p></div>' +
            '<button type="button" class="sl-det" data-sl-detail="' + esc(p.id + '|' + s.type) + '" aria-haspopup="dialog">' + esc(tx('det')) + '</button></div>' +
            QUALITY_TIERS.map(function (t) { return rowHtml(p.id, s, t); }).join('') + '</div>';
        }).join('');
    });
    list.innerHTML = out || '<p class="sl-empty">' + esc(tx('none')) + '</p>';
    renderMore();
  }
  /* Raccourcis vers les packages à prix fixe (formulaire de commande) et vers la Monétisation : mêmes prix que le reste de l'application. */
  function renderMore() {
    var el = document.getElementById('sl-more'), d = S.data; if (!el || !d) return;
    if (S.q.trim()) { el.innerHTML = ''; return; }
    var rows = '';
    d.platforms.forEach(function (p) {
      if (S.plat && S.plat !== p.id) return;
      var bl = (typeof BUNDLES !== 'undefined' && BUNDLES[p.id]) || [];
      if (!bl.length || typeof bundlePrice !== 'function') return;
      var min = Math.min.apply(null, bl.map(function (b) { return bundlePrice(p.id, b); }));
      if (!isFinite(min) || min <= 0) return;
      rows += '<div class="sl-mr"><div><b>' + esc(platName(p.id, p.name)) + '</b><span>' + esc(tx('pkn', { n: bl.length, p: num(min, 2) })) + '</span></div><button type="button" class="btn btn-outline sl-sm" data-sl-pkg="' + esc(p.id) + '">' + esc(tx('see')) + '</button></div>';
    });
    var h = rows ? '<div class="sl-more"><h4>' + esc(tx('pk')) + '</h4>' + rows + '</div>' : '';
    if (!S.plat && typeof showMonetization === 'function' && typeof MONETIZATION_SERVICES !== 'undefined' && MONETIZATION_SERVICES.length) {
      h += '<div class="sl-more"><h4>' + esc(tx('mon')) + '</h4><div class="sl-mr"><div><span>' + esc(tx('monSub')) + '</span></div><button type="button" class="btn btn-outline sl-sm" data-sl-mon="1">' + esc(tx('open')) + '</button></div></div>';
    }
    el.innerHTML = h;
  }
  function renderAll() { if (S.sheet) renderSheet(true); if (!ensureBox()) return; renderBar(); renderTabs(); renderPanel(); }

  /* ---------- fiche détaillée d'un service ---------- */
  /* Uniquement des informations vraies et vérifiables : ce que fait le service, le lien demandé, les quantités et prix (lecture en direct),
     un calcul de prix, ce qui se passe après la commande. Jamais le fournisseur, un identifiant, un coût, un délai ou une garantie inventés. */
  function linkKind(type) { return type === 'followers' ? 'profile' : 'content'; }
  function findSvc(pid, type) {
    var d = S.data; if (!d) return null;
    var p = d.platforms.filter(function (x) { return x.id === pid; })[0]; if (!p) return null;
    var sv = p.services.filter(function (x) { return x.type === type; })[0];
    return sv ? { p: p, s: sv } : null;
  }
  function tierList(s) { return QUALITY_TIERS.filter(function (t) { var q = s.qualities[t.id]; return q && (q.available || !liveMode()); }); }
  function money(qty, price) { return Number((qty / 1000 * price).toFixed(2)); }
  function calcHtml(s, qty) {
    return tierList(s).map(function (t) {
      var q = s.qualities[t.id], ok = isFinite(qty) && qty >= q.min && qty <= q.max;
      return '<div class="sl-ct"><span>' + esc(t.name) + '</span>' + (ok ? '<b>' + num(money(qty, q.price), 2) + ' $</b>' : '<b class="bad">' + esc(tx('calcBad', { a: num(q.min, 0), b: num(q.max, 0) })) + '</b>') + '</div>';
    }).join('');
  }
  function sheetBody(pid, type, qtyKeep) {
    var f = findSvc(pid, type); if (!f) return '';
    var s = f.s, tiers = tierList(s), first = tiers.length ? s.qualities[tiers[0].id] : null;
    var kind = linkKind(type), dk = 'd_' + type, label = svcLabel(pid, s);
    var qty = qtyKeep != null && qtyKeep !== '' ? Number(qtyKeep) : (first ? Math.min(Math.max(1000, first.min), first.max) : 1000);
    var refundKey = S.data && S.data.summary && S.data.summary.refund === true ? 'a2r' : 'a2m';
    return '<div class="sl-sh-head"><span class="sl-ico">' + platIcon(pid) + '</span><div><p class="sl-sh-net">' + esc(platName(pid, f.p.name)) + '</p><h3 id="sl-sheet-t">' + esc(label) + '</h3></div>' +
      '<button type="button" class="sl-x" data-sl-close="1" aria-label="' + esc(tx('close')) + '">&times;</button></div>' +
      '<div class="sl-sec"><h5>' + esc(tx('what')) + '</h5><p>' + esc(L()[dk] || DICT.fr[dk] || tx('d_other')) + '</p></div>' +
      '<div class="sl-sec"><h5>' + esc(tx('linkT')) + '</h5><p>' + esc(tx(kind === 'profile' ? 'l_profile' : 'l_content')) + '</p><p class="sl-mut">' + esc(tx('l_public')) + '</p></div>' +
      '<div class="sl-sec"><h5>' + esc(tx('pqT')) + '</h5><div class="sl-svc">' + tiers.map(function (t) { return rowHtml(pid, s, t); }).join('') + '</div><p class="sl-mut" style="margin-top:8px">' + esc(tx('tiers')) + '</p></div>' +
      '<div class="sl-sec"><h5>' + esc(tx('calcT')) + '</h5><label for="sl-calc" class="sl-mut" style="display:block">' + esc(tx('calcQ')) + '</label>' +
      '<input type="number" inputmode="numeric" id="sl-calc" class="text-input sl-cin" min="' + (first ? first.min : 1) + '" max="' + (first ? first.max : 1000000) + '" step="1" value="' + esc(isFinite(qty) ? String(qty) : '') + '">' +
      '<div id="sl-calc-out" aria-live="polite">' + calcHtml(s, qty) + '</div></div>' +
      '<div class="sl-sec"><h5>' + esc(tx('afterT')) + '</h5><ul class="sl-steps"><li>' + esc(tx('a1')) + '</li><li>' + esc(tx(refundKey)) + '</li><li>' + esc(tx('a3')) + '</li></ul></div>';
  }
  function sheetEl() { return document.getElementById('sl-sheet'); }
  function closeSheet() {
    var el = sheetEl(), bk = document.getElementById('sl-back');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    if (bk && bk.parentNode) bk.parentNode.removeChild(bk);
    document.removeEventListener('keydown', onSheetKey, true);
    try { document.body.style.overflow = S.bodyOv || ''; } catch (e) { /* sans effet */ }
    var back = S.sheet && S.sheet.from; S.sheet = null;
    if (back && back.focus && document.contains(back)) { try { back.focus(); } catch (e) { /* ancien navigateur */ } }
  }
  function onSheetKey(e) {
    var el = sheetEl(); if (!el) return;
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.slice.call(el.querySelectorAll('button:not([disabled]),input,[href]')).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  }
  function renderSheet(keep) {
    var el = sheetEl(); if (!el || !S.sheet) return;
    var cur = keep ? document.getElementById('sl-calc') : null;
    el.innerHTML = sheetBody(S.sheet.pid, S.sheet.type, cur ? cur.value : null);
    if (keep && cur) { var n = document.getElementById('sl-calc'); if (n && document.activeElement !== n) { /* le curseur reste où il était pour l'utilisateur */ } }
  }
  function openSheet(pid, type, from) {
    if (!S.data) { S.data = localData(); S.local = true; refresh(); }
    if (!findSvc(pid, type)) return;
    closeSheet();
    injectCss();
    S.sheet = { pid: pid, type: type, from: from || null };
    var bk = document.createElement('div'); bk.id = 'sl-back'; bk.className = 'sl-back'; bk.setAttribute('data-sl-close', '1');
    var el = document.createElement('div'); el.id = 'sl-sheet'; el.className = 'sl-sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'sl-sheet-t'); el.tabIndex = -1;
    el.innerHTML = sheetBody(pid, type, null);
    document.body.appendChild(bk); document.body.appendChild(el);
    try { S.bodyOv = document.body.style.overflow; document.body.style.overflow = 'hidden'; } catch (e) { /* sans effet */ }
    bk.addEventListener('click', closeSheet);
    el.addEventListener('click', onClick);
    el.addEventListener('input', onSheetInput);
    document.addEventListener('keydown', onSheetKey, true);
    var x = el.querySelector('.sl-x'); if (x && x.focus) { try { x.focus(); } catch (e) { /* ancien navigateur */ } }
  }
  function onSheetInput(e) {
    if (!e.target || e.target.id !== 'sl-calc' || !S.sheet) return;
    var f = findSvc(S.sheet.pid, S.sheet.type), out = document.getElementById('sl-calc-out'); if (!f || !out) return;
    out.innerHTML = calcHtml(f.s, e.target.value === '' ? NaN : Number(e.target.value));
  }
  /* Dans le formulaire de commande : un lien « Détails de ce service » sous le choix du service. */
  function injectOrderDetail() {
    var sel = document.getElementById('order-service-select'); if (!sel || !sel.parentNode) return;
    var b = document.getElementById('sl-odet');
    if (!b) {
      injectCss();
      b = document.createElement('button'); b.type = 'button'; b.id = 'sl-odet'; b.className = 'sl-odet'; b.setAttribute('aria-haspopup', 'dialog');
      sel.parentNode.insertBefore(b, sel.nextSibling);
      b.addEventListener('click', function () {
        var pid = typeof selectedPlatformId !== 'undefined' ? selectedPlatformId : '';
        var list = (typeof SERVICE_CATALOG !== 'undefined' && SERVICE_CATALOG[pid]) || [];
        var sv = list[parseInt(sel.value || '0', 10)];
        if (pid && sv) openSheet(pid, sv.type, b);
      });
    }
    b.textContent = tx('odet');
  }

  /* ---------- actions ---------- */
  function order(pid, type, tier) {
    closeSheet();
    if (guest()) { if (typeof openAuth === 'function') openAuth('register'); return; }
    if (typeof openOrderForm !== 'function') return;
    openOrderForm(pid);
    var idx = -1; ((typeof SERVICE_CATALOG !== 'undefined' && SERVICE_CATALOG[pid]) || []).forEach(function (s, i) { if (s.type === type) idx = i; });
    var sel = document.getElementById('order-service-select');
    if (idx >= 0 && sel) sel.value = String(idx);
    if (typeof selectQuality === 'function') selectQuality(tier); else if (typeof onOrderInputChange === 'function') onOrderInputChange();
    var qty = document.getElementById('order-qty'); if (qty && qty.focus) { try { qty.focus({ preventScroll: true }); } catch (e) { /* ancien navigateur */ } }
  }
  function onClick(e) {
    var t = e.target, b;
    if ((b = t.closest('[data-sl-detail]'))) { var dd = b.getAttribute('data-sl-detail').split('|'); openSheet(dd[0], dd[1], b); return; }
    if (t.closest('[data-sl-close]')) { closeSheet(); return; }
    if ((b = t.closest('[data-sl-order]'))) { var a = b.getAttribute('data-sl-order').split('|'); order(a[0], a[1], a[2]); return; }
    if ((b = t.closest('[data-sl-tab]'))) { S.mode = b.getAttribute('data-sl-tab'); renderTabs(); renderPanel(); if (S.mode === 'all' && (!S.data || Date.now() - S.at > STALE_MS)) refresh(); return; }
    if ((b = t.closest('[data-sl-plat]'))) { S.plat = b.getAttribute('data-sl-plat'); renderPanel(); return; }
    if ((b = t.closest('[data-sl-pkg]'))) {
      var pid = b.getAttribute('data-sl-pkg');
      if (guest()) { if (typeof openAuth === 'function') openAuth('register'); return; }
      if (typeof openOrderForm === 'function') { openOrderForm(pid); setTimeout(function () { var bx = document.getElementById('bundles-box'); if (bx && bx.scrollIntoView && !bx.classList.contains('hidden')) { try { bx.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (er) { /* ancien navigateur */ } } }, 120); }
      return;
    }
    if (t.closest('[data-sl-mon]')) { if (guest()) { if (typeof openAuth === 'function') openAuth('register'); return; } if (typeof showMonetization === 'function') showMonetization(); return; }
    if (t.closest('[data-sl-refresh]')) { refresh(); return; }
    if (t.closest('[data-sl-login]')) { if (typeof openAuth === 'function') openAuth('login'); }
  }
  function onInput(e) { if (e.target && e.target.id === 'sl-q') { S.q = e.target.value || ''; renderList(); } }
  function visible() { var v = document.getElementById('view-services'); return !!v && !v.classList.contains('hidden') && document.visibilityState !== 'hidden'; }
  function onShow() {
    if (!ensureBox()) return;
    renderAll();
    if (!S.data || Date.now() - S.at > STALE_MS) refresh();
    tick();
    if (!S.started) {
      S.started = true;
      setInterval(function () { if (visible() && !S.loading) refresh(); }, POLL_MS);
      document.addEventListener('visibilitychange', function () { if (visible() && Date.now() - S.at > STALE_MS) refresh(); });
    }
  }

  /* showServices() est enveloppée, jamais remplacée : l'écran d'origine (grille des réseaux) s'affiche toujours d'abord. */
  function wrap() {
    if (typeof window.showServices !== 'function' || window.showServices.__sl) return typeof window.showServices === 'function';
    var orig = window.showServices;
    var w = function () { var r = orig.apply(this, arguments); try { onShow(); } catch (e) { /* l'écran d'origine reste utilisable */ } return r; };
    w.__sl = true; window.showServices = w;
    return true;
  }
  /* openOrderForm() est enveloppée, jamais remplacée : le formulaire d'origine s'affiche d'abord, puis on ajoute le lien « Détails de ce service ». */
  function wrapForm() {
    if (typeof window.openOrderForm !== 'function' || window.openOrderForm.__sl) return typeof window.openOrderForm === 'function';
    var orig = window.openOrderForm;
    var w = function () { var r = orig.apply(this, arguments); try { injectOrderDetail(); } catch (e) { /* le formulaire d'origine reste utilisable */ } return r; };
    w.__sl = true; window.openOrderForm = w;
    return true;
  }
  if (!wrap()) { var n = 0, iv = setInterval(function () { if (wrap() || ++n > 40) clearInterval(iv); }, 300); }
  if (!wrapForm()) { var n2 = 0, iv2 = setInterval(function () { if (wrapForm() || ++n2 > 40) clearInterval(iv2); }, 300); }
  window.cnServicesLive = { refresh: refresh, state: S };
})();
