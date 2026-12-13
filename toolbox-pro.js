/* Coeurnoh Universe — Boîte à outils v2 (fichier chargé à la demande par menu-pro.js).
   Contient les outils refaits en détail : QR (8 types, 3 formes, PNG/SVG), lien WhatsApp (indicatif pays,
   aperçu, modèles), textes stylés, convertisseur de devises en direct (3 sources + secours hors ligne),
   générateur d'affiches (4 formats, 4 styles) et hashtags (18 niches, 6 réseaux, ensembles enregistrés).
   API : window.CNToolbox.build(id, body, ctx) -> true si l'outil existe. ctx = { lang, t, toast, svg, getUser, openTool, setQr }.
   Tout est calculé dans le téléphone : aucune donnée n'est envoyée à un serveur (sauf les taux de change, en lecture). */
(function (root) {
  'use strict';
  if (root.CNToolbox) return;

  var LANGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'ln'];
  var LOCALE = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', it: 'it-IT', pt: 'pt-BR', de: 'de-DE', sw: 'sw-KE', ln: 'fr-CD' };

  /* ---------------------------------------------------------------- textes (fr, en, es, it, pt, de, sw, ln) */
  var T = {
    // --- commun
    c_clear: ["Effacer", "Clear", "Borrar", "Cancella", "Limpar", "Löschen", "Futa", "Longola"],
    c_save_png: ["Image PNG", "PNG image", "Imagen PNG", "Immagine PNG", "Imagem PNG", "PNG-Bild", "Picha PNG", "Image PNG"],
    c_refresh: ["Actualiser", "Refresh", "Actualizar", "Aggiorna", "Atualizar", "Aktualisieren", "Onyesha upya", "Bongisa"],
    c_close: ["Fermer", "Close", "Cerrar", "Chiudi", "Fechar", "Schließen", "Funga", "Kanga"],
    // --- QR
    qr_t_text: ["Lien ou texte", "Link or text", "Enlace o texto", "Link o testo", "Link ou texto", "Link oder Text", "Kiungo au maandishi", "Lien to texte"],
    qr_t_wa: ["WhatsApp", "WhatsApp", "WhatsApp", "WhatsApp", "WhatsApp", "WhatsApp", "WhatsApp", "WhatsApp"],
    qr_t_wifi: ["Wi-Fi", "Wi-Fi", "Wi-Fi", "Wi-Fi", "Wi-Fi", "WLAN", "Wi-Fi", "Wi-Fi"],
    qr_t_card: ["Contact", "Contact", "Contacto", "Contatto", "Contato", "Kontakt", "Mawasiliano", "Contact"],
    qr_t_mail: ["E-mail", "Email", "Correo", "E-mail", "E-mail", "E-Mail", "Barua pepe", "E-mail"],
    qr_t_sms: ["SMS", "SMS", "SMS", "SMS", "SMS", "SMS", "SMS", "SMS"],
    qr_t_tel: ["Téléphone", "Phone", "Teléfono", "Telefono", "Telefone", "Telefon", "Simu", "Téléphone"],
    qr_t_geo: ["Position", "Location", "Ubicación", "Posizione", "Localização", "Standort", "Mahali", "Esika"],
    qr_ssid: ["Nom du réseau Wi-Fi", "Wi-Fi network name", "Nombre de la red Wi-Fi", "Nome della rete Wi-Fi", "Nome da rede Wi-Fi", "Name des WLAN", "Jina la mtandao wa Wi-Fi", "Nkombo ya réseau Wi-Fi"],
    qr_pass: ["Mot de passe", "Password", "Contraseña", "Password", "Senha", "Passwort", "Nenosiri", "Mot de passe"],
    qr_sec: ["Sécurité", "Security", "Seguridad", "Sicurezza", "Segurança", "Sicherheit", "Usalama", "Libateli"],
    qr_sec_open: ["Sans mot de passe", "No password", "Sin contraseña", "Senza password", "Sem senha", "Ohne Passwort", "Bila nenosiri", "Mot de passe te"],
    qr_hidden: ["Réseau masqué", "Hidden network", "Red oculta", "Rete nascosta", "Rede oculta", "Verstecktes Netzwerk", "Mtandao uliofichwa", "Réseau ya kobombama"],
    qr_first: ["Prénom", "First name", "Nombre", "Nome", "Nome", "Vorname", "Jina la kwanza", "Kombo"],
    qr_last: ["Nom", "Last name", "Apellido", "Cognome", "Sobrenome", "Nachname", "Jina la ukoo", "Kombo ya libota"],
    qr_org: ["Entreprise", "Company", "Empresa", "Azienda", "Empresa", "Firma", "Kampuni", "Société"],
    qr_email: ["E-mail", "Email", "Correo electrónico", "E-mail", "E-mail", "E-Mail", "Barua pepe", "E-mail"],
    qr_web: ["Site web", "Website", "Sitio web", "Sito web", "Site", "Website", "Tovuti", "Site web"],
    qr_subject: ["Objet", "Subject", "Asunto", "Oggetto", "Assunto", "Betreff", "Mada", "Likambo"],
    qr_message: ["Message", "Message", "Mensaje", "Messaggio", "Mensagem", "Nachricht", "Ujumbe", "Message"],
    qr_lat: ["Latitude", "Latitude", "Latitud", "Latitudine", "Latitude", "Breitengrad", "Latitudo", "Latitude"],
    qr_lng: ["Longitude", "Longitude", "Longitud", "Longitudine", "Longitude", "Längengrad", "Longitudo", "Longitude"],
    qr_use_pos: ["Utiliser ma position", "Use my location", "Usar mi ubicación", "Usa la mia posizione", "Usar minha localização", "Meinen Standort verwenden", "Tumia mahali nilipo", "Salela esika nazali"],
    qr_pos_fail: ["Position indisponible. Autorise la localisation.", "Location unavailable. Allow location access.", "Ubicación no disponible. Permite la localización.", "Posizione non disponibile. Consenti la localizzazione.", "Localização indisponível. Permita o acesso.", "Standort nicht verfügbar. Erlaube den Zugriff.", "Mahali hapapatikani. Ruhusu eneo.", "Esika emonani te. Pesa nzela ya esika."],
    qr_shape: ["Forme des points", "Dot shape", "Forma de los puntos", "Forma dei punti", "Forma dos pontos", "Punktform", "Umbo la nukta", "Lolenge ya ba points"],
    qr_sq: ["Carrés", "Squares", "Cuadrados", "Quadrati", "Quadrados", "Quadrate", "Mraba", "Carrés"],
    qr_rd: ["Arrondis", "Rounded", "Redondeados", "Arrotondati", "Arredondados", "Abgerundet", "Mviringo", "Ba ronds"],
    qr_dt: ["Points", "Dots", "Puntos", "Punti", "Pontos", "Punkte", "Vitone", "Ba points"],
    qr_colors: ["Couleurs", "Colors", "Colores", "Colori", "Cores", "Farben", "Rangi", "Ba couleurs"],
    qr_size: ["Taille du fichier", "File size", "Tamaño del archivo", "Dimensione del file", "Tamanho do arquivo", "Dateigröße", "Ukubwa wa faili", "Monene ya fichier"],
    qr_sz_s: ["Petit", "Small", "Pequeño", "Piccolo", "Pequeno", "Klein", "Ndogo", "Moke"],
    qr_sz_m: ["Moyen", "Medium", "Medio", "Medio", "Médio", "Mittel", "Wastani", "Katikati"],
    qr_sz_l: ["Grand", "Large", "Grande", "Grande", "Grande", "Groß", "Kubwa", "Monene"],
    qr_svg: ["SVG (impression)", "SVG (print)", "SVG (impresión)", "SVG (stampa)", "SVG (impressão)", "SVG (Druck)", "SVG (kuchapisha)", "SVG (impression)"],
    qr_test: ["Teste toujours le QR avec un autre téléphone avant d'imprimer.", "Always test the QR with another phone before printing.", "Prueba siempre el QR con otro teléfono antes de imprimir.", "Prova sempre il QR con un altro telefono prima di stampare.", "Teste sempre o QR com outro telefone antes de imprimir.", "Teste den QR-Code immer mit einem anderen Handy, bevor du druckst.", "Jaribu QR kila mara kwa simu nyingine kabla ya kuchapisha.", "Meka test ya QR na téléphone mosusu liboso ya kobimisa na papier."],
    qr_https: ["« https:// » ajouté automatiquement.", "\"https://\" added automatically.", "Se añadió «https://» automáticamente.", "«https://» aggiunto automaticamente.", "«https://» adicionado automaticamente.", "„https://“ wurde automatisch ergänzt.", "« https:// » imeongezwa kiotomatiki.", "« https:// » etiyami automatiquement."],
    qr_need: ["Complète les champs pour créer le QR.", "Fill in the fields to create the QR.", "Completa los campos para crear el QR.", "Compila i campi per creare il QR.", "Preencha os campos para criar o QR.", "Fülle die Felder aus, um den QR zu erstellen.", "Jaza sehemu ili kutengeneza QR.", "Etisa ba champs mpo na kosala QR."],
    qr_info: ["Version {0} · {1} octets", "Version {0} · {1} bytes", "Versión {0} · {1} bytes", "Versione {0} · {1} byte", "Versão {0} · {1} bytes", "Version {0} · {1} Bytes", "Toleo {0} · baiti {1}", "Version {0} · octets {1}"],
    // --- WhatsApp
    wa_country: ["Pays", "Country", "País", "Paese", "País", "Land", "Nchi", "Mboka"],
    wa_number: ["Numéro (sans l'indicatif)", "Number (without country code)", "Número (sin prefijo)", "Numero (senza prefisso)", "Número (sem indicativo)", "Nummer (ohne Vorwahl)", "Nambari (bila msimbo wa nchi)", "Motango (na code ya mboka te)"],
    wa_full: ["Numéro complet", "Full number", "Número completo", "Numero completo", "Número completo", "Vollständige Nummer", "Nambari kamili", "Motango mobimba"],
    wa_empty: ["Entre un numéro pour créer ton lien.", "Enter a number to create your link.", "Introduce un número para crear tu enlace.", "Inserisci un numero per creare il link.", "Digite um número para criar seu link.", "Gib eine Nummer ein, um deinen Link zu erstellen.", "Weka nambari ili kutengeneza kiungo chako.", "Tia motango mpo na kosala lien na yo."],
    wa_tpl: ["Messages prêts à l'emploi", "Ready-made messages", "Mensajes listos para usar", "Messaggi pronti", "Mensagens prontas", "Fertige Nachrichten", "Ujumbe tayari", "Ba messages ya kosala"],
    wa_preview: ["Aperçu du message", "Message preview", "Vista previa del mensaje", "Anteprima del messaggio", "Pré-visualização da mensagem", "Nachrichtenvorschau", "Hakikisho la ujumbe", "Komona liboso ya message"],
    wa_l_info: ["Infos", "Info", "Info", "Info", "Info", "Infos", "Maelezo", "Ba infos"],
    wa_l_order: ["Commande", "Order", "Pedido", "Ordine", "Pedido", "Bestellung", "Oda", "Commande"],
    wa_l_price: ["Prix", "Price", "Precio", "Prezzo", "Preço", "Preis", "Bei", "Ntalo"],
    wa_l_book: ["Rendez-vous", "Booking", "Cita", "Appuntamento", "Agendamento", "Termin", "Miadi", "Rendez-vous"],
    wa_l_help: ["Aide", "Help", "Ayuda", "Aiuto", "Ajuda", "Hilfe", "Msaada", "Lisalisi"],
    wa_x_info: ["Bonjour, j'aimerais avoir plus d'informations.", "Hello, I would like more information.", "Hola, me gustaría recibir más información.", "Ciao, vorrei avere maggiori informazioni.", "Olá, gostaria de mais informações.", "Hallo, ich hätte gern mehr Informationen.", "Habari, ningependa kupata maelezo zaidi.", "Mbote, nalingi koyeba makambo mosusu."],
    wa_x_order: ["Bonjour, je souhaite passer une commande.", "Hello, I would like to place an order.", "Hola, quiero hacer un pedido.", "Ciao, vorrei fare un ordine.", "Olá, quero fazer um pedido.", "Hallo, ich möchte eine Bestellung aufgeben.", "Habari, ningependa kuweka oda.", "Mbote, nalingi kobenga commande."],
    wa_x_price: ["Bonjour, quel est le prix s'il vous plaît ?", "Hello, what is the price please?", "Hola, ¿cuál es el precio, por favor?", "Ciao, qual è il prezzo, per favore?", "Olá, qual é o preço, por favor?", "Hallo, was kostet das bitte?", "Habari, bei ni kiasi gani tafadhali?", "Mbote, ntalo ezali boni, masta?"],
    wa_x_book: ["Bonjour, je voudrais prendre rendez-vous.", "Hello, I would like to book an appointment.", "Hola, quisiera pedir una cita.", "Ciao, vorrei prenotare un appuntamento.", "Olá, gostaria de marcar um horário.", "Hallo, ich möchte einen Termin vereinbaren.", "Habari, ningependa kuweka miadi.", "Mbote, nalingi kozwa rendez-vous."],
    wa_x_help: ["Bonjour, j'ai besoin d'aide.", "Hello, I need help.", "Hola, necesito ayuda.", "Ciao, ho bisogno di aiuto.", "Olá, preciso de ajuda.", "Hallo, ich brauche Hilfe.", "Habari, ninahitaji msaada.", "Mbote, nabuki lisalisi."],
    wa_share: ["Partager le lien", "Share link", "Compartir enlace", "Condividi il link", "Compartilhar link", "Link teilen", "Shiriki kiungo", "Kabola lien"],
    // --- textes stylés
    ft_decor: ["Décor", "Decoration", "Decoración", "Decorazione", "Decoração", "Dekoration", "Mapambo", "Ba décor"],
    ft_none: ["Aucun", "None", "Ninguno", "Nessuno", "Nenhum", "Keine", "Hakuna", "Moko te"],
    ft_chars: ["{0} caractères", "{0} characters", "{0} caracteres", "{0} caratteri", "{0} caracteres", "{0} Zeichen", "herufi {0}", "ba lettres {0}"],
    ft_limits: ["Limites d'une bio : Instagram 150, WhatsApp 139, TikTok 80, X 160.", "Bio limits: Instagram 150, WhatsApp 139, TikTok 80, X 160.", "Límites de una bio: Instagram 150, WhatsApp 139, TikTok 80, X 160.", "Limiti di una bio: Instagram 150, WhatsApp 139, TikTok 80, X 160.", "Limites de uma bio: Instagram 150, WhatsApp 139, TikTok 80, X 160.", "Bio-Limits: Instagram 150, WhatsApp 139, TikTok 80, X 160.", "Mipaka ya wasifu: Instagram 150, WhatsApp 139, TikTok 80, X 160.", "Ba limites ya bio : Instagram 150, WhatsApp 139, TikTok 80, X 160."],
    // --- convertisseur
    fx_from: ["De", "From", "De", "Da", "De", "Von", "Kutoka", "Uta na"],
    fx_to: ["Vers", "To", "A", "A", "Para", "Nach", "Kwenda", "Na"],
    fx_live: ["En direct", "Live", "En vivo", "In diretta", "Ao vivo", "Live", "Moja kwa moja", "Na ntango oyo"],
    fx_checked: ["Vérifié à {0}", "Checked at {0}", "Comprobado a las {0}", "Verificato alle {0}", "Verificado às {0}", "Geprüft um {0}", "Imekaguliwa saa {0}", "Etalelami na {0}"],
    fx_src_time: ["Données de la source : {0}", "Source data: {0}", "Datos de la fuente: {0}", "Dati della fonte: {0}", "Dados da fonte: {0}", "Daten der Quelle: {0}", "Data ya chanzo: {0}", "Ba données ya source : {0}"],
    fx_every: ["Vérification automatique toutes les 2 minutes.", "Automatic check every 2 minutes.", "Comprobación automática cada 2 minutos.", "Controllo automatico ogni 2 minuti.", "Verificação automática a cada 2 minutos.", "Automatische Prüfung alle 2 Minuten.", "Ukaguzi wa moja kwa moja kila dakika 2.", "Etalelami moko moko na miniti 2."],
    fx_others: ["Dans d'autres devises", "In other currencies", "En otras divisas", "In altre valute", "Em outras moedas", "In anderen Währungen", "Kwa sarafu nyingine", "Na mbongo mosusu"],
    fx_pop: ["Courantes", "Popular", "Habituales", "Comuni", "Comuns", "Häufig", "Maarufu", "Ya mbala mingi"],
    fx_all: ["Toutes les devises", "All currencies", "Todas las divisas", "Tutte le valute", "Todas as moedas", "Alle Währungen", "Sarafu zote", "Mbongo nyonso"],
    fx_stale: ["Hors ligne : derniers taux enregistrés ({0})", "Offline: last saved rates ({0})", "Sin conexión: últimas tasas guardadas ({0})", "Offline: ultimi tassi salvati ({0})", "Offline: últimas taxas salvas ({0})", "Offline: zuletzt gespeicherte Kurse ({0})", "Nje ya mtandao: viwango vya mwisho vilivyohifadhiwa ({0})", "Na réseau te : ba ntalo ya suka ebombami ({0})"],
    fx_src_name: ["Source : {0}", "Source: {0}", "Fuente: {0}", "Fonte: {0}", "Fonte: {0}", "Quelle: {0}", "Chanzo: {0}", "Source : {0}"],
    // --- affiches
    ps_format: ["Format", "Format", "Formato", "Formato", "Formato", "Format", "Muundo", "Format"],
    ps_f_sq: ["Carré", "Square", "Cuadrado", "Quadrato", "Quadrado", "Quadrat", "Mraba", "Carré"],
    ps_f_pt: ["Portrait", "Portrait", "Vertical", "Verticale", "Retrato", "Hochformat", "Wima", "Portrait"],
    ps_f_st: ["Story", "Story", "Story", "Story", "Story", "Story", "Story", "Story"],
    ps_f_ls: ["Paysage", "Landscape", "Horizontal", "Orizzontale", "Paisagem", "Querformat", "Mlalo", "Paysage"],
    ps_style: ["Style", "Style", "Estilo", "Stile", "Estilo", "Stil", "Mtindo", "Style"],
    ps_s_hi: ["Surligné", "Highlight", "Resaltado", "Evidenziato", "Destacado", "Hervorgehoben", "Kuangazia", "Surligné"],
    ps_s_quote: ["Citation", "Quote", "Cita", "Citazione", "Citação", "Zitat", "Nukuu", "Citation"],
    ps_s_promo: ["Annonce", "Announcement", "Anuncio", "Annuncio", "Anúncio", "Anzeige", "Tangazo", "Annonce"],
    ps_s_photo: ["Sur photo", "On photo", "Sobre foto", "Su foto", "Sobre foto", "Auf Foto", "Kwenye picha", "Likolo ya photo"],
    ps_title: ["Titre", "Title", "Título", "Titolo", "Título", "Titel", "Kichwa", "Titre"],
    ps_text: ["Texte", "Text", "Texto", "Testo", "Texto", "Text", "Maandishi", "Texte"],
    ps_sub: ["Texte secondaire", "Secondary text", "Texto secundario", "Testo secondario", "Texto secundário", "Zweiter Text", "Maandishi ya pili", "Texte ya mibale"],
    ps_price: ["Prix ou mention", "Price or label", "Precio o mención", "Prezzo o dicitura", "Preço ou menção", "Preis oder Hinweis", "Bei au tangazo", "Ntalo to mention"],
    ps_contact: ["Contact (téléphone, @compte)", "Contact (phone, @account)", "Contacto (teléfono, @cuenta)", "Contatto (telefono, @account)", "Contato (telefone, @conta)", "Kontakt (Telefon, @Konto)", "Mawasiliano (simu, @akaunti)", "Contact (téléphone, @compte)"],
    ps_author: ["Auteur (facultatif)", "Author (optional)", "Autor (opcional)", "Autore (facoltativo)", "Autor (opcional)", "Autor (optional)", "Mwandishi (si lazima)", "Auteur (soki olingi)"],
    ps_pos: ["Position du texte", "Text position", "Posición del texto", "Posizione del testo", "Posição do texto", "Textposition", "Mahali pa maandishi", "Esika ya texte"],
    ps_top: ["Haut", "Top", "Arriba", "Alto", "Topo", "Oben", "Juu", "Likolo"],
    ps_mid: ["Milieu", "Middle", "Centro", "Centro", "Meio", "Mitte", "Katikati", "Katikati"],
    ps_bot: ["Bas", "Bottom", "Abajo", "Basso", "Base", "Unten", "Chini", "Nse"],
    ps_size: ["Taille du texte", "Text size", "Tamaño del texto", "Dimensione del testo", "Tamanho do texto", "Textgröße", "Ukubwa wa maandishi", "Monene ya texte"],
    ps_font: ["Police", "Font", "Fuente", "Carattere", "Fonte", "Schrift", "Fonti", "Police"],
    ps_fn_mod: ["Moderne", "Modern", "Moderna", "Moderno", "Moderna", "Modern", "Ya kisasa", "Ya sika"],
    ps_fn_cla: ["Classique", "Classic", "Clásica", "Classico", "Clássica", "Klassisch", "Ya kawaida", "Ya kala"],
    ps_fn_imp: ["Impact", "Impact", "Impacto", "Impatto", "Impacto", "Wucht", "Nguvu", "Makasi"],
    ps_palette: ["Couleurs", "Colors", "Colores", "Colori", "Cores", "Farben", "Rangi", "Ba couleurs"],
    ps_zoom: ["Zoom de la photo", "Photo zoom", "Zoom de la foto", "Zoom della foto", "Zoom da foto", "Foto-Zoom", "Kukuza picha", "Zoom ya photo"],
    ps_jpg: ["JPG léger", "Light JPG", "JPG ligero", "JPG leggero", "JPG leve", "Leichtes JPG", "JPG nyepesi", "JPG pamba"],
    ps_pick: ["Choisir une photo", "Choose a photo", "Elegir una foto", "Scegli una foto", "Escolher uma foto", "Foto auswählen", "Chagua picha", "Pona photo"],
    ps_ready: ["Ton affiche est prête.", "Your poster is ready.", "Tu cartel está listo.", "Il tuo poster è pronto.", "Seu cartaz está pronto.", "Dein Plakat ist fertig.", "Bango lako liko tayari.", "Affiche na yo etɛlɛmi."],
    ps_need_text: ["Écris un texte pour créer l'affiche.", "Write some text to create the poster.", "Escribe un texto para crear el cartel.", "Scrivi un testo per creare il poster.", "Escreva um texto para criar o cartaz.", "Schreibe einen Text, um das Plakat zu erstellen.", "Andika maandishi ili kutengeneza bango.", "Koma texte mpo na kosala affiche."],
    // --- hashtags
    hs_platform: ["Réseau", "Platform", "Red", "Piattaforma", "Plataforma", "Plattform", "Mtandao", "Réseau"],
    hs_region: ["Zone", "Region", "Zona", "Area", "Região", "Region", "Eneo", "Esika"],
    hs_r_cd: ["Congo (RDC)", "DR Congo", "RD Congo", "RD Congo", "RD Congo", "DR Kongo", "DR Kongo", "Congo (RDC)"],
    hs_r_af: ["Afrique", "Africa", "África", "Africa", "África", "Afrika", "Afrika", "Afrika"],
    hs_r_wd: ["International", "International", "Internacional", "Internazionale", "Internacional", "International", "Kimataifa", "International"],
    hs_city: ["Ville (facultatif)", "City (optional)", "Ciudad (opcional)", "Città (facoltativo)", "Cidade (opcional)", "Stadt (optional)", "Jiji (si lazima)", "Engumba (soki olingi)"],
    hs_sel: ["{0} choisis sur {1}", "{0} selected of {1}", "{0} elegidos de {1}", "{0} scelti su {1}", "{0} escolhidos de {1}", "{0} von {1} gewählt", "{0} kati ya {1}", "{0} ya {1} ependami"],
    hs_copy_sel: ["Copier la sélection", "Copy selection", "Copiar selección", "Copia selezione", "Copiar seleção", "Auswahl kopieren", "Nakili ulizochagua", "Kopi oyo opona"],
    hs_tip: ["Conseil : {0} hashtags maximum pour ce réseau. Touche un hashtag pour le retirer.", "Tip: {0} hashtags maximum for this platform. Tap a hashtag to remove it.", "Consejo: máximo {0} hashtags en esta red. Toca un hashtag para quitarlo.", "Consiglio: massimo {0} hashtag su questa piattaforma. Tocca un hashtag per rimuoverlo.", "Dica: no máximo {0} hashtags nesta rede. Toque num hashtag para removê-lo.", "Tipp: höchstens {0} Hashtags für dieses Netzwerk. Tippe auf einen Hashtag, um ihn zu entfernen.", "Ushauri: hashtag {0} kwa kiwango cha juu kwenye mtandao huu. Gusa hashtag ili kuiondoa.", "Toli : ba hashtags {0} na likolo mpo na réseau oyo. Fina hashtag mpo na kolongola yango."],
    hs_save: ["Enregistrer cet ensemble", "Save this set", "Guardar este conjunto", "Salva questo set", "Salvar este conjunto", "Dieses Set speichern", "Hifadhi seti hii", "Bomba ensemble oyo"],
    hs_mine: ["Mes ensembles", "My sets", "Mis conjuntos", "I miei set", "Meus conjuntos", "Meine Sets", "Seti zangu", "Ba ensemble na ngai"],
    hs_del: ["Supprimer", "Delete", "Eliminar", "Elimina", "Excluir", "Löschen", "Futa", "Longola"],
    hs_use: ["Utiliser", "Use", "Usar", "Usa", "Usar", "Verwenden", "Tumia", "Salela"],
    n_realestate: ["Immobilier", "Real estate", "Inmobiliaria", "Immobiliare", "Imobiliário", "Immobilien", "Mali isiyohamishika", "Ndako"],
    n_education: ["Éducation", "Education", "Educación", "Istruzione", "Educação", "Bildung", "Elimu", "Éducation"],
    n_health: ["Santé", "Health", "Salud", "Salute", "Saúde", "Gesundheit", "Afya", "Bokolongono"],
    n_agri: ["Agriculture", "Agriculture", "Agricultura", "Agricoltura", "Agricultura", "Landwirtschaft", "Kilimo", "Agriculture"],
    n_auto: ["Auto et moto", "Cars and bikes", "Autos y motos", "Auto e moto", "Carros e motos", "Auto und Motorrad", "Magari na pikipiki", "Motuka na moto"],
    n_events: ["Événements et mariage", "Events and weddings", "Eventos y bodas", "Eventi e matrimoni", "Eventos e casamentos", "Events und Hochzeit", "Matukio na harusi", "Ba fêtes na libala"],
    n_family: ["Famille et enfants", "Family and kids", "Familia y niños", "Famiglia e bambini", "Família e crianças", "Familie und Kinder", "Familia na watoto", "Libota na bana"],
    n_art: ["Art et photo", "Art and photo", "Arte y foto", "Arte e foto", "Arte e foto", "Kunst und Foto", "Sanaa na picha", "Art na photo"]
  };

  /* ---------------------------------------------------------------- contexte + petits outils */
  var ctx = { lang: 'fr', t: function (k) { return k; }, toast: function () {}, svg: function () { return ''; }, getUser: function () { return null; }, openTool: null, setQr: null };

  function langIndex() { var i = LANGS.indexOf(ctx.lang); return i < 0 ? 1 : i; }
  function tr(key) {
    var a = T[key];
    if (!a) return ctx.t(key);
    var i = langIndex();
    var s = a[i] || (i > 5 ? a[0] : a[1]) || a[0];
    for (var n = 1; n < arguments.length; n++) s = s.split('{' + (n - 1) + '}').join(String(arguments[n]));
    return s;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function locale() { return LOCALE[ctx.lang] || 'fr-FR'; }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  function q(body, sel) { return body.querySelector(sel); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }
  function saveBlob(blob, name) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  function copy(text, btn) {
    function done() {
      if (!btn) { ctx.toast(ctx.t('copied'), 'success'); return; }
      var old = btn.getAttribute('data-old') || btn.textContent;
      btn.setAttribute('data-old', old);
      btn.textContent = ctx.t('copied'); btn.classList.add('done');
      setTimeout(function () { btn.textContent = old; btn.classList.remove('done'); }, 1400);
    }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done();
      } catch (e) { ctx.toast(ctx.t('unavailable')); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }
  function shareBlob(blob, name, text) {
    var file = null;
    try { file = new File([blob], name, { type: blob.type }); } catch (e) { /* ignore */ }
    if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      return navigator.share(text ? { files: [file], text: text } : { files: [file] }).catch(function () { /* annulé */ });
    }
    saveBlob(blob, name);
  }
  function shareText(text) {
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* annulé */ }); } else copy(text, null);
  }
  function stripToBase(s) { return s.normalize ? s.normalize('NFD') : s; }
  function ensureScript(src, test) {
    return new Promise(function (resolve, reject) {
      if (test()) { resolve(); return; }
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { test() ? resolve() : reject(new Error('load')); };
      s.onerror = function () { reject(new Error('load')); };
      document.head.appendChild(s);
    });
  }

  /* ---------------------------------------------------------------- styles (injectés une seule fois) */
  function injectCss() {
    if (document.getElementById('cn-tb-css')) return;
    var s = document.createElement('style'); s.id = 'cn-tb-css';
    s.textContent =
      '.tb-seg{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}' +
      '.tb-seg button{border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:999px;padding:8px 13px;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer;min-height:38px}' +
      '.tb-seg button.on{background:#14263f;border-color:#14263f;color:#fff}' +
      '.tb-seg.sm button{padding:6px 11px;min-height:34px;font-size:.76rem}' +
      '.tb-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
      '.tb-row.c1{grid-template-columns:1fr}.tb-row.c3{grid-template-columns:repeat(3,1fr)}' +
      '.tb-phone{display:grid;grid-template-columns:minmax(0,46%) minmax(0,1fr);gap:8px}' +
      '.tb-card{background:var(--white);border:1px solid var(--line);border-radius:16px;padding:14px;margin:10px 0}' +
      '.tb-card h4{margin:0 0 8px;font-size:.84rem;font-weight:800}' +
      '.tb-sw{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}' +
      '.tb-sw button{width:34px;height:34px;border-radius:50%;border:2px solid var(--line);padding:0;cursor:pointer;position:relative}' +
      '.tb-sw button.on{border-color:#14263f;box-shadow:0 0 0 2px var(--white) inset}' +
      '.tb-sw button i{position:absolute;right:2px;bottom:2px;width:13px;height:13px;border-radius:50%;border:1px solid rgba(0,0,0,.28)}' +
      '.tb-bubble{background:#d6e4f5;color:#14263f;border-radius:14px 14px 4px 14px;padding:10px 12px;font-size:.92rem;line-height:1.4;white-space:pre-wrap;word-break:break-word;margin-left:auto;max-width:92%}' +
      '.tb-chat{background:#e8edf4;border-radius:14px;padding:12px;margin:8px 0 12px;display:flex}' +
      '.tb-live{display:inline-flex;align-items:center;gap:6px;font-size:.72rem;font-weight:800;color:#1d4f91;background:#e8f0fa;border-radius:999px;padding:3px 9px}' +
      '.tb-live i{width:7px;height:7px;border-radius:50%;background:#2f9e44;display:inline-block;animation:tbp 1.6s ease-in-out infinite}' +
      '@keyframes tbp{0%,100%{opacity:1}50%{opacity:.3}}' +
      '@media (prefers-reduced-motion:reduce){.tb-live i{animation:none}}' +
      '.tb-fx-list{display:grid;gap:6px;margin-top:6px}' +
      '.tb-fx-item{display:flex;justify-content:space-between;gap:10px;font-size:.88rem;padding:8px 10px;border:1px solid var(--line);border-radius:12px;background:var(--white)}' +
      '.tb-fx-item b{font-variant-numeric:tabular-nums}' +
      '.tb-tags{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}' +
      '.tb-tag{border:1px solid var(--line);background:var(--white);color:var(--ink);border-radius:999px;padding:7px 12px;font:inherit;font-size:.82rem;font-weight:700;cursor:pointer}' +
      '.tb-tag.on{background:#14263f;border-color:#14263f;color:#fff}' +
      '.tb-saved{display:flex;align-items:center;gap:8px;border:1px solid var(--line);background:var(--white);border-radius:12px;padding:8px 10px;margin-bottom:6px;font-size:.84rem}' +
      '.tb-saved span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.tb-mini{border:none;border-radius:9px;padding:7px 10px;font:inherit;font-size:.74rem;font-weight:800;cursor:pointer;background:var(--btn);color:#fff}' +
      '.tb-mini.alt{background:#e8edf4;color:#28374f}' +
      '.tb-stage{display:flex;justify-content:center;background:var(--green-light);border:1px solid var(--line);border-radius:16px;padding:14px;margin:6px 0 10px}' +
      '.tb-stage canvas{width:100%;max-width:330px;height:auto;border-radius:8px}' +
      '.tb-range{width:100%}' +
      '.tb-file{display:flex;align-items:center;justify-content:center;gap:8px;border:1.5px dashed var(--line);border-radius:14px;padding:14px;font-weight:700;font-size:.86rem;cursor:pointer;color:#28374f;background:var(--white)}' +
      '.tb-file input{position:absolute;opacity:0;width:1px;height:1px}' +
      '.tb-chk{display:flex;align-items:center;gap:8px;font-size:.84rem;font-weight:700;margin:2px 0 12px}' +
      '.tb-chk input{width:18px;height:18px}';
    document.head.appendChild(s);
  }

  /* ---------------------------------------------------------------- numéros de téléphone (WhatsApp, SMS, contact…) */
  var COUNTRIES = [['CD', '243'], ['CG', '242'], ['CM', '237'], ['GA', '241'], ['CF', '236'], ['TD', '235'], ['GQ', '240'], ['AO', '244'], ['BI', '257'], ['RW', '250'], ['UG', '256'], ['KE', '254'], ['TZ', '255'], ['SS', '211'], ['ET', '251'], ['ZM', '260'], ['ZW', '263'], ['MZ', '258'], ['MW', '265'], ['ZA', '27'], ['NA', '264'], ['BW', '267'], ['MG', '261'], ['MU', '230'], ['SN', '221'], ['CI', '225'], ['ML', '223'], ['BF', '226'], ['NE', '227'], ['TG', '228'], ['BJ', '229'], ['GN', '224'], ['GH', '233'], ['NG', '234'], ['LR', '231'], ['SL', '232'], ['MR', '222'], ['MA', '212'], ['DZ', '213'], ['TN', '216'], ['EG', '20'], ['LY', '218'], ['SD', '249'], ['DJ', '253'], ['SO', '252'], ['FR', '33'], ['BE', '32'], ['CH', '41'], ['LU', '352'], ['DE', '49'], ['IT', '39'], ['ES', '34'], ['PT', '351'], ['GB', '44'], ['IE', '353'], ['NL', '31'], ['US', '1'], ['CA', '1'], ['BR', '55'], ['MX', '52'], ['HT', '509'], ['CN', '86'], ['IN', '91'], ['AE', '971'], ['SA', '966'], ['TR', '90'], ['LB', '961']];
  function dialOf(iso) { for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i][0] === iso) return COUNTRIES[i][1]; return '243'; }
  function regionName(iso) {
    try { return new Intl.DisplayNames([ctx.lang === 'ln' ? 'fr' : ctx.lang], { type: 'region' }).of(iso) || iso; } catch (e) { return iso; }
  }
  function defaultCountry() {
    var saved = store.get('cn_tb_cc', '');
    if (saved && dialOf(saved) && COUNTRIES.some(function (c) { return c[0] === saved; })) return saved;
    var m = /[-_]([A-Za-z]{2})\b/.exec((navigator.language || '') + '');
    if (m && COUNTRIES.some(function (c) { return c[0] === m[1].toUpperCase(); })) return m[1].toUpperCase();
    return 'CD';
  }
  /* Renvoie '' (champ vide), null (numéro invalide) ou les chiffres complets avec l'indicatif. */
  function fullNumber(dial, raw) {
    var s = String(raw || '').trim(), d = s.replace(/\D/g, '');
    if (!d) return '';
    if (s.charAt(0) === '+') { /* déjà international */ }
    else if (d.indexOf('00') === 0) d = d.slice(2);
    else {
      d = d.replace(/^0+/, '');
      if (!(d.indexOf(dial) === 0 && d.length >= dial.length + 8)) d = dial + d;
    }
    if (d.length < 8 || d.length > 15) return null;
    return d;
  }
  function prettyNumber(d) { return d ? '+' + d.replace(/^(\d{1,3})(\d{2,3})(\d{3})(\d+)$/, '$1 $2 $3 $4') : ''; }
  function phoneHtml(id, labelKey) {
    var cc = defaultCountry();
    var list = COUNTRIES.map(function (c) { return { iso: c[0], dial: c[1], name: regionName(c[0]) }; })
      .sort(function (a, b) { return a.name.localeCompare(b.name, locale()); });
    var opts = list.map(function (c) { return '<option value="' + c.iso + '"' + (c.iso === cc ? ' selected' : '') + '>' + esc(c.name) + ' (+' + c.dial + ')</option>'; }).join('');
    return '<div class="mp-field"><label for="' + id + '-n">' + esc(tr(labelKey || 'wa_number')) + '</label><div class="tb-phone">' +
      '<select id="' + id + '-c" class="text-input" aria-label="' + esc(tr('wa_country')) + '">' + opts + '</select>' +
      '<input type="tel" id="' + id + '-n" class="text-input" inputmode="tel" autocomplete="off" placeholder="81 234 5678"></div></div>';
  }
  function readPhone(body, id) {
    var c = q(body, '#' + id + '-c'), n = q(body, '#' + id + '-n');
    if (!c || !n) return '';
    store.set('cn_tb_cc', c.value);
    return fullNumber(dialOf(c.value), n.value);
  }

  var builders = {};

  /* ================================================================ QR CODE */
  var QR_PRESETS = ['#000000', '#14263f', '#1d4f91', '#28374f', '#0b6e4f', '#7a1f2b'];
  var QR_VERSION = '20261212';
  function qrEnsure() {
    return ensureScript('qr-lite.js?v=' + QR_VERSION, function () { return !!(root.CNQR && root.CNQR.encode); });
  }
  function isFinder(x, y, n) { return (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8); }
  function drawQr(canvas, m, target, fg, bg, shape) {
    var n = m.length, quiet = 4, scale = Math.max(2, Math.round(target / (n + quiet * 2))), px = (n + quiet * 2) * scale;
    canvas.width = px; canvas.height = px;
    var c = canvas.getContext('2d');
    c.fillStyle = bg; c.fillRect(0, 0, px, px); c.fillStyle = fg;
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      if (!m[y][x]) continue;
      var X = (x + quiet) * scale, Y = (y + quiet) * scale;
      if (shape === 'square' || isFinder(x, y, n)) { c.fillRect(X, Y, scale, scale); }
      else if (shape === 'dots') { c.beginPath(); c.arc(X + scale / 2, Y + scale / 2, scale * 0.47, 0, Math.PI * 2); c.fill(); }
      else {
        var r = scale * 0.32;
        c.beginPath(); c.moveTo(X + r, Y); c.arcTo(X + scale, Y, X + scale, Y + scale, r); c.arcTo(X + scale, Y + scale, X, Y + scale, r);
        c.arcTo(X, Y + scale, X, Y, r); c.arcTo(X, Y, X + scale, Y, r); c.closePath(); c.fill();
      }
    }
    return px;
  }
  function qrSvg(m, fg, bg, shape) {
    var n = m.length, qt = 4, t = n + qt * 2, d = '', i = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      if (!m[y][x]) continue;
      var X = x + qt, Y = y + qt;
      if (shape === 'square' || isFinder(x, y, n)) d += 'M' + X + ' ' + Y + 'h1v1h-1z';
      else if (shape === 'dots') i += '<circle cx="' + (X + 0.5) + '" cy="' + (Y + 0.5) + '" r="0.47"/>';
      else i += '<rect x="' + X + '" y="' + Y + '" width="1" height="1" rx="0.32"/>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '" width="' + t * 8 + '" height="' + t * 8 + '" role="img" aria-label="QR code">' +
      '<rect width="' + t + '" height="' + t + '" fill="' + bg + '"/><g fill="' + fg + '"><path d="' + d + '"/>' + i + '</g></svg>';
  }
  function lum(hex) {
    var h = String(hex || '#000000').replace('#', '');
    if (h.length === 3) h = h.replace(/(.)/g, '$1$1');
    function ch(i) { var v = (parseInt(h.slice(i, i + 2), 16) || 0) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function wifiEsc(s) { return String(s).replace(/([\\;,:"])/g, '\\$1'); }
  function vEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); }
  var QR_FIELDS = {
    text: [{ id: 'v', k: 'qr_text_label', ta: 1, max: 900, ph: 'https://…' }],
    wa: [{ phone: 1 }, { id: 'm', k: 'wa_msg', ta: 1, max: 400 }],
    wifi: [{ id: 's', k: 'qr_ssid', max: 32 }, { id: 'p', k: 'qr_pass', max: 63 }, { id: 'sec', k: 'qr_sec', sel: ['WPA', 'WEP', 'nopass'] }, { id: 'h', k: 'qr_hidden', chk: 1 }],
    card: [{ id: 'f', k: 'qr_first', max: 40 }, { id: 'l', k: 'qr_last', max: 40 }, { id: 'o', k: 'qr_org', max: 60 }, { phone: 1 }, { id: 'e', k: 'qr_email', max: 80, type: 'email' }, { id: 'w', k: 'qr_web', max: 120, ph: 'https://' }],
    mail: [{ id: 'e', k: 'qr_email', max: 80, type: 'email' }, { id: 's', k: 'qr_subject', max: 100 }, { id: 'b', k: 'qr_message', ta: 1, max: 400 }],
    sms: [{ phone: 1 }, { id: 'm', k: 'qr_message', ta: 1, max: 300 }],
    tel: [{ phone: 1 }],
    geo: [{ id: 'la', k: 'qr_lat', max: 12, inputmode: 'decimal' }, { id: 'ln', k: 'qr_lng', max: 12, inputmode: 'decimal' }, { geoBtn: 1 }]
  };
  var QR_TYPES = ['text', 'wa', 'wifi', 'card', 'mail', 'sms', 'tel', 'geo'];
  var QR_TYPE_KEY = { text: 'qr_t_text', wa: 'qr_t_wa', wifi: 'qr_t_wifi', card: 'qr_t_card', mail: 'qr_t_mail', sms: 'qr_t_sms', tel: 'qr_t_tel', geo: 'qr_t_geo' };

  builders.qr = function (body) {
    var user = ctx.getUser();
    var st = store.get('cn_tb_qr', null) || {};
    st = { type: QR_TYPES.indexOf(st.type) >= 0 ? st.type : 'text', shape: /^(square|rounded|dots)$/.test(st.shape) ? st.shape : 'square', size: [512, 1024, 2048].indexOf(st.size) >= 0 ? st.size : 1024, fg: /^#[0-9a-f]{6}$/i.test(st.fg || '') ? st.fg : '#000000', bg: /^#[0-9a-f]{6}$/i.test(st.bg || '') ? st.bg : '#ffffff' };
    var saveSt = function () { store.set('cn_tb_qr', st); };
    var pend = root.CNToolbox.pendingQr; root.CNToolbox.pendingQr = null;
    if (pend && pend.text) st.type = 'text';
    var current = { text: '', matrix: null };

    function segHtml(list, active, attr, labelFn) {
      return '<div class="tb-seg sm" role="group">' + list.map(function (v) {
        return '<button type="button" ' + attr + '="' + esc(v) + '" class="' + (String(v) === String(active) ? 'on' : '') + '" aria-pressed="' + (String(v) === String(active)) + '">' + esc(labelFn(v)) + '</button>';
      }).join('') + '</div>';
    }
    function fieldsHtml() {
      return QR_FIELDS[st.type].map(function (f) {
        if (f.phone) return phoneHtml('tbq-p', st.type === 'sms' || st.type === 'tel' || st.type === 'card' ? 'qr_t_tel' : 'wa_number');
        if (f.geoBtn) return '<div class="mp-actions"><button type="button" class="btn btn-outline" id="tbq-pos">' + ctx.svg('locate', 16) + ' ' + esc(tr('qr_use_pos')) + '</button></div>';
        if (f.chk) return '<label class="tb-chk"><input type="checkbox" data-f="' + f.id + '"> ' + esc(tr(f.k)) + '</label>';
        var label = '<label for="tbq-' + f.id + '">' + esc(tr(f.k)) + '</label>';
        var inner;
        if (f.sel) inner = '<select id="tbq-' + f.id + '" data-f="' + f.id + '" class="text-input">' + f.sel.map(function (o) { return '<option value="' + o + '">' + esc(o === 'nopass' ? tr('qr_sec_open') : o) + '</option>'; }).join('') + '</select>';
        else if (f.ta) inner = '<textarea id="tbq-' + f.id + '" data-f="' + f.id + '" class="text-input" rows="3" maxlength="' + f.max + '" placeholder="' + esc(f.ph || '') + '"></textarea>';
        else inner = '<input id="tbq-' + f.id + '" data-f="' + f.id + '" class="text-input" type="' + (f.type || 'text') + '" maxlength="' + f.max + '" ' + (f.inputmode ? 'inputmode="' + f.inputmode + '" ' : '') + 'autocomplete="off" placeholder="' + esc(f.ph || '') + '">';
        return '<div class="mp-field">' + label + inner + '</div>';
      }).join('') + (st.type === 'text' && user ? '<div class="mp-chips"><button type="button" class="mp-chip" data-fill="profile">' + esc(ctx.t('qr_my_profile')) + '</button><button type="button" class="mp-chip" data-fill="ref">' + esc(ctx.t('qr_my_ref')) + '</button></div>' : '');
    }
    function layout() {
      body.innerHTML =
        '<div id="tbq-types"></div><div id="tbq-form"></div>' +
        '<div class="tb-card"><h4>' + esc(tr('qr_shape')) + '</h4><div id="tbq-shape"></div>' +
        '<h4>' + esc(tr('qr_colors')) + '</h4><div class="tb-sw" id="tbq-sw"></div>' +
        '<div class="mp-two"><label class="mp-color"><input type="color" id="tbq-fg" value="' + st.fg + '"><span>' + esc(ctx.t('qr_fg')) + '</span></label>' +
        '<label class="mp-color"><input type="color" id="tbq-bg" value="' + st.bg + '"><span>' + esc(ctx.t('qr_bg')) + '</span></label></div>' +
        '<h4 style="margin-top:12px">' + esc(tr('qr_size')) + '</h4><div id="tbq-size"></div></div>' +
        '<div class="tb-stage"><canvas id="tbq-canvas" width="330" height="330" role="img" aria-label="QR code"></canvas></div>' +
        '<p class="mp-hint" id="tbq-msg" aria-live="polite"></p>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" id="tbq-png">' + ctx.svg('download', 16) + ' ' + esc(tr('c_save_png')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbq-svg">' + ctx.svg('download', 16) + ' ' + esc(tr('qr_svg')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-outline" id="tbq-share">' + ctx.svg('share', 16) + ' ' + esc(ctx.t('share')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbq-copy">' + esc(ctx.t('copy')) + '</button></div>' +
        '<p class="mp-hint">' + esc(tr('qr_test')) + '</p>';
      paintTypes(); paintForm(); paintOptions();
    }
    function paintTypes() { q(body, '#tbq-types').innerHTML = segHtml(QR_TYPES, st.type, 'data-type', function (v) { return tr(QR_TYPE_KEY[v]); }); }
    function paintForm() { q(body, '#tbq-form').innerHTML = fieldsHtml(); }
    function paintOptions() {
      q(body, '#tbq-shape').innerHTML = segHtml(['square', 'rounded', 'dots'], st.shape, 'data-shape', function (v) { return tr(v === 'square' ? 'qr_sq' : v === 'rounded' ? 'qr_rd' : 'qr_dt'); });
      q(body, '#tbq-size').innerHTML = segHtml([512, 1024, 2048], st.size, 'data-size', function (v) { return tr(v === 512 ? 'qr_sz_s' : v === 1024 ? 'qr_sz_m' : 'qr_sz_l') + ' · ' + v + ' px'; });
      q(body, '#tbq-sw').innerHTML = QR_PRESETS.map(function (c) { return '<button type="button" data-c="' + c + '" style="background:' + c + '" class="' + (c.toLowerCase() === st.fg.toLowerCase() ? 'on' : '') + '" aria-label="' + c + '"></button>'; }).join('');
    }
    function get(id) { var e = q(body, '[data-f="' + id + '"]'); return e ? (e.type === 'checkbox' ? e.checked : e.value.trim()) : ''; }
    function payload() {
      var t = st.type, p;
      if (t === 'text') {
        var v = get('v'); if (!v) return { need: 1 };
        if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(v)) return { text: 'https://' + v, auto: 1 };
        return { text: v };
      }
      if (t === 'wa' || t === 'sms' || t === 'tel') {
        p = readPhone(body, 'tbq-p');
        if (p === '') return { need: 1 }; if (p === null) return { err: 'wa_invalid' };
        var m = t === 'tel' ? '' : get('m');
        if (t === 'wa') return { text: 'https://wa.me/' + p + (m ? '?text=' + encodeURIComponent(m) : '') };
        if (t === 'sms') return { text: 'sms:+' + p + (m ? '?body=' + encodeURIComponent(m) : '') };
        return { text: 'tel:+' + p };
      }
      if (t === 'wifi') {
        var s = get('s'); if (!s) return { need: 1 };
        var sec = get('sec') || 'WPA', pw = get('p');
        return { text: 'WIFI:T:' + (sec === 'nopass' ? 'nopass' : sec) + ';S:' + wifiEsc(s) + ';' + (sec !== 'nopass' && pw ? 'P:' + wifiEsc(pw) + ';' : '') + (get('h') ? 'H:true;' : '') + ';' };
      }
      if (t === 'card') {
        var f = get('f'), l = get('l'), o = get('o'), e = get('e'), w = get('w');
        p = readPhone(body, 'tbq-p');
        if (!f && !l && !o) return { need: 1 };
        if (p === null) return { err: 'wa_invalid' };
        var lines = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + vEsc(l) + ';' + vEsc(f) + ';;;', 'FN:' + vEsc((f + ' ' + l).trim() || o)];
        if (o) lines.push('ORG:' + vEsc(o));
        if (p) lines.push('TEL;TYPE=CELL:+' + p);
        if (e) lines.push('EMAIL:' + vEsc(e));
        if (w) lines.push('URL:' + (/^https?:\/\//i.test(w) ? w : 'https://' + w));
        lines.push('END:VCARD');
        return { text: lines.join('\n') };
      }
      if (t === 'mail') {
        var to = get('e'); if (!to) return { need: 1 };
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) return { err: 'qr_need' };
        var par = [], sj = get('s'), bd = get('b');
        if (sj) par.push('subject=' + encodeURIComponent(sj)); if (bd) par.push('body=' + encodeURIComponent(bd));
        return { text: 'mailto:' + to + (par.length ? '?' + par.join('&') : '') };
      }
      if (t === 'geo') {
        var la = parseFloat(String(get('la')).replace(',', '.')), lo = parseFloat(String(get('ln')).replace(',', '.'));
        if (!get('la') && !get('ln')) return { need: 1 };
        if (!(la >= -90 && la <= 90 && lo >= -180 && lo <= 180)) return { err: 'qr_need' };
        return { text: 'https://www.google.com/maps?q=' + la.toFixed(6) + ',' + lo.toFixed(6) };
      }
      return { need: 1 };
    }
    function render() {
      var canvas = q(body, '#tbq-canvas'), msg = q(body, '#tbq-msg'), c = canvas.getContext('2d');
      msg.className = 'mp-hint'; current = { text: '', matrix: null };
      var p = payload();
      if (p.need || p.err) {
        c.clearRect(0, 0, canvas.width, canvas.height);
        msg.textContent = p.err ? (p.err === 'wa_invalid' ? ctx.t('wa_invalid') : tr(p.err)) : tr('qr_need');
        if (p.err) msg.classList.add('err');
        return;
      }
      var m = root.CNQR ? root.CNQR.encode(p.text) : null;
      if (!m) { c.clearRect(0, 0, canvas.width, canvas.height); msg.classList.add('err'); msg.textContent = ctx.t('qr_too_long'); return; }
      drawQr(canvas, m, 660, st.fg, st.bg, st.shape);
      current = { text: p.text, matrix: m };
      var bytes = (typeof TextEncoder !== 'undefined') ? new TextEncoder().encode(p.text).length : p.text.length;
      var warn = (lum(st.fg) >= lum(st.bg) || contrast(st.fg, st.bg) < 3) ? ctx.t('qr_contrast') + ' ' : '';
      msg.textContent = warn + (p.auto ? tr('qr_https') + ' ' : '') + tr('qr_info', (m.length - 17) / 4, bytes);
      if (warn) msg.classList.add('err');
    }
    function exportBlob(kind, cb) {
      if (!current.matrix) return;
      if (kind === 'svg') { cb(new Blob([qrSvg(current.matrix, st.fg, st.bg, st.shape)], { type: 'image/svg+xml' }), 'coeurnoh-qr.svg'); return; }
      var big = document.createElement('canvas'); drawQr(big, current.matrix, st.size, st.fg, st.bg, st.shape);
      big.toBlob(function (b) { if (b) cb(b, 'coeurnoh-qr.png'); }, 'image/png');
    }

    layout();
    if (pend && pend.text) { var tv = q(body, '[data-f="v"]'); if (tv) tv.value = pend.text; }
    qrEnsure().then(render).catch(function () { var m = q(body, '#tbq-msg'); if (m) { m.className = 'mp-hint err'; m.textContent = ctx.t('unavailable'); } });

    on(body, 'click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button') : null; if (!b || !body.contains(b)) return;
      var type = b.getAttribute('data-type'), shape = b.getAttribute('data-shape'), size = b.getAttribute('data-size'), col = b.getAttribute('data-c'), fill = b.getAttribute('data-fill');
      if (type) { st.type = type; saveSt(); paintTypes(); paintForm(); render(); }
      else if (shape) { st.shape = shape; saveSt(); paintOptions(); render(); }
      else if (size) { st.size = parseInt(size, 10); saveSt(); paintOptions(); }
      else if (col) { st.fg = col; q(body, '#tbq-fg').value = col; saveSt(); paintOptions(); render(); }
      else if (fill && user) { var t = q(body, '[data-f="v"]'); if (t) { t.value = location.origin + location.pathname + (fill === 'ref' ? '?ref=' : '?profile=') + user.uid; render(); } }
      else if (b.id === 'tbq-pos') {
        if (!navigator.geolocation) { ctx.toast(tr('qr_pos_fail')); return; }
        navigator.geolocation.getCurrentPosition(function (pos) {
          q(body, '[data-f="la"]').value = pos.coords.latitude.toFixed(6); q(body, '[data-f="ln"]').value = pos.coords.longitude.toFixed(6); render();
        }, function () { ctx.toast(tr('qr_pos_fail')); }, { enableHighAccuracy: true, timeout: 12000 });
      }
      else if (b.id === 'tbq-png') exportBlob('png', function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbq-svg') exportBlob('svg', function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbq-share') exportBlob('png', function (blob, name) { shareBlob(blob, name, current.text.length < 300 ? current.text : ''); });
      else if (b.id === 'tbq-copy') { if (current.text) copy(current.text, b); }
    });
    on(body, 'input', function (ev) {
      var id = ev.target.id;
      if (id === 'tbq-fg') { st.fg = ev.target.value; saveSt(); paintOptions(); render(); }
      else if (id === 'tbq-bg') { st.bg = ev.target.value; saveSt(); render(); }
      else if (ev.target.closest && ev.target.closest('#tbq-form')) render();
    });
    on(body, 'change', function (ev) { if (ev.target.closest && ev.target.closest('#tbq-form')) render(); });
  };

  /* ================================================================ LIEN WHATSAPP */
  builders.wa = function (body) {
    var saved = store.get('cn_tb_wa', {}) || {};
    body.innerHTML =
      phoneHtml('tbw', 'wa_number') +
      '<div class="mp-field"><label>' + esc(tr('wa_tpl')) + '</label><div class="tb-seg sm" id="tbw-tpl">' +
      ['info', 'order', 'price', 'book', 'help'].map(function (k) { return '<button type="button" data-tpl="' + k + '">' + esc(tr('wa_l_' + k)) + '</button>'; }).join('') + '</div></div>' +
      '<div class="mp-field"><label for="tbw-m">' + esc(ctx.t('wa_msg')) + '</label><textarea id="tbw-m" class="text-input" rows="3" maxlength="500"></textarea></div>' +
      '<div id="tbw-out" aria-live="polite"></div>';
    var num = q(body, '#tbw-n'), msg = q(body, '#tbw-m'), out = q(body, '#tbw-out'), country = q(body, '#tbw-c');
    if (saved.n) num.value = saved.n;
    if (saved.m) msg.value = saved.m;
    function render() {
      var full = readPhone(body, 'tbw'), text = msg.value.trim();
      store.set('cn_tb_wa', { n: num.value, m: msg.value });
      if (full === '') { out.innerHTML = '<p class="mp-hint">' + esc(tr('wa_empty')) + '</p>'; return; }
      if (full === null) { out.innerHTML = '<p class="mp-hint err">' + esc(ctx.t('wa_invalid')) + '</p>'; return; }
      var link = 'https://wa.me/' + full + (text ? '?text=' + encodeURIComponent(text) : '');
      out.innerHTML =
        '<p class="mp-hint"><b>' + esc(tr('wa_full')) + ' :</b> ' + esc(prettyNumber(full)) + '</p>' +
        (text ? '<div class="mp-field"><label>' + esc(tr('wa_preview')) + '</label></div><div class="tb-chat"><div class="tb-bubble">' + esc(text) + '</div></div>' : '') +
        '<div class="mp-field"><label>' + esc(ctx.t('wa_link')) + '</label></div>' +
        '<div class="mp-out"><span class="mp-out-text small">' + esc(link) + '</span><button type="button" class="mp-copy" id="tbw-copy">' + esc(ctx.t('copy')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" id="tbw-open">' + esc(ctx.t('open')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbw-share">' + ctx.svg('share', 16) + ' ' + esc(tr('wa_share')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-outline" id="tbw-qr">' + esc(ctx.t('wa_make_qr')) + '</button></div>';
      on(q(out, '#tbw-copy'), 'click', function (e) { copy(link, e.currentTarget); });
      on(q(out, '#tbw-open'), 'click', function () { window.open(link, '_blank', 'noopener'); });
      on(q(out, '#tbw-share'), 'click', function () { shareText(link); });
      on(q(out, '#tbw-qr'), 'click', function () { root.CNToolbox.pendingQr = { text: link }; if (ctx.openTool) ctx.openTool('qr'); });
    }
    on(q(body, '#tbw-tpl'), 'click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-tpl]') : null; if (!b) return;
      msg.value = tr('wa_x_' + b.getAttribute('data-tpl')); render();
    });
    on(num, 'input', render); on(msg, 'input', render); on(country, 'change', render);
    render();
  };

  /* ================================================================ TEXTES STYLÉS */
  var FSTYLES = [
    { U: 0x1D400, l: 0x1D41A, d: 0x1D7CE },
    { U: 0x1D434, l: 0x1D44E, ex: { h: 'ℎ' } },
    { U: 0x1D468, l: 0x1D482 },
    { U: 0x1D4D0, l: 0x1D4EA },
    { U: 0x1D56C, l: 0x1D586 },
    { U: 0x1D538, l: 0x1D552, d: 0x1D7D8, exU: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' } },
    { U: 0x1D5D4, l: 0x1D5EE, d: 0x1D7EC },
    { U: 0x1D5A0, l: 0x1D5BA, d: 0x1D7E2 },
    { U: 0x1D608, l: 0x1D622, d: 0x1D7E2 },
    { U: 0x1D670, l: 0x1D68A, d: 0x1D7F6 },
    { U: 0x24B6, l: 0x24D0, circle: 1 },
    { U: 0xFF21, l: 0xFF41, d: 0xFF10 },
    { small: 1 }, { flip: 1 }, { comb: '̶' }, { comb: '̲' }
  ];
  var SMALL = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
  var FLIP = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ㄣ', '5': 'ϛ', '6': '9', '7': 'ㄥ', '8': '8', '9': '6', '0': '0', '?': '¿', '!': '¡', '.': '˙', ',': '\'' };
  var DECORS = ['{}', '✦ {} ✦', '⋆ {} ⋆', '❖ {} ❖', '『 {} 』', '« {} »', '▪ {} ▪'];
  /* Garde les accents : on style la lettre de base, puis on remet les accents combinés après. */
  function styleText(text, st) {
    var s = stripToBase(String(text || '')), out = '', chars = Array.from(s), i, ch, c;
    if (st.flip) {
      for (i = chars.length - 1; i >= 0; i--) { ch = chars[i]; if (/[̀-ͯ]/.test(ch)) continue; out += FLIP[ch.toLowerCase()] || ch; }
      return out;
    }
    for (i = 0; i < chars.length; i++) {
      ch = chars[i]; c = ch.charCodeAt(0);
      if (c >= 0x300 && c <= 0x36f) { out += ch; continue; }
      if (st.comb) { out += (ch === '\n' || ch === ' ') ? ch : ch + st.comb; continue; }
      if (st.small) { out += (c >= 97 && c <= 122) ? SMALL[ch] : ch; continue; }
      if (c >= 65 && c <= 90) out += (st.exU && st.exU[ch]) || String.fromCodePoint(st.U + c - 65);
      else if (c >= 97 && c <= 122) out += (st.ex && st.ex[ch]) || String.fromCodePoint(st.l + c - 97);
      else if (c >= 48 && c <= 57) {
        if (st.circle) out += String.fromCodePoint(c === 48 ? 0x24EA : 0x2460 + c - 49);
        else if (st.d) out += String.fromCodePoint(st.d + c - 48);
        else out += ch;
      } else out += ch;
    }
    return out;
  }
  builders.font = function (body) {
    var saved = store.get('cn_tb_font', {}) || {};
    var decor = DECORS.indexOf(saved.d) >= 0 ? saved.d : '{}';
    body.innerHTML =
      '<div class="mp-field"><label for="tbf-in">' + esc(ctx.t('font_ph')) + '</label>' +
      '<textarea id="tbf-in" class="text-input" rows="2" maxlength="150" placeholder="Coeurnoh"></textarea></div>' +
      '<div class="mp-field"><label>' + esc(tr('ft_decor')) + '</label><div class="tb-seg sm" id="tbf-dec"></div></div>' +
      '<p class="mp-hint" id="tbf-count"></p><div id="tbf-out"></div><p class="mp-hint">' + esc(ctx.t('font_note')) + '</p><p class="mp-hint">' + esc(tr('ft_limits')) + '</p>';
    var input = q(body, '#tbf-in'), out = q(body, '#tbf-out'), cnt = q(body, '#tbf-count'), dec = q(body, '#tbf-dec'), rows = [];
    input.value = saved.t || '';
    function paintDecor() {
      dec.innerHTML = DECORS.map(function (d) {
        return '<button type="button" data-d="' + esc(d) + '" class="' + (d === decor ? 'on' : '') + '">' + esc(d === '{}' ? tr('ft_none') : d.replace('{}', '')) + '</button>';
      }).join('');
    }
    function render() {
      var base = input.value.trim() || 'Coeurnoh';
      store.set('cn_tb_font', { t: input.value, d: decor });
      rows = FSTYLES.map(function (st) { return decor.replace('{}', styleText(base, st)); });
      out.innerHTML = rows.map(function (r, i) {
        return '<div class="mp-out"><span class="mp-out-text">' + esc(r) + '</span><button type="button" class="mp-copy" data-i="' + i + '">' + esc(ctx.t('copy')) + '</button></div>';
      }).join('');
      cnt.textContent = tr('ft_chars', Array.from(input.value).length);
    }
    on(out, 'click', function (ev) { var b = ev.target.closest ? ev.target.closest('[data-i]') : null; if (b) copy(rows[+b.getAttribute('data-i')], b); });
    on(dec, 'click', function (ev) { var b = ev.target.closest ? ev.target.closest('[data-d]') : null; if (!b) return; decor = b.getAttribute('data-d'); paintDecor(); render(); });
    on(input, 'input', render);
    paintDecor(); render();
  };

  /* ================================================================ CONVERTISSEUR EN DIRECT */
  var FX_POP = ['USD', 'EUR', 'CDF', 'XAF', 'XOF', 'GBP'];
  var FX_MORE = ['CAD', 'CHF', 'AED', 'CNY', 'INR', 'TRY', 'BRL', 'MXN', 'ZAR', 'NGN', 'GHS', 'KES', 'TZS', 'UGX', 'RWF', 'BIF', 'ZMW', 'MZN', 'AOA', 'ETB', 'EGP', 'MAD', 'DZD', 'TND', 'GNF', 'MGA', 'MWK', 'SDG', 'XPF', 'HTG', 'JPY', 'KRW', 'RUB', 'SAR', 'AUD', 'NZD', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK'];
  function usdLower(d) {
    if (!d || !d.usd) throw new Error('format');
    var r = {};
    Object.keys(d.usd).forEach(function (k) { var v = d.usd[k]; if (typeof v === 'number' && v > 0 && /^[a-z]{3}$/.test(k)) r[k.toUpperCase()] = v; });
    r.USD = 1;
    return { rates: r, t: Date.parse(d.date) || 0 };
  }
  var FX_SOURCES = [
    { name: 'moneyconvert.net', url: 'https://cdn.moneyconvert.net/api/latest.json', parse: function (d) { if (!d || !d.rates || typeof d.rates !== 'object') throw new Error('format'); var r = {}; Object.keys(d.rates).forEach(function (k) { var v = d.rates[k]; if (typeof v === 'number' && v > 0 && /^[A-Z]{3}$/.test(k)) r[k] = v; }); r.USD = 1; return { rates: r, t: Date.parse(d.ts) || 0 }; } },
    { name: 'open.er-api.com', url: 'https://open.er-api.com/v6/latest/USD', parse: function (d) { if (!d || d.result !== 'success' || !d.rates) throw new Error('format'); return { rates: d.rates, t: (d.time_last_update_unix || 0) * 1000 }; } },
    { name: 'currency-api (jsDelivr)', url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', parse: usdLower },
    { name: 'currency-api (Cloudflare)', url: 'https://latest.currency-api.pages.dev/v1/currencies/usd.json', parse: usdLower }
  ];
  function fetchJson(url, ms) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null, timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms) : null;
    return fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (timer) clearTimeout(timer); if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .catch(function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  var FX_KEY = 'cn_fx_v2';
  function fxLoad(force) {
    var cache = store.get(FX_KEY, null), now = Date.now();
    if (!force && cache && cache.rates && now - cache.f < 100000) return Promise.resolve({ rates: cache.rates, t: cache.t, f: cache.f, src: cache.src, stale: false });
    var i = 0;
    function next() {
      if (i >= FX_SOURCES.length) return Promise.reject(new Error('all'));
      var s = FX_SOURCES[i++];
      return fetchJson(s.url, 7000).then(s.parse).then(function (p) {
        if (!p.rates || !(p.rates.USD > 0) || !(p.rates.EUR > 0)) throw new Error('data');
        var pack = { rates: p.rates, t: p.t, f: Date.now(), src: s.name };
        store.set(FX_KEY, pack);
        return { rates: pack.rates, t: pack.t, f: pack.f, src: pack.src, stale: false };
      }).catch(next);
    }
    return next().catch(function (e) {
      var old = cache || (function () { var o = store.get('cn_fx_cache_v1', null); return o && o.rates ? { rates: o.rates, t: o.t, f: o.t, src: 'open.er-api.com' } : null; })();
      if (old && old.rates) return { rates: old.rates, t: old.t, f: old.f, src: old.src, stale: true };
      throw e;
    });
  }
  function parseAmount(s) { var v = parseFloat(String(s || '').replace(/[\s  ]/g, '').replace(',', '.')); return isFinite(v) ? v : NaN; }
  function smart(n) {
    var a = Math.abs(n), o = a >= 1000 ? { maximumFractionDigits: 2 } : a >= 1 ? { maximumFractionDigits: 4 } : a === 0 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 4 };
    try { return new Intl.NumberFormat(locale(), o).format(n); } catch (e) { return String(n); }
  }
  function curName(code) { try { return new Intl.DisplayNames([ctx.lang === 'ln' ? 'fr' : ctx.lang], { type: 'currency' }).of(code) || code; } catch (e) { return code; } }
  function clock(ms) { try { return new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch (e) { return ''; } }
  function stamp(ms) { try { return new Date(ms).toLocaleString(locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }

  builders.fx = function (body) {
    var saved = store.get('cn_tb_fx', {}) || {};
    var state = null, busy = false, refreshIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7"/><polyline points="21 3 21 9 15 9"/></svg>';
    body.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px"><span class="tb-live"><i></i>' + esc(tr('fx_live')) + '</span>' +
      '<button type="button" class="tb-mini alt" id="tbx-refresh" style="display:inline-flex;align-items:center;gap:6px">' + refreshIcon + ' ' + esc(tr('c_refresh')) + '</button></div>' +
      '<div class="mp-field"><label for="tbx-amt">' + esc(ctx.t('fx_amount')) + '</label><input type="text" id="tbx-amt" class="text-input" inputmode="decimal" autocomplete="off" value="' + esc(saved.a || '100') + '"></div>' +
      '<div class="tb-seg sm" id="tbx-quick">' + ['1', '10', '100', '1000', '10000'].map(function (v) { return '<button type="button" data-v="' + v + '">' + v + '</button>'; }).join('') + '</div>' +
      '<div class="mp-field"><label for="tbx-from">' + esc(tr('fx_from')) + '</label><select id="tbx-from" class="text-input"></select></div>' +
      '<button type="button" class="mp-swap" id="tbx-swap" aria-label="swap">' + ctx.svg('swap', 18) + '</button>' +
      '<div class="mp-field"><label for="tbx-to">' + esc(tr('fx_to')) + '</label><select id="tbx-to" class="text-input"></select></div>' +
      '<div class="mp-result-card" aria-live="polite"><div class="mp-result-big" id="tbx-res">…</div><div class="mp-result-sub" id="tbx-sub">' + esc(ctx.t('fx_loading')) + '</div><div class="mp-result-sub" id="tbx-inv"></div></div>' +
      '<div id="tbx-others"></div><p class="mp-hint" id="tbx-note"></p>';
    var amt = q(body, '#tbx-amt'), from = q(body, '#tbx-from'), to = q(body, '#tbx-to');

    function fillSelects() {
      var have = state.rates;
      function opt(c) { return '<option value="' + c + '">' + c + ' — ' + esc(curName(c)) + '</option>'; }
      var pop = FX_POP.filter(function (c) { return have[c]; }), more = FX_MORE.filter(function (c) { return have[c]; });
      var html = '<optgroup label="' + esc(tr('fx_pop')) + '">' + pop.map(opt).join('') + '</optgroup><optgroup label="' + esc(tr('fx_all')) + '">' + more.map(opt).join('') + '</optgroup>';
      var f0 = from.value || saved.f || 'USD', t0 = to.value || saved.t || 'CDF';
      from.innerHTML = html; to.innerHTML = html;
      from.value = have[f0] ? f0 : 'USD'; to.value = have[t0] ? t0 : 'EUR';
    }
    function paint() {
      if (!state) return;
      var r = state.rates, a = parseAmount(amt.value), f = from.value, t = to.value;
      store.set('cn_tb_fx', { a: amt.value, f: f, t: t });
      var res = q(body, '#tbx-res'), sub = q(body, '#tbx-sub'), inv = q(body, '#tbx-inv'), note = q(body, '#tbx-note'), oth = q(body, '#tbx-others');
      if (!r[f] || !r[t]) { res.textContent = '—'; return; }
      var unit = r[t] / r[f];
      res.textContent = isFinite(a) ? smart(a * unit) + ' ' + t : '—';
      sub.textContent = '1 ' + f + ' = ' + smart(unit) + ' ' + t;
      inv.textContent = '1 ' + t + ' = ' + smart(1 / unit) + ' ' + f;
      var others = FX_POP.filter(function (c) { return c !== f && c !== t && r[c]; }).slice(0, 4);
      oth.innerHTML = isFinite(a) && others.length ? '<h4 style="margin:14px 0 6px;font-size:.84rem">' + esc(tr('fx_others')) + '</h4><div class="tb-fx-list">' +
        others.map(function (c) { return '<div class="tb-fx-item"><span>' + c + '</span><b>' + esc(smart(a * r[c] / r[f])) + '</b></div>'; }).join('') + '</div>' : '';
      note.innerHTML = (state.stale ? '<b>' + esc(tr('fx_stale', stamp(state.f))) + '</b><br>' : esc(tr('fx_checked', clock(state.f))) + ' · ' + esc(tr('fx_every')) + '<br>') +
        (state.t ? esc(tr('fx_src_time', stamp(state.t))) + ' · ' : '') + esc(tr('fx_src_name', state.src || '')) + '<br>' + esc(ctx.t('fx_indicative'));
    }
    function refresh(force) {
      if (busy) return; busy = true;
      var btn = q(body, '#tbx-refresh'); if (btn) btn.disabled = true;
      fxLoad(!!force).then(function (s) {
        var first = !state; state = s;
        if (first) fillSelects();
        paint();
      }).catch(function () {
        if (!state) { q(body, '#tbx-res').textContent = '—'; q(body, '#tbx-sub').textContent = ctx.t('fx_error'); }
      }).then(function () { busy = false; if (btn) btn.disabled = false; });
    }
    on(amt, 'input', paint); on(from, 'change', paint); on(to, 'change', paint);
    on(q(body, '#tbx-swap'), 'click', function () { var x = from.value; from.value = to.value; to.value = x; paint(); });
    on(q(body, '#tbx-refresh'), 'click', function () { refresh(true); });
    on(q(body, '#tbx-quick'), 'click', function (ev) { var b = ev.target.closest ? ev.target.closest('[data-v]') : null; if (b) { amt.value = b.getAttribute('data-v'); paint(); } });
    refresh(false);
    // Vérification automatique toutes les 2 minutes tant que l'outil est ouvert (la source principale se met à jour toutes les 5 minutes).
    var timer = setInterval(function () {
      if (!body.isConnected) { clearInterval(timer); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('online', onNet); return; }
      if (!document.hidden) refresh(true);
    }, 120000);
    function onVis() { if (!document.hidden && body.isConnected && state && Date.now() - state.f > 100000) refresh(true); }
    function onNet() { if (body.isConnected) refresh(true); }
    document.addEventListener('visibilitychange', onVis); window.addEventListener('online', onNet);
  };

  /* ================================================================ AFFICHES */
  var PS_FORMATS = { sq: [1080, 1080], pt: [1080, 1350], st: [1080, 1920], ls: [1280, 720] };
  var PS_PALETTES = [
    { bg: '#0b0b0d', hi: '#ffe100' }, { bg: '#14263f', hi: '#ffffff' }, { bg: '#1d4f91', hi: '#ffffff' },
    { bg: '#f4f6f9', hi: '#28374f' }, { bg: '#0b3d2e', hi: '#f2c94c' }, { bg: '#7a1f2b', hi: '#ffffff' }
  ];
  var PS_FONTS = { mod: '800 {S}px Sora, "Arial Black", Arial, sans-serif', cla: '700 {S}px Georgia, "Times New Roman", serif', imp: '900 {S}px Impact, "Arial Black", sans-serif' };
  function psRound(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function psWrap(c, text, maxW) {
    var out = [];
    String(text || '').split('\n').forEach(function (par) {
      var words = par.trim().split(/\s+/).filter(Boolean), cur = '';
      if (!words.length) return;
      words.forEach(function (w) {
        while (c.measureText(w).width > maxW && w.length > 1) { // mot trop long : on le coupe
          var k = w.length - 1; while (k > 1 && c.measureText(w.slice(0, k)).width > maxW) k--;
          if (cur) { out.push(cur); cur = ''; }
          out.push(w.slice(0, k)); w = w.slice(k);
        }
        var test = cur ? cur + ' ' + w : w;
        if (c.measureText(test).width <= maxW) cur = test; else { if (cur) out.push(cur); cur = w; }
      });
      if (cur) out.push(cur);
    });
    return out;
  }
  /* Cherche la plus grande taille de police pour que le texte tienne dans maxW x maxH. */
  function psFit(c, text, fontTpl, startSize, minSize, maxW, maxH, lh) {
    var size = startSize, lines;
    for (; size >= minSize; size -= 4) {
      c.font = fontTpl.replace('{S}', size);
      lines = psWrap(c, text, maxW);
      if (lines.length * size * lh <= maxH) return { size: size, lines: lines };
    }
    c.font = fontTpl.replace('{S}', minSize);
    return { size: minSize, lines: psWrap(c, text, maxW).slice(0, Math.max(1, Math.floor(maxH / (minSize * lh)))) };
  }
  function psMark(c, W, H) {
    var pad = Math.round(W * 0.025), fs = Math.max(14, Math.round(W * 0.02));
    c.save(); c.font = '600 ' + fs + 'px Inter, Arial, sans-serif';
    var label = 'Coeurnoh Universe', tw = c.measureText(label).width, px = Math.round(fs * 0.7), py = Math.round(fs * 0.45);
    var pw = tw + px * 2, ph = fs + py * 2, x = W - pw - pad, y = H - ph - pad;
    c.globalAlpha = 0.34; c.fillStyle = '#000'; psRound(c, x, y, pw, ph, ph / 2); c.fill();
    c.globalAlpha = 0.7; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, x + pw / 2, y + ph / 2 + fs * 0.04);
    c.restore();
  }
  function psInk(hex) { return lum(hex) > 0.45 ? '#111111' : '#ffffff'; }

  builders.meme = function (body) {
    var saved = store.get('cn_tb_ps', {}) || {};
    var S = { fmt: PS_FORMATS[saved.fmt] ? saved.fmt : 'sq', style: /^(hi|quote|promo|photo)$/.test(saved.style) ? saved.style : 'hi', pal: Math.min(PS_PALETTES.length - 1, Math.max(0, saved.pal | 0)), bg: '', hi: '', font: PS_FONTS[saved.font] ? saved.font : 'mod', pos: /^(top|mid|bot)$/.test(saved.pos) ? saved.pos : 'bot', size: Math.min(140, Math.max(60, saved.size | 0 || 100)), zoom: 100, img: null };
    S.bg = PS_PALETTES[S.pal].bg; S.hi = PS_PALETTES[S.pal].hi;
    var text = { t: '', s: '', p: '', c: '', a: '' };
    var okDraw = false;
    function saveSt() { store.set('cn_tb_ps', { fmt: S.fmt, style: S.style, pal: S.pal, font: S.font, pos: S.pos, size: S.size }); }
    function seg(list, active, attr, label) {
      return '<div class="tb-seg sm">' + list.map(function (v) { return '<button type="button" ' + attr + '="' + v + '" class="' + (v === active ? 'on' : '') + '">' + esc(label(v)) + '</button>'; }).join('') + '</div>';
    }
    function fieldsFor(style) {
      function f(id, key, rows, max) { return '<div class="mp-field"><label for="tbp-' + id + '">' + esc(tr(key)) + '</label>' + (rows ? '<textarea id="tbp-' + id + '" class="text-input" rows="' + rows + '" maxlength="' + max + '"></textarea>' : '<input id="tbp-' + id + '" class="text-input" type="text" maxlength="' + max + '" autocomplete="off">') + '</div>'; }
      if (style === 'hi') return f('t', 'ps_text', 4, 240);
      if (style === 'quote') return f('t', 'ps_text', 4, 240) + f('a', 'ps_author', 0, 50);
      if (style === 'promo') return f('t', 'ps_title', 2, 90) + f('s', 'ps_sub', 2, 140) + f('p', 'ps_price', 0, 30) + f('c', 'ps_contact', 0, 50);
      return '<label class="tb-file"><input type="file" id="tbp-photo" accept="image/*">' + esc(tr('ps_pick')) + '</label>' + f('t', 'ps_text', 3, 140) +
        '<div class="mp-field"><label>' + esc(tr('ps_pos')) + '</label>' + seg(['top', 'mid', 'bot'], S.pos, 'data-pos', function (v) { return tr('ps_' + v); }) + '</div>' +
        '<div class="mp-field"><label for="tbp-zoom">' + esc(tr('ps_zoom')) + '</label><input type="range" class="tb-range" id="tbp-zoom" min="100" max="250" value="' + S.zoom + '"></div>';
    }
    function layout() {
      body.innerHTML =
        '<div class="mp-field"><label>' + esc(tr('ps_style')) + '</label>' + seg(['hi', 'quote', 'promo', 'photo'], S.style, 'data-style', function (v) { return tr('ps_s_' + v); }) + '</div>' +
        '<div class="mp-field"><label>' + esc(tr('ps_format')) + '</label>' + seg(['sq', 'pt', 'st', 'ls'], S.fmt, 'data-fmt', function (v) { return tr('ps_f_' + v); }) + '</div>' +
        '<div id="tbp-fields">' + fieldsFor(S.style) + '</div>' +
        '<div class="mp-field"><label>' + esc(tr('ps_font')) + '</label>' + seg(['mod', 'cla', 'imp'], S.font, 'data-font', function (v) { return tr('ps_fn_' + v); }) + '</div>' +
        '<div class="mp-field"><label for="tbp-size">' + esc(tr('ps_size')) + '</label><input type="range" class="tb-range" id="tbp-size" min="60" max="140" value="' + S.size + '"></div>' +
        '<div class="mp-field"><label>' + esc(tr('ps_palette')) + '</label><div class="tb-sw" id="tbp-sw">' +
        PS_PALETTES.map(function (p, i) { return '<button type="button" data-pal="' + i + '" class="' + (i === S.pal ? 'on' : '') + '" style="background:' + p.bg + '" aria-label="' + (i + 1) + '"><i style="background:' + p.hi + '"></i></button>'; }).join('') + '</div>' +
        '<div class="mp-two"><label class="mp-color"><input type="color" id="tbp-bg" value="' + S.bg + '"><span>' + esc(ctx.t('meme_bg_color')) + '</span></label>' +
        '<label class="mp-color"><input type="color" id="tbp-hi" value="' + S.hi + '"><span>' + esc(ctx.t('meme_highlight_color')) + '</span></label></div></div>' +
        '<div class="tb-stage"><canvas id="tbp-canvas" width="1080" height="1080" role="img" aria-label="' + esc(tr('ps_style')) + '"></canvas></div>' +
        '<p class="mp-hint" id="tbp-msg" aria-live="polite"></p>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" id="tbp-png">' + ctx.svg('download', 16) + ' ' + esc(tr('c_save_png')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbp-jpg">' + ctx.svg('download', 16) + ' ' + esc(tr('ps_jpg')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-outline" id="tbp-share">' + ctx.svg('share', 16) + ' ' + esc(ctx.t('share')) + '</button></div>';
      ['t', 's', 'p', 'c', 'a'].forEach(function (k) { var e = q(body, '#tbp-' + k); if (e) e.value = text[k]; });
      draw();
      if (document.fonts && document.fonts.load) { document.fonts.load('800 40px Sora').then(function () { if (body.isConnected) draw(); }).catch(function () { /* ignore */ }); }
    }
    function readText() { ['t', 's', 'p', 'c', 'a'].forEach(function (k) { var e = q(body, '#tbp-' + k); if (e) text[k] = e.value; }); }
    function draw() {
      readText();
      var canvas = q(body, '#tbp-canvas'), msg = q(body, '#tbp-msg'); if (!canvas) return;
      var W = PS_FORMATS[S.fmt][0], H = PS_FORMATS[S.fmt][1]; canvas.width = W; canvas.height = H;
      var c = canvas.getContext('2d'), fontTpl = PS_FONTS[S.font], mul = S.size / 100, pad = Math.round(W * 0.08), maxW = W - pad * 2;
      var txt = psInk(S.bg), ink = psInk(S.hi);
      c.fillStyle = S.bg; c.fillRect(0, 0, W, H); okDraw = false; msg.className = 'mp-hint';
      var has = text.t.trim();
      if (S.style === 'photo' && !S.img) { msg.textContent = ctx.t('meme_photo_required'); return; }
      if (S.style !== 'photo' && !has) { msg.textContent = tr('ps_need_text'); return; }
      c.textBaseline = 'middle';
      if (S.style === 'hi') {
        var fit = psFit(c, text.t, fontTpl, Math.round(W * 0.085 * mul), 28, maxW - 60, H - pad * 2.4, 1.5), fs = fit.size, bh = Math.round(fs * 1.38), gap = Math.round(fs * 0.34);
        var total = fit.lines.length * bh + (fit.lines.length - 1) * gap, y = (H - total) / 2;
        c.font = fontTpl.replace('{S}', fs); c.textAlign = 'center';
        fit.lines.forEach(function (l) {
          var w = c.measureText(l).width + fs * 0.7, x = (W - w) / 2;
          c.fillStyle = S.hi; psRound(c, x, y, w, bh, fs * 0.16); c.fill();
          c.fillStyle = ink; c.fillText(l, W / 2, y + bh / 2 + fs * 0.03); y += bh + gap;
        });
      } else if (S.style === 'quote') {
        var qf = psFit(c, text.t, fontTpl, Math.round(W * 0.07 * mul), 26, maxW, H * 0.55, 1.35), qs = qf.size, lines = qf.lines, th = lines.length * qs * 1.35;
        var top = (H - th) / 2 - (text.a.trim() ? qs * 0.9 : 0);
        c.fillStyle = S.hi; c.font = '800 ' + Math.round(W * 0.28) + 'px Georgia, serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
        c.fillText('“', pad, Math.max(Math.round(W * 0.22), top - qs * 0.4)); c.textBaseline = 'middle';
        c.fillStyle = txt; c.font = fontTpl.replace('{S}', qs); c.textAlign = 'left';
        lines.forEach(function (l, i) { c.fillText(l, pad, top + qs * 0.675 + i * qs * 1.35); });
        if (text.a.trim()) { c.fillStyle = S.hi; c.font = '700 ' + Math.round(qs * 0.62) + 'px Inter, Arial, sans-serif'; c.fillText('— ' + text.a.trim(), pad, top + th + qs * 0.9); }
      } else if (S.style === 'promo') {
        var tf = psFit(c, text.t.toUpperCase(), fontTpl, Math.round(W * 0.12 * mul), 30, maxW, H * 0.34, 1.12);
        var ty = pad + tf.size * 0.7;
        c.fillStyle = txt; c.textAlign = 'left'; c.font = fontTpl.replace('{S}', tf.size);
        tf.lines.forEach(function (l, i) { c.fillText(l, pad, ty + i * tf.size * 1.12); });
        var after = ty + tf.lines.length * tf.size * 1.12;
        c.fillStyle = S.hi; c.fillRect(pad, after - tf.size * 0.2, Math.round(W * 0.16), Math.max(6, Math.round(W * 0.01)));
        var sy = after + tf.size * 0.7;
        if (text.s.trim()) {
          var sf = psFit(c, text.s, '600 {S}px Inter, Arial, sans-serif', Math.round(W * 0.05 * mul), 20, maxW, H * 0.22, 1.4);
          c.fillStyle = txt; c.globalAlpha = 0.92; c.font = '600 ' + sf.size + 'px Inter, Arial, sans-serif';
          sf.lines.forEach(function (l, i) { c.fillText(l, pad, sy + i * sf.size * 1.4); }); c.globalAlpha = 1;
        }
        var by = H - pad - Math.round(W * 0.05);
        if (text.p.trim()) {
          var ps = Math.round(W * 0.075 * Math.min(mul, 1.15)); c.font = fontTpl.replace('{S}', ps);
          var pw = Math.min(maxW, c.measureText(text.p.trim()).width + ps * 1.1), ph = Math.round(ps * 1.5), py = by - ph - Math.round(W * 0.045);
          c.fillStyle = S.hi; psRound(c, pad, py, pw, ph, ps * 0.2); c.fill();
          c.fillStyle = ink; c.textAlign = 'center'; c.fillText(text.p.trim(), pad + pw / 2, py + ph / 2 + ps * 0.03); c.textAlign = 'left';
        }
        if (text.c.trim()) { c.fillStyle = txt; c.font = '700 ' + Math.round(W * 0.034) + 'px Inter, Arial, sans-serif'; c.textAlign = 'left'; c.fillText(text.c.trim(), pad, by); }
      } else { // photo
        var iw = S.img.naturalWidth || S.img.width, ih = S.img.naturalHeight || S.img.height, k = Math.max(W / iw, H / ih) * (S.zoom / 100), dw = iw * k, dh = ih * k;
        c.drawImage(S.img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        if (has) {
          var pf = psFit(c, text.t, fontTpl, Math.round(W * 0.075 * mul), 26, maxW, H * 0.4, 1.3), bandH = Math.round(pf.lines.length * pf.size * 1.3 + pf.size * 1.4);
          var by0 = S.pos === 'top' ? 0 : S.pos === 'mid' ? (H - bandH) / 2 : H - bandH;
          c.globalAlpha = 0.82; c.fillStyle = S.bg; c.fillRect(0, by0, W, bandH); c.globalAlpha = 1;
          c.fillStyle = txt; c.textAlign = 'center'; c.font = fontTpl.replace('{S}', pf.size);
          pf.lines.forEach(function (l, i) { c.fillText(l, W / 2, by0 + pf.size * 0.7 + pf.size * 0.6 + i * pf.size * 1.3 - pf.size * 0.6); });
        }
      }
      psMark(c, W, H);
      okDraw = true; msg.textContent = tr('ps_ready');
    }
    function exportImg(type, cb) {
      if (!okDraw) return;
      q(body, '#tbp-canvas').toBlob(function (b) { if (b) cb(b, 'coeurnoh-affiche-' + Date.now() + (type === 'image/jpeg' ? '.jpg' : '.png')); }, type, 0.9);
    }
    layout();
    on(body, 'click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button') : null; if (!b || !body.contains(b)) return;
      var a;
      if ((a = b.getAttribute('data-style'))) { readText(); S.style = a; saveSt(); layout(); }
      else if ((a = b.getAttribute('data-fmt'))) { S.fmt = a; saveSt(); layout(); }
      else if ((a = b.getAttribute('data-font'))) { S.font = a; saveSt(); layout(); }
      else if ((a = b.getAttribute('data-pos'))) { S.pos = a; saveSt(); layout(); }
      else if ((a = b.getAttribute('data-pal'))) { S.pal = +a; S.bg = PS_PALETTES[S.pal].bg; S.hi = PS_PALETTES[S.pal].hi; saveSt(); layout(); }
      else if (b.id === 'tbp-png') exportImg('image/png', function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbp-jpg') exportImg('image/jpeg', function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbp-share') exportImg('image/png', function (blob, name) { shareBlob(blob, name, ''); });
    });
    on(body, 'input', function (ev) {
      var id = ev.target.id;
      if (id === 'tbp-size') { S.size = +ev.target.value; saveSt(); draw(); }
      else if (id === 'tbp-zoom') { S.zoom = +ev.target.value; draw(); }
      else if (id === 'tbp-bg') { S.bg = ev.target.value; draw(); }
      else if (id === 'tbp-hi') { S.hi = ev.target.value; draw(); }
      else if (/^tbp-[tspca]$/.test(id)) draw();
    });
    on(body, 'change', function (ev) {
      if (ev.target.id !== 'tbp-photo') return;
      var f = ev.target.files && ev.target.files[0]; if (!f) return;
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () { S.img = img; draw(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000); };
      img.onerror = function () { ctx.toast(ctx.t('unavailable')); URL.revokeObjectURL(url); };
      img.src = url;
    });
  };

  /* ================================================================ HASHTAGS */
  var HS_PACKS = {
    general: ['fyp', 'pourtoi', 'viral', 'trending', 'explore', 'reels', 'foryou', 'tiktokafrica', 'instagood', 'follow', 'love', 'new'],
    fashion: ['mode', 'beaute', 'style', 'ootd', 'makeup', 'coiffure', 'africanfashion', 'skincare', 'glow', 'pagne', 'tendance', 'wax', 'fashionista', 'outfit', 'tresses', 'beautyafrica'],
    music: ['musique', 'rumba', 'afrobeat', 'gospel', 'amapiano', 'newmusic', 'clip', 'concert', 'studio', 'chanteur', 'piano', 'worship', 'musicafrica', 'nouveauclip', 'dj', 'afropop'],
    business: ['business', 'entrepreneur', 'entrepreneuriat', 'startup', 'marketing', 'vente', 'ecommerce', 'digitalmarketing', 'reussite', 'africabusiness', 'freelance', 'argent', 'pme', 'boutiqueenligne', 'commerce', 'investir'],
    food: ['cuisine', 'food', 'foodie', 'recette', 'restaurant', 'africanfood', 'delicieux', 'chef', 'maisonfait', 'streetfood', 'gastronomie', 'miam', 'pizza', 'patisserie', 'traiteur', 'foodlover'],
    fitness: ['sport', 'fitness', 'workout', 'gym', 'sante', 'motivation', 'training', 'football', 'running', 'bienetre', 'musculation', 'healthylife', 'coach', 'fitnessafrica', 'yoga', 'cardio'],
    travel: ['voyage', 'travel', 'tourisme', 'vacances', 'nature', 'aventure', 'wanderlust', 'visitafrica', 'photography', 'paysage', 'trip', 'decouverte', 'hotel', 'safari', 'explorer', 'traveler'],
    faith: ['foi', 'jesus', 'priere', 'gospel', 'bible', 'eglise', 'louange', 'dieu', 'verset', 'worship', 'espoir', 'benediction', 'culte', 'adoration', 'predication', 'chretien'],
    humor: ['humour', 'comedie', 'drole', 'rire', 'blague', 'mdr', 'comedy', 'funny', 'memes', 'sketch', 'lol', 'ambiance', 'humoriste', 'standup', 'videodrole', 'fun'],
    tech: ['tech', 'technologie', 'digital', 'innovation', 'ia', 'coding', 'startup', 'mobile', 'application', 'web', 'numerique', 'gadgets', 'developpeur', 'smartphone', 'cybersecurite', 'techafrica'],
    realestate: ['immobilier', 'realestate', 'maison', 'appartement', 'terrain', 'location', 'vente', 'construction', 'investissement', 'villa', 'architecture', 'agenceimmobiliere', 'parcelle', 'proprietaire', 'home', 'luxuryhome'],
    education: ['education', 'ecole', 'etudiant', 'universite', 'formation', 'apprendre', 'cours', 'bourse', 'etudes', 'enseignant', 'savoir', 'diplome', 'student', 'learning', 'langues', 'concours'],
    health: ['sante', 'health', 'bienetre', 'medecin', 'pharmacie', 'nutrition', 'prevention', 'hopital', 'soins', 'santepublique', 'wellness', 'medecine', 'maman', 'bebe', 'sommeil', 'soigner'],
    agri: ['agriculture', 'agri', 'ferme', 'elevage', 'recolte', 'cultures', 'agribusiness', 'paysan', 'jardin', 'bio', 'agroecologie', 'manioc', 'cafe', 'cacao', 'maraichage', 'farmlife'],
    auto: ['auto', 'voiture', 'moto', 'garage', 'mecanique', 'automobile', 'cars', 'bike', 'vehicule', 'occasion', 'location', 'taxi', 'transport', 'permis', 'carlovers', 'motard'],
    events: ['mariage', 'wedding', 'evenement', 'fete', 'decoration', 'traiteur', 'photographe', 'ceremonie', 'bapteme', 'anniversaire', 'dj', 'salle', 'eventplanner', 'noces', 'soiree', 'cadeau'],
    family: ['famille', 'enfants', 'maman', 'papa', 'bebe', 'parents', 'education', 'jeux', 'ecole', 'family', 'kids', 'grossesse', 'parentalite', 'lifestyle', 'maternite', 'childhood'],
    art: ['art', 'photo', 'photographie', 'peinture', 'dessin', 'artiste', 'creation', 'design', 'illustration', 'sculpture', 'artafricain', 'creative', 'portrait', 'galerie', 'artwork', 'culture']
  };
  var HS_NICHES = ['general', 'fashion', 'music', 'business', 'food', 'fitness', 'travel', 'faith', 'humor', 'tech', 'realestate', 'education', 'health', 'agri', 'auto', 'events', 'family', 'art'];
  var HS_REGIONS = {
    cd: ['rdc', 'congo', 'kinshasa', 'lubumbashi', 'goma', 'bukavu', 'congolais', 'drc', 'kongo', 'afriquecentrale'],
    af: ['afrique', 'africa', 'madeinafrica', 'africanvibes', 'africanculture', 'afriqueunie', 'visitafrica', 'africanbusiness', 'afrofrancophone', 'fiereafricaine'],
    wd: ['viral', 'explore', 'discover', 'trending', 'follow', 'instagood', 'tiktok', 'newpost', 'share', 'community']
  };
  var HS_PLATFORMS = { instagram: 30, tiktok: 8, facebook: 5, x: 3, youtube: 15, linkedin: 5 };
  var HS_PLATFORM_NAME = { instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', x: 'X', youtube: 'YouTube', linkedin: 'LinkedIn' };
  function slugTag(s) { return stripToBase(String(s || '')).replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  /* Renvoie la liste complète des idées, classées de la plus utile à la moins utile (sans doublon). */
  function makeTags(keyword, niche, region, city) {
    var words = String(keyword || '').split(/[\s,;]+/).map(slugTag).filter(Boolean), joined = words.join(''), c = slugTag(city), out = [], seen = {};
    function add(x) { x = slugTag(x); if (x && x.length <= 40 && !seen[x]) { seen[x] = 1; out.push('#' + x); } }
    if (joined) {
      add(joined);
      if (words.length > 1) words.forEach(function (w) { if (w.length > 2) add(w); });
      ['officiel', 'life', 'tips', 'pro', 'shop', region === 'cd' ? 'rdc' : region === 'af' ? 'africa' : 'world'].forEach(function (suf) { add(joined + suf); });
    }
    if (c) { add(c); add(c + 'life'); add(c + 'officiel'); if (joined) add(joined + c); }
    var pack = HS_PACKS[niche] || HS_PACKS.general, reg = HS_REGIONS[region] || HS_REGIONS.cd;
    pack.slice(0, 8).forEach(add); reg.slice(0, 6).forEach(add); pack.slice(8).forEach(add); reg.slice(6).forEach(add);
    HS_PACKS.general.forEach(add);
    return out.slice(0, 48);
  }
  builders.hash = function (body) {
    var saved = store.get('cn_tb_hs_opt', {}) || {};
    var o = { niche: HS_PACKS[saved.niche] ? saved.niche : 'general', region: HS_REGIONS[saved.region] ? saved.region : 'cd', plat: HS_PLATFORMS[saved.plat] ? saved.plat : 'instagram' };
    var cand = [], sel = {};
    function nicheLabel(k) { return T['n_' + k] ? tr('n_' + k) : ctx.t('n_' + k); }
    body.innerHTML =
      '<div class="mp-field"><label for="tbh-kw">' + esc(ctx.t('hs_kw')) + '</label><input type="text" id="tbh-kw" class="text-input" maxlength="40" autocomplete="off"></div>' +
      '<div class="mp-two"><div class="mp-field"><label for="tbh-niche">' + esc(ctx.t('hs_niche')) + '</label><select id="tbh-niche" class="text-input">' +
      HS_NICHES.map(function (k) { return '<option value="' + k + '"' + (k === o.niche ? ' selected' : '') + '>' + esc(nicheLabel(k)) + '</option>'; }).join('') + '</select></div>' +
      '<div class="mp-field"><label for="tbh-city">' + esc(tr('hs_city')) + '</label><input type="text" id="tbh-city" class="text-input" maxlength="30" autocomplete="off"></div></div>' +
      '<div class="mp-field"><label>' + esc(tr('hs_region')) + '</label><div class="tb-seg sm" id="tbh-reg"></div></div>' +
      '<div class="mp-field"><label>' + esc(tr('hs_platform')) + '</label><div class="tb-seg sm" id="tbh-plat"></div></div>' +
      '<div id="tbh-out" aria-live="polite"></div><div id="tbh-saved"></div>';
    var kw = q(body, '#tbh-kw'), city = q(body, '#tbh-city'), niche = q(body, '#tbh-niche'), out = q(body, '#tbh-out');
    function limit() { return HS_PLATFORMS[o.plat]; }
    function paintSegs() {
      q(body, '#tbh-reg').innerHTML = ['cd', 'af', 'wd'].map(function (r) { return '<button type="button" data-reg="' + r + '" class="' + (r === o.region ? 'on' : '') + '">' + esc(tr('hs_r_' + r)) + '</button>'; }).join('');
      q(body, '#tbh-plat').innerHTML = Object.keys(HS_PLATFORMS).map(function (p) { return '<button type="button" data-plat="' + p + '" class="' + (p === o.plat ? 'on' : '') + '">' + HS_PLATFORM_NAME[p] + ' · ' + HS_PLATFORMS[p] + '</button>'; }).join('');
    }
    function chosen() { return cand.filter(function (t) { return sel[t]; }); }
    function regenerate() {
      store.set('cn_tb_hs_opt', o);
      cand = makeTags(kw.value, o.niche, o.region, city.value); sel = {};
      cand.slice(0, limit()).forEach(function (t) { sel[t] = 1; });
      paintOut();
    }
    function paintOut() {
      var n = chosen().length;
      out.innerHTML = '<div class="tb-tags">' + cand.map(function (t) { return '<button type="button" class="tb-tag' + (sel[t] ? ' on' : '') + '" data-tag="' + esc(t) + '" aria-pressed="' + (!!sel[t]) + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
        '<p class="mp-hint"><b>' + esc(tr('hs_sel', n, limit())) + '</b> — ' + esc(tr('hs_tip', limit())) + '</p>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" id="tbh-copy">' + esc(tr('hs_copy_sel')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbh-all">' + esc(ctx.t('hs_copy_all')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-outline" id="tbh-save">' + esc(tr('hs_save')) + '</button></div>';
      paintSaved();
    }
    function paintSaved() {
      var list = store.get('cn_tb_hs_sets', []) || [], box = q(body, '#tbh-saved');
      box.innerHTML = list.length ? '<h4 style="margin:16px 0 8px;font-size:.84rem">' + esc(tr('hs_mine')) + '</h4>' + list.map(function (s, i) {
        return '<div class="tb-saved"><span>' + esc(s.n) + ' · ' + s.tags.length + '</span><button type="button" class="tb-mini" data-use="' + i + '">' + esc(tr('hs_use')) + '</button><button type="button" class="tb-mini alt" data-del="' + i + '">' + esc(tr('hs_del')) + '</button></div>';
      }).join('') : '';
    }
    on(body, 'click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button') : null; if (!b || !body.contains(b)) return;
      var a;
      if ((a = b.getAttribute('data-reg'))) { o.region = a; paintSegs(); regenerate(); }
      else if ((a = b.getAttribute('data-plat'))) { o.plat = a; paintSegs(); regenerate(); }
      else if ((a = b.getAttribute('data-tag'))) {
        if (sel[a]) delete sel[a]; else if (chosen().length >= limit()) { ctx.toast(tr('hs_tip', limit())); return; } else sel[a] = 1;
        paintOut();
      }
      else if (b.id === 'tbh-copy') { var c = chosen(); if (c.length) copy(c.join(' '), b); }
      else if (b.id === 'tbh-all') copy(cand.join(' '), b);
      else if (b.id === 'tbh-save') {
        var tags = chosen(); if (!tags.length) return;
        var list = store.get('cn_tb_hs_sets', []) || [];
        list.unshift({ n: (kw.value.trim() || nicheLabel(o.niche)).slice(0, 30), tags: tags });
        store.set('cn_tb_hs_sets', list.slice(0, 12)); paintSaved();
      }
      else if ((a = b.getAttribute('data-use'))) { var s = (store.get('cn_tb_hs_sets', []) || [])[+a]; if (s) { cand = s.tags.slice(); sel = {}; cand.forEach(function (t) { sel[t] = 1; }); paintOut(); } }
      else if ((a = b.getAttribute('data-del'))) { var l2 = store.get('cn_tb_hs_sets', []) || []; l2.splice(+a, 1); store.set('cn_tb_hs_sets', l2); paintSaved(); }
    });
    on(kw, 'input', regenerate); on(city, 'input', regenerate);
    on(niche, 'change', function () { o.niche = niche.value; regenerate(); });
    paintSegs(); regenerate();
  };

  /* ---------------------------------------------------------------- point d'entrée */
  var api = {
    pendingQr: null,
    has: function (id) { return !!builders[id]; },
    build: function (id, body, c) {
      if (!builders[id] || !body) return false;
      c = c || {};
      ctx.lang = LANGS.indexOf(c.lang) >= 0 ? c.lang : 'fr';
      ctx.t = c.t || ctx.t; ctx.toast = c.toast || ctx.toast; ctx.svg = c.svg || ctx.svg; ctx.getUser = c.getUser || ctx.getUser; ctx.openTool = c.openTool || null;
      injectCss();
      builders[id](body);
      return true;
    },
    _t: { styleText: styleText, fullNumber: fullNumber, makeTags: makeTags, FSTYLES: FSTYLES, DECORS: DECORS, FX_SOURCES: FX_SOURCES, T: T, LANGS: LANGS, COUNTRIES: COUNTRIES, qrSvg: qrSvg, wifiEsc: wifiEsc, contrast: contrast }
  };
  root.CNToolbox = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
