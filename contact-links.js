/* Coeurnoh Universe — Liens de contact (outil « Liens de contact », chargé à la demande par toolbox-pro.js).
   Fabrique un lien de contact propre pour WhatsApp, Telegram, Messenger, Instagram, Facebook, TikTok, YouTube, LinkedIn, X,
   Snapchat, Pinterest, SMS, e-mail et appel. Ce que chaque plateforme permet VRAIMENT :
     - message prérempli : WhatsApp (wa.me), SMS, e-mail ;
     - ouvre la messagerie SANS texte prérempli : Telegram, Messenger, Instagram (limite de la plateforme) ;
     - ouvre le profil ou la page : Facebook, TikTok, YouTube, LinkedIn, X, Snapchat, Pinterest.
   L'outil l'écrit clairement à l'écran : il ne promet jamais ce qu'une plateforme ne fait pas.
   + bibliothèque de messages prêts (17 catégories, fr / en / es / pt) à personnaliser, modifier, copier, partager,
   + liens enregistrés sur l'appareil (modifier, supprimer, copier, QR), 20 au maximum.
   Aucun appel réseau, aucune donnée envoyée : tout reste dans le téléphone. */
(function (root) {
  'use strict';
  var LANGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  var PLAT = [
    { id: 'whatsapp', cap: 'pre', kind: 'phone' }, { id: 'telegram', cap: 'dm', kind: 'handle' }, { id: 'messenger', cap: 'dm', kind: 'handle' },
    { id: 'instagram', cap: 'dm', kind: 'handle' }, { id: 'facebook', cap: 'prof', kind: 'handle' }, { id: 'tiktok', cap: 'prof', kind: 'handle' },
    { id: 'youtube', cap: 'prof', kind: 'handle' }, { id: 'linkedin', cap: 'prof', kind: 'handle' }, { id: 'x', cap: 'prof', kind: 'handle' },
    { id: 'snapchat', cap: 'prof', kind: 'handle' }, { id: 'pinterest', cap: 'prof', kind: 'handle' }, { id: 'sms', cap: 'pre', kind: 'phone' },
    { id: 'email', cap: 'pre', kind: 'email' }, { id: 'call', cap: 'none', kind: 'phone' }
  ];
  var NAMES = { whatsapp: 'WhatsApp', telegram: 'Telegram', messenger: 'Messenger', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', x: 'X', snapchat: 'Snapchat', pinterest: 'Pinterest' };
  // Les textes de l'outil : [fr, en, es, it, pt, de]. Le swahili reprend l'anglais, le lingala le français.
  var U = {
    title: ['Liens de contact', 'Contact links', 'Enlaces de contacto', 'Link di contatto', 'Links de contacto', 'Kontaktlinks'],
    pick: ['Plateforme', 'Platform', 'Plataforma', 'Piattaforma', 'Plataforma', 'Plattform'],
    p_sms: ['SMS', 'SMS', 'SMS', 'SMS', 'SMS', 'SMS'], p_email: ['E-mail', 'Email', 'Correo', 'E-mail', 'E-mail', 'E-Mail'], p_call: ['Appel', 'Call', 'Llamada', 'Chiamata', 'Chamada', 'Anruf'],
    cap_pre: ['Message prérempli pris en charge : la personne clique et ton message est déjà écrit.', 'Pre-filled message supported: the person taps and your message is already written.', 'Mensaje prellenado compatible: la persona toca y tu mensaje ya está escrito.', 'Messaggio precompilato supportato: la persona tocca e il tuo messaggio è già scritto.', 'Mensagem pré-preenchida suportada: a pessoa toca e a tua mensagem já está escrita.', 'Vorausgefüllte Nachricht möglich: Wer tippt, sieht deine Nachricht schon geschrieben.'],
    cap_dm: ['Ouvre ta messagerie. Cette plateforme n\'accepte pas de texte prérempli (limite de la plateforme) : ajoute aussi un lien WhatsApp pour un message déjà écrit.', 'Opens your inbox. This platform does not accept pre-filled text (platform limit): also add a WhatsApp link for a ready-written message.', 'Abre tu mensajería. Esta plataforma no admite texto prellenado (límite de la plataforma): añade también un enlace de WhatsApp para un mensaje ya escrito.', 'Apre la tua messaggistica. Questa piattaforma non accetta testo precompilato (limite della piattaforma): aggiungi anche un link WhatsApp per un messaggio già scritto.', 'Abre a tua mensagem. Esta plataforma não aceita texto pré-preenchido (limite da plataforma): adiciona também um link do WhatsApp para uma mensagem já escrita.', 'Öffnet dein Postfach. Diese Plattform erlaubt keinen vorausgefüllten Text (Grenze der Plattform): füge zusätzlich einen WhatsApp-Link für eine fertige Nachricht hinzu.'],
    cap_prof: ['Ouvre ton profil ou ta page. Cette plateforme ne permet pas de message prérempli (limite de la plateforme) : ajoute aussi un lien WhatsApp pour être contacté avec un message déjà écrit.', 'Opens your profile or page. This platform does not allow a pre-filled message (platform limit): also add a WhatsApp link to be contacted with a ready-written message.', 'Abre tu perfil o página. Esta plataforma no permite mensaje prellenado (límite de la plataforma): añade también un enlace de WhatsApp para que te escriban con un mensaje ya escrito.', 'Apre il tuo profilo o la tua pagina. Questa piattaforma non permette un messaggio precompilato (limite della piattaforma): aggiungi anche un link WhatsApp per essere contattato con un messaggio già scritto.', 'Abre o teu perfil ou página. Esta plataforma não permite mensagem pré-preenchida (limite da plataforma): adiciona também um link do WhatsApp para seres contactado com uma mensagem já escrita.', 'Öffnet dein Profil oder deine Seite. Diese Plattform erlaubt keine vorausgefüllte Nachricht (Grenze der Plattform): füge zusätzlich einen WhatsApp-Link hinzu, damit man dich mit fertiger Nachricht kontaktieren kann.'],
    cap_none: ['Ouvre l\'application Téléphone avec ton numéro prêt à composer.', 'Opens the Phone app with your number ready to dial.', 'Abre la app Teléfono con tu número listo para marcar.', 'Apre l\'app Telefono con il tuo numero pronto da chiamare.', 'Abre a app Telefone com o teu número pronto a marcar.', 'Öffnet die Telefon-App mit deiner Nummer zum Wählen.'],
    handle: ['Nom d\'utilisateur ou lien du profil', 'Username or profile link', 'Nombre de usuario o enlace del perfil', 'Nome utente o link del profilo', 'Nome de utilizador ou link do perfil', 'Benutzername oder Profillink'],
    handle_ph: ['@ton_nom ou lien complet', '@your_name or full link', '@tu_nombre o enlace completo', '@tuo_nome o link completo', '@teu_nome ou link completo', '@dein_name oder ganzer Link'],
    email_l: ['Adresse e-mail', 'Email address', 'Correo electrónico', 'Indirizzo e-mail', 'Endereço de e-mail', 'E-Mail-Adresse'],
    subject: ['Objet (facultatif)', 'Subject (optional)', 'Asunto (opcional)', 'Oggetto (facoltativo)', 'Assunto (opcional)', 'Betreff (optional)'],
    err_handle: ['Ce nom ou ce lien ne correspond pas à {0}. Vérifie l\'orthographe (sans espaces).', 'This name or link does not match {0}. Check the spelling (no spaces).', 'Este nombre o enlace no corresponde a {0}. Revisa la ortografía (sin espacios).', 'Questo nome o link non corrisponde a {0}. Controlla l\'ortografia (senza spazi).', 'Este nome ou link não corresponde a {0}. Verifica a ortografia (sem espaços).', 'Dieser Name oder Link passt nicht zu {0}. Prüfe die Schreibweise (ohne Leerzeichen).'],
    err_email: ['Cette adresse e-mail n\'est pas valide.', 'This email address is not valid.', 'Este correo no es válido.', 'Questo indirizzo e-mail non è valido.', 'Este e-mail não é válido.', 'Diese E-Mail-Adresse ist ungültig.'],
    empty: ['Remplis le champ ci-dessus pour créer ton lien.', 'Fill in the field above to create your link.', 'Rellena el campo de arriba para crear tu enlace.', 'Compila il campo qui sopra per creare il tuo link.', 'Preenche o campo acima para criar o teu link.', 'Fülle das Feld oben aus, um deinen Link zu erstellen.'],
    msg: ['Message', 'Message', 'Mensaje', 'Messaggio', 'Mensagem', 'Nachricht'],
    msg_ph: ['Écris ton message ou choisis-en un dans la bibliothèque ci-dessous.', 'Write your message or pick one from the library below.', 'Escribe tu mensaje o elige uno de la biblioteca de abajo.', 'Scrivi il tuo messaggio o sceglilo dalla libreria qui sotto.', 'Escreve a tua mensagem ou escolhe uma da biblioteca abaixo.', 'Schreibe deine Nachricht oder wähle eine aus der Bibliothek unten.'],
    catl: ['Catégorie', 'Category', 'Categoría', 'Categoria', 'Categoria', 'Kategorie'],
    lib: ['Bibliothèque de messages prêts', 'Ready-made message library', 'Biblioteca de mensajes listos', 'Libreria di messaggi pronti', 'Biblioteca de mensagens prontas', 'Bibliothek fertiger Nachrichten'],
    lib_hint: ['Choisis une catégorie, personnalise, puis touche un modèle : il se place dans ton message (tu peux encore le modifier).', 'Pick a category, personalise, then tap a template: it goes into your message (you can still edit it).', 'Elige una categoría, personaliza y toca un modelo: pasa a tu mensaje (aún puedes editarlo).', 'Scegli una categoria, personalizza e tocca un modello: finisce nel tuo messaggio (puoi ancora modificarlo).', 'Escolhe uma categoria, personaliza e toca num modelo: passa para a tua mensagem (ainda a podes editar).', 'Wähle eine Kategorie, passe an und tippe eine Vorlage: sie landet in deiner Nachricht (du kannst sie noch ändern).'],
    mlang: ['Langue du message', 'Message language', 'Idioma del mensaje', 'Lingua del messaggio', 'Idioma da mensagem', 'Sprache der Nachricht'],
    fields: ['Personnaliser les modèles', 'Personalise the templates', 'Personalizar los modelos', 'Personalizza i modelli', 'Personalizar os modelos', 'Vorlagen anpassen'],
    f_nom: ['Nom du client', 'Customer name', 'Nombre del cliente', 'Nome del cliente', 'Nome do cliente', 'Name des Kunden'],
    f_entreprise: ['Ton nom ou ton entreprise', 'Your name or company', 'Tu nombre o empresa', 'Il tuo nome o azienda', 'O teu nome ou empresa', 'Dein Name oder Unternehmen'],
    f_produit: ['Produit ou service', 'Product or service', 'Producto o servicio', 'Prodotto o servizio', 'Produto ou serviço', 'Produkt oder Dienst'],
    f_prix: ['Prix (ex. 25 $)', 'Price (e.g. $25)', 'Precio (p. ej. 25 $)', 'Prezzo (es. 25 $)', 'Preço (ex. 25 $)', 'Preis (z. B. 25 $)'],
    f_date: ['Date ou heure', 'Date or time', 'Fecha u hora', 'Data o ora', 'Data ou hora', 'Datum oder Uhrzeit'],
    f_ville: ['Ville', 'City', 'Ciudad', 'Città', 'Cidade', 'Stadt'],
    use: ['Utiliser', 'Use', 'Usar', 'Usa', 'Usar', 'Nutzen'],
    none: ['Aucun modèle pour cette langue.', 'No template for this language.', 'Ningún modelo en este idioma.', 'Nessun modello per questa lingua.', 'Nenhum modelo neste idioma.', 'Keine Vorlage in dieser Sprache.'],
    link: ['Ton lien', 'Your link', 'Tu enlace', 'Il tuo link', 'O teu link', 'Dein Link'],
    preview: ['Aperçu avant publication', 'Preview before publishing', 'Vista previa antes de publicar', 'Anteprima prima della pubblicazione', 'Pré-visualização antes de publicar', 'Vorschau vor dem Veröffentlichen'],
    click_does: ['Au clic : {0}', 'On tap: {0}', 'Al tocar: {0}', 'Al tocco: {0}', 'Ao tocar: {0}', 'Beim Tippen: {0}'],
    share: ['Partager', 'Share', 'Compartir', 'Condividi', 'Partilhar', 'Teilen'],
    qr: ['QR code du lien', 'QR code of the link', 'Código QR del enlace', 'QR code del link', 'Código QR do link', 'QR-Code des Links'],
    copymsg: ['Copier le message', 'Copy the message', 'Copiar el mensaje', 'Copia il messaggio', 'Copiar a mensagem', 'Nachricht kopieren'],
    sharemsg: ['Partager le message', 'Share the message', 'Compartir el mensaje', 'Condividi il messaggio', 'Partilhar a mensagem', 'Nachricht teilen'],
    save: ['Enregistrer ce lien', 'Save this link', 'Guardar este enlace', 'Salva questo link', 'Guardar este link', 'Link speichern'],
    update: ['Mettre à jour ce lien', 'Update this link', 'Actualizar este enlace', 'Aggiorna questo link', 'Atualizar este link', 'Link aktualisieren'],
    cancel: ['Annuler la modification', 'Cancel editing', 'Cancelar la edición', 'Annulla la modifica', 'Cancelar a edição', 'Bearbeitung abbrechen'],
    label: ['Nom du lien (ex. Boutique, Commandes)', 'Link name (e.g. Shop, Orders)', 'Nombre del enlace (p. ej. Tienda, Pedidos)', 'Nome del link (es. Negozio, Ordini)', 'Nome do link (ex. Loja, Pedidos)', 'Linkname (z. B. Shop, Bestellungen)'],
    saved_t: ['Mes liens enregistrés', 'My saved links', 'Mis enlaces guardados', 'I miei link salvati', 'Os meus links guardados', 'Meine gespeicherten Links'],
    saved_none: ['Aucun lien enregistré pour le moment.', 'No saved links yet.', 'Aún no hay enlaces guardados.', 'Nessun link salvato per ora.', 'Ainda não há links guardados.', 'Noch keine gespeicherten Links.'],
    saved_ok: ['Lien enregistré.', 'Link saved.', 'Enlace guardado.', 'Link salvato.', 'Link guardado.', 'Link gespeichert.'],
    upd_ok: ['Lien mis à jour.', 'Link updated.', 'Enlace actualizado.', 'Link aggiornato.', 'Link atualizado.', 'Link aktualisiert.'],
    del_ok: ['Lien supprimé.', 'Link deleted.', 'Enlace eliminado.', 'Link eliminato.', 'Link eliminado.', 'Link gelöscht.'],
    full: ['Tu as déjà 20 liens enregistrés : supprime-en un pour en ajouter.', 'You already have 20 saved links: delete one to add another.', 'Ya tienes 20 enlaces guardados: elimina uno para añadir otro.', 'Hai già 20 link salvati: eliminane uno per aggiungerne un altro.', 'Já tens 20 links guardados: elimina um para adicionar outro.', 'Du hast schon 20 gespeicherte Links: lösche einen, um einen neuen hinzuzufügen.'],
    edit: ['Modifier', 'Edit', 'Editar', 'Modifica', 'Editar', 'Bearbeiten'],
    del: ['Supprimer', 'Delete', 'Eliminar', 'Elimina', 'Eliminar', 'Löschen'],
    copyall: ['Copier tous mes liens', 'Copy all my links', 'Copiar todos mis enlaces', 'Copia tutti i miei link', 'Copiar todos os meus links', 'Alle meine Links kopieren'],
    allhead: ['Mes liens de contact', 'My contact links', 'Mis enlaces de contacto', 'I miei link di contatto', 'Os meus links de contacto', 'Meine Kontaktlinks'],
    stored: ['Ces liens restent sur ton téléphone (rien n\'est envoyé sur internet).', 'These links stay on your phone (nothing is sent online).', 'Estos enlaces se quedan en tu teléfono (no se envía nada por internet).', 'Questi link restano sul tuo telefono (nulla viene inviato online).', 'Estes links ficam no teu telefone (nada é enviado pela internet).', 'Diese Links bleiben auf deinem Telefon (nichts wird online gesendet).']
  };
  var CATS = ['sale', 'order', 'inquiry', 'service', 'booking', 'appointment', 'advert', 'marketing', 'collab', 'partner', 'company', 'complaint', 'payment', 'delivery', 'tracking', 'welcome', 'prospect'];
  var CAT_N = {
    sale: ['Vente de produits', 'Product sales', 'Venta de productos', 'Vendita di prodotti', 'Venda de produtos', 'Produktverkauf'],
    order: ['Achat et commande', 'Buying and ordering', 'Compra y pedido', 'Acquisto e ordine', 'Compra e encomenda', 'Kauf und Bestellung'],
    inquiry: ['Demande de renseignements', 'Information request', 'Solicitud de información', 'Richiesta di informazioni', 'Pedido de informações', 'Informationsanfrage'],
    service: ['Service client', 'Customer service', 'Servicio al cliente', 'Servizio clienti', 'Apoio ao cliente', 'Kundenservice'],
    booking: ['Réservation', 'Booking', 'Reserva', 'Prenotazione', 'Reserva', 'Reservierung'],
    appointment: ['Rendez-vous', 'Appointment', 'Cita', 'Appuntamento', 'Marcação', 'Termin'],
    advert: ['Publicité', 'Advertising', 'Publicidad', 'Pubblicità', 'Publicidade', 'Werbung'],
    marketing: ['Marketing', 'Marketing', 'Marketing', 'Marketing', 'Marketing', 'Marketing'],
    collab: ['Collaboration', 'Collaboration', 'Colaboración', 'Collaborazione', 'Colaboração', 'Zusammenarbeit'],
    partner: ['Partenariat', 'Partnership', 'Alianza', 'Partnership', 'Parceria', 'Partnerschaft'],
    company: ['Présentation d\'entreprise', 'Company introduction', 'Presentación de empresa', 'Presentazione aziendale', 'Apresentação da empresa', 'Unternehmensvorstellung'],
    complaint: ['Réclamation', 'Complaint', 'Reclamación', 'Reclamo', 'Reclamação', 'Reklamation'],
    payment: ['Confirmation de paiement', 'Payment confirmation', 'Confirmación de pago', 'Conferma di pagamento', 'Confirmação de pagamento', 'Zahlungsbestätigung'],
    delivery: ['Livraison', 'Delivery', 'Entrega', 'Consegna', 'Entrega', 'Lieferung'],
    tracking: ['Suivi de commande', 'Order tracking', 'Seguimiento de pedido', 'Tracciamento ordine', 'Acompanhamento de encomenda', 'Bestellverfolgung'],
    welcome: ['Message de bienvenue', 'Welcome message', 'Mensaje de bienvenida', 'Messaggio di benvenuto', 'Mensagem de boas-vindas', 'Willkommensnachricht'],
    prospect: ['Prospection professionnelle', 'Professional outreach', 'Prospección profesional', 'Prospezione professionale', 'Prospeção profissional', 'Geschäftliche Kontaktaufnahme']
  };
  /* Modèles de messages. {nom} {entreprise} {produit} {prix} {date} {ville} sont remplacés par ce que la personne a rempli ;
     ce qui reste vide apparaît entre crochets [ ] pour qu'on pense à le compléter avant d'envoyer. */
  var MSG = {
    fr: {
      sale: ['Bonjour {nom}, je vous propose {produit} au prix de {prix}. Il est disponible dès maintenant. Souhaitez-vous le réserver ? — {entreprise}',
        'Bonjour ! {produit} est en stock à {prix}. Je peux vous le garder jusqu\'au {date}. Cela vous intéresse ?',
        'Bonjour {nom}, {produit} à {prix} : qualité contrôlée, livraison possible. Répondez-moi ici pour finaliser votre commande.'],
      order: ['Bonjour, je souhaite commander {produit}. Quel est le prix final et le délai de livraison ? Merci.',
        'Bonjour {entreprise}, je confirme ma commande de {produit} pour {prix}. Comment puis-je payer ?',
        'Bonjour, est-il possible de commander {produit} en plusieurs exemplaires ? Merci de m\'indiquer votre meilleur prix.'],
      inquiry: ['Bonjour, je voudrais des informations sur {produit} : disponibilité, prix et conditions. Merci d\'avance.',
        'Bonjour {entreprise}, pouvez-vous m\'envoyer plus de détails (photos, tailles, caractéristiques) sur {produit} ?',
        'Bonjour, seriez-vous disponible pour répondre à quelques questions sur vos services ? Merci.'],
      service: ['Bonjour {nom}, merci d\'avoir contacté {entreprise}. Nous avons bien reçu votre demande et revenons vers vous très vite.',
        'Bonjour {nom}, votre demande concernant {produit} est en cours de traitement. Nous vous tenons informé(e) dès que possible.',
        'Bonjour {nom}, merci pour votre patience. Votre demande est réglée. N\'hésitez pas à nous écrire si besoin. — {entreprise}'],
      booking: ['Bonjour, je voudrais réserver {produit} pour le {date}. Est-ce disponible ? Merci.',
        'Bonjour {entreprise}, pouvez-vous me confirmer la réservation de {produit} le {date} au nom de {nom} ?',
        'Bonjour, je dois modifier ma réservation du {date}. Quelles sont les nouvelles disponibilités ? Merci.'],
      appointment: ['Bonjour {nom}, je vous propose un rendez-vous le {date}. Cette date vous convient-elle ?',
        'Bonjour, je confirme notre rendez-vous du {date}. Merci de me prévenir en cas d\'empêchement. — {entreprise}',
        'Bonjour {nom}, petit rappel : nous avons rendez-vous le {date}. À très bientôt !'],
      advert: ['{entreprise} vous présente {produit} à {prix}. Écrivez-nous pour en savoir plus ou passer commande.',
        'Nouveau chez {entreprise} : {produit}. Offre valable jusqu\'au {date}. Contactez-nous dès maintenant !',
        'Besoin de {produit} ? {entreprise} est à votre service à {ville}. Touchez le lien pour nous écrire directement.'],
      marketing: ['Bonjour {nom}, découvrez notre offre : {produit} à {prix}, valable jusqu\'au {date}. Répondez « OUI » pour en profiter.',
        'Bonjour {nom}, vous nous suivez depuis un moment : voici une offre pensée pour vous, {produit} à {prix}. Intéressé(e) ?',
        'Bonjour {nom}, merci de votre fidélité. Pour vous remercier, profitez de {produit} à {prix} jusqu\'au {date}.'],
      collab: ['Bonjour {nom}, j\'apprécie beaucoup votre travail. J\'aimerais collaborer avec vous sur {produit}. Pouvons-nous en discuter ?',
        'Bonjour, je suis {entreprise}. Nous cherchons un créateur de contenu pour {produit}. Êtes-vous disponible ? Je peux vous envoyer les détails.',
        'Bonjour {nom}, seriez-vous ouvert(e) à une collaboration ? Je vous propose un échange sur {produit}.'],
      partner: ['Bonjour {nom}, {entreprise} souhaiterait explorer un partenariat avec vous autour de {produit}. Auriez-vous quelques minutes le {date} ?',
        'Bonjour, nous cherchons des partenaires à {ville}. Notre offre : {produit}. Puis-je vous présenter notre proposition ?',
        'Bonjour {nom}, suite à notre échange, je confirme notre intérêt pour un partenariat. Je vous envoie une proposition écrite.'],
      company: ['Bonjour, je suis {nom} de {entreprise}, basée à {ville}. Nous proposons {produit}. N\'hésitez pas à nous contacter.',
        'Bonjour, {entreprise} est spécialisée dans {produit}. Nous accompagnons nos clients avec sérieux et réactivité.',
        'Bonjour {nom}, permettez-moi de vous présenter {entreprise} : {produit}. Je reste disponible pour tout échange.'],
      complaint: ['Bonjour {entreprise}, j\'ai reçu {produit} mais il présente un problème. Pouvez-vous me proposer une solution (échange ou remboursement) ?',
        'Bonjour, ma commande de {produit} n\'est pas arrivée à la date prévue ({date}). Pouvez-vous me donner des nouvelles ?',
        'Bonjour, je souhaite signaler un souci avec {produit}. Pouvez-vous me répondre aujourd\'hui ? Merci.'],
      payment: ['Bonjour {nom}, nous confirmons la réception de votre paiement de {prix} pour {produit}. Merci pour votre confiance ! — {entreprise}',
        'Bonjour, j\'ai effectué le paiement de {prix} pour {produit}. Pouvez-vous me confirmer sa réception ? Merci.',
        'Bonjour {nom}, votre paiement de {prix} est bien enregistré. Votre commande sera traitée sous peu.'],
      delivery: ['Bonjour {nom}, votre commande {produit} sera livrée le {date}. Merci de prévoir quelqu\'un pour la réceptionner.',
        'Bonjour, où puis-je récupérer {produit} ? Je suis disponible le {date}. Merci.',
        'Bonjour {nom}, votre livreur est en route et arrivera à {ville} aujourd\'hui. Merci de rester joignable.'],
      tracking: ['Bonjour, pouvez-vous me donner l\'état de ma commande de {produit} ? Merci.',
        'Bonjour {nom}, votre commande de {produit} est en préparation. Livraison prévue : {date}.',
        'Bonjour {nom}, votre colis a été expédié. Il devrait arriver d\'ici le {date}. Dites-moi dès réception !'],
      welcome: ['Bienvenue chez {entreprise} ! Je suis {nom}, ravi(e) de vous accueillir. Comment puis-je vous aider ?',
        'Bonjour et bienvenue ! Merci de nous avoir contactés. Posez-moi vos questions sur {produit}, je vous réponds avec plaisir.',
        'Bonjour {nom}, bienvenue dans la communauté {entreprise} ! Écrivez-nous à tout moment.'],
      prospect: ['Bonjour {nom}, je me permets de vous contacter au nom de {entreprise}. Nous aidons les entreprises de {ville} avec {produit}. Auriez-vous quelques minutes cette semaine ?',
        'Bonjour {nom}, j\'ai découvert votre activité et je pense que {produit} pourrait vous être utile. Puis-je vous envoyer une courte présentation ?',
        'Bonjour {nom}, je reviens vers vous suite à mon message précédent. Seriez-vous disponible le {date} pour un échange rapide ?']
    },
    en: {
      sale: ['Hello {nom}, I\'m offering {produit} at {prix}. It is available right now. Would you like to reserve it? — {entreprise}',
        'Hello! {produit} is in stock at {prix}. I can hold it for you until {date}. Are you interested?',
        'Hello {nom}, {produit} at {prix}: quality checked, delivery possible. Reply here to finalise your order.'],
      order: ['Hello, I would like to order {produit}. What is the final price and the delivery time? Thank you.',
        'Hello {entreprise}, I confirm my order of {produit} for {prix}. How can I pay?',
        'Hello, can I order several units of {produit}? Please let me know your best price.'],
      inquiry: ['Hello, I would like some information about {produit}: availability, price and conditions. Thank you in advance.',
        'Hello {entreprise}, could you send me more details (photos, sizes, features) about {produit}?',
        'Hello, would you be available to answer a few questions about your services? Thank you.'],
      service: ['Hello {nom}, thank you for contacting {entreprise}. We have received your request and will get back to you very soon.',
        'Hello {nom}, your request about {produit} is being processed. We will keep you informed as soon as possible.',
        'Hello {nom}, thank you for your patience. Your request is resolved. Feel free to write to us if you need anything. — {entreprise}'],
      booking: ['Hello, I would like to book {produit} for {date}. Is it available? Thank you.',
        'Hello {entreprise}, could you confirm the booking of {produit} on {date} under the name {nom}?',
        'Hello, I need to change my booking of {date}. What are the new availabilities? Thank you.'],
      appointment: ['Hello {nom}, I suggest an appointment on {date}. Does that date suit you?',
        'Hello, I confirm our appointment on {date}. Please let me know if you cannot make it. — {entreprise}',
        'Hello {nom}, a quick reminder: we have an appointment on {date}. See you soon!'],
      advert: ['{entreprise} presents {produit} at {prix}. Write to us to learn more or to order.',
        'New at {entreprise}: {produit}. Offer valid until {date}. Contact us now!',
        'Need {produit}? {entreprise} is at your service in {ville}. Tap the link to write to us directly.'],
      marketing: ['Hello {nom}, discover our offer: {produit} at {prix}, valid until {date}. Reply "YES" to take advantage of it.',
        'Hello {nom}, you have been following us for a while: here is an offer made for you, {produit} at {prix}. Interested?',
        'Hello {nom}, thank you for your loyalty. To thank you, enjoy {produit} at {prix} until {date}.'],
      collab: ['Hello {nom}, I really appreciate your work. I would love to collaborate with you on {produit}. Can we talk about it?',
        'Hello, I\'m with {entreprise}. We are looking for a content creator for {produit}. Are you available? I can send you the details.',
        'Hello {nom}, would you be open to a collaboration? I would like to discuss {produit} with you.'],
      partner: ['Hello {nom}, {entreprise} would like to explore a partnership with you around {produit}. Would you have a few minutes on {date}?',
        'Hello, we are looking for partners in {ville}. Our offer: {produit}. May I present our proposal?',
        'Hello {nom}, following our conversation, I confirm our interest in a partnership. I will send you a written proposal.'],
      company: ['Hello, I\'m {nom} from {entreprise}, based in {ville}. We offer {produit}. Feel free to contact us.',
        'Hello, {entreprise} specialises in {produit}. We support our customers with care and responsiveness.',
        'Hello {nom}, allow me to introduce {entreprise}: {produit}. I remain available for any discussion.'],
      complaint: ['Hello {entreprise}, I received {produit} but there is a problem with it. Can you offer a solution (exchange or refund)?',
        'Hello, my order of {produit} did not arrive on the expected date ({date}). Can you give me an update?',
        'Hello, I would like to report an issue with {produit}. Could you reply to me today? Thank you.'],
      payment: ['Hello {nom}, we confirm receipt of your payment of {prix} for {produit}. Thank you for your trust! — {entreprise}',
        'Hello, I have made the payment of {prix} for {produit}. Can you confirm you received it? Thank you.',
        'Hello {nom}, your payment of {prix} is recorded. Your order will be processed shortly.'],
      delivery: ['Hello {nom}, your order {produit} will be delivered on {date}. Please make sure someone can receive it.',
        'Hello, where can I collect {produit}? I am available on {date}. Thank you.',
        'Hello {nom}, your delivery person is on the way and will arrive in {ville} today. Please stay reachable.'],
      tracking: ['Hello, could you tell me the status of my order of {produit}? Thank you.',
        'Hello {nom}, your order of {produit} is being prepared. Expected delivery: {date}.',
        'Hello {nom}, your parcel has been shipped. It should arrive by {date}. Let me know as soon as you receive it!'],
      welcome: ['Welcome to {entreprise}! I\'m {nom}, happy to have you here. How can I help?',
        'Hello and welcome! Thank you for contacting us. Ask me your questions about {produit}, I\'ll gladly answer.',
        'Hello {nom}, welcome to the {entreprise} community! Write to us any time.'],
      prospect: ['Hello {nom}, I am contacting you on behalf of {entreprise}. We help businesses in {ville} with {produit}. Would you have a few minutes this week?',
        'Hello {nom}, I came across your business and I think {produit} could be useful to you. May I send you a short presentation?',
        'Hello {nom}, I am following up on my previous message. Would you be available on {date} for a quick chat?']
    },
    es: {
      sale: ['Hola {nom}, le propongo {produit} a {prix}. Está disponible ahora mismo. ¿Desea reservarlo? — {entreprise}',
        '¡Hola! {produit} está en stock a {prix}. Puedo guardárselo hasta el {date}. ¿Le interesa?'],
      order: ['Hola, quisiera pedir {produit}. ¿Cuál es el precio final y el plazo de entrega? Gracias.',
        'Hola {entreprise}, confirmo mi pedido de {produit} por {prix}. ¿Cómo puedo pagar?'],
      inquiry: ['Hola, quisiera información sobre {produit}: disponibilidad, precio y condiciones. Gracias de antemano.',
        'Hola {entreprise}, ¿pueden enviarme más detalles (fotos, tallas, características) de {produit}?'],
      service: ['Hola {nom}, gracias por contactar con {entreprise}. Hemos recibido su solicitud y le respondemos muy pronto.',
        'Hola {nom}, su solicitud sobre {produit} está en curso. Le informaremos lo antes posible.'],
      booking: ['Hola, quisiera reservar {produit} para el {date}. ¿Está disponible? Gracias.',
        'Hola {entreprise}, ¿pueden confirmarme la reserva de {produit} el {date} a nombre de {nom}?'],
      appointment: ['Hola {nom}, le propongo una cita el {date}. ¿Le viene bien esa fecha?',
        'Hola {nom}, un recordatorio: tenemos una cita el {date}. ¡Hasta pronto! — {entreprise}'],
      advert: ['{entreprise} le presenta {produit} a {prix}. Escríbanos para saber más o hacer su pedido.',
        'Novedad en {entreprise}: {produit}. Oferta válida hasta el {date}. ¡Contáctenos ahora!'],
      marketing: ['Hola {nom}, descubra nuestra oferta: {produit} a {prix}, válida hasta el {date}. Responda «SÍ» para aprovecharla.',
        'Hola {nom}, gracias por su fidelidad. Como agradecimiento, disfrute de {produit} a {prix} hasta el {date}.'],
      collab: ['Hola {nom}, me gusta mucho su trabajo. Me encantaría colaborar con usted en {produit}. ¿Podemos hablarlo?',
        'Hola, soy de {entreprise}. Buscamos un creador de contenido para {produit}. ¿Está disponible? Puedo enviarle los detalles.'],
      partner: ['Hola {nom}, {entreprise} quisiera explorar una alianza con usted en torno a {produit}. ¿Tendría unos minutos el {date}?',
        'Hola, buscamos socios en {ville}. Nuestra oferta: {produit}. ¿Puedo presentarle nuestra propuesta?'],
      company: ['Hola, soy {nom} de {entreprise}, con sede en {ville}. Ofrecemos {produit}. No dude en contactarnos.',
        'Hola, {entreprise} está especializada en {produit}. Acompañamos a nuestros clientes con seriedad y rapidez.'],
      complaint: ['Hola {entreprise}, recibí {produit} pero tiene un problema. ¿Pueden proponerme una solución (cambio o reembolso)?',
        'Hola, mi pedido de {produit} no llegó en la fecha prevista ({date}). ¿Pueden darme novedades?'],
      payment: ['Hola {nom}, confirmamos la recepción de su pago de {prix} por {produit}. ¡Gracias por su confianza! — {entreprise}',
        'Hola, he realizado el pago de {prix} por {produit}. ¿Pueden confirmarme que lo recibieron? Gracias.'],
      delivery: ['Hola {nom}, su pedido {produit} se entregará el {date}. Por favor, asegúrese de que alguien pueda recibirlo.',
        'Hola, ¿dónde puedo recoger {produit}? Estoy disponible el {date}. Gracias.'],
      tracking: ['Hola, ¿pueden decirme en qué estado está mi pedido de {produit}? Gracias.',
        'Hola {nom}, su pedido de {produit} está en preparación. Entrega prevista: {date}.'],
      welcome: ['¡Bienvenido a {entreprise}! Soy {nom}, encantado de atenderle. ¿En qué puedo ayudarle?',
        '¡Hola y bienvenido! Gracias por contactarnos. Pregúnteme lo que quiera sobre {produit}, con gusto le respondo.'],
      prospect: ['Hola {nom}, le escribo en nombre de {entreprise}. Ayudamos a empresas de {ville} con {produit}. ¿Tendría unos minutos esta semana?',
        'Hola {nom}, conocí su actividad y creo que {produit} podría serle útil. ¿Puedo enviarle una breve presentación?']
    },
    pt: {
      sale: ['Olá {nom}, proponho-lhe {produit} por {prix}. Está disponível já. Deseja reservá-lo? — {entreprise}',
        'Olá! {produit} está em stock por {prix}. Posso guardá-lo até {date}. Tem interesse?'],
      order: ['Olá, gostaria de encomendar {produit}. Qual é o preço final e o prazo de entrega? Obrigado.',
        'Olá {entreprise}, confirmo a minha encomenda de {produit} por {prix}. Como posso pagar?'],
      inquiry: ['Olá, gostaria de informações sobre {produit}: disponibilidade, preço e condições. Obrigado desde já.',
        'Olá {entreprise}, podem enviar-me mais detalhes (fotos, tamanhos, características) de {produit}?'],
      service: ['Olá {nom}, obrigado por contactar a {entreprise}. Recebemos o seu pedido e respondemos muito em breve.',
        'Olá {nom}, o seu pedido sobre {produit} está em tratamento. Informaremos o mais depressa possível.'],
      booking: ['Olá, gostaria de reservar {produit} para {date}. Está disponível? Obrigado.',
        'Olá {entreprise}, podem confirmar a reserva de {produit} em {date} em nome de {nom}?'],
      appointment: ['Olá {nom}, proponho uma marcação em {date}. Essa data convém-lhe?',
        'Olá {nom}, um lembrete: temos marcação em {date}. Até breve! — {entreprise}'],
      advert: ['A {entreprise} apresenta {produit} por {prix}. Escreva-nos para saber mais ou encomendar.',
        'Novidade na {entreprise}: {produit}. Oferta válida até {date}. Contacte-nos já!'],
      marketing: ['Olá {nom}, descubra a nossa oferta: {produit} por {prix}, válida até {date}. Responda «SIM» para aproveitar.',
        'Olá {nom}, obrigado pela sua fidelidade. Para agradecer, desfrute de {produit} por {prix} até {date}.'],
      collab: ['Olá {nom}, aprecio muito o seu trabalho. Gostava de colaborar consigo em {produit}. Podemos conversar?',
        'Olá, sou da {entreprise}. Procuramos um criador de conteúdo para {produit}. Está disponível? Posso enviar os detalhes.'],
      partner: ['Olá {nom}, a {entreprise} gostaria de explorar uma parceria consigo em torno de {produit}. Teria alguns minutos em {date}?',
        'Olá, procuramos parceiros em {ville}. A nossa oferta: {produit}. Posso apresentar a nossa proposta?'],
      company: ['Olá, sou {nom} da {entreprise}, sediada em {ville}. Oferecemos {produit}. Não hesite em contactar-nos.',
        'Olá, a {entreprise} é especializada em {produit}. Acompanhamos os nossos clientes com seriedade e rapidez.'],
      complaint: ['Olá {entreprise}, recebi {produit} mas tem um problema. Podem propor-me uma solução (troca ou reembolso)?',
        'Olá, a minha encomenda de {produit} não chegou na data prevista ({date}). Podem dar-me novidades?'],
      payment: ['Olá {nom}, confirmamos a receção do seu pagamento de {prix} por {produit}. Obrigado pela confiança! — {entreprise}',
        'Olá, efetuei o pagamento de {prix} por {produit}. Podem confirmar que o receberam? Obrigado.'],
      delivery: ['Olá {nom}, a sua encomenda {produit} será entregue em {date}. Por favor, garanta que alguém a pode receber.',
        'Olá, onde posso levantar {produit}? Estou disponível em {date}. Obrigado.'],
      tracking: ['Olá, podem dizer-me em que estado está a minha encomenda de {produit}? Obrigado.',
        'Olá {nom}, a sua encomenda de {produit} está em preparação. Entrega prevista: {date}.'],
      welcome: ['Bem-vindo à {entreprise}! Sou {nom}, tenho prazer em recebê-lo. Como posso ajudar?',
        'Olá e bem-vindo! Obrigado por nos contactar. Pergunte-me o que quiser sobre {produit}, respondo com todo o gosto.'],
      prospect: ['Olá {nom}, contacto-o em nome da {entreprise}. Ajudamos empresas de {ville} com {produit}. Teria uns minutos esta semana?',
        'Olá {nom}, conheci a sua atividade e penso que {produit} lhe poderia ser útil. Posso enviar uma breve apresentação?']
    }
  };
  var PH = { fr: { nom: 'nom', entreprise: 'entreprise', produit: 'produit', prix: 'prix', date: 'date', ville: 'ville' }, en: { nom: 'name', entreprise: 'company', produit: 'product', prix: 'price', date: 'date', ville: 'city' },
    es: { nom: 'nombre', entreprise: 'empresa', produit: 'producto', prix: 'precio', date: 'fecha', ville: 'ciudad' }, pt: { nom: 'nome', entreprise: 'empresa', produit: 'produto', prix: 'preço', date: 'data', ville: 'cidade' } };
  var MLANGS = ['fr', 'en', 'es', 'pt'];
  // Textes qui décrivent ce qui se passe au toucher (ajoutés ici pour garder le tableau U lisible).
  U.act_pre_t = ['ouvre {0} avec ton message déjà écrit', 'opens {0} with your message already written', 'abre {0} con tu mensaje ya escrito', 'apre {0} con il tuo messaggio già scritto', 'abre {0} com a tua mensagem já escrita', 'öffnet {0} mit deiner fertigen Nachricht'];
  U.act_pre = ['ouvre {0} sur ta conversation', 'opens {0} on your chat', 'abre {0} en tu conversación', 'apre {0} sulla tua conversazione', 'abre {0} na tua conversa', 'öffnet {0} in deinem Chat'];
  U.act_dm = ['ouvre ta messagerie {0}', 'opens your {0} inbox', 'abre tu mensajería de {0}', 'apre la tua messaggistica {0}', 'abre a tua mensagem do {0}', 'öffnet dein {0}-Postfach'];
  U.act_prof = ['ouvre ton profil ou ta page {0}', 'opens your {0} profile or page', 'abre tu perfil o página de {0}', 'apre il tuo profilo o la tua pagina {0}', 'abre o teu perfil ou página do {0}', 'öffnet dein {0}-Profil oder deine Seite'];
  U.act_call = ['ouvre le téléphone, numéro prêt à composer', 'opens the phone, number ready to dial', 'abre el teléfono con el número listo', 'apre il telefono con il numero pronto', 'abre o telefone com o número pronto', 'öffnet das Telefon, Nummer bereit'];

  // Un nom d'utilisateur ou un lien collé -> la partie utile, ou null si elle ne convient pas à la plateforme.
  var RX = {
    instagram: /^[A-Za-z0-9._]{1,30}$/, telegram: /^[A-Za-z][A-Za-z0-9_]{4,31}$/, messenger: /^[A-Za-z0-9.\-]{5,50}$/, facebook: /^[A-Za-z0-9.\-]{5,50}$/,
    tiktok: /^[A-Za-z0-9._]{2,24}$/, youtube: /^(?:[A-Za-z0-9._\-]{3,30}|channel\/UC[A-Za-z0-9_\-]{22})$/, linkedin: /^(?:(?:in|company|school)\/)?[A-Za-z0-9\-_%]{3,100}$/,
    x: /^[A-Za-z0-9_]{1,15}$/, snapchat: /^[A-Za-z][A-Za-z0-9._\-]{2,14}$/, pinterest: /^[A-Za-z0-9_]{3,30}$/
  };
  var HOSTS = {
    instagram: /^(instagram\.com|ig\.me)$/, telegram: /^(t\.me|telegram\.me|telegram\.dog)$/, messenger: /^(m\.me|messenger\.com)$/, facebook: /^(facebook\.com|fb\.com|fb\.me|web\.facebook\.com)$/,
    tiktok: /^(tiktok\.com|vm\.tiktok\.com)$/, youtube: /^(youtube\.com|youtu\.be)$/, linkedin: /^([a-z]{2,3}\.)?linkedin\.com$/, x: /^(x\.com|twitter\.com)$/, snapchat: /^snapchat\.com$/, pinterest: /^([a-z]{2,3}\.)?pinterest\.[a-z.]{2,6}$/
  };
  function cleanHandle(pid, raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    var m = s.match(/^(?:https?:\/\/)?([^\/\s?#]+)\/?([^?#\s]*)/i), key = s;
    if (m && (/[.]/.test(m[1]) && !/^@/.test(s) && /\//.test(s.replace(/^https?:\/\//i, '')) || /^https?:\/\//i.test(s))) {
      var host = m[1].toLowerCase().replace(/^(?:www|mobile)\./, ''), parts = m[2].split('/').filter(Boolean);
      if (/^m\./.test(host) && host.split('.').length > 2) host = host.slice(2); // m.facebook.com -> facebook.com (mais m.me reste m.me)
      if (!HOSTS[pid] || !HOSTS[pid].test(host)) return null;
      if (pid === 'instagram') key = parts[0] === 'm' ? parts[1] : parts[0];
      else if (pid === 'messenger') key = parts[0] === 't' ? parts[1] : parts[0];
      else if (pid === 'telegram') key = parts[0] === 's' ? parts[1] : parts[0];
      else if (pid === 'youtube') key = parts[0] === 'channel' && parts[1] ? 'channel/' + parts[1] : (parts[0] === 'c' || parts[0] === 'user') ? parts[1] : parts[0];
      else if (pid === 'linkedin') key = parts[0] && parts[1] && /^(in|company|school)$/.test(parts[0]) ? parts[0] + '/' + parts[1] : parts[0];
      else if (pid === 'snapchat') key = parts[0] === 'add' ? parts[1] : parts[0];
      else key = parts[0];
      if (!key) return null;
      try { key = decodeURIComponent(key); } catch (e) { /* garde tel quel */ }
    }
    key = String(key).replace(/^@/, '').trim();
    return RX[pid] && RX[pid].test(key) ? key : null;
  }
  function enc(s) { return encodeURIComponent(s); }
  function buildLink(pid, v, text) {
    switch (pid) {
      case 'whatsapp': return 'https://wa.me/' + v + (text ? '?text=' + enc(text) : '');
      case 'sms': return 'sms:+' + v + (text ? '?&body=' + enc(text) : '');
      case 'call': return 'tel:+' + v;
      case 'email': return 'mailto:' + v.addr + (v.sj || text ? '?' + [v.sj ? 'subject=' + enc(v.sj) : '', text ? 'body=' + enc(text) : ''].filter(Boolean).join('&') : '');
      case 'telegram': return 'https://t.me/' + v;
      case 'messenger': return 'https://m.me/' + v;
      case 'instagram': return 'https://ig.me/m/' + v;
      case 'facebook': return 'https://www.facebook.com/' + v;
      case 'tiktok': return 'https://www.tiktok.com/@' + v;
      case 'youtube': return /^channel\//.test(v) ? 'https://www.youtube.com/' + v : 'https://www.youtube.com/@' + v;
      case 'linkedin': return 'https://www.linkedin.com/' + (v.indexOf('/') > 0 ? v : 'in/' + v);
      case 'x': return 'https://x.com/' + v;
      case 'snapchat': return 'https://www.snapchat.com/add/' + v;
      case 'pinterest': return 'https://www.pinterest.com/' + v + '/';
    }
    return '';
  }
  var EMAIL_RX = /^[^\s@<>()\[\]\\,;:"]+@[^\s@<>()\[\]\\,;:"]+\.[A-Za-z]{2,}$/;
  function plat(id) { for (var i = 0; i < PLAT.length; i++) if (PLAT[i].id === id) return PLAT[i]; return PLAT[0]; }
  function fillTpl(tpl, f, ml) {
    var ph = PH[ml] || PH.fr;
    return tpl.replace(/\{(nom|entreprise|produit|prix|date|ville)\}/g, function (a, k) { var v = String((f && f[k]) || '').trim(); return v || '[' + ph[k] + ']'; });
  }

  var KEY = 'cn_ct_state', LKEY = 'cn_ct_links', MAXL = 20;
  function mount(body, H) {
    var esc = H.esc, lang = H.lang || 'fr';
    var li = LANGS.indexOf(lang); if (li < 0) li = 1;
    var ui = li === 6 ? 1 : li === 7 ? 0 : li;
    function u(k, a) { var r = U[k]; var s = r ? (r[ui] || r[0]) : k; if (a !== undefined) s = s.split('{0}').join(a); return s; }
    function pname(id) { return NAMES[id] || u('p_' + id); }
    function cat(id) { var r = CAT_N[id]; return r ? (r[ui] || r[0]) : id; }
    if (!document.getElementById('ct-css')) {
      var st = document.createElement('style'); st.id = 'ct-css';
      st.textContent = '.ct-tpls{display:flex;flex-direction:column;gap:8px;margin:0 0 14px}' +
        '.ct-tpl{text-align:left;border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:12px;padding:10px 12px;font:inherit;font-size:.84rem;line-height:1.45;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
        '.ct-tpl:active{background:var(--soft)}.ct-tpl b{display:block;margin-top:6px;font-size:.72rem;color:var(--action,#1d4f91)}' +
        '.ct-fields{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}.ct-fields .text-input{width:100%;min-width:0}' +
        '.ct-box{border:1px solid var(--line);border-radius:14px;padding:12px;margin:0 0 14px;background:var(--soft)}.ct-box h4{margin:0 0 8px;font-size:.9rem}' +
        '.ct-item{display:flex;flex-direction:column;gap:6px;padding:10px 0;border-top:1px solid var(--line)}.ct-item:first-child{border-top:0}' +
        '.ct-item b{font-size:.88rem}.ct-item small{display:block;color:var(--muted);word-break:break-all;font-size:.74rem}' +
        '.ct-btns{display:flex;flex-wrap:wrap;gap:6px}.ct-btns button{border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:999px;padding:7px 12px;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer}' +
        '.ct-btns button.dg{color:var(--red-text)}.ct-btns button:active{background:var(--soft)}';
      document.head.appendChild(st);
    }
    var S = H.store.get(KEY, null);
    if (!S || typeof S !== 'object') {
      var old = H.store.get('cn_tb_wa', {}) || {};
      S = { p: 'whatsapp', h: {}, n: old.n || '', e: '', sj: '', m: old.m || '', ml: MLANGS.indexOf(lang) >= 0 ? lang : (lang === 'sw' ? 'en' : 'fr'), c: 'sale', f: {}, edit: '' };
    }
    S.h = S.h || {}; S.f = S.f || {}; S.edit = S.edit || '';
    if (MLANGS.indexOf(S.ml) < 0) S.ml = 'fr';
    if (CATS.indexOf(S.c) < 0) S.c = 'sale';
    function persist() { H.store.set(KEY, S); }
    function q(sel) { return body.querySelector(sel); }
    function links() { var a = H.store.get(LKEY, []); return Array.isArray(a) ? a : []; }

    function build() {
      var p = plat(S.p);
      var h = '<div class="mp-field"><label>' + esc(u('pick')) + '</label><div class="tb-seg ct-pl" id="ct-pl">' +
        PLAT.map(function (x) { return '<button type="button" data-p="' + x.id + '"' + (x.id === S.p ? ' class="on"' : '') + '>' + esc(pname(x.id)) + '</button>'; }).join('') + '</div>' +
        '<p class="mp-hint" id="ct-cap"></p></div><div id="ct-in"></div>' +
        '<div class="mp-field"><label for="ct-m">' + esc(u('msg')) + '</label><textarea id="ct-m" class="text-input" rows="4" maxlength="600" placeholder="' + esc(u('msg_ph')) + '"></textarea></div>' +
        '<div class="ct-box"><h4>' + esc(u('lib')) + '</h4><p class="mp-hint">' + esc(u('lib_hint')) + '</p>' +
        '<div class="mp-field"><label>' + esc(u('mlang')) + '</label><div class="tb-seg sm" id="ct-ml">' + MLANGS.map(function (l) { return '<button type="button" data-ml="' + l + '"' + (l === S.ml ? ' class="on"' : '') + '>' + l.toUpperCase() + '</button>'; }).join('') + '</div></div>' +
        '<div class="mp-field"><label for="ct-cat">' + esc(u('catl')) + '</label><select id="ct-cat" class="text-input">' +
        CATS.map(function (c) { return '<option value="' + c + '"' + (c === S.c ? ' selected' : '') + '>' + esc(cat(c)) + '</option>'; }).join('') + '</select></div>' +
        '<details class="ct-det" open><summary class="mp-hint" style="cursor:pointer;font-weight:700">' + esc(u('fields')) + '</summary><div class="ct-fields" style="margin-top:8px">' +
        ['nom', 'entreprise', 'produit', 'prix', 'date', 'ville'].map(function (k) { return '<input type="text" class="text-input" data-f="' + k + '" maxlength="60" placeholder="' + esc(u('f_' + k)) + '" value="' + esc(S.f[k] || '') + '">'; }).join('') +
        '</div></details><div class="ct-tpls" id="ct-tpls" style="margin-top:10px"></div></div>' +
        '<div id="ct-out" aria-live="polite"></div>' +
        '<div class="ct-box" id="ct-savebar"><div class="mp-field" style="margin-bottom:8px"><input type="text" id="ct-lab" class="text-input" maxlength="40" placeholder="' + esc(u('label')) + '"></div>' +
        '<div class="ct-btns"><button type="button" class="btn btn-primary" id="ct-save" style="border-radius:12px;padding:10px 16px"></button><button type="button" id="ct-cancel" hidden>' + esc(u('cancel')) + '</button></div></div>' +
        '<div id="ct-saved"></div>';
      body.innerHTML = h;
      q('#ct-m').value = S.m || '';
      var lab = q('#ct-lab'); if (S.edit) { var cur = links().filter(function (x) { return x.id === S.edit; })[0]; if (cur) lab.value = cur.name || ''; else S.edit = ''; }
      paintInputs(); paintTpls(); paintSaved(); render();
    }
    function paintInputs() {
      var p = plat(S.p), box = q('#ct-in'), cap = q('#ct-cap');
      cap.textContent = u('cap_' + p.cap);
      if (p.kind === 'phone') {
        box.innerHTML = H.phoneHtml('ctp', 'wa_number');
        H.phoneInit(box);
        var n = q('#ctp-n'); if (n && S.n) n.value = S.n;
      } else if (p.kind === 'email') {
        box.innerHTML = '<div class="mp-field"><label for="ct-e">' + esc(u('email_l')) + '</label><input type="email" id="ct-e" class="text-input" autocomplete="off" value="' + esc(S.e || '') + '"></div>' +
          '<div class="mp-field"><label for="ct-s">' + esc(u('subject')) + '</label><input type="text" id="ct-s" class="text-input" maxlength="120" value="' + esc(S.sj || '') + '"></div>';
      } else {
        box.innerHTML = '<div class="mp-field"><label for="ct-h">' + esc(u('handle')) + ' — ' + esc(pname(p.id)) + '</label><input type="text" id="ct-h" class="text-input" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="' + esc(u('handle_ph')) + '" value="' + esc(S.h[p.id] || '') + '"></div>';
      }
    }
    function paintTpls() {
      var list = (MSG[S.ml] || {})[S.c] || [], box = q('#ct-tpls');
      box.innerHTML = list.length ? list.map(function (t, i) { return '<button type="button" class="ct-tpl" data-i="' + i + '">' + esc(fillTpl(t, S.f, S.ml)) + '<b>' + esc(u('use')) + '</b></button>'; }).join('') : '<p class="mp-hint">' + esc(u('none')) + '</p>';
    }
    // Lit le formulaire : { link, err, text, pid, snap }
    function read() {
      var p = plat(S.p), text = q('#ct-m').value.trim(), r = { pid: p.id, text: text, link: '', err: '', snap: { p: p.id, m: text } };
      if (p.kind === 'phone') {
        var full = H.readPhone(body, 'ctp'); r.snap.n = full ? '+' + full : '';
        if (full === '') r.err = 'empty'; else if (full === null) r.err = 'phone'; else r.link = buildLink(p.id, full, p.cap === 'pre' ? text : '');
      } else if (p.kind === 'email') {
        var a = (q('#ct-e').value || '').trim(), sj = (q('#ct-s').value || '').trim(); r.snap.e = a; r.snap.sj = sj;
        if (!a) r.err = 'empty'; else if (!EMAIL_RX.test(a)) r.err = 'email'; else r.link = buildLink('email', { addr: a, sj: sj }, text);
      } else {
        var raw = (q('#ct-h').value || '').trim(); r.snap.h = raw;
        if (!raw) r.err = 'empty'; else { var k = cleanHandle(p.id, raw); if (k === null) r.err = 'handle'; else r.link = buildLink(p.id, k, ''); }
      }
      return r;
    }
    var CUR = null;
    function openLink(link) {
      if (/^https?:/i.test(link)) window.open(link, '_blank', 'noopener'); else { try { window.location.href = link; } catch (e) { /* ignore */ } }
    }
    function render() {
      var out = q('#ct-out'), r = CUR = read(), p = plat(S.p), sv = q('#ct-save');
      sv.textContent = S.edit ? u('update') : u('save'); sv.disabled = !r.link;
      q('#ct-cancel').hidden = !S.edit;
      if (r.err) { out.innerHTML = r.err === 'empty' ? '<p class="mp-hint">' + esc(u('empty')) + '</p>' : '<p class="mp-hint err">' + esc(r.err === 'phone' ? H.t('wa_invalid') : r.err === 'email' ? u('err_email') : u('err_handle', pname(p.id))) + '</p>'; return; }
      var does = p.cap === 'pre' && r.text ? u('act_pre_t', pname(p.id)) : p.cap === 'pre' ? u('act_pre', pname(p.id)) : p.cap === 'dm' ? u('act_dm', pname(p.id)) : p.cap === 'none' ? u('act_call') : u('act_prof', pname(p.id));
      out.innerHTML = '<div class="mp-field"><label>' + esc(u('preview')) + '</label></div>' +
        (r.text ? '<div class="tb-chat"><div class="tb-bubble">' + esc(r.text) + '</div></div>' : '') +
        '<p class="mp-hint">' + esc(u('click_does', does)) + '</p>' +
        '<div class="mp-field"><label>' + esc(u('link')) + '</label></div>' +
        '<div class="mp-out"><span class="mp-out-text small">' + esc(r.link) + '</span><button type="button" class="mp-copy" data-a="copy">' + esc(H.t('copy')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" data-a="open">' + esc(H.t('open')) + '</button>' +
        '<button type="button" class="btn btn-outline" data-a="share">' + H.svg('share', 16) + ' ' + esc(u('share')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-outline" data-a="qr">' + esc(u('qr')) + '</button>' +
        (r.text && p.cap !== 'pre' ? '<button type="button" class="btn btn-outline" data-a="cmsg">' + esc(u('copymsg')) + '</button><button type="button" class="btn btn-outline" data-a="smsg">' + esc(u('sharemsg')) + '</button>' : '') + '</div>';
    }
    function paintSaved() {
      var L = links(), box = q('#ct-saved');
      var h = '<div class="ct-box"><h4>' + esc(u('saved_t')) + ' (' + L.length + '/' + MAXL + ')</h4>';
      if (!L.length) h += '<p class="mp-hint">' + esc(u('saved_none')) + '</p>';
      L.forEach(function (x) {
        h += '<div class="ct-item" data-id="' + esc(x.id) + '"><b>' + esc(x.name || pname(x.p)) + ' · ' + esc(pname(x.p)) + '</b><small>' + esc(x.link) + '</small><div class="ct-btns">' +
          '<button type="button" data-s="open">' + esc(H.t('open')) + '</button><button type="button" data-s="copy">' + esc(H.t('copy')) + '</button><button type="button" data-s="qr">QR</button>' +
          '<button type="button" data-s="edit">' + esc(u('edit')) + '</button><button type="button" data-s="del" class="dg">' + esc(u('del')) + '</button></div></div>';
      });
      if (L.length > 1) h += '<div class="ct-btns" style="margin-top:8px"><button type="button" data-s="all">' + esc(u('copyall')) + '</button></div>';
      h += '<p class="mp-hint" style="margin:10px 0 0">' + esc(u('stored')) + '</p></div>';
      box.innerHTML = h;
    }
    function rid() { return 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    function save() {
      if (!CUR || !CUR.link) return;
      var L = links(), name = (q('#ct-lab').value || '').trim().slice(0, 40), item = { id: S.edit || rid(), p: CUR.pid, name: name, link: CUR.link, st: CUR.snap, at: Date.now() };
      var i = -1; L.forEach(function (x, k) { if (x.id === item.id) i = k; });
      if (i >= 0) { L[i] = item; H.store.set(LKEY, L); H.toast(u('upd_ok'), 'success'); }
      else { if (L.length >= MAXL) { H.toast(u('full'), 'error'); return; } L.unshift(item); H.store.set(LKEY, L); H.toast(u('saved_ok'), 'success'); }
      S.edit = ''; q('#ct-lab').value = ''; persist(); paintSaved(); render();
    }
    function editLink(id) {
      var x = links().filter(function (y) { return y.id === id; })[0]; if (!x) return;
      var st = x.st || {}; S.p = x.p; S.edit = x.id; S.m = st.m || '';
      if (st.n) S.n = st.n; if (st.e !== undefined) S.e = st.e; if (st.sj !== undefined) S.sj = st.sj; if (st.h !== undefined) S.h[x.p] = st.h;
      persist(); build(); try { body.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ }
    }
    // --- événements (une seule écoute pour tout le contenu : le contenu est refait souvent) ---
    body.addEventListener('click', function (ev) {
      var t = ev.target, b;
      if ((b = t.closest('[data-p]')) && b.parentNode.id === 'ct-pl') {
        S.p = b.getAttribute('data-p'); var nIn = q('#ctp-n'); if (nIn) S.n = nIn.value;
        [].forEach.call(q('#ct-pl').children, function (c) { c.classList.toggle('on', c === b); });
        persist(); paintInputs(); render(); return;
      }
      if ((b = t.closest('[data-ml]'))) { S.ml = b.getAttribute('data-ml'); [].forEach.call(q('#ct-ml').children, function (c) { c.classList.toggle('on', c === b); }); persist(); paintTpls(); return; }
      if ((b = t.closest('.ct-tpl'))) {
        var list = (MSG[S.ml] || {})[S.c] || [], tpl = list[Number(b.getAttribute('data-i'))];
        if (tpl) { q('#ct-m').value = fillTpl(tpl, S.f, S.ml).slice(0, 600); S.m = q('#ct-m').value; persist(); render(); }
        return;
      }
      if ((b = t.closest('[data-a]'))) {
        var a = b.getAttribute('data-a'), r = CUR; if (!r) return;
        if (a === 'copy') H.copy(r.link, b); else if (a === 'open') openLink(r.link); else if (a === 'share') H.shareText(r.link);
        else if (a === 'qr') H.openQr(r.link); else if (a === 'cmsg') H.copy(r.text, b); else if (a === 'smsg') H.shareText(r.text);
        return;
      }
      if (t.closest('#ct-save')) { save(); return; }
      if (t.closest('#ct-cancel')) { S.edit = ''; persist(); build(); return; }
      if ((b = t.closest('[data-s]'))) {
        var act = b.getAttribute('data-s'), item = b.closest('.ct-item'), id = item ? item.getAttribute('data-id') : '', x = links().filter(function (y) { return y.id === id; })[0];
        if (act === 'all') {
          var txt = u('allhead') + '\n' + links().map(function (y) { return (y.name ? y.name + ' (' + pname(y.p) + ')' : pname(y.p)) + ' : ' + y.link; }).join('\n');
          H.copy(txt, b); return;
        }
        if (!x) return;
        if (act === 'open') openLink(x.link); else if (act === 'copy') H.copy(x.link, b); else if (act === 'qr') H.openQr(x.link);
        else if (act === 'edit') editLink(id);
        else if (act === 'del') { H.store.set(LKEY, links().filter(function (y) { return y.id !== id; })); if (S.edit === id) S.edit = ''; H.toast(u('del_ok'), 'success'); paintSaved(); render(); }
      }
    });
    body.addEventListener('input', function (ev) {
      var t = ev.target;
      if (t.id === 'ct-m') { S.m = t.value; }
      else if (t.id === 'ct-h') { S.h[S.p] = t.value; }
      else if (t.id === 'ct-e') { S.e = t.value; }
      else if (t.id === 'ct-s') { S.sj = t.value; }
      else if (t.id === 'ctp-n') { S.n = t.value; }
      else if (t.getAttribute && t.getAttribute('data-f')) { S.f[t.getAttribute('data-f')] = t.value; persist(); paintTpls(); return; }
      else return;
      persist(); render();
    });
    body.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t.id === 'ct-cat') { S.c = t.value; persist(); paintTpls(); }
      else if (t.id === 'ctp-c' || (t.closest && t.closest('.tb-cb'))) render();
    });
    build();
  }
  root.CNContact = { mount: mount, _t: { cleanHandle: cleanHandle, buildLink: buildLink, fillTpl: fillTpl, MSG: MSG, CATS: CATS, U: U, PLAT: PLAT, EMAIL_RX: EMAIL_RX, CAT_N: CAT_N } };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CNContact;
})(typeof window !== 'undefined' ? window : globalThis);
