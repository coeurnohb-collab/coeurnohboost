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
    // --- textes stylés
    ft_case: ["Casse", "Case", "Mayúsculas", "Maiuscole", "Maiúsculas", "Schreibweise", "Herufi", "Makomi"],
    ft_c_n: ["Normal", "Normal", "Normal", "Normale", "Normal", "Normal", "Kawaida", "Normal"],
    ft_c_up: ["MAJUSCULES", "UPPERCASE", "MAYÚSCULAS", "MAIUSCOLO", "MAIÚSCULAS", "GROSS", "HERUFI KUBWA", "MINENE"],
    ft_c_lo: ["minuscules", "lowercase", "minúsculas", "minuscolo", "minúsculas", "klein", "herufi ndogo", "madiki"],
    ft_c_ti: ["Titre", "Title", "Título", "Titolo", "Título", "Titel", "Kichwa", "Titre"],
    ft_align: ["Position du texte", "Text position", "Posición del texto", "Posizione del testo", "Posição do texto", "Textposition", "Mahali pa maandishi", "Esika ya makomi"],
    ft_a_l: ["Gauche", "Left", "Izquierda", "Sinistra", "Esquerda", "Links", "Kushoto", "Gauche"],
    ft_a_c: ["Centre", "Center", "Centro", "Centro", "Centro", "Mitte", "Katikati", "Centre"],
    ft_a_r: ["Droite", "Right", "Derecha", "Destra", "Direita", "Rechts", "Kulia", "Droite"],
    ft_indent: ["Décalage", "Indent", "Sangría", "Rientro", "Recuo", "Einzug", "Nafasi", "Décalage"],
    ft_frame: ["Cadre", "Frame", "Marco", "Cornice", "Moldura", "Rahmen", "Fremu", "Cadre"],
    ft_pos: ["Position du cadre", "Frame position", "Posición del marco", "Posizione della cornice", "Posição da moldura", "Rahmenposition", "Mahali pa fremu", "Esika ya cadre"],
    ft_p_around: ["Autour", "Around", "Alrededor", "Intorno", "Em volta", "Rundherum", "Pande zote", "Autour"],
    ft_p_before: ["Avant", "Before", "Antes", "Prima", "Antes", "Davor", "Kabla", "Liboso"],
    ft_p_after: ["Après", "After", "Después", "Dopo", "Depois", "Danach", "Baada", "Nsima"],
    ft_rule: ["Ligne", "Line", "Línea", "Linea", "Linha", "Linie", "Mstari", "Ligne"],
    ft_r_none: ["Aucune", "None", "Ninguna", "Nessuna", "Nenhuma", "Keine", "Hakuna", "Moko te"],
    ft_r_thin: ["Fine", "Thin", "Fina", "Sottile", "Fina", "Dünn", "Nyembamba", "Fine"],
    ft_r_double: ["Double", "Double", "Doble", "Doppia", "Dupla", "Doppelt", "Mbili", "Double"],
    ft_r_thick: ["Épaisse", "Thick", "Gruesa", "Spessa", "Grossa", "Dick", "Nene", "Épaisse"],
    ft_r_dots: ["Points", "Dots", "Puntos", "Punti", "Pontos", "Punkte", "Nukta", "Ba points"],
    ft_rp_top: ["Dessus", "Above", "Arriba", "Sopra", "Acima", "Oben", "Juu", "Likolo"],
    ft_rp_bottom: ["Dessous", "Below", "Abajo", "Sotto", "Abaixo", "Unten", "Chini", "Nse"],
    ft_rp_both: ["Les deux", "Both", "Ambas", "Entrambe", "Ambas", "Beide", "Zote mbili", "Nyonso mibale"],
    ft_cat_all: ["Tous", "All", "Todos", "Tutti", "Todos", "Alle", "Zote", "Nyonso"],
    ft_cat_bold: ["Gras", "Bold", "Negrita", "Grassetto", "Negrito", "Fett", "Nzito", "Gras"],
    ft_cat_elegant: ["Élégant", "Elegant", "Elegante", "Elegante", "Elegante", "Elegant", "Maridadi", "Élégant"],
    ft_cat_clean: ["Sobre", "Clean", "Sobrio", "Sobrio", "Sóbrio", "Schlicht", "Safi", "Sobre"],
    ft_cat_shape: ["Formes", "Shapes", "Formas", "Forme", "Formas", "Formen", "Maumbo", "Ba formes"],
    ft_cat_small: ["Petit", "Small", "Pequeño", "Piccolo", "Pequeno", "Klein", "Ndogo", "Moke"],
    ft_cat_line: ["Traits", "Lines", "Líneas", "Linee", "Linhas", "Linien", "Mistari", "Ba traits"],
    ft_cat_space: ["Espacé", "Spaced", "Espaciado", "Spaziato", "Espaçado", "Gesperrt", "Nafasi", "Espacé"],
    ft_cat_mix: ["Mixte", "Mixed", "Mixto", "Misto", "Misto", "Gemischt", "Mchanganyiko", "Mélange"],
    ft_cat_tf: ["Transformations", "Transformations", "Transformaciones", "Trasformazioni", "Transformações", "Umwandlungen", "Mabadiliko", "Bobongoli"],
    ft_n_flip: ["Retourné : tête en bas, lu à l’envers", "Upside-down: flipped and read backwards", "Del revés: boca abajo, leído al revés", "Capovolto: sottosopra, letto al contrario", "De cabeça para baixo, lido ao contrário", "Kopfüber: auf den Kopf gestellt, rückwärts gelesen", "Kichwa chini: limegeuzwa na kusomwa kinyume", "Ya nse likolo : elongwami, ebandi na nsima"],
    ft_n_rot: ["Lettres tournées : tête en bas, sens normal", "Rotated letters: upside-down, normal order", "Letras giradas: boca abajo, orden normal", "Lettere ruotate: sottosopra, ordine normale", "Letras rodadas: de cabeça para baixo, ordem normal", "Gedrehte Buchstaben: kopfüber, normale Reihenfolge", "Herufi zilizogeuzwa: chini juu, mpangilio wa kawaida", "Mokanda ya kobalusama : nse likolo, ndenge ya kawaida"],
    ft_n_rev: ["Inversé : les lettres dans l’ordre inverse", "Reversed: letters in reverse order", "Invertido: letras en orden inverso", "Invertito: lettere in ordine inverso", "Invertido: letras na ordem inversa", "Umgekehrt: Buchstaben in umgekehrter Reihenfolge", "Kinyume: herufi kwa mpangilio wa kinyume", "Ya nsima : mokanda na ndenge ya nsima"],
    ft_n_mirror: ["Miroir : inversé, lettres retournées comme dans un miroir", "Mirror: reversed, letters flipped like in a mirror", "Espejo: invertido, letras volteadas como en un espejo", "Specchio: invertito, lettere riflesse come in uno specchio", "Espelho: invertido, letras viradas como num espelho", "Spiegel: umgekehrt, Buchstaben wie im Spiegel gedreht", "Kioo: kinyume, herufi zimegeuzwa kama kwenye kioo", "Talatala : ya nsima, mokanda ebalusami lokola na talatala"],
    ft_n_sp: ["Espacé", "Spaced", "Espaciado", "Spaziato", "Espaçado", "Gesperrt", "Nafasi", "Espacé"],
    ft_tf_note: ["Ces transformations utilisent des caractères Unicode : elles se copient et se collent sur WhatsApp, Facebook, Instagram et TikTok. Si ton téléphone ne sait pas dessiner une lettre, elle reste normale pour éviter les carrés vides.", "These transformations use Unicode characters: copy and paste them on WhatsApp, Facebook, Instagram and TikTok. If your phone cannot draw a letter, it stays normal to avoid empty squares.", "Estas transformaciones usan caracteres Unicode: se copian y pegan en WhatsApp, Facebook, Instagram y TikTok. Si tu teléfono no sabe dibujar una letra, queda normal para evitar cuadrados vacíos.", "Queste trasformazioni usano caratteri Unicode: si copiano e incollano su WhatsApp, Facebook, Instagram e TikTok. Se il telefono non sa disegnare una lettera, resta normale per evitare quadrati vuoti.", "Estas transformações usam caracteres Unicode: copie e cole no WhatsApp, Facebook, Instagram e TikTok. Se o seu telefone não souber desenhar uma letra, ela fica normal para evitar quadrados vazios.", "Diese Umwandlungen nutzen Unicode-Zeichen: kopieren und einfügen auf WhatsApp, Facebook, Instagram und TikTok. Kann dein Telefon einen Buchstaben nicht darstellen, bleibt er normal, damit keine leeren Kästchen erscheinen.", "Mabadiliko haya hutumia herufi za Unicode: unaweza kunakili na kubandika kwenye WhatsApp, Facebook, Instagram na TikTok. Simu yako isipoweza kuchora herufi, inabaki ya kawaida ili kuepuka miraba tupu.", "Bobongoli oyo esalelaka mokanda ya Unicode : okoki kokopa mpe kotia na WhatsApp, Facebook, Instagram mpe TikTok. Soki telefone na yo ekoki te kokoma mokanda, ekotikala ya kawaida mpo na kokima ba carrés ya mpamba."],
    ft_cat_fav: ["Favoris", "Favorites", "Favoritos", "Preferiti", "Favoritos", "Favoriten", "Vipendwa", "Ba favoris"],
    ft_model: ["Modèle de bio", "Bio template", "Modelo de bio", "Modello di bio", "Modelo de bio", "Bio-Vorlage", "Kiolezo cha bio", "Modèle ya bio"],
    ft_m_free: ["Libre", "Free", "Libre", "Libero", "Livre", "Frei", "Huru", "Libre"],
    ft_m_pro: ["Pro", "Pro", "Pro", "Pro", "Pro", "Pro", "Pro", "Pro"],
    ft_m_lines: ["Lignes", "Lines", "Líneas", "Righe", "Linhas", "Zeilen", "Mistari", "Ba lignes"],
    ft_m_bullets: ["Puces", "Bullets", "Viñetas", "Elenco", "Marcadores", "Aufzählung", "Vitone", "Ba puces"],
    ft_m_arrow: ["Flèches", "Arrows", "Flechas", "Frecce", "Setas", "Pfeile", "Mishale", "Ba flèches"],
    ft_m_min: ["Compact", "Compact", "Compacto", "Compatto", "Compacto", "Kompakt", "Fupi", "Compact"],
    ft_f_name: ["Nom ou marque", "Name or brand", "Nombre o marca", "Nome o marchio", "Nome ou marca", "Name oder Marke", "Jina au chapa", "Nkombo to marque"],
    ft_f_job: ["Activité", "Activity", "Actividad", "Attività", "Atividade", "Tätigkeit", "Shughuli", "Mosala"],
    ft_f_city: ["Ville", "City", "Ciudad", "Città", "Cidade", "Stadt", "Jiji", "Engumba"],
    ft_f_contact: ["Contact", "Contact", "Contacto", "Contatto", "Contacto", "Kontakt", "Mawasiliano", "Contact"],
    ft_over: ["{0} en trop", "{0} over", "{0} de más", "{0} in più", "{0} a mais", "{0} zu viel", "{0} zaidi", "{0} na likolo"],
    ft_fav_aria: ["Favori", "Favorite", "Favorito", "Preferito", "Favorito", "Favorit", "Pendwa", "Favori"],
    ft_note_img: ["Ces lettres spéciales dépendent de votre téléphone et n’ont ni vraies polices ni couleurs. Pour de vraies polices professionnelles, des couleurs et une image prête pour un statut, passez en mode Image (en haut).", "These special letters depend on your phone and have no real fonts or colours. For real professional fonts, colours and a status-ready image, switch to Image mode (above).", "Estas letras especiales dependen de su teléfono y no tienen fuentes reales ni colores. Para fuentes profesionales, colores y una imagen lista para un estado, pase al modo Imagen (arriba).", "Queste lettere speciali dipendono dal telefono e non hanno font veri né colori. Per font professionali, colori e un’immagine pronta per uno stato, passa alla modalità Immagine (in alto).", "Estas letras especiais dependem do telefone e não têm fontes reais nem cores. Para fontes profissionais, cores e uma imagem pronta para um status, passe ao modo Imagem (acima).", "Diese Sonderbuchstaben hängen von Ihrem Telefon ab und haben weder echte Schriften noch Farben. Für professionelle Schriften, Farben und ein statusfertiges Bild wechseln Sie in den Bildmodus (oben).", "Herufi hizi maalum zinategemea simu yako na hazina fonti halisi wala rangi. Kwa fonti za kitaalamu, rangi na picha tayari kwa hali, tumia hali ya Picha (juu).", "Ba lettre oyo ya mosusu etalaka na telefone na yo mpe ezali na ba polices ya solo te to langi te. Mpo na ba polices ya mayele, ba langi mpe elilingi ya status, pona mode Elilingi (likolo)."],
    ft_hidden: ["{0} styles masqués : votre téléphone ne sait pas les afficher.", "{0} styles hidden: your phone cannot display them.", "{0} estilos ocultos: su teléfono no puede mostrarlos.", "{0} stili nascosti: il telefono non riesce a mostrarli.", "{0} estilos ocultos: o seu telefone não consegue mostrá-los.", "{0} Stile ausgeblendet: Ihr Telefon kann sie nicht anzeigen.", "Mitindo {0} imefichwa: simu yako haiwezi kuionyesha.", "Ba styles {0} ebombami : telefone na yo ekoki te kolakisa yango."],
    ft_pad_note: ["La position utilise des espaces invisibles : le rendu peut varier un peu selon le réseau.", "Position uses invisible spaces: the result may vary slightly between apps.", "La posición usa espacios invisibles: el resultado puede variar un poco según la app.", "La posizione usa spazi invisibili: il risultato può variare un po' tra le app.", "A posição usa espaços invisíveis: o resultado pode variar um pouco consoante a app.", "Die Position nutzt unsichtbare Leerzeichen: Das Ergebnis kann je nach App leicht abweichen.", "Mahali hutumia nafasi zisizoonekana: matokeo yanaweza kutofautiana kidogo kati ya programu.", "Esika esalelaka bisika ya pamba oyo emonanaka te : ekoki kopesa ndenge mosusu na application."],
    ft_count: ["{0} styles", "{0} styles", "{0} estilos", "{0} stili", "{0} estilos", "{0} Stile", "Mitindo {0}", "Ba styles {0}"],
    // --- affiches (formats, modèles, dégradé)
    ps_s_event: ["Événement", "Event", "Evento", "Evento", "Evento", "Veranstaltung", "Tukio", "Likambo"],
    ps_s_sale: ["Soldes", "Sale", "Rebajas", "Saldi", "Promoção", "Angebot", "Punguzo", "Ba soldes"],
    ps_s_minimal: ["Épuré", "Minimal", "Minimalista", "Minimale", "Minimalista", "Minimal", "Safi", "Minimal"],
    ps_when: ["Date et lieu", "Date and place", "Fecha y lugar", "Data e luogo", "Data e local", "Datum und Ort", "Tarehe na mahali", "Mokolo mpe esika"],
    ps_big: ["Gros chiffre (ex. -50 %)", "Big number (e.g. -50%)", "Cifra grande (p. ej. -50 %)", "Numero grande (es. -50%)", "Número grande (ex. -50%)", "Große Zahl (z. B. -50 %)", "Nambari kubwa (mf. -50%)", "Motuya monene (ex. -50 %)"],
    ps_grad: ["Dégradé du fond", "Background gradient", "Degradado del fondo", "Sfumatura dello sfondo", "Gradiente do fundo", "Farbverlauf des Hintergrunds", "Mteremko wa rangi wa mandharinyuma", "Dégradé ya fond"],
    ps_g_none: ["Aucun", "None", "Ninguno", "Nessuno", "Nenhum", "Keiner", "Hakuna", "Moko te"],
    ps_g_v: ["Vertical", "Vertical", "Vertical", "Verticale", "Vertical", "Vertikal", "Wima", "Vertical"],
    ps_g_d: ["Diagonal", "Diagonal", "Diagonal", "Diagonale", "Diagonal", "Diagonal", "Mshazari", "Diagonal"],
    ps_g_h: ["Horizontal", "Horizontal", "Horizontal", "Orizzontale", "Horizontal", "Horizontal", "Mlalo", "Horizontal"],
    ps_g_r: ["Rond", "Radial", "Radial", "Radiale", "Radial", "Radial", "Duara", "Rond"],
    ps_bg2: ["Couleur 2 du dégradé", "Gradient color 2", "Color 2 del degradado", "Colore 2 della sfumatura", "Cor 2 do gradiente", "Farbe 2 des Verlaufs", "Rangi ya 2 ya mteremko", "Couleur 2 ya dégradé"],
    ps_txcol: ["Couleur du texte", "Text color", "Color del texto", "Colore del testo", "Cor do texto", "Textfarbe", "Rangi ya maandishi", "Couleur ya texte"],
    ps_auto: ["Auto", "Auto", "Auto", "Auto", "Auto", "Auto", "Otomatiki", "Auto"],
    ps_tgrad: ["Dégradé sur le texte", "Gradient on the text", "Degradado en el texto", "Sfumatura sul testo", "Gradiente no texto", "Farbverlauf im Text", "Mteremko kwenye maandishi", "Dégradé na texte"],
    ps_border: ["Cadre fin autour", "Thin frame", "Marco fino", "Cornice sottile", "Moldura fina", "Dünner Rahmen", "Fremu nyembamba", "Cadre fine"],
    ps_sec_text: ["Texte", "Text", "Texto", "Testo", "Texto", "Text", "Maandishi", "Texte"],
    ps_sec_bg: ["Fond et couleurs", "Background and colors", "Fondo y colores", "Sfondo e colori", "Fundo e cores", "Hintergrund und Farben", "Mandharinyuma na rangi", "Fond na ba couleurs"],
    ps_dims: ["{0} × {1} px", "{0} × {1} px", "{0} × {1} px", "{0} × {1} px", "{0} × {1} px", "{0} × {1} px", "{0} × {1} px", "{0} × {1} px"],
    // --- hashtags (plus de niches, de pays, mes hashtags)
    n_shop: ["Boutique en ligne", "Online shop", "Tienda en línea", "Negozio online", "Loja online", "Onlineshop", "Duka la mtandaoni", "Boutique ya internet"],
    n_beauty: ["Salon de beauté", "Beauty salon", "Salón de belleza", "Salone di bellezza", "Salão de beleza", "Schönheitssalon", "Saluni ya urembo", "Salon ya kitoko"],
    n_jobs: ["Emploi", "Jobs", "Empleo", "Lavoro", "Emprego", "Jobs", "Ajira", "Mosala"],
    n_books: ["Livres", "Books", "Libros", "Libri", "Livros", "Bücher", "Vitabu", "Mikanda"],
    n_movies: ["Cinéma et séries", "Movies and series", "Cine y series", "Cinema e serie", "Cinema e séries", "Kino und Serien", "Filamu na mfululizo", "Cinéma na séries"],
    n_football: ["Football", "Football", "Fútbol", "Calcio", "Futebol", "Fußball", "Mpira wa miguu", "Football"],
    n_gaming: ["Jeux vidéo", "Gaming", "Videojuegos", "Videogiochi", "Jogos", "Gaming", "Michezo ya video", "Ba jeux vidéo"],
    n_crypto: ["Crypto", "Crypto", "Cripto", "Cripto", "Cripto", "Krypto", "Crypto", "Crypto"],
    n_ngo: ["Humanitaire", "Humanitarian", "Humanitario", "Umanitario", "Humanitário", "Humanitär", "Kibinadamu", "Humanitaire"],
    hs_add: ["Ajouter mon hashtag", "Add my hashtag", "Añadir mi hashtag", "Aggiungi il mio hashtag", "Adicionar a minha hashtag", "Eigenen Hashtag hinzufügen", "Ongeza hashtag yangu", "Bakisa hashtag na ngai"],
    hs_add_btn: ["Ajouter", "Add", "Añadir", "Aggiungi", "Adicionar", "Hinzufügen", "Ongeza", "Bakisa"],
    hs_copy_col: ["Copier en colonne", "Copy as a column", "Copiar en columna", "Copia in colonna", "Copiar em coluna", "Als Spalte kopieren", "Nakili kama safu", "Kopi na colonne"],
    hs_cap: ["Légende pour la publication", "Caption for your post", "Texto para tu publicación", "Didascalia per il post", "Legenda para a publicação", "Beschreibung für den Beitrag", "Maelezo ya chapisho", "Mokomo ya publication"],
    hs_cap_hint: ["Texte prêt à coller sous votre photo ou vidéo. Modifiez-le avant de publier.", "Ready-to-paste text for your photo or video. Edit it before posting.", "Texto listo para pegar bajo tu foto o vídeo. Edítalo antes de publicar.", "Testo pronto da incollare sotto la foto o il video. Modificalo prima di pubblicare.", "Texto pronto para colar na sua foto ou vídeo. Edite antes de publicar.", "Fertiger Text für Ihr Foto oder Video. Bearbeiten Sie ihn vor dem Veröffentlichen.", "Maandishi tayari ya kubandika chini ya picha au video yako. Yahariri kabla ya kuchapisha.", "Texte ya kotia na nse ya photo to video na yo. Bongola yango liboso ya kotia."],
    hs_tone: ["Ton", "Tone", "Tono", "Tono", "Tom", "Ton", "Mtindo", "Ton"],
    hs_tone_warm: ["Chaleureux", "Warm", "Cálido", "Caloroso", "Caloroso", "Herzlich", "Wa joto", "Na bolingo"],
    hs_tone_pro: ["Pro", "Pro", "Profesional", "Professionale", "Profissional", "Professionell", "Kitaalamu", "Professionnel"],
    hs_tone_insp: ["Inspirant", "Inspiring", "Inspirador", "Ispirante", "Inspirador", "Inspirierend", "Wa kuhamasisha", "Ya kolendisa"],
    hs_tone_promo: ["Promo", "Promo", "Promo", "Promo", "Promo", "Aktion", "Ofa", "Promo"],
    hs_len: ["Longueur", "Length", "Longitud", "Lunghezza", "Tamanho", "Länge", "Urefu", "Molai"],
    hs_len_s: ["Courte", "Short", "Corta", "Corta", "Curta", "Kurz", "Fupi", "Ya mokuse"],
    hs_len_m: ["Moyenne", "Medium", "Media", "Media", "Média", "Mittel", "Wastani", "Ya kati"],
    hs_len_l: ["Longue", "Long", "Larga", "Lunga", "Longa", "Lang", "Ndefu", "Ya molai"],
    hs_cap_tags: ["Ajouter les hashtags choisis", "Add the selected hashtags", "Añadir los hashtags elegidos", "Aggiungi gli hashtag scelti", "Adicionar as hashtags escolhidas", "Gewählte Hashtags hinzufügen", "Ongeza hashtag ulizochagua", "Tia ba hashtag oyo opona"],
    hs_cap_more: ["Autres légendes", "More captions", "Más textos", "Altri testi", "Mais legendas", "Weitere Texte", "Maelezo mengine", "Ba mokomo mosusu"],
    hs_cap_copy: ["Copier la légende", "Copy caption", "Copiar texto", "Copia testo", "Copiar legenda", "Text kopieren", "Nakili maandishi", "Kopi texte"],
    hs_cap_count: ["{0} / {1} caractères", "{0} / {1} characters", "{0} / {1} caracteres", "{0} / {1} caratteri", "{0} / {1} caracteres", "{0} / {1} Zeichen", "Herufi {0} / {1}", "Ba lettres {0} / {1}"],
    hs_cap_fail: ["Les légendes n'ont pas pu se charger. Réessayez avec une meilleure connexion.", "Captions could not load. Try again with a better connection.", "No se pudieron cargar los textos. Inténtalo con mejor conexión.", "Impossibile caricare i testi. Riprova con una connessione migliore.", "Não foi possível carregar as legendas. Tente de novo com uma conexão melhor.", "Die Texte konnten nicht geladen werden. Versuchen Sie es mit besserer Verbindung erneut.", "Maelezo hayakuweza kupakiwa. Jaribu tena na mtandao bora.", "Ba mokomo ekɔtaki te. Meka lisusu na réseau malamu."],
    hs_shuffle: ["Autres idées", "More ideas", "Más ideas", "Altre idee", "Mais ideias", "Weitere Ideen", "Mawazo mengine", "Makanisi mosusu"],
    // --- QR de paiement
    qr_t_pay: ["Paiement", "Payment", "Pago", "Pagamento", "Pagamento", "Zahlung", "Malipo", "Kofuta"],
    pay_m_momo: ["Mobile Money", "Mobile Money", "Mobile Money", "Mobile Money", "Mobile Money", "Mobile Money", "Mobile Money", "Mobile Money"],
    pay_m_crypto: ["Crypto", "Crypto", "Cripto", "Cripto", "Cripto", "Krypto", "Crypto", "Crypto"],
    pay_m_link: ["Carte (lien)", "Card (link)", "Tarjeta (enlace)", "Carta (link)", "Cartão (link)", "Karte (Link)", "Kadi (kiungo)", "Carte (lien)"],
    pay_m_paypal: ["PayPal", "PayPal", "PayPal", "PayPal", "PayPal", "PayPal", "PayPal", "PayPal"],
    pay_m_bank: ["Banque (SEPA)", "Bank (SEPA)", "Banco (SEPA)", "Banca (SEPA)", "Banco (SEPA)", "Bank (SEPA)", "Benki (SEPA)", "Banki (SEPA)"],
    pay_url: ["Lien de paiement par carte", "Card payment link", "Enlace de pago con tarjeta", "Link di pagamento con carta", "Link de pagamento por cartão", "Kartenzahlungs-Link", "Kiungo cha malipo kwa kadi", "Lien ya kofuta na carte"],
    pay_paypal_user: ["Nom PayPal.me ou lien", "PayPal.me name or link", "Nombre PayPal.me o enlace", "Nome PayPal.me o link", "Nome PayPal.me ou link", "PayPal.me-Name oder Link", "Jina la PayPal.me au kiungo", "Nkombo ya PayPal.me to lien"],
    pay_amount: ["Montant (facultatif)", "Amount (optional)", "Importe (opcional)", "Importo (facoltativo)", "Valor (opcional)", "Betrag (optional)", "Kiasi (si lazima)", "Motuya (esengi te)"],
    pay_cur: ["Devise", "Currency", "Divisa", "Valuta", "Moeda", "Währung", "Sarafu", "Mbongo"],
    pay_op: ["Opérateur", "Operator", "Operador", "Operatore", "Operadora", "Anbieter", "Mtoa huduma", "Opérateur"],
    pay_name: ["Nom du compte (facultatif)", "Account name (optional)", "Nombre de la cuenta (opcional)", "Nome del conto (facoltativo)", "Nome da conta (opcional)", "Kontoname (optional)", "Jina la akaunti (si lazima)", "Nkombo ya compte (esengi te)"],
    pay_note: ["Message (facultatif)", "Message (optional)", "Mensaje (opcional)", "Messaggio (facoltativo)", "Mensagem (opcional)", "Nachricht (optional)", "Ujumbe (si lazima)", "Message (esengi te)"],
    pay_coin: ["Cryptomonnaie", "Cryptocurrency", "Criptomoneda", "Criptovaluta", "Criptomoeda", "Kryptowährung", "Sarafu ya kidijitali", "Mbongo ya crypto"],
    pay_net: ["Réseau", "Network", "Red", "Rete", "Rede", "Netzwerk", "Mtandao", "Réseau"],
    pay_addr: ["Adresse du portefeuille", "Wallet address", "Dirección de la cartera", "Indirizzo del portafoglio", "Endereço da carteira", "Wallet-Adresse", "Anwani ya pochi", "Adrese ya portefeuille"],
    pay_iban: ["IBAN", "IBAN", "IBAN", "IBAN", "IBAN", "IBAN", "IBAN", "IBAN"],
    pay_bic: ["BIC (facultatif)", "BIC (optional)", "BIC (opcional)", "BIC (facoltativo)", "BIC (opcional)", "BIC (optional)", "BIC (si lazima)", "BIC (esengi te)"],
    pay_benef: ["Nom du bénéficiaire", "Beneficiary name", "Nombre del beneficiario", "Nome del beneficiario", "Nome do beneficiário", "Name des Empfängers", "Jina la mpokeaji", "Nkombo ya mozwi mbongo"],
    pay_ref: ["Référence (facultatif)", "Reference (optional)", "Referencia (opcional)", "Riferimento (facoltativo)", "Referência (opcional)", "Verwendungszweck (optional)", "Rejea (si lazima)", "Référence (esengi te)"],
    pay_h_link: ["Colle le lien de paiement par carte de ton service (Stripe, PayPal, Flutterwave, SasPay…). Le client scanne et paie avec sa carte.", "Paste the card payment link from your service (Stripe, PayPal, Flutterwave, SasPay…). The customer scans and pays by card.", "Pega el enlace de pago con tarjeta de tu servicio (Stripe, PayPal, Flutterwave, SasPay…). El cliente escanea y paga con tarjeta.", "Incolla il link di pagamento con carta del tuo servizio (Stripe, PayPal, Flutterwave, SasPay…). Il cliente scansiona e paga con la carta.", "Cole o link de pagamento por cartão do seu serviço (Stripe, PayPal, Flutterwave, SasPay…). O cliente digitaliza e paga com o cartão.", "Füge den Kartenzahlungs-Link deines Dienstes ein (Stripe, PayPal, Flutterwave, SasPay…). Der Kunde scannt und zahlt mit Karte.", "Bandika kiungo cha malipo kwa kadi kutoka huduma yako (Stripe, PayPal, Flutterwave, SasPay…). Mteja anaskani na kulipa kwa kadi.", "Tia lien ya kofuta na carte ya service na yo (Stripe, PayPal, Flutterwave, SasPay…). Mosáleli ayekola QR mpe akofuta na carte."],
    pay_h_momo: ["Le client scanne et voit ton numéro, le nom et le montant ; il fait le transfert dans son application Mobile Money.", "The customer scans and sees your number, name and amount, then sends the money in their Mobile Money app.", "El cliente escanea y ve tu número, nombre e importe, y envía el dinero en su aplicación Mobile Money.", "Il cliente scansiona e vede il tuo numero, il nome e l'importo, poi invia i soldi nella sua app Mobile Money.", "O cliente digitaliza e vê o seu número, nome e valor, e envia o dinheiro na sua aplicação Mobile Money.", "Der Kunde scannt und sieht deine Nummer, den Namen und den Betrag und sendet das Geld in seiner Mobile-Money-App.", "Mteja anaskani na kuona nambari yako, jina na kiasi, kisha anatuma pesa kwenye programu yake ya Mobile Money.", "Mosáleli ayekola QR mpe amoni nimero na yo, nkombo mpe motuya, mpe atindi mbongo na application na ye ya Mobile Money."],
    pay_h_crypto: ["Le client scanne avec son portefeuille. Pour USDT et USDC, choisis bien le réseau et écris-le à côté du QR.", "The customer scans with their wallet. For USDT and USDC, pick the right network and write it next to the QR.", "El cliente escanea con su cartera. Para USDT y USDC, elige bien la red y escríbela junto al QR.", "Il cliente scansiona con il suo portafoglio. Per USDT e USDC scegli bene la rete e scrivila accanto al QR.", "O cliente digitaliza com a sua carteira. Para USDT e USDC, escolha bem a rede e escreva-a ao lado do QR.", "Der Kunde scannt mit seiner Wallet. Wähle bei USDT und USDC das richtige Netzwerk und schreibe es neben den QR-Code.", "Mteja anaskani na pochi yake. Kwa USDT na USDC, chagua mtandao sahihi na uandike kando ya QR.", "Mosáleli ayekola QR na portefeuille na ye. Mpo na USDT mpe USDC, pona malamu réseau mpe koma yango pembeni ya QR."],
    pay_h_paypal: ["Le client scanne et ouvre ta page PayPal.me pour payer avec sa carte ou son compte PayPal.", "The customer scans and opens your PayPal.me page to pay with a card or PayPal account.", "El cliente escanea y abre tu página PayPal.me para pagar con tarjeta o cuenta PayPal.", "Il cliente scansiona e apre la tua pagina PayPal.me per pagare con carta o conto PayPal.", "O cliente digitaliza e abre a sua página PayPal.me para pagar com cartão ou conta PayPal.", "Der Kunde scannt und öffnet deine PayPal.me-Seite, um mit Karte oder PayPal-Konto zu zahlen.", "Mteja anaskani na kufungua ukurasa wako wa PayPal.me kulipa kwa kadi au akaunti ya PayPal.", "Mosáleli ayekola QR mpe afungoli page na yo ya PayPal.me mpo na kofuta na carte to compte PayPal."],
    pay_h_bank: ["Pour un virement en euros (SEPA, Europe) : l'application de la banque du client remplit tout seul.", "For a euro transfer (SEPA, Europe): the customer's banking app fills everything in by itself.", "Para una transferencia en euros (SEPA, Europa): la app del banco del cliente rellena todo sola.", "Per un bonifico in euro (SEPA, Europa): l'app della banca del cliente compila tutto da sola.", "Para uma transferência em euros (SEPA, Europa): a app do banco do cliente preenche tudo sozinha.", "Für eine Euro-Überweisung (SEPA, Europa): Die Banking-App des Kunden füllt alles automatisch aus.", "Kwa uhamisho wa euro (SEPA, Ulaya): programu ya benki ya mteja inajaza kila kitu yenyewe.", "Mpo na transfert na euro (SEPA, Europe) : application ya banque ya mosáleli ekotia nyonso yango moko."],
    pay_bad_addr: ["Adresse invalide pour cette cryptomonnaie ou ce réseau.", "Invalid address for this cryptocurrency or network.", "Dirección no válida para esta criptomoneda o red.", "Indirizzo non valido per questa criptovaluta o rete.", "Endereço inválido para esta criptomoeda ou rede.", "Ungültige Adresse für diese Kryptowährung oder dieses Netzwerk.", "Anwani si sahihi kwa sarafu hii au mtandao huu.", "Adrese ezali malamu te mpo na crypto oyo to réseau oyo."],
    pay_bad_iban: ["IBAN invalide : vérifie les chiffres.", "Invalid IBAN: check the digits.", "IBAN no válido: revisa los dígitos.", "IBAN non valido: controlla le cifre.", "IBAN inválido: verifique os dígitos.", "Ungültige IBAN: prüfe die Ziffern.", "IBAN si sahihi: kagua tarakimu.", "IBAN ezali malamu te : tala bilambo."],
    pay_bad_url: ["Lien invalide.", "Invalid link.", "Enlace no válido.", "Link non valido.", "Link inválido.", "Ungültiger Link.", "Kiungo si sahihi.", "Lien ezali malamu te."],
    pay_bad_amt: ["Montant invalide.", "Invalid amount.", "Importe no válido.", "Importo non valido.", "Valor inválido.", "Ungültiger Betrag.", "Kiasi si sahihi.", "Motuya ezali malamu te."],
    pay_bad_user: ["Nom PayPal.me invalide.", "Invalid PayPal.me name.", "Nombre PayPal.me no válido.", "Nome PayPal.me non valido.", "Nome PayPal.me inválido.", "Ungültiger PayPal.me-Name.", "Jina la PayPal.me si sahihi.", "Nkombo ya PayPal.me ezali malamu te."],
    pay_crypto_warn: ["Vérifie l'adresse avec soin : un envoi en crypto ne peut pas être annulé.", "Check the address carefully: a crypto transfer cannot be undone.", "Revisa bien la dirección: un envío en cripto no se puede anular.", "Controlla bene l'indirizzo: un invio in cripto non si può annullare.", "Verifique bem o endereço: um envio em cripto não pode ser anulado.", "Prüfe die Adresse sorgfältig: Eine Krypto-Überweisung kann nicht rückgängig gemacht werden.", "Kagua anwani vizuri: kutuma crypto hakuwezi kubatilishwa.", "Tala adrese malamu : kotinda crypto ekoki kozongisama te."],
    pc_btn: ["Carte de paiement à imprimer", "Printable payment card", "Tarjeta de pago para imprimir", "Cartello di pagamento da stampare", "Cartão de pagamento para imprimir", "Zahlungskarte zum Drucken", "Kadi ya malipo ya kuchapisha", "Carte ya paiement mpo na kobimisa"],
    pc_share: ["Partager la carte", "Share the card", "Compartir la tarjeta", "Condividi il cartello", "Compartilhar o cartão", "Karte teilen", "Shiriki kadi", "Kabola carte"],
    pc_title: ["PAYEZ ICI", "PAY HERE", "PAGUE AQUÍ", "PAGA QUI", "PAGUE AQUI", "HIER BEZAHLEN", "LIPA HAPA", "KOPAYA AWA"],
    pc_net: ["Réseau", "Network", "Red", "Rete", "Rede", "Netzwerk", "Mtandao", "Réseau"],
    pc_s_momo: ["Scannez, puis envoyez l'argent depuis votre application Mobile Money.", "Scan, then send the money from your Mobile Money app.", "Escanee y envíe el dinero desde su aplicación Mobile Money.", "Scansiona, poi invia il denaro dalla tua app Mobile Money.", "Escaneie e envie o dinheiro pelo seu aplicativo Mobile Money.", "Scannen und das Geld dann in Ihrer Mobile-Money-App senden.", "Skani, kisha tuma pesa kupitia programu yako ya Mobile Money.", "Skani, sima tinda mbongo na application na yo ya Mobile Money."],
    pc_s_crypto: ["Scannez avec votre portefeuille. Vérifiez bien le réseau avant d'envoyer.", "Scan with your wallet. Check the network carefully before sending.", "Escanee con su billetera. Compruebe bien la red antes de enviar.", "Scansiona con il tuo wallet. Controlla bene la rete prima di inviare.", "Escaneie com sua carteira. Confira bem a rede antes de enviar.", "Mit Ihrer Wallet scannen. Prüfen Sie das Netzwerk genau, bevor Sie senden.", "Skani kwa pochi yako. Hakikisha mtandao kabla ya kutuma.", "Skani na portefeuille na yo. Tala malamu réseau liboso ya kotinda."],
    pc_s_link: ["Scannez pour payer par carte bancaire.", "Scan to pay by card.", "Escanee para pagar con tarjeta.", "Scansiona per pagare con carta.", "Escaneie para pagar com cartão.", "Scannen und mit Karte bezahlen.", "Skani ulipe kwa kadi.", "Skani mpo na kofuta na carte."],
    pc_s_paypal: ["Scannez pour payer avec PayPal ou une carte.", "Scan to pay with PayPal or a card.", "Escanee para pagar con PayPal o tarjeta.", "Scansiona per pagare con PayPal o carta.", "Escaneie para pagar com PayPal ou cartão.", "Scannen und mit PayPal oder Karte bezahlen.", "Skani ulipe kwa PayPal au kadi.", "Skani mpo na kofuta na PayPal to carte."],
    pc_s_bank: ["Scannez avec l'application de votre banque (virement SEPA en euros).", "Scan with your banking app (SEPA transfer in euros).", "Escanee con la app de su banco (transferencia SEPA en euros).", "Scansiona con l'app della tua banca (bonifico SEPA in euro).", "Escaneie com o app do seu banco (transferência SEPA em euros).", "Mit der Banking-App scannen (SEPA-Überweisung in Euro).", "Skani kwa programu ya benki yako (uhamisho wa SEPA kwa euro).", "Skani na application ya banki na yo (virement SEPA na euro)."],
    pc_foot: ["Carte créée avec Coeurnoh Universe", "Card made with Coeurnoh Universe", "Tarjeta creada con Coeurnoh Universe", "Cartello creato con Coeurnoh Universe", "Cartão criado com Coeurnoh Universe", "Karte erstellt mit Coeurnoh Universe", "Kadi imetengenezwa na Coeurnoh Universe", "Carte esalemi na Coeurnoh Universe"],
    pf_title: ["Mes profils de paiement", "My payment profiles", "Mis perfiles de pago", "I miei profili di pagamento", "Meus perfis de pagamento", "Meine Zahlungsprofile", "Wasifu wangu wa malipo", "Ba profil na ngai ya paiement"],
    pf_save: ["Enregistrer ce profil", "Save this profile", "Guardar este perfil", "Salva questo profilo", "Salvar este perfil", "Dieses Profil speichern", "Hifadhi wasifu huu", "Bomba profil oyo"],
    pf_hint: ["Un profil garde le mode, le numéro ou l'adresse et le nom : vous le réutilisez en un clic. Les dernières valeurs saisies sont aussi gardées dans ce téléphone.", "A profile keeps the method, number or address and name: reuse it in one tap. The last values you typed are also kept on this phone.", "Un perfil guarda el método, el número o la dirección y el nombre: reutilízalo con un toque. Los últimos valores escritos también se guardan en este teléfono.", "Un profilo conserva metodo, numero o indirizzo e nome: riutilizzalo con un tocco. Gli ultimi valori inseriti restano anche su questo telefono.", "Um perfil guarda o método, o número ou endereço e o nome: reutilize com um toque. Os últimos valores digitados também ficam neste telefone.", "Ein Profil speichert Methode, Nummer oder Adresse und Namen: mit einem Tipp wieder verwenden. Die zuletzt eingegebenen Werte bleiben auch auf diesem Telefon.", "Wasifu huhifadhi njia, namba au anwani na jina: utumie tena kwa mguso mmoja. Thamani za mwisho ulizoandika pia hubaki kwenye simu hii.", "Profil ebombaka lolenge, numéro to adresse mpe nkombo: salela yango lisusu na mbala moko. Ba valeurs ya suka oma ebombami mpe na telefone oyo."],
    pf_saved: ["Profil enregistré.", "Profile saved.", "Perfil guardado.", "Profilo salvato.", "Perfil salvo.", "Profil gespeichert.", "Wasifu umehifadhiwa.", "Profil ebombami."],
    pay_net_note: ["Réseau : {0}. Écris-le à côté du QR pour éviter une erreur d'envoi.", "Network: {0}. Write it next to the QR to avoid a sending mistake.", "Red: {0}. Escríbela junto al QR para evitar un error de envío.", "Rete: {0}. Scrivila accanto al QR per evitare errori di invio.", "Rede: {0}. Escreva-a ao lado do QR para evitar um erro de envio.", "Netzwerk: {0}. Schreibe es neben den QR-Code, um Fehler zu vermeiden.", "Mtandao: {0}. Uandike kando ya QR ili kuepuka kosa la kutuma.", "Réseau : {0}. Koma yango pembeni ya QR mpo na kokima libunga."],
    pay_t_momo: ["Paiement Mobile Money", "Mobile Money payment", "Pago Mobile Money", "Pagamento Mobile Money", "Pagamento Mobile Money", "Mobile-Money-Zahlung", "Malipo ya Mobile Money", "Kofuta na Mobile Money"],
    pay_t_name: ["Nom", "Name", "Nombre", "Nome", "Nome", "Name", "Jina", "Nkombo"],
    pay_t_amount: ["Montant", "Amount", "Importe", "Importo", "Valor", "Betrag", "Kiasi", "Motuya"],
    pay_t_note: ["Message", "Message", "Mensaje", "Messaggio", "Mensagem", "Nachricht", "Ujumbe", "Message"],
    // --- sélecteurs avec recherche
    pk_search_country: ["Rechercher un pays ou un indicatif…", "Search a country or a dial code…", "Buscar un país o un prefijo…", "Cerca un paese o un prefisso…", "Procurar um país ou um indicativo…", "Land oder Vorwahl suchen…", "Tafuta nchi au msimbo…", "Luka mboka to nimero ya mboka…"],
    pk_search_cur: ["Rechercher une devise ou un pays…", "Search a currency or a country…", "Buscar una divisa o un país…", "Cerca una valuta o un paese…", "Procurar uma moeda ou um país…", "Währung oder Land suchen…", "Tafuta sarafu au nchi…", "Luka mbongo to mboka…"],
    pk_none: ["Aucun résultat", "No result", "Sin resultados", "Nessun risultato", "Sem resultados", "Keine Ergebnisse", "Hakuna matokeo", "Eloko te"],
    pk_detected: ["Pays détecté : {0}", "Detected country: {0}", "País detectado: {0}", "Paese rilevato: {0}", "País detetado: {0}", "Erkanntes Land: {0}", "Nchi iliyogunduliwa: {0}", "Mboka emonani: {0}"],
    pk_detect: ["Détecter mon pays", "Detect my country", "Detectar mi país", "Rileva il mio paese", "Detetar o meu país", "Mein Land erkennen", "Gundua nchi yangu", "Luka mboka na ngai"],
    fx_every_1: ["Vérification automatique chaque minute.", "Automatic check every minute.", "Comprobación automática cada minuto.", "Controllo automatico ogni minuto.", "Verificação automática a cada minuto.", "Automatische Prüfung jede Minute.", "Ukaguzi wa moja kwa moja kila dakika.", "Etalelami moko moko na miniti."],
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
    qr_logo: ["Logo au centre", "Center logo", "Logo en el centro", "Logo al centro", "Logo no centro", "Logo in der Mitte", "Nembo katikati", "Logo na katikati"],
    qr_lg_auto: ["Automatique", "Automatic", "Automático", "Automatico", "Automático", "Automatisch", "Kiotomatiki", "Automatique"],
    qr_lg_none: ["Aucun", "None", "Ninguno", "Nessuno", "Nenhum", "Keins", "Hakuna", "Moko te"],
    qr_lg_mine: ["Mon logo", "My logo", "Mi logo", "Il mio logo", "Meu logo", "Mein Logo", "Nembo yangu", "Logo na ngai"],
    qr_lg_pick: ["Choisir une image", "Choose an image", "Elegir una imagen", "Scegli un'immagine", "Escolher uma imagem", "Bild wählen", "Chagua picha", "Pona elilingi"],
    qr_lg_hint: ["Le logo de la plateforme est reconnu à partir du lien (WhatsApp, Instagram, TikTok…). Il reste petit pour que le QR se scanne bien.", "The platform logo is recognised from the link (WhatsApp, Instagram, TikTok…). It stays small so the QR still scans well.", "El logo de la plataforma se reconoce por el enlace (WhatsApp, Instagram, TikTok…). Es pequeño para que el QR se escanee bien.", "Il logo della piattaforma è riconosciuto dal link (WhatsApp, Instagram, TikTok…). Resta piccolo per far leggere bene il QR.", "O logótipo da plataforma é reconhecido pelo link (WhatsApp, Instagram, TikTok…). Fica pequeno para o QR ler bem.", "Das Logo der Plattform wird am Link erkannt (WhatsApp, Instagram, TikTok…). Es bleibt klein, damit der QR gut lesbar bleibt.", "Nembo ya jukwaa hutambuliwa kutoka kiungo (WhatsApp, Instagram, TikTok…). Inabaki ndogo ili QR isomeke vizuri.", "Logo ya plateforme eyebani na lien (WhatsApp, Instagram, TikTok…). Ezali moke mpo QR esalama malamu."],
    qr_lg_found: ["Logo détecté : {0}", "Logo detected: {0}", "Logo detectado: {0}", "Logo rilevato: {0}", "Logótipo detetado: {0}", "Logo erkannt: {0}", "Nembo imegunduliwa: {0}", "Logo emonani: {0}"],
    qr_lg_nofound: ["Aucun logo reconnu pour ce lien : le QR reste simple. Tu peux ajouter ton propre logo.", "No logo recognised for this link: the QR stays plain. You can add your own logo.", "No se reconoce ningún logo para este enlace: el QR queda simple. Puedes añadir tu logo.", "Nessun logo riconosciuto per questo link: il QR resta semplice. Puoi aggiungere il tuo logo.", "Nenhum logótipo reconhecido para este link: o QR fica simples. Podes adicionar o teu logótipo.", "Für diesen Link wurde kein Logo erkannt: der QR bleibt schlicht. Du kannst dein eigenes Logo hinzufügen.", "Hakuna nembo iliyotambuliwa kwa kiungo hiki: QR inabaki rahisi. Unaweza kuongeza nembo yako.", "Logo moko te eyebani mpo na lien oyo: QR ezali simple. Okoki kobakisa logo na yo."],
    qc_title: ["Carte à partager", "Card to share", "Tarjeta para compartir", "Scheda da condividere", "Cartão para partilhar", "Karte zum Teilen", "Kadi ya kushiriki", "Carte ya kokabola"],
    qc_hint: ["Une carte avec photo de profil, nom et QR, prête à envoyer ou à publier.", "A card with profile photo, name and QR, ready to send or post.", "Una tarjeta con foto de perfil, nombre y QR, lista para enviar o publicar.", "Una scheda con foto profilo, nome e QR, pronta da inviare o pubblicare.", "Um cartão com foto de perfil, nome e QR, pronto a enviar ou publicar.", "Eine Karte mit Profilfoto, Name und QR, bereit zum Senden oder Posten.", "Kadi yenye picha ya wasifu, jina na QR, tayari kutuma au kuchapisha.", "Carte na foto ya profil, nkombo mpe QR, esili mpo na kotinda to kotia."],
    qc_name: ["Nom affiché", "Displayed name", "Nombre mostrado", "Nome mostrato", "Nome mostrado", "Angezeigter Name", "Jina linaloonekana", "Nkombo emonani"],
    qc_sub: ["Sous-titre", "Subtitle", "Subtítulo", "Sottotitolo", "Subtítulo", "Untertitel", "Kichwa kidogo", "Titre moke"],
    qc_cap: ["Texte sous la carte", "Text under the card", "Texto bajo la tarjeta", "Testo sotto la scheda", "Texto sob o cartão", "Text unter der Karte", "Maandishi chini ya kadi", "Makomi na nse ya carte"],
    qc_photo: ["Photo de profil", "Profile photo", "Foto de perfil", "Foto profilo", "Foto de perfil", "Profilfoto", "Picha ya wasifu", "Foto ya profil"],
    qc_ph_auto: ["Auto", "Auto", "Auto", "Auto", "Auto", "Auto", "Kiotomatiki", "Auto"],
    qc_ph_mine: ["Ma photo", "My photo", "Mi foto", "La mia foto", "Minha foto", "Mein Foto", "Picha yangu", "Foto na ngai"],
    qc_ph_none: ["Sans photo", "No photo", "Sin foto", "Senza foto", "Sem foto", "Ohne Foto", "Bila picha", "Foto te"],
    qc_color: ["Couleur de la carte", "Card colour", "Color de la tarjeta", "Colore della scheda", "Cor do cartão", "Kartenfarbe", "Rangi ya kadi", "Langi ya carte"],
    qc_dl: ["Télécharger la carte", "Download the card", "Descargar la tarjeta", "Scarica la scheda", "Transferir o cartão", "Karte herunterladen", "Pakua kadi", "Zwa carte"],
    qc_share: ["Partager la carte", "Share the card", "Compartir la tarjeta", "Condividi la scheda", "Partilhar o cartão", "Karte teilen", "Shiriki kadi", "Kabola carte"],
    qc_av_search: ["Recherche de la photo de {0}…", "Looking for the photo of {0}…", "Buscando la foto de {0}…", "Cerco la foto di {0}…", "A procurar a foto de {0}…", "Suche das Foto von {0}…", "Natafuta picha ya {0}…", "Koluka foto ya {0}…"],
    qc_av_ok: ["Photo de profil trouvée.", "Profile photo found.", "Foto de perfil encontrada.", "Foto profilo trovata.", "Foto de perfil encontrada.", "Profilfoto gefunden.", "Picha ya wasifu imepatikana.", "Foto ya profil emonani."],
    qc_av_fail: ["Photo introuvable automatiquement : choisis-la dans ta galerie (« Ma photo »).", "Photo not found automatically: pick it from your gallery (“My photo”).", "No se encontró la foto automáticamente: elígela de tu galería («Mi foto»).", "Foto non trovata automaticamente: scegli dalla galleria («La mia foto»).", "Foto não encontrada automaticamente: escolhe-a na galeria («Minha foto»).", "Foto nicht automatisch gefunden: wähle sie aus deiner Galerie („Mein Foto“).", "Picha haikupatikana yenyewe: ichague kwenye ghala yako («Picha yangu»).", "Foto emonani te: pona yango na galerie na yo («Foto na ngai»)."],
    qc_av_nohandle: ["Pour cette plateforme, la photo ne peut pas être prise automatiquement : choisis-la dans ta galerie (« Ma photo »).", "For this platform the photo cannot be fetched automatically: pick it from your gallery (“My photo”).", "En esta plataforma la foto no se puede obtener automáticamente: elígela de tu galería («Mi foto»).", "Per questa piattaforma la foto non può essere presa automaticamente: scegli dalla galleria («La mia foto»).", "Nesta plataforma a foto não pode ser obtida automaticamente: escolhe-a na galeria («Minha foto»).", "Für diese Plattform kann das Foto nicht automatisch geholt werden: wähle es aus deiner Galerie („Mein Foto“).", "Kwa jukwaa hili picha haiwezi kuchukuliwa yenyewe: ichague kwenye ghala yako («Picha yangu»).", "Mpo na plateforme oyo, foto ekoki kozwama te yango moko: pona yango na galerie na yo («Foto na ngai»)."],
    qc_av_ext: ["La photo publique du compte est cherchée avec un service externe (unavatar.io).", "The account’s public photo is looked up with an external service (unavatar.io).", "La foto pública de la cuenta se busca con un servicio externo (unavatar.io).", "La foto pubblica dell’account viene cercata con un servizio esterno (unavatar.io).", "A foto pública da conta é procurada com um serviço externo (unavatar.io).", "Das öffentliche Foto des Kontos wird über einen externen Dienst gesucht (unavatar.io).", "Picha ya umma ya akaunti inatafutwa kwa huduma ya nje (unavatar.io).", "Foto ya mokili ya compte ekolukama na service ya libanda (unavatar.io)."],
    qc_group: ["Groupe {0}", "{0} group", "Grupo de {0}", "Gruppo {0}", "Grupo de {0}", "{0}-Gruppe", "Kikundi cha {0}", "Etuluku ya {0}"],
    qc_cap_def: ["Scanne ce code QR avec l’appareil photo de ton téléphone pour ouvrir {0}.", "Scan this QR code with your phone camera to open {0}.", "Escanea este código QR con la cámara de tu teléfono para abrir {0}.", "Inquadra questo codice QR con la fotocamera del telefono per aprire {0}.", "Digitaliza este código QR com a câmara do telemóvel para abrir {0}.", "Scanne diesen QR-Code mit der Handykamera, um {0} zu öffnen.", "Skani msimbo huu wa QR kwa kamera ya simu yako ili kufungua {0}.", "Scan code QR oyo na camera ya telefone na yo mpo na kofungola {0}."],
    qc_cap_grp: ["Scanne ou importe ce code QR avec l’appareil photo de {0} pour rejoindre ce groupe.", "Scan or upload this QR code using the {0} camera to join this group.", "Escanea o sube este código QR con la cámara de {0} para unirte a este grupo.", "Inquadra o carica questo codice QR con la fotocamera di {0} per unirti a questo gruppo.", "Digitaliza ou carrega este código QR com a câmara do {0} para entrar neste grupo.", "Scanne oder lade diesen QR-Code mit der {0}-Kamera hoch, um der Gruppe beizutreten.", "Skani au pakia msimbo huu wa QR kwa kamera ya {0} ili ujiunge na kikundi hiki.", "Scan to kotia code QR oyo na camera ya {0} mpo na kokota na etuluku oyo."],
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
    hc_title: ["Ta carte hashtags", "Your hashtag card", "Tu tarjeta de hashtags", "La tua carta hashtag", "O teu cartão de hashtags", "Deine Hashtag-Karte", "Kadi yako ya hashtag", "Karte na yo ya hashtag"],
    hc_hint: ["Elle se met à jour toute seule avec tes hashtags. Télécharge-la en image pour la publier ou l'envoyer.", "It updates by itself with your hashtags. Download it as an image to post or send it.", "Se actualiza sola con tus hashtags. Descárgala como imagen para publicarla o enviarla.", "Si aggiorna da sola con i tuoi hashtag. Scaricala come immagine per pubblicarla o inviarla.", "Atualiza-se sozinho com as tuas hashtags. Descarrega-o como imagem para publicar ou enviar.", "Sie aktualisiert sich selbst mit deinen Hashtags. Lade sie als Bild herunter, um sie zu posten oder zu senden.", "Inajisasisha yenyewe na hashtag zako. Ipakue kama picha ili kuichapisha au kuituma.", "Ekobongisama yango moko na ba hashtags na yo. Telecharger yango lokola elilingi mpo na kotia to kotinda."],
    hc_count: ["Hashtags sur la carte", "Hashtags on the card", "Hashtags en la tarjeta", "Hashtag sulla carta", "Hashtags no cartão", "Hashtags auf der Karte", "Hashtag kwenye kadi", "Ba hashtags na karte"],
    hc_none: ["Choisis au moins un hashtag pour voir ta carte.", "Pick at least one hashtag to see your card.", "Elige al menos un hashtag para ver tu tarjeta.", "Scegli almeno un hashtag per vedere la carta.", "Escolhe pelo menos uma hashtag para ver o cartão.", "Wähle mindestens einen Hashtag, um die Karte zu sehen.", "Chagua angalau hashtag moja ili kuona kadi yako.", "Pona nzela moko ya hashtag mpo na komona karte na yo."],
    hc_edit: ["Changer les textes de la carte", "Change the card texts", "Cambiar los textos de la tarjeta", "Cambia i testi della carta", "Mudar os textos do cartão", "Kartentexte ändern", "Badilisha maandishi ya kadi", "Bongola makomi ya karte"],
    hc_f_brand: ["Nom en haut à gauche", "Name at the top left", "Nombre arriba a la izquierda", "Nome in alto a sinistra", "Nome em cima à esquerda", "Name oben links", "Jina juu kushoto", "Nkombo na likolo na mwango ya lobɔkɔ ya mwasi"],
    hc_f_badge: ["Étiquette en haut à droite", "Label at the top right", "Etiqueta arriba a la derecha", "Etichetta in alto a destra", "Etiqueta em cima à direita", "Etikett oben rechts", "Lebo juu kulia", "Etiquette na likolo na ngambo ya mobali"],
    hc_f_acc: ["Mot en couleur du titre", "Coloured word of the title", "Palabra de color del título", "Parola colorata del titolo", "Palavra colorida do título", "Farbiges Wort im Titel", "Neno lenye rangi la kichwa", "Liloba ya langi ya motó ya makomi"],
    hc_f_url: ["Adresse en bas", "Address at the bottom", "Dirección abajo", "Indirizzo in basso", "Endereço em baixo", "Adresse unten", "Anwani chini", "Adrese na nse"],
    hc_f_btn: ["Texte du bouton", "Button text", "Texto del botón", "Testo del pulsante", "Texto do botão", "Text des Buttons", "Maandishi ya kitufe", "Makomi ya bouton"],
    hc_reset: ["Remettre les textes d'origine", "Reset the original texts", "Restablecer los textos originales", "Ripristina i testi originali", "Repor os textos originais", "Originaltexte wiederherstellen", "Rudisha maandishi ya awali", "Zongisa makomi ya liboso"],
    hc_dl: ["Télécharger la carte", "Download the card", "Descargar la tarjeta", "Scarica la carta", "Descarregar o cartão", "Karte herunterladen", "Pakua kadi", "Telecharger karte"],
    hc_sh: ["Partager la carte", "Share the card", "Compartir la tarjeta", "Condividi la carta", "Partilhar o cartão", "Karte teilen", "Shiriki kadi", "Kabola karte"],
    hc_badge: ["GUIDE CRÉATEUR", "CREATOR GUIDE", "GUÍA CREADOR", "GUIDA CREATOR", "GUIA CRIADOR", "CREATOR-GUIDE", "MWONGOZO", "GUIDE"],
    hc_for: ["pour", "for", "para", "per", "para", "für", "kwa", "mpo na"],
    hc_sub: ["Copie ces {0} pour booster ta portée, arriver sur la page Explorer et surfer sur l'audio tendance.", "Steal these {0} to boost reach, hit the Explore page, and ride trending audio.", "Copia estos {0} para aumentar tu alcance, llegar a Explorar y subirte al audio de moda.", "Copia questi {0} per aumentare la portata, arrivare su Esplora e cavalcare l'audio di tendenza.", "Copia estas {0} para aumentar o alcance, chegar ao Explorar e aproveitar o áudio em alta.", "Kopiere diese {0}, um mehr Reichweite zu bekommen, auf der Explore-Seite zu landen und Trend-Sounds zu nutzen.", "Nakili {0} hizi ili kuongeza ufikiaji, kuonekana kwenye Explore na kutumia sauti zinazovuma.", "Kopi {0} oyo mpo na kobakisa bato oyo bamoni yo mpe kokóta na Explore."],
    hc_label: ["TENDANCES DU JOUR", "TRENDING TODAY", "TENDENCIA HOY", "TENDENZE DI OGGI", "EM ALTA HOJE", "HEUTE IM TREND", "INAVUMA LEO", "TRENDING LELO"],
    hc_save1: ["Enregistre pour ", "Save for ", "Guarda para ", "Salva per ", "Guarda para ", "Speichere für ", "Hifadhi kwa ", "Bomba mpo na "],
    hc_save2: ["plus tard.", "later.", "después.", "dopo.", "depois.", "später.", "baadaye.", "sima."],
    hc_btn: ["Lire plus", "Read more", "Leer más", "Leggi di più", "Ler mais", "Mehr lesen", "Soma zaidi", "Tanga mingi"],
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
    ds_img: ["Image design", "Design image", "Imagen de diseño", "Immagine design", "Imagem de design", "Design-Bild", "Picha ya muundo", "Elilingi ya design"],
    ds_txt: ["Texte à copier", "Text to copy", "Texto para copiar", "Testo da copiare", "Texto para copiar", "Text zum Kopieren", "Maandishi ya kunakili", "Texte ya kokopia"],
    ds_load: ["Ouverture du studio…", "Opening the studio…", "Abriendo el estudio…", "Apertura dello studio…", "Abrindo o estúdio…", "Studio wird geöffnet…", "Inafungua studio…", "Kofungola studio…"],
    ds_fail: ["Le studio n'a pas pu s'ouvrir (connexion faible). La version simple est affichée.", "The studio could not open (weak connection). The simple version is shown.", "No se pudo abrir el estudio (conexión débil). Se muestra la versión simple.", "Impossibile aprire lo studio (connessione debole). Viene mostrata la versione semplice.", "Não foi possível abrir o estúdio (conexão fraca). A versão simples é exibida.", "Das Studio konnte nicht geöffnet werden (schwache Verbindung). Die einfache Version wird angezeigt.", "Studio haikuweza kufunguka (mtandao dhaifu). Toleo rahisi linaonyeshwa.", "Studio ekokaki kofungwama te (réseau ya sɛkɛ). Version ya pɛtɛɛ emonisami."],
    ds_bio_hint: ["Image : à publier comme photo. Texte à copier : pour coller dans une bio (les images ne se collent pas dans une bio).", "Image: to post as a photo. Text to copy: to paste into a bio (images cannot be pasted into a bio).", "Imagen: para publicar como foto. Texto para copiar: para pegar en una bio (las imágenes no se pegan en una bio).", "Immagine: da pubblicare come foto. Testo da copiare: da incollare in una bio (le immagini non si incollano in una bio).", "Imagem: para postar como foto. Texto para copiar: para colar em uma bio (imagens não podem ser coladas em uma bio).", "Bild: als Foto posten. Text zum Kopieren: zum Einfügen in eine Bio (Bilder lassen sich nicht in eine Bio einfügen).", "Picha: ya kuchapisha kama picha. Maandishi ya kunakili: ya kubandika kwenye wasifu (picha hazibandikwi kwenye wasifu).", "Elilingi: mpo na kotia lokola photo. Texte ya kokopia: mpo na kotia na bio (ba elilingi etiyamaka na bio te)."],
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
  /* Vrai tant que l'outil est à l'écran : ni retiré de la page, ni caché derrière un autre écran. */
  function live(el) { return !!(el && el.isConnected && !(el.closest && el.closest('.hidden'))); }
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
      '.tb-cap{border:1px solid var(--line);background:var(--white);border-radius:14px;padding:12px;margin:10px 0}' +
      '.tb-cap h4{margin:0 0 4px;font-size:.9rem}' +
      '.tb-cap-t{white-space:pre-wrap;word-break:break-word;font-size:.9rem;line-height:1.5;background:#f6f8fb;border-radius:10px;padding:10px 12px;margin:8px 0}' +
      '.tb-cap-m{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:.76rem;color:#5b6778}' +
      '.tb-chk{display:flex;align-items:center;gap:8px;font-size:.84rem;margin:8px 0}' +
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
      '.tb-chk input{width:18px;height:18px}' +
      '.tb-cb{position:relative;min-width:0}' +
      '.tb-phone .tb-cb{display:contents}.tb-phone .tb-cbb{grid-column:1;grid-row:1}.tb-phone>input{grid-column:2;grid-row:1}.tb-phone .tb-cbp{grid-column:1/-1;grid-row:2}' +
      '.tb-cbb{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;text-align:left;cursor:pointer;min-height:44px;font:inherit;color:inherit}' +
      '.tb-cbt{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.tb-cbp{margin-top:8px;border:1px solid var(--line);border-radius:14px;background:var(--white);padding:10px}' +
      '.tb-cbl{list-style:none;margin:8px 0 0;padding:0;max-height:260px;overflow:auto;-webkit-overflow-scrolling:touch}' +
      '.tb-cbl li{display:flex;align-items:baseline;gap:8px;padding:10px 8px;border-radius:10px;cursor:pointer;font-size:.88rem;min-height:40px}' +
      '.tb-cbl li:active,.tb-cbl li.on{background:#e8edf4}' +
      '.tb-cba{font-weight:800;min-width:0}.tb-cbm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#4a5b73}' +
      '.tb-cbl li small{margin-left:auto;color:#4a5b73;font-weight:700;white-space:nowrap}' +
      '.tb-cbl li.none{cursor:default;color:#4a5b73}' +
      '.tb-det{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
      '.tb-fs{flex-wrap:wrap}.tb-fs .mp-out-text{white-space:pre-wrap;word-break:break-word;flex:1 1 100%;min-width:0}' +
      '.tb-fsb{display:flex;gap:8px;align-items:center;margin-left:auto}' +
      '.tb-star{border:1px solid var(--line);background:var(--white);color:#4a5b73;border-radius:10px;width:36px;height:36px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}' +
      '.tb-star.on{color:#14263f;border-color:#14263f}' +
      '.tb-fsn{flex:1 1 100%;font-size:.72rem;font-weight:800;color:#28374f}' +
      '.tb-fsc{flex:1 1 100%;font-size:.72rem;color:#4a5b73;font-weight:700}.tb-fsc.over{color:#a32020}' +
      '.tb-det2>summary{cursor:pointer;font-weight:800;font-size:.84rem;margin-bottom:8px}' +
      '.tb-add{display:flex;gap:8px}.tb-add input{flex:1;min-width:0}' +
      '.tb-cardprev{margin:10px 0 12px;border-radius:16px;overflow:hidden;background:#0b0a0f;line-height:0;border:1px solid var(--line,#d5dce6)}.tb-cardprev canvas{display:block;width:100%;height:auto}' +
      '.tb-cardprev.is-empty{line-height:1.4;padding:28px 16px;text-align:center;color:#c9ccd6;font-size:.88rem}' +
      '.tb-cfields{margin-top:12px;padding-top:12px;border-top:1px solid var(--line,#d5dce6)}';
    document.head.appendChild(s);
  }

  /* ---------------------------------------------------------------- pays : indicatif + devise (une seule table) */
  var CDATA = ('AF 93 AFN,AL 355 ALL,DZ 213 DZD,AD 376 EUR,AO 244 AOA,AG 1 XCD,AR 54 ARS,AM 374 AMD,AU 61 AUD,AT 43 EUR,AZ 994 AZN,BS 1 BSD,BH 973 BHD,BD 880 BDT,BB 1 BBD,BY 375 BYN,BE 32 EUR,BZ 501 BZD,BJ 229 XOF,BT 975 BTN,BO 591 BOB,BA 387 BAM,BW 267 BWP,BR 55 BRL,BN 673 BND,BG 359 BGN,BF 226 XOF,BI 257 BIF,KH 855 KHR,CM 237 XAF,CA 1 CAD,CV 238 CVE,CF 236 XAF,TD 235 XAF,CL 56 CLP,CN 86 CNY,CO 57 COP,KM 269 KMF,CG 242 XAF,CD 243 CDF,CR 506 CRC,CI 225 XOF,HR 385 EUR,CU 53 CUP,CY 357 EUR,CZ 420 CZK,DK 45 DKK,DJ 253 DJF,DM 1 XCD,DO 1 DOP,EC 593 USD,EG 20 EGP,SV 503 USD,GQ 240 XAF,ER 291 ERN,EE 372 EUR,SZ 268 SZL,ET 251 ETB,FJ 679 FJD,FI 358 EUR,FR 33 EUR,GA 241 XAF,GM 220 GMD,GE 995 GEL,DE 49 EUR,GH 233 GHS,GR 30 EUR,GD 1 XCD,GT 502 GTQ,GN 224 GNF,GW 245 XOF,GY 592 GYD,HT 509 HTG,HN 504 HNL,HK 852 HKD,HU 36 HUF,IS 354 ISK,IN 91 INR,ID 62 IDR,IR 98 IRR,IQ 964 IQD,IE 353 EUR,IL 972 ILS,IT 39 EUR,JM 1 JMD,JP 81 JPY,JO 962 JOD,KZ 7 KZT,KE 254 KES,KI 686 AUD,KW 965 KWD,KG 996 KGS,LA 856 LAK,LV 371 EUR,LB 961 LBP,LS 266 LSL,LR 231 LRD,LY 218 LYD,LI 423 CHF,LT 370 EUR,LU 352 EUR,MO 853 MOP,MG 261 MGA,MW 265 MWK,MY 60 MYR,MV 960 MVR,ML 223 XOF,MT 356 EUR,MH 692 USD,MR 222 MRU,MU 230 MUR,MX 52 MXN,FM 691 USD,MD 373 MDL,MC 377 EUR,MN 976 MNT,ME 382 EUR,MA 212 MAD,MZ 258 MZN,MM 95 MMK,NA 264 NAD,NR 674 AUD,NP 977 NPR,NL 31 EUR,NZ 64 NZD,NI 505 NIO,NE 227 XOF,NG 234 NGN,KP 850 KPW,MK 389 MKD,NO 47 NOK,OM 968 OMR,PK 92 PKR,PW 680 USD,PS 970 ILS,PA 507 PAB,PG 675 PGK,PY 595 PYG,PE 51 PEN,PH 63 PHP,PL 48 PLN,PT 351 EUR,QA 974 QAR,RO 40 RON,RU 7 RUB,RW 250 RWF,KN 1 XCD,LC 1 XCD,VC 1 XCD,WS 685 WST,SM 378 EUR,ST 239 STN,SA 966 SAR,SN 221 XOF,RS 381 RSD,SC 248 SCR,SL 232 SLE,SG 65 SGD,SK 421 EUR,SI 386 EUR,SB 677 SBD,SO 252 SOS,ZA 27 ZAR,KR 82 KRW,SS 211 SSP,ES 34 EUR,LK 94 LKR,SD 249 SDG,SR 597 SRD,SE 46 SEK,CH 41 CHF,SY 963 SYP,TW 886 TWD,TJ 992 TJS,TZ 255 TZS,TH 66 THB,TL 670 USD,TG 228 XOF,TO 676 TOP,TT 1 TTD,TN 216 TND,TR 90 TRY,TM 993 TMT,TV 688 AUD,UG 256 UGX,UA 380 UAH,AE 971 AED,GB 44 GBP,US 1 USD,UY 598 UYU,UZ 998 UZS,VU 678 VUV,VE 58 VES,VN 84 VND,YE 967 YER,ZM 260 ZMW,ZW 263 ZWG,XK 383 EUR,PR 1 USD,RE 262 EUR,GP 590 EUR,MQ 596 EUR,GF 594 EUR,NC 687 XPF,PF 689 XPF,YT 262 EUR,GL 299 DKK,FO 298 DKK,AW 297 AWG,CW 599 ANG').split(',').map(function (r) { var p = r.split(' '); return { iso: p[0], dial: p[1], cur: p[2] }; });
  var COUNTRIES = CDATA.map(function (c) { return [c.iso, c.dial]; });
  var C_ALIAS = { CD: 'rdc rd congo congo kinshasa drc zaire', CG: 'congo brazzaville rep du congo', CI: 'cote d ivoire ivory coast', US: 'usa etats unis united states america', GB: 'uk angleterre royaume uni england britain', AE: 'emirats dubai uae', ZA: 'afrique du sud south africa', KR: 'coree du sud south korea', KP: 'coree du nord north korea', CZ: 'tchequie czech', MM: 'birmanie burma', SZ: 'swaziland eswatini', CV: 'cap vert cabo verde', TL: 'timor oriental east timor', RU: 'russie russia', NL: 'pays bas holland hollande', MK: 'macedoine du nord', CF: 'centrafrique central african', GQ: 'guinee equatoriale', ST: 'sao tome', BA: 'bosnie', TZ: 'tanzanie zanzibar', HK: 'hong kong', PS: 'palestine gaza', DE: 'allemagne germany deutschland', ES: 'espagne spain', IT: 'italie italy', CH: 'suisse switzerland', BE: 'belgique belgium', CA: 'canada quebec', CN: 'chine china', JP: 'japon japan', IN: 'inde india', EG: 'egypte egypt', MA: 'maroc morocco', DZ: 'algerie algeria', TN: 'tunisie tunisia', SN: 'senegal', CM: 'cameroun cameroon', GA: 'gabon', TD: 'tchad chad', BI: 'burundi', RW: 'rwanda', UG: 'ouganda uganda', KE: 'kenya', ET: 'ethiopie ethiopia', AO: 'angola', ZM: 'zambie zambia', ZW: 'zimbabwe', MG: 'madagascar', HT: 'haiti', BR: 'bresil brazil', TR: 'turquie turkey' };
  function norm(s) { return stripToBase(String(s || '')).replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim(); }
  function dialOf(iso) { for (var i = 0; i < CDATA.length; i++) if (CDATA[i].iso === iso) return CDATA[i].dial; return '243'; }
  function hasCountry(iso) { return CDATA.some(function (c) { return c.iso === iso; }); }
  function regionName(iso, lang) {
    try { return new Intl.DisplayNames([lang || (ctx.lang === 'ln' ? 'fr' : ctx.lang)], { type: 'region' }).of(iso) || iso; } catch (e) { return iso; }
  }
  var TZ_C = { 'Africa/Kinshasa': 'CD', 'Africa/Lubumbashi': 'CD', 'Africa/Brazzaville': 'CG', 'Africa/Douala': 'CM', 'Africa/Libreville': 'GA', 'Africa/Bangui': 'CF', 'Africa/Ndjamena': 'TD', 'Africa/Malabo': 'GQ', 'Africa/Luanda': 'AO', 'Africa/Bujumbura': 'BI', 'Africa/Kigali': 'RW', 'Africa/Kampala': 'UG', 'Africa/Nairobi': 'KE', 'Africa/Dar_es_Salaam': 'TZ', 'Africa/Juba': 'SS', 'Africa/Addis_Ababa': 'ET', 'Africa/Lusaka': 'ZM', 'Africa/Harare': 'ZW', 'Africa/Maputo': 'MZ', 'Africa/Blantyre': 'MW', 'Africa/Johannesburg': 'ZA', 'Africa/Windhoek': 'NA', 'Africa/Gaborone': 'BW', 'Indian/Antananarivo': 'MG', 'Indian/Mauritius': 'MU', 'Africa/Dakar': 'SN', 'Africa/Abidjan': 'CI', 'Africa/Bamako': 'ML', 'Africa/Ouagadougou': 'BF', 'Africa/Niamey': 'NE', 'Africa/Lome': 'TG', 'Africa/Porto-Novo': 'BJ', 'Africa/Conakry': 'GN', 'Africa/Accra': 'GH', 'Africa/Lagos': 'NG', 'Africa/Monrovia': 'LR', 'Africa/Freetown': 'SL', 'Africa/Nouakchott': 'MR', 'Africa/Casablanca': 'MA', 'Africa/Algiers': 'DZ', 'Africa/Tunis': 'TN', 'Africa/Cairo': 'EG', 'Africa/Tripoli': 'LY', 'Africa/Khartoum': 'SD', 'Africa/Djibouti': 'DJ', 'Africa/Mogadishu': 'SO', 'Europe/Paris': 'FR', 'Europe/Brussels': 'BE', 'Europe/Zurich': 'CH', 'Europe/Luxembourg': 'LU', 'Europe/Berlin': 'DE', 'Europe/Rome': 'IT', 'Europe/Madrid': 'ES', 'Europe/Lisbon': 'PT', 'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Amsterdam': 'NL', 'Europe/Moscow': 'RU', 'Europe/Istanbul': 'TR', 'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Sao_Paulo': 'BR', 'America/Mexico_City': 'MX', 'America/Port-au-Prince': 'HT', 'Asia/Shanghai': 'CN', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Beirut': 'LB', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Singapore': 'SG', 'Asia/Manila': 'PH', 'Asia/Jakarta': 'ID', 'Australia/Sydney': 'AU', 'Pacific/Auckland': 'NZ' };
  /* Pays détecté, du plus sûr au moins sûr : choix de la personne > pays de sa connexion (serveur) > fuseau horaire > langue du téléphone. */
  var DET = { iso: '', src: '', ip: '' };
  function guessCountry() {
    var saved = store.get('cn_tb_cc', '');
    if (saved && hasCountry(saved)) return { iso: saved, src: 'saved' };
    var ip = DET.ip || ''; try { ip = ip || sessionStorage.getItem('cn_tb_ipc') || ''; } catch (e) { /* ignore */ }
    if (ip && hasCountry(ip)) return { iso: ip, src: 'ip' };
    var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* ignore */ }
    if (TZ_C[tz] && hasCountry(TZ_C[tz])) return { iso: TZ_C[tz], src: 'tz' };
    var m = /[-_]([A-Za-z]{2})\b/.exec((navigator.language || '') + '');
    if (m && hasCountry(m[1].toUpperCase())) return { iso: m[1].toUpperCase(), src: 'lang' };
    return { iso: 'CD', src: 'def' };
  }
  function detectCountry(force) {
    var cached = ''; try { cached = sessionStorage.getItem('cn_tb_ipc') || ''; } catch (e) { /* ignore */ }
    if (cached && !force) { DET.ip = cached; return Promise.resolve(cached); }
    return fetchJson('/api/payment-initiate?geo=1', 3500).then(function (d) {
      var c = d && typeof d.country === 'string' ? d.country.toUpperCase() : '';
      if (c && hasCountry(c)) { DET.ip = c; try { sessionStorage.setItem('cn_tb_ipc', c); } catch (e) { /* ignore */ } return c; }
      return '';
    }).catch(function () { return ''; });
  }
  function defaultCountry() { var g = guessCountry(); DET.iso = g.iso; DET.src = g.src; return g.iso; }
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

  /* ---- Sélecteur avec barre de recherche (pays, devises) ---- */
  var CHEV = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  var itemCache = {};
  function countryItems() {
    var k = 'c' + ctx.lang; if (itemCache[k]) return itemCache[k];
    var out = CDATA.map(function (c) {
      var name = regionName(c.iso), en = regionName(c.iso, 'en');
      return { v: c.iso, a: name, b: '', c: '+' + c.dial, label: name + ' (+' + c.dial + ')', key: norm(name + ' ' + en + ' ' + c.iso + ' ' + c.dial + ' +' + c.dial + ' ' + (C_ALIAS[c.iso] || '')) };
    }).sort(function (x, y) { return x.a.localeCompare(y.a, locale()); });
    return (itemCache[k] = out);
  }
  /* Noms des monnaies intégrés : certains téléphones (anciens navigateurs, Android allégé) ne donnent que le code
     (« CDF — CDF »). Cette table sert de secours, en français et en anglais. */
  var CUR_TXT = 'AFN:afghani afghan|Afghan Afghani;ALL:lek albanais|Albanian Lek;DZD:dinar algérien|Algerian Dinar;EUR:euro|Euro;AOA:kwanza angolais|Angolan Kwanza;XCD:dollar des Caraïbes orientales|East Caribbean Dollar;ARS:peso argentin|Argentine Peso;AMD:dram arménien|Armenian Dram;AUD:dollar australien|Australian Dollar;AZN:manat azéri|Azerbaijani Manat;BSD:dollar bahaméen|Bahamian Dollar;BHD:dinar bahreïni|Bahraini Dinar;BDT:taka bangladeshi|Bangladeshi Taka;BBD:dollar barbadien|Barbadian Dollar;BYN:rouble biélorusse|Belarusian Ruble;BZD:dollar bélizéen|Belize Dollar;XOF:franc CFA (BCEAO)|West African CFA Franc;BTN:ngultrum bouthanais|Bhutanese Ngultrum;BOB:boliviano bolivien|Bolivian Boliviano;BAM:mark convertible bosniaque|Bosnia-Herzegovina Convertible Mark;BWP:pula botswanais|Botswanan Pula;BRL:réal brésilien|Brazilian Real;BND:dollar brunéien|Brunei Dollar;BGN:lev bulgare|Bulgarian Lev;BIF:franc burundais|Burundian Franc;KHR:riel cambodgien|Cambodian Riel;XAF:franc CFA (BEAC)|Central African CFA Franc;CAD:dollar canadien|Canadian Dollar;CVE:escudo capverdien|Cape Verdean Escudo;CLP:peso chilien|Chilean Peso;CNY:yuan renminbi chinois|Chinese Yuan;COP:peso colombien|Colombian Peso;KMF:franc comorien|Comorian Franc;CDF:franc congolais|Congolese Franc;CRC:colón costaricain|Costa Rican Colón;CUP:peso cubain|Cuban Peso;CZK:couronne tchèque|Czech Koruna;DKK:couronne danoise|Danish Krone;DJF:franc djiboutien|Djiboutian Franc;DOP:peso dominicain|Dominican Peso;USD:dollar des États-Unis|US Dollar;EGP:livre égyptienne|Egyptian Pound;ERN:nafka érythréen|Eritrean Nakfa;SZL:lilangeni swazi|Swazi Lilangeni;ETB:birr éthiopien|Ethiopian Birr;FJD:dollar fidjien|Fijian Dollar;GMD:dalasi gambien|Gambian Dalasi;GEL:lari géorgien|Georgian Lari;GHS:cédi ghanéen|Ghanaian Cedi;GTQ:quetzal guatémaltèque|Guatemalan Quetzal;GNF:franc guinéen|Guinean Franc;GYD:dollar du Guyana|Guyanaese Dollar;HTG:gourde haïtienne|Haitian Gourde;HNL:lempira hondurien|Honduran Lempira;HKD:dollar de Hong Kong|Hong Kong Dollar;HUF:forint hongrois|Hungarian Forint;ISK:couronne islandaise|Icelandic Króna;INR:roupie indienne|Indian Rupee;IDR:roupie indonésienne|Indonesian Rupiah;IRR:riyal iranien|Iranian Rial;IQD:dinar irakien|Iraqi Dinar;ILS:nouveau shekel israélien|Israeli New Shekel;JMD:dollar jamaïcain|Jamaican Dollar;JPY:yen japonais|Japanese Yen;JOD:dinar jordanien|Jordanian Dinar;KZT:tenge kazakh|Kazakhstani Tenge;KES:shilling kényan|Kenyan Shilling;KWD:dinar koweïtien|Kuwaiti Dinar;KGS:som kirghize|Kyrgyz Som;LAK:kip laotien|Laotian Kip;LBP:livre libanaise|Lebanese Pound;LSL:loti lesothan|Lesotho Loti;LRD:dollar libérien|Liberian Dollar;LYD:dinar libyen|Libyan Dinar;CHF:franc suisse|Swiss Franc;MOP:pataca macanaise|Macanese Pataca;MGA:ariary malgache|Malagasy Ariary;MWK:kwacha malawite|Malawian Kwacha;MYR:ringgit malais|Malaysian Ringgit;MVR:rufiyaa maldivienne|Maldivian Rufiyaa;MRU:ouguiya mauritanien|Mauritanian Ouguiya;MUR:roupie mauricienne|Mauritian Rupee;MXN:peso mexicain|Mexican Peso;MDL:leu moldave|Moldovan Leu;MNT:tugrik mongol|Mongolian Tugrik;MAD:dirham marocain|Moroccan Dirham;MZN:metical mozambicain|Mozambican Metical;MMK:kyat myanmarais|Myanmar Kyat;NAD:dollar namibien|Namibian Dollar;NPR:roupie népalaise|Nepalese Rupee;NZD:dollar néo-zélandais|New Zealand Dollar;NIO:córdoba oro nicaraguayen|Nicaraguan Córdoba;NGN:naira nigérian|Nigerian Naira;KPW:won nord-coréen|North Korean Won;MKD:denar macédonien|Macedonian Denar;NOK:couronne norvégienne|Norwegian Krone;OMR:riyal omanais|Omani Rial;PKR:roupie pakistanaise|Pakistani Rupee;PAB:balboa panaméen|Panamanian Balboa;PGK:kina papouan-néo-guinéen|Papua New Guinean Kina;PYG:guaraní paraguayen|Paraguayan Guarani;PEN:sol péruvien|Peruvian Sol;PHP:peso philippin|Philippine Peso;PLN:zloty polonais|Polish Zloty;QAR:riyal qatari|Qatari Riyal;RON:leu roumain|Romanian Leu;RUB:rouble russe|Russian Ruble;RWF:franc rwandais|Rwandan Franc;WST:tala samoan|Samoan Tala;STN:dobra santoméen|São Tomé & Príncipe Dobra;SAR:riyal saoudien|Saudi Riyal;RSD:dinar serbe|Serbian Dinar;SCR:roupie des Seychelles|Seychellois Rupee;SLE:leone sierra-léonais|Sierra Leonean Leone;SGD:dollar de Singapour|Singapore Dollar;SBD:dollar des îles Salomon|Solomon Islands Dollar;SOS:shilling somalien|Somali Shilling;ZAR:rand sud-africain|South African Rand;KRW:won sud-coréen|South Korean Won;SSP:livre sud-soudanaise|South Sudanese Pound;LKR:roupie srilankaise|Sri Lankan Rupee;SDG:livre soudanaise|Sudanese Pound;SRD:dollar surinamais|Surinamese Dollar;SEK:couronne suédoise|Swedish Krona;SYP:livre syrienne|Syrian Pound;TWD:nouveau dollar taïwanais|New Taiwan Dollar;TJS:somoni tadjik|Tajikistani Somoni;TZS:shilling tanzanien|Tanzanian Shilling;THB:baht thaïlandais|Thai Baht;TOP:pa’anga tongan|Tongan Paʻanga;TTD:dollar de Trinité-et-Tobago|Trinidad & Tobago Dollar;TND:dinar tunisien|Tunisian Dinar;TRY:livre turque|Turkish Lira;TMT:nouveau manat turkmène|Turkmenistani Manat;UGX:shilling ougandais|Ugandan Shilling;UAH:hryvnia ukrainienne|Ukrainian Hryvnia;AED:dirham des Émirats arabes unis|United Arab Emirates Dirham;GBP:livre sterling|British Pound;UYU:peso uruguayen|Uruguayan Peso;UZS:sum ouzbek|Uzbekistani Som;VUV:vatu vanuatuan|Vanuatu Vatu;VES:bolivar vénézuélien|Venezuelan Bolívar;VND:dông vietnamien|Vietnamese Dong;YER:riyal yéménite|Yemeni Rial;ZMW:kwacha zambien|Zambian Kwacha;ZWG:or du Zimbabwe|Zimbabwean Gold;XPF:franc CFP|CFP Franc;AWG:florin arubais|Aruban Florin;ANG:florin antillais|Netherlands Antillean Guilder';
  var CUR_TAB = null;
  function curTab() {
    if (CUR_TAB) return CUR_TAB;
    CUR_TAB = {};
    CUR_TXT.split(';').forEach(function (r) { var i = r.indexOf(':'); if (i < 0) return; var p = r.slice(i + 1).split('|'); CUR_TAB[r.slice(0, i)] = { fr: p[0], en: p[1] || p[0] }; });
    return CUR_TAB;
  }
  function capFirst(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
  function curNameIn(code, lang) {
    var l = lang === 'ln' ? 'fr' : lang, n = '';
    try { n = new Intl.DisplayNames([l], { type: 'currency' }).of(code) || ''; } catch (e) { n = ''; }
    if (n && n !== code) return n;
    var t = curTab()[code];
    if (t) return capFirst(/^(fr|ln)$/.test(l) ? t.fr : t.en);
    return code;
  }
  function currencyItems(rates) {
    var k = 'u' + ctx.lang + Object.keys(rates).length; if (itemCache[k]) return itemCache[k];
    var by = {}, valid = {};
    CDATA.forEach(function (c) { (by[c.cur] = by[c.cur] || []).push(c.iso); valid[c.cur] = 1; });
    FX_POP.concat(FX_MORE).forEach(function (c) { valid[c] = 1; });
    var codes = Object.keys(rates).filter(function (c) { return valid[c] && /^[A-Z]{3}$/.test(c); });
    codes.sort(function (x, y) { var a = FX_POP.indexOf(x), b = FX_POP.indexOf(y); if (a >= 0 || b >= 0) return (a < 0 ? 99 : a) - (b < 0 ? 99 : b); return x < y ? -1 : 1; });
    var out = codes.map(function (code) {
      var isos = by[code] || [], names = isos.map(function (i) { return regionName(i); }), namesEn = isos.map(function (i) { return regionName(i, 'en'); });
      var nm = curName(code);
      return { v: code, a: code, b: nm, c: names.slice(0, 2).join(', ') + (names.length > 2 ? '…' : ''), label: code + ' — ' + nm,
        key: norm(code + ' ' + nm + ' ' + curNameIn(code, 'en') + ' ' + names.join(' ') + ' ' + namesEn.join(' ') + ' ' + isos.map(function (i) { return i + ' ' + (C_ALIAS[i] || ''); }).join(' ')) };
    });
    itemCache = {}; itemCache[k] = out;
    return out;
  }
  function itemsOf(el) { return el._cbItems ? el._cbItems() : (el.getAttribute('data-kind') === 'cur' ? [] : countryItems()); }
  function cbLabel(el) {
    var v = el.getAttribute('data-v'), it = itemsOf(el).filter(function (x) { return x.v === v; })[0];
    return it ? it.label : v;
  }
  function cbPaint(el) { var t = el.querySelector('.tb-cbt'); if (t) t.textContent = cbLabel(el); }
  function cbSet(el, v) { el.setAttribute('data-v', v); cbPaint(el); }
  function cbHtml(id, kind, value, label) {
    return '<div class="tb-cb" id="' + id + '" data-kind="' + kind + '" data-v="' + esc(value) + '">' +
      '<button type="button" class="text-input tb-cbb" aria-haspopup="listbox" aria-expanded="false" aria-label="' + esc(label) + '"><span class="tb-cbt"></span>' + CHEV + '</button>' +
      '<div class="tb-cbp" hidden><input type="search" class="text-input tb-cbs" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + esc(tr(kind === 'cur' ? 'pk_search_cur' : 'pk_search_country')) + '" aria-label="' + esc(label) + '">' +
      '<ul class="tb-cbl" role="listbox"></ul></div></div>';
  }
  function cbInit(el, itemsFn, value) {
    if (itemsFn) el._cbItems = itemsFn;
    if (!Object.getOwnPropertyDescriptor(el, 'value')) Object.defineProperty(el, 'value', { get: function () { return el.getAttribute('data-v') || ''; }, set: function (v) { cbSet(el, v); } });
    if (value) el.setAttribute('data-v', value);
    cbPaint(el);
  }
  function cbList(el, query) {
    var ul = el.querySelector('.tb-cbl'), cur = el.getAttribute('data-v'), terms = norm(query).split(' ').filter(Boolean);
    var all = itemsOf(el), res = all.filter(function (it) { return terms.every(function (t) { return it.key.indexOf(t) >= 0; }); });
    if (!terms.length) { var on0 = res.filter(function (x) { return x.v === cur; }); res = on0.concat(res.filter(function (x) { return x.v !== cur; })); }
    else res.sort(function (x, y) { var a = x.key.indexOf(terms[0]) === 0 ? 0 : 1, b = y.key.indexOf(terms[0]) === 0 ? 0 : 1; return a - b; });
    ul.innerHTML = res.length ? res.slice(0, 120).map(function (it) {
      return '<li role="option" data-v="' + esc(it.v) + '" class="' + (it.v === cur ? 'on' : '') + '" aria-selected="' + (it.v === cur) + '"><span class="tb-cba">' + esc(it.a) + '</span>' +
        (it.b ? '<span class="tb-cbm">' + esc(it.b) + '</span>' : '') + '<small>' + esc(it.c) + '</small></li>';
    }).join('') : '<li class="none">' + esc(tr('pk_none')) + '</li>';
  }
  function cbClose(el) {
    var p = el.querySelector('.tb-cbp'), b = el.querySelector('.tb-cbb'); if (p) p.hidden = true; if (b) b.setAttribute('aria-expanded', 'false');
  }
  function cbPick(el, v) {
    cbSet(el, v); cbClose(el);
    if (el.getAttribute('data-kind') === 'country') { store.set('cn_tb_cc', v); el.setAttribute('data-user', '1'); }
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  /* Branche (une seule fois) les clics, la recherche et le clavier de tous les sélecteurs d'un écran. */
  function cbWire(body) {
    if (body._cbw) return; body._cbw = 1;
    body.addEventListener('click', function (ev) {
      var t = ev.target, cb = t.closest ? t.closest('.tb-cb') : null;
      var det = t.closest ? t.closest('[data-det]') : null;
      if (det) {
        detectCountry(true).then(function (c) {
          var iso = c || guessCountry().iso;
          var el = body.querySelector('#' + det.getAttribute('data-det') + '-c'); if (!el) return;
          store.set('cn_tb_cc', ''); el.removeAttribute('data-user'); cbSet(el, iso); DET.iso = iso; DET.src = c ? 'ip' : 'tz';
          paintDet(body); el.dispatchEvent(new Event('change', { bubbles: true }));
        });
        return;
      }
      if (!cb || !body.contains(cb)) { body.querySelectorAll('.tb-cb').forEach(cbClose); return; }
      var li = t.closest('li[data-v]');
      if (li) { cbPick(cb, li.getAttribute('data-v')); return; }
      if (t.closest('.tb-cbb')) {
        var p = cb.querySelector('.tb-cbp'), opening = p.hidden;
        body.querySelectorAll('.tb-cb').forEach(cbClose);
        if (opening) {
          p.hidden = false; cb.querySelector('.tb-cbb').setAttribute('aria-expanded', 'true');
          var s = cb.querySelector('.tb-cbs'); s.value = ''; cbList(cb, '');
          try { s.focus({ preventScroll: false }); } catch (e) { s.focus(); }
        }
      }
    });
    body.addEventListener('input', function (ev) { var s = ev.target; if (s.classList && s.classList.contains('tb-cbs')) cbList(s.closest('.tb-cb'), s.value); });
    body.addEventListener('keydown', function (ev) {
      var s = ev.target; if (!s.classList || !s.classList.contains('tb-cbs')) return;
      var cb = s.closest('.tb-cb');
      if (ev.key === 'Escape') { cbClose(cb); ev.stopPropagation(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); var f = cb.querySelector('li[data-v]'); if (f) cbPick(cb, f.getAttribute('data-v')); }
    });
  }

  /* ---- numéro de téléphone : pays avec recherche + détection automatique ---- */
  function paintDet(body) {
    body.querySelectorAll('.tb-det').forEach(function (h) {
      var id = h.getAttribute('data-for'), el = body.querySelector('#' + id + '-c'), iso = el ? el.getAttribute('data-v') : DET.iso;
      var auto = el && !el.getAttribute('data-user') && DET.src !== 'saved' && iso === DET.iso;
      h.innerHTML = (auto ? esc(tr('pk_detected', regionName(iso))) + ' · ' : '') + '<button type="button" class="tb-mini alt" data-det="' + id + '">' + esc(tr('pk_detect')) + '</button>';
    });
  }
  function phoneHtml(id, labelKey) {
    var cc = defaultCountry();
    return '<div class="mp-field"><label for="' + id + '-n">' + esc(tr(labelKey || 'wa_number')) + '</label><div class="tb-phone">' +
      cbHtml(id + '-c', 'country', cc, tr('wa_country')) +
      '<input type="tel" id="' + id + '-n" class="text-input" inputmode="tel" autocomplete="off" placeholder="81 234 5678"></div>' +
      '<p class="mp-hint tb-det" data-for="' + id + '"></p></div>';
  }
  /* À appeler après chaque affichage d'un formulaire avec téléphone : remplit le pays, branche la recherche, lance la détection. */
  function phoneInit(body) {
    cbWire(body);
    body.querySelectorAll('.tb-cb[data-kind="country"]').forEach(function (el) { cbInit(el, null, null); });
    paintDet(body);
    if (DET.src === 'saved') return;
    detectCountry(false).then(function (c) {
      if (!c || !body.isConnected) return;
      var g = guessCountry(); DET.iso = g.iso; DET.src = g.src;
      var changed = false;
      body.querySelectorAll('.tb-cb[data-kind="country"]').forEach(function (el) {
        if (!el.getAttribute('data-user') && el.getAttribute('data-v') !== g.iso) { cbSet(el, g.iso); changed = true; }
      });
      paintDet(body);
      if (changed) { var f = body.querySelector('.tb-cb[data-kind="country"]'); if (f) f.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  }
  function readPhone(body, id) {
    var c = q(body, '#' + id + '-c'), n = q(body, '#' + id + '-n');
    if (!c || !n) return '';
    return fullNumber(dialOf(c.getAttribute('data-v') || 'CD'), n.value);
  }

  var builders = {};

  /* ================================================================ QR CODE */
  var QR_PRESETS = ['#000000', '#14263f', '#1d4f91', '#28374f', '#0b6e4f', '#7a1f2b'];
  var QR_VERSION = '20261215';

  /* ---- Logo de la plateforme au centre du QR + carte à partager (photo de profil, nom, QR) ----
     Le logo est reconnu à partir du lien (WhatsApp, Instagram, TikTok…). Il couvre ~4 % de la surface : le QR (correction d'erreur M, 15 %) reste lisible.
     Les logos sont dessinés ici (aucune image externe). La photo de profil automatique est un essai « au mieux » via un service public (unavatar.io). */
  var QR_BRANDS = {
    whatsapp: {"n":"WhatsApp","c":"#25D366","round":1,"hosts":["wa.me","whatsapp.com","whatsapp.net"],"g":"<path d=\"M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.3A9 9 0 1 0 12 3zm0 1.8a7.2 7.2 0 0 1 6.1 11l-.2.3.3 3.4-3.4-1-.3.1a7.2 7.2 0 1 1-2.5-13.8zm-3.5 3.9c-.2 0-.5 0-.7.3-.3.3-1 1-1 2.3s1 2.7 1.2 2.9c.15.2 2 3.1 4.9 4.2 2.4.9 2.9.7 3.4.7.5 0 1.7-.7 1.9-1.4.2-.7.2-1.2.15-1.4-.05-.1-.2-.2-.4-.35-.2-.1-1.3-.6-1.5-.7-.2-.1-.35-.15-.5.15-.15.3-.6.7-.7.85-.15.15-.25.15-.45.05-.2-.1-.9-.35-1.7-1.1-.6-.55-1.05-1.25-1.15-1.45-.15-.25 0-.35.1-.5.1-.1.2-.25.3-.4.1-.15.15-.25.2-.4.05-.15.05-.3 0-.4-.05-.1-.5-1.3-.7-1.75-.2-.45-.35-.4-.5-.4z\"/>"},
    instagram: {"n":"Instagram","c":"#C13584","grad":1,"stroke":1,"hosts":["instagram.com","instagr.am"],"av":"instagram","g":"<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"4.2\"/><circle cx=\"17.2\" cy=\"6.8\" r=\"1.1\" fill=\"#fff\" stroke=\"none\"/>"},
    tiktok: {"n":"TikTok","c":"#111111","hosts":["tiktok.com"],"av":"tiktok","g":"<path d=\"M16.6 5.82c-1.02-.9-1.63-2.14-1.7-3.52h-3.13v13.4c0 1.6-1.3 2.9-2.9 2.9a2.9 2.9 0 0 1-2.9-2.9 2.9 2.9 0 0 1 2.9-2.9c.3 0 .58.05.85.13V9.75a6.15 6.15 0 0 0-.85-.06A6.11 6.11 0 0 0 2.8 15.8a6.11 6.11 0 0 0 6.07 6.1 6.11 6.11 0 0 0 6.07-6.1V9.02a9.34 9.34 0 0 0 4.79 1.32V7.2c-1.05 0-2.28-.5-3.13-1.38z\"/>"},
    facebook: {"n":"Facebook","c":"#1877F2","round":1,"hosts":["facebook.com","fb.com","fb.me","fb.watch"],"g":"<path d=\"M14 8.5h2V5.5h-2c-2.2 0-3.5 1.4-3.5 3.6V11H8v3h2.5v6h3v-6H16l.5-3h-3V9.3c0-.5.2-.8.9-.8z\"/>"},
    youtube: {"n":"YouTube","c":"#FF0000","hosts":["youtube.com","youtu.be"],"av":"youtube","g":"<path d=\"M9.8 15.5V8.5l6.2 3.5-6.2 3.5z\"/>"},
    twitter: {"n":"X","c":"#111111","hosts":["twitter.com","x.com"],"av":"twitter","g":"<path d=\"M6 5l12.8 14h-2.4L4.6 5H6zm-.7 14L11 12.5 5.3 5H4l7.4 8.7L3.3 19h2z\"/>"},
    telegram: {"n":"Telegram","c":"#26A5E4","round":1,"hosts":["t.me","telegram.me","telegram.org"],"av":"telegram","g":"<path d=\"M21 4.3 3.4 11.2c-.9.35-.87 1.65.04 1.94l4.4 1.4 1.7 5.35c.25.78 1.24.95 1.75.3l2.5-3.1 4.55 3.36c.7.5 1.7.13 1.9-.72L23 5.4c.2-.9-.7-1.6-1.5-1.1zM8.8 13.7l8.6-6c.2-.14.4.1.2.3l-7 6.7-.3 3.3-1.5-4.3z\"/>"},
    snapchat: {"n":"Snapchat","c":"#FFFC00","gc":"#111111","hosts":["snapchat.com"],"av":"snapchat","g":"<path d=\"M12 3.5c2.6 0 4.4 1.9 4.4 4.4 0 1 0 2 .1 2.4.1.3.6.5 1.1.5.4 0 .8-.1 1-.1.3 0 .5.2.5.5s-.2.4-.5.6c-.4.2-1 .5-1 .9 0 .5 1.2 1.5 2.7 1.7.2 0 .4.2.3.5-.1.5-1 .8-1.9 1-.1.3-.2.6-.3.8-.1.2-.3.3-.6.3h-1c-.4 0-.7.1-1.1.4-.5.4-1.1.9-2.5.9s-2-.5-2.5-.9c-.4-.3-.7-.4-1.1-.4h-1c-.3 0-.5-.1-.6-.3-.1-.2-.2-.5-.3-.8-.9-.2-1.8-.5-1.9-1-.1-.3.1-.5.3-.5 1.5-.2 2.7-1.2 2.7-1.7 0-.4-.6-.7-1-.9-.3-.2-.5-.3-.5-.6s.2-.5.5-.5c.2 0 .6.1 1 .1.5 0 1-.2 1.1-.5.1-.4.1-1.4.1-2.4 0-2.5 1.8-4.4 4.4-4.4z\"/>"},
    linkedin: {"n":"LinkedIn","c":"#0A66C2","hosts":["linkedin.com","lnkd.in"],"g":"<path d=\"M6.94 8.5H4V20h2.94V8.5zM5.47 4a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4zM20 13.3c0-3-1.6-4.4-3.7-4.4-1.7 0-2.5 1-2.9 1.6V8.5H10.4c.04.9 0 11.5 0 11.5h2.94v-6.4c0-.35.03-.7.13-.95.28-.7.9-1.4 1.97-1.4 1.4 0 1.96 1.05 1.96 2.6v6.15H20v-6.7z\"/>"},
    pinterest: {"n":"Pinterest","c":"#E60023","round":1,"hosts":["pinterest.com","pin.it"],"g":"<path d=\"M12 3.5a8.5 8.5 0 0 0-3.1 16.4c-.05-.7-.1-1.8 0-2.6l1.1-4.9s-.3-.6-.3-1.4c0-1.35.8-2.35 1.75-2.35.8 0 1.2.6 1.2 1.35 0 .8-.5 2.05-.8 3.2-.25.95.5 1.75 1.4 1.75 1.7 0 2.85-2.2 2.85-4.8 0-2-1.35-3.5-3.8-3.5-2.8 0-4.5 2.05-4.5 4.35 0 .8.25 1.35.6 1.8.15.2.2.25.13.5-.05.15-.15.6-.2.75-.05.25-.25.35-.5.25-1.3-.55-1.9-1.95-1.9-3.55 0-2.65 2.2-5.8 6.6-5.8 3.5 0 5.9 2.55 5.9 5.3 0 3.6-2 6.3-4.95 6.3-1 0-1.9-.55-2.25-1.15l-.6 2.4c-.2.8-.6 1.6-.95 2.2A8.5 8.5 0 1 0 12 3.5z\"/>"},
    twitch: {"n":"Twitch","c":"#9146FF","hosts":["twitch.tv"],"av":"twitch","g":"<path d=\"M5 3 3.5 6.6v12.7H8V22l3-2.7h3.6L19.5 15V3H5zm12.6 11.1-2.7 2.6h-3.6l-2.4 2.2v-2.2H5.9V4.9h11.7v9.2z\"/><path d=\"M14.6 7.5h1.7v4.6h-1.7zM9.9 7.5h1.7v4.6H9.9z\"/>"},
    spotify: {"n":"Spotify","c":"#1DB954","round":1,"hosts":["spotify.com","open.spotify.com","spoti.fi"],"g":"<path d=\"M12 2.5A9.5 9.5 0 1 0 21.5 12 9.5 9.5 0 0 0 12 2.5zm4.2 13.7a.6.6 0 0 1-.8.2c-2.2-1.35-5-1.65-8.3-.9a.6.6 0 1 1-.27-1.17c3.6-.82 6.7-.47 9.2 1.05a.6.6 0 0 1 .17.8zm1.1-2.65a.75.75 0 0 1-1.03.25c-2.5-1.55-6.3-2-9.25-1.1a.75.75 0 1 1-.44-1.44c3.4-1 7.6-.5 10.47 1.25a.75.75 0 0 1 .25 1.04zm.1-2.75C14.6 9 8.9 8.8 5.98 9.7a.9.9 0 1 1-.53-1.72c3.36-1 9.65-.77 13.3 1.4a.9.9 0 1 1-.93 1.54z\"/>"},
    discord: {"n":"Discord","c":"#5865F2","hosts":["discord.gg","discord.com","discordapp.com"],"g":"<path d=\"M19.5 5.6a16 16 0 0 0-4-1.25l-.2.4a14 14 0 0 1 3.5 1.3 15.3 15.3 0 0 0-13.6 0 13 13 0 0 1 3.5-1.3l-.2-.4a16 16 0 0 0-4 1.25C2 9.7 1.3 13.6 1.6 17.5a16 16 0 0 0 4.8 2.4l.6-1a10 10 0 0 1-1.6-.8c.15-.1.3-.2.4-.3a11.5 11.5 0 0 0 9.9 0c.15.1.3.2.4.3-.5.3-1 .6-1.6.8l.6 1a16 16 0 0 0 4.8-2.4c.4-4.5-.7-8.3-2.4-11.9zM8.9 14.9c-.9 0-1.6-.85-1.6-1.9s.7-1.9 1.6-1.9 1.6.85 1.6 1.9-.7 1.9-1.6 1.9zm6.2 0c-.9 0-1.6-.85-1.6-1.9s.7-1.9 1.6-1.9 1.6.85 1.6 1.9-.7 1.9-1.6 1.9z\"/>"},
    threads: {"n":"Threads","c":"#111111","hosts":["threads.net","threads.com"],"av":"instagram","g":"<path d=\"M12.2 22c-2.9 0-5.2-.9-6.7-2.6-1.4-1.6-2.1-3.9-2.2-6.9v-.9c.1-3 .8-5.3 2.2-6.9C7 3 9.3 2 12.2 2c2.6 0 4.7.8 6.2 2.3 1.2 1.3 2 3 2.2 5l-1.9.4c-.15-1.6-.75-2.9-1.7-3.9-1.15-1.15-2.8-1.75-4.9-1.75-2.35 0-4.15.8-5.3 2.3-1 1.3-1.6 3.15-1.7 5.5v.3c.05 2.4.65 4.3 1.7 5.6 1.15 1.5 2.95 2.3 5.3 2.3 2 0 3.5-.5 4.5-1.5.85-.85 1.3-1.9 1.35-3.1-.5.3-1.15.5-2 .6a5 5 0 0 1-2.9-.4c-1.1-.5-1.75-1.4-1.75-2.5 0-1.2.7-2.15 1.9-2.65a5.5 5.5 0 0 1 3.3-.2c-.15-.65-.45-1.15-.9-1.5-.5-.4-1.2-.6-2-.6-1.1 0-2 .4-2.6 1.15l-1.5-1.1c.9-1.2 2.35-1.85 4.1-1.85 1.3 0 2.4.35 3.2 1 1 .8 1.55 2 1.6 3.5v.1c1.15.7 1.85 1.85 1.85 3.35 0 1.85-.85 3.35-2.35 4.4-1.35.9-3.05 1.35-4.95 1.35zm.85-8.85c-.75-.05-1.5.05-2.05.3-.55.25-.8.6-.8 1.05 0 .5.35.85.95 1.05.6.2 1.35.2 2-.05.75-.3 1.15-.9 1.2-1.8v-.35a4 4 0 0 0-1.3-.2z\"/>"},
    reddit: {"n":"Reddit","c":"#FF4500","round":1,"hosts":["reddit.com","redd.it"],"av":"reddit","g":"<path d=\"M22 12.3c0-1.2-1-2.2-2.2-2.2-.6 0-1.1.2-1.5.6-1.4-1-3.3-1.6-5.4-1.7l1-4.5 3.2.7c0 .9.7 1.6 1.6 1.6.9 0 1.6-.7 1.6-1.6s-.7-1.6-1.6-1.6c-.6 0-1.2.4-1.4.9l-3.6-.8c-.2 0-.4.1-.4.3l-1.1 5c-2.1.1-4 .7-5.4 1.7-.4-.4-.9-.6-1.5-.6-1.2 0-2.2 1-2.2 2.2 0 .9.5 1.6 1.2 2-.05.25-.05.5-.05.75 0 2.8 3.4 5.1 7.7 5.1s7.7-2.3 7.7-5.1c0-.25 0-.5-.05-.75.7-.4 1.15-1.15 1.15-2.05zM7.5 13.5c0-.7.6-1.3 1.3-1.3.7 0 1.3.6 1.3 1.3 0 .7-.6 1.3-1.3 1.3-.7 0-1.3-.6-1.3-1.3zm7.7 3.6c-.8.8-2 1.15-3.2 1.15s-2.4-.35-3.2-1.15c-.15-.15-.15-.4 0-.55.15-.15.4-.15.55 0 .6.6 1.6.9 2.65.9s2.05-.3 2.65-.9c.15-.15.4-.15.55 0 .15.15.15.4 0 .55zm-.4-2.3c-.7 0-1.3-.6-1.3-1.3 0-.7.6-1.3 1.3-1.3.7 0 1.3.6 1.3 1.3 0 .7-.6 1.3-1.3 1.3z\"/>"},
    soundcloud: {"n":"SoundCloud","c":"#FF5500","hosts":["soundcloud.com"],"av":"soundcloud","g":"<path d=\"M8.5 10.2v7.3h9.8c1.7 0 3.1-1.4 3.1-3.1 0-1.7-1.35-3.05-3.05-3.1-.15-2.1-1.9-3.7-4-3.7-1.05 0-2 .4-2.7 1.05-.3-.3-.7-.45-1.1-.45-.9 0-1.6.7-1.6 1.6v.4zm-1.3 7.3V11c-.3-.1-.6-.15-.9-.15-.65 0-1.15.5-1.15 1.15v5.1c0 .35.25.6.6.6h1.45zm-2.7-.4v-4.2c-.6.1-1 .6-1 1.2v2.5c0 .35.25.65.6.65.15 0 .3-.05.4-.15z\"/>"},
  };

  function cardClean(c) {
    c = c && typeof c === 'object' ? c : {};
    return { name: String(c.name || '').slice(0, 60), sub: String(c.sub || '').slice(0, 60), cap: String(c.cap || '').slice(0, 180), bg: /^#[0-9a-f]{6}$/i.test(c.bg || '') ? c.bg : '', av: /^(auto|custom|none)$/.test(c.av) ? c.av : 'auto' };
  }
  function brandOf(text) {
    var u; try { u = new URL(String(text || '').trim()); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    var host = u.hostname.toLowerCase().replace(/^(www|m|mobile|web)\./, ''), key = null;
    Object.keys(QR_BRANDS).some(function (k) { return QR_BRANDS[k].hosts.some(function (h) { if (host === h || host.slice(-h.length - 1) === '.' + h) { key = k; return true; } return false; }); });
    if (!key) return null;
    var seg = u.pathname.split('/').filter(Boolean), first = seg[0] || '', handle = '', m;
    var RESERVED = /^(p|reel|reels|stories|explore|tv|share|intent|home|i|hashtag|watch|channel|c|user|playlist|results|search|login|signup|about|help|groups|pages|profile\.php|joinchat|addstickers|s|add|story|live|video|videos|discover|foryou|following|accounts|direct)$/i;
    if (key === 'instagram' || key === 'threads') { first = first.replace(/^@/, ''); if (/^[A-Za-z0-9._]{1,30}$/.test(first) && !RESERVED.test(first)) handle = first; }
    else if (key === 'tiktok') { if ((m = /^@([A-Za-z0-9._]{1,30})$/.exec(first))) handle = m[1]; }
    else if (key === 'twitter') { if (/^[A-Za-z0-9_]{1,15}$/.test(first) && !RESERVED.test(first)) handle = first; }
    else if (key === 'youtube') { if ((m = /^@([\w.-]{1,40})$/.exec(first))) handle = m[1]; }
    else if (key === 'telegram') { if (/^[A-Za-z0-9_]{4,32}$/.test(first) && !RESERVED.test(first)) handle = first; }
    else if (key === 'twitch') { if (/^[A-Za-z0-9_]{3,25}$/.test(first) && !RESERVED.test(first)) handle = first; }
    else if (key === 'reddit') { if (/^(u|user)$/i.test(first) && /^[\w-]{1,30}$/.test(seg[1] || '')) handle = seg[1]; }
    else if (key === 'soundcloud') { if (/^[\w-]{2,40}$/.test(first) && !RESERVED.test(first)) handle = first; }
    else if (key === 'snapchat') { if (/^add$/i.test(first) && /^[\w.-]{1,30}$/.test(seg[1] || '')) handle = seg[1]; }
    return { key: key, host: host, handle: handle, group: host === 'chat.whatsapp.com', url: u.href };
  }
  function brandInner(key) {
    var b = QR_BRANDS[key], s = 2.7, off = 50 - 12 * s, gc = b.gc || '#ffffff', fill = b.grad ? 'url(#cnig)' : b.c;
    var defs = b.grad ? '<defs><linearGradient id="cnig" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FEDA75"/><stop offset=".25" stop-color="#FA7E1E"/><stop offset=".5" stop-color="#D62976"/><stop offset=".75" stop-color="#962FBF"/><stop offset="1" stop-color="#4F5BD5"/></linearGradient></defs>' : '';
    var plate = b.round ? '<circle cx="50" cy="50" r="50" fill="#fff"/><circle cx="50" cy="50" r="43" fill="' + fill + '"/>'
      : '<rect width="100" height="100" rx="26" fill="#fff"/><rect x="7" y="7" width="86" height="86" rx="21" fill="' + fill + '"/>';
    return defs + plate + '<g transform="translate(' + off + ' ' + off + ') scale(' + s + ')" ' + (b.stroke ? 'fill="none" stroke="' + gc + '" stroke-width="1.8"' : 'fill="' + gc + '"') + '>' + b.g.split('#fff').join(gc) + '</g>';
  }
  var brandImgs = {};
  function brandImage(key, cb) {
    if (brandImgs[key]) return cb(brandImgs[key]);
    var img = new Image();
    img.onload = function () { brandImgs[key] = img; cb(img); };
    img.onerror = function () { cb(null); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="320" height="320">' + brandInner(key) + '</svg>');
  }
  function coverDraw(c, img, cx, cy, d) {
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.max(d / w, d / h);
    c.drawImage(img, cx - w * k / 2, cy - h * k / 2, w * k, h * k);
  }
  /* Dessine le logo au centre d'un QR déjà tracé par drawQr (n = nombre de modules). */
  function paintLogo(cv, n, src, done, ok) {
    var c = cv.getContext('2d'), px = cv.width, scale = px / (n + 8), size = Math.round(n * scale * 0.21), mid = px / 2;
    if (src.kind === 'custom') {
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(mid, mid, size / 2, 0, Math.PI * 2); c.fill();
      c.save(); c.beginPath(); c.arc(mid, mid, size / 2 - size * 0.06, 0, Math.PI * 2); c.clip(); coverDraw(c, src.img, mid, mid, size); c.restore();
      return done();
    }
    brandImage(src.key, function (img) { if (img && (!ok || ok())) c.drawImage(img, Math.round(mid - size / 2), Math.round(mid - size / 2), size, size); done(); });
  }
  function logoSvg(n, src) {
    var t = n + 8, size = n * 0.21, x = (t - size) / 2;
    if (src.kind === 'custom') return '<circle cx="' + t / 2 + '" cy="' + t / 2 + '" r="' + size / 2 + '" fill="#fff"/><clipPath id="cnlg"><circle cx="' + t / 2 + '" cy="' + t / 2 + '" r="' + (size / 2 - size * 0.06) + '"/></clipPath><image href="' + src.url + '" x="' + x + '" y="' + x + '" width="' + size + '" height="' + size + '" preserveAspectRatio="xMidYMid slice" clip-path="url(#cnlg)"/>';
    return '<g transform="translate(' + x + ' ' + x + ') scale(' + size / 100 + ')">' + brandInner(src.key) + '</g>';
  }
  function fileToImage(file, side, cb) {
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        var cv = document.createElement('canvas'), k = Math.min(1, side / Math.max(img.width, img.height));
        cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        var url = cv.toDataURL('image/png'), out = new Image(); out.onload = function () { cb(out, url); }; out.src = url;
      };
      img.onerror = function () { cb(null); }; img.src = String(rd.result);
    };
    rd.onerror = function () { cb(null); }; rd.readAsDataURL(file);
  }
  /* Photo de profil publique : essai au mieux via un service externe (pas de clé, pas de compte). Échec = on propose la galerie. */
  var avatarCache = {};
  function avatarLoad(provider, handle) {
    var k = provider + '/' + handle.toLowerCase();
    if (avatarCache[k]) return avatarCache[k];
    avatarCache[k] = new Promise(function (resolve) {
      var img = new Image(), done = false, to = setTimeout(function () { if (!done) { done = true; resolve(null); } }, 9000);
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        if (done) return; done = true; clearTimeout(to);
        try { var t = document.createElement('canvas'); t.width = t.height = 2; var c = t.getContext('2d'); c.drawImage(img, 0, 0, 2, 2); c.getImageData(0, 0, 1, 1); resolve(img); } catch (e) { resolve(null); }
      };
      img.onerror = function () { if (!done) { done = true; clearTimeout(to); resolve(null); } };
      img.src = 'https://unavatar.io/' + encodeURIComponent(provider) + '/' + encodeURIComponent(handle) + '?fallback=false';
    }).then(function (r) { if (!r) delete avatarCache[k]; return r; });
    return avatarCache[k];
  }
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
  function qrSvg(m, fg, bg, shape, logo) {
    var n = m.length, qt = 4, t = n + qt * 2, d = '', i = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      if (!m[y][x]) continue;
      var X = x + qt, Y = y + qt;
      if (shape === 'square' || isFinder(x, y, n)) d += 'M' + X + ' ' + Y + 'h1v1h-1z';
      else if (shape === 'dots') i += '<circle cx="' + (X + 0.5) + '" cy="' + (Y + 0.5) + '" r="0.47"/>';
      else i += '<rect x="' + X + '" y="' + Y + '" width="1" height="1" rx="0.32"/>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '" width="' + t * 8 + '" height="' + t * 8 + '" role="img" aria-label="QR code">' +
      '<rect width="' + t + '" height="' + t + '" fill="' + bg + '"/><g fill="' + fg + '"><path d="' + d + '"/>' + i + '</g>' + (logo ? logoSvg(n, logo) : '') + '</svg>';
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
    geo: [{ id: 'la', k: 'qr_lat', max: 12, inputmode: 'decimal' }, { id: 'ln', k: 'qr_lng', max: 12, inputmode: 'decimal' }, { geoBtn: 1 }],
    pay: [{ pay: 1 }]
  };
  /* ---- QR de paiement : carte (lien), Mobile Money, crypto, PayPal, virement bancaire (SEPA) ---- */
  var PAY_METHODS = ['momo', 'crypto', 'link', 'paypal', 'bank'];
  var PAY_OPS = ['M-Pesa', 'Orange Money', 'Airtel Money', 'Africell Money', 'MTN MoMo', 'Wave', 'Moov Money', 'Mobile Money'];
  var PAY_CUR = ['USD', 'CDF', 'XAF', 'XOF', 'EUR', 'GBP', 'KES', 'UGX', 'TZS', 'RWF', 'ZMW', 'NGN', 'GHS', 'ZAR'];
  var COINS = { USDT: ['TRC20', 'ERC20', 'BEP20', 'Polygon', 'Solana'], USDC: ['ERC20', 'BEP20', 'Polygon', 'Solana'], BTC: null, ETH: null, BNB: null, TRX: null, SOL: null, XRP: null, LTC: null, BCH: null, DOGE: null };
  var ADDR_RE = {
    btc: /^(bc1[a-z0-9]{25,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/, ltc: /^(ltc1[a-z0-9]{25,87}|[LM3][a-km-zA-HJ-NP-Z1-9]{26,33})$/,
    bch: /^((bitcoincash:)?[qp][a-z0-9]{41}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/i, doge: /^[DA9][a-km-zA-HJ-NP-Z1-9]{25,34}$/,
    evm: /^0x[a-fA-F0-9]{40}$/, tron: /^T[a-km-zA-HJ-NP-Z1-9]{33}$/, sol: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/, xrp: /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/
  };
  function coinFamily(coin, net) {
    if (coin === 'USDT' || coin === 'USDC') return net === 'TRC20' ? 'tron' : net === 'Solana' ? 'sol' : 'evm';
    return { BTC: 'btc', LTC: 'ltc', BCH: 'bch', DOGE: 'doge', ETH: 'evm', BNB: 'evm', SOL: 'sol', TRX: 'tron', XRP: 'xrp' }[coin] || 'evm';
  }
  function trimNum(x) { return String(x).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''); }
  /* Montant décimal (texte) -> entier en plus petite unité, sans passer par les nombres à virgule. */
  function toUnits(str, dec) {
    var p = String(str).split('.'), f = (p[1] || '').slice(0, dec); while (f.length < dec) f += '0';
    return ((p[0] || '0') + f).replace(/^0+(?=\d)/, '');
  }
  function ibanOk(s) {
    s = String(s || '').replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return '';
    var r = s.slice(4) + s.slice(0, 4), rem = 0;
    for (var i = 0; i < r.length; i++) { var c = r.charCodeAt(i), v = c >= 65 ? String(c - 55) : r.charAt(i); for (var j = 0; j < v.length; j++) rem = (rem * 10 + (v.charCodeAt(j) - 48)) % 97; }
    return rem === 1 ? s : '';
  }
  function cryptoUri(coin, addr, amt, label) {
    var qs = [];
    if (coin === 'BTC' || coin === 'LTC' || coin === 'BCH' || coin === 'DOGE') {
      var scheme = { BTC: 'bitcoin', LTC: 'litecoin', BCH: 'bitcoincash', DOGE: 'dogecoin' }[coin];
      if (amt) qs.push('amount=' + trimNum(amt)); if (label) qs.push('label=' + encodeURIComponent(label));
      return scheme + ':' + addr.replace(/^bitcoincash:/i, '') + (qs.length ? '?' + qs.join('&') : '');
    }
    if (coin === 'ETH') return 'ethereum:' + addr + (amt ? '?value=' + toUnits(amt, 18) : '');
    if (coin === 'SOL') { if (amt) qs.push('amount=' + trimNum(amt)); if (label) qs.push('label=' + encodeURIComponent(label)); return 'solana:' + addr + (qs.length ? '?' + qs.join('&') : ''); }
    return addr;
  }
  var QR_TYPES = ['text', 'wa', 'pay', 'wifi', 'card', 'mail', 'sms', 'tel', 'geo'];
  var QR_TYPE_KEY = { text: 'qr_t_text', wa: 'qr_t_wa', pay: 'qr_t_pay', wifi: 'qr_t_wifi', card: 'qr_t_card', mail: 'qr_t_mail', sms: 'qr_t_sms', tel: 'qr_t_tel', geo: 'qr_t_geo' };

  builders.qr = function (body) {
    var user = ctx.getUser();
    var st = store.get('cn_tb_qr', null) || {};
    st = { type: QR_TYPES.indexOf(st.type) >= 0 ? st.type : 'text', shape: /^(square|rounded|dots)$/.test(st.shape) ? st.shape : 'square', size: [512, 1024, 2048].indexOf(st.size) >= 0 ? st.size : 1024, fg: /^#[0-9a-f]{6}$/i.test(st.fg || '') ? st.fg : '#000000', bg: /^#[0-9a-f]{6}$/i.test(st.bg || '') ? st.bg : '#ffffff', pay: PAY_METHODS.indexOf(st.pay) >= 0 ? st.pay : 'momo', p: (st.p && typeof st.p === 'object') ? st.p : {}, logo: /^(auto|none|custom)$/.test(st.logo) ? st.logo : 'auto', card: cardClean(st.card) };
    var saveSt = function () { store.set('cn_tb_qr', st); };
    var pend = root.CNToolbox.pendingQr; root.CNToolbox.pendingQr = null;
    if (pend && pend.text) st.type = 'text';
    var current = { text: '', matrix: null };
    var custom = { logo: null, logoUrl: '', av: null }, rid = 0, brandSig = '', brandTimer = null, avKey = '';

    function segHtml(list, active, attr, labelFn) {
      return '<div class="tb-seg sm" role="group">' + list.map(function (v) {
        return '<button type="button" ' + attr + '="' + esc(v) + '" class="' + (String(v) === String(active) ? 'on' : '') + '" aria-pressed="' + (String(v) === String(active)) + '">' + esc(labelFn(v)) + '</button>';
      }).join('') + '</div>';
    }
    function payFieldList(m) {
      if (m === 'link') return [{ id: 'u', k: 'pay_url', max: 300, ph: 'https://…' }];
      if (m === 'paypal') return [{ id: 'u', k: 'pay_paypal_user', max: 120, ph: 'paypal.me/…' }, { id: 'am', k: 'pay_amount', max: 14, inputmode: 'decimal' }, { id: 'cur', k: 'pay_cur', sel: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF'] }];
      if (m === 'momo') return [{ id: 'op', k: 'pay_op', sel: PAY_OPS }, { phone: 1 }, { id: 'nm', k: 'pay_name', max: 60 }, { id: 'am', k: 'pay_amount', max: 14, inputmode: 'decimal' }, { id: 'cur', k: 'pay_cur', sel: PAY_CUR }, { id: 'm', k: 'pay_note', max: 80 }];
      if (m === 'crypto') {
        var coin = COINS[st.p.coin] !== undefined ? st.p.coin : 'USDT', nets = COINS[coin];
        return [{ id: 'coin', k: 'pay_coin', sel: Object.keys(COINS) }].concat(nets ? [{ id: 'net', k: 'pay_net', sel: nets }] : [])
          .concat([{ id: 'a', k: 'pay_addr', max: 120 }, { id: 'am', k: 'pay_amount', max: 14, inputmode: 'decimal' }, { id: 'nm', k: 'pay_name', max: 40 }]);
      }
      return [{ id: 'nm', k: 'pay_benef', max: 70 }, { id: 'ib', k: 'pay_iban', max: 42 }, { id: 'bic', k: 'pay_bic', max: 11 }, { id: 'am', k: 'pay_amount', max: 14, inputmode: 'decimal' }, { id: 'm', k: 'pay_ref', max: 120 }];
    }
    function payHtml() {
      var h = segHtml(PAY_METHODS, st.pay, 'data-pay', function (v) { return tr('pay_m_' + v); }) + '<p class="mp-hint">' + esc(tr('pay_h_' + st.pay)) + '</p>';
      return h + payFieldList(st.pay).map(function (f) {
        if (f.phone) return phoneHtml('tbq-p', 'wa_number');
        var label = '<label for="tbq-' + f.id + '">' + esc(tr(f.k)) + '</label>', inner;
        if (f.sel) {
          var cur = f.sel.indexOf(st.p[f.id]) >= 0 ? st.p[f.id] : f.sel[0];
          inner = '<select id="tbq-' + f.id + '" data-f="' + f.id + '" class="text-input">' + f.sel.map(function (o) { return '<option value="' + esc(o) + '"' + (o === cur ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
        } else inner = '<input id="tbq-' + f.id + '" data-f="' + f.id + '" class="text-input" type="text" maxlength="' + f.max + '" ' + (f.inputmode ? 'inputmode="' + f.inputmode + '" ' : '') + 'autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + esc(f.ph || '') + '">';
        return '<div class="mp-field">' + label + inner + '</div>';
      }).join('');
    }
    function fieldsHtml() {
      return QR_FIELDS[st.type].map(function (f) {
        if (f.pay) return payHtml();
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
        '<div id="tbq-types"></div><div id="tbq-form"></div><div id="tbq-prof"></div>' +
        '<div class="tb-card"><h4>' + esc(tr('qr_shape')) + '</h4><div id="tbq-shape"></div>' +
        '<h4>' + esc(tr('qr_colors')) + '</h4><div class="tb-sw" id="tbq-sw"></div>' +
        '<div class="mp-two"><label class="mp-color"><input type="color" id="tbq-fg" value="' + st.fg + '"><span>' + esc(ctx.t('qr_fg')) + '</span></label>' +
        '<label class="mp-color"><input type="color" id="tbq-bg" value="' + st.bg + '"><span>' + esc(ctx.t('qr_bg')) + '</span></label></div>' +
        '<h4 style="margin-top:12px">' + esc(tr('qr_size')) + '</h4><div id="tbq-size"></div></div>' +
        '<div class="tb-card" id="tbq-style"></div>' +
        '<div class="tb-stage"><canvas id="tbq-canvas" width="330" height="330" role="img" aria-label="QR code"></canvas></div>' +
        '<p class="mp-hint" id="tbq-msg" aria-live="polite"></p>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" id="tbq-png">' + ctx.svg('download', 16) + ' ' + esc(tr('c_save_png')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbq-svg">' + ctx.svg('download', 16) + ' ' + esc(tr('qr_svg')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-outline" id="tbq-share">' + ctx.svg('share', 16) + ' ' + esc(ctx.t('share')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbq-copy">' + esc(ctx.t('copy')) + '</button></div>' +
        '<div id="tbq-cardbox"></div>' +
        '<p class="mp-hint">' + esc(tr('qr_test')) + '</p>';
      paintTypes(); paintForm(); paintOptions(); paintStyle(); paintCardBox();
    }
    /* ---- logo au centre ---- */
    function curBrand() { return (st.type === 'wa' || st.type === 'text') && current.text ? brandOf(current.text) : null; }
    function logoSrc() {
      if (st.logo === 'none') return null;
      if (st.logo === 'custom') return custom.logo ? { kind: 'custom', img: custom.logo, url: custom.logoUrl } : null;
      var b = curBrand(); return b ? { kind: 'brand', key: b.key } : null;
    }
    function paintLogoMsg() {
      var e = q(body, '#tbq-lgmsg'); if (!e) return; var b = curBrand(), linkType = st.type === 'wa' || st.type === 'text';
      e.textContent = st.logo === 'auto' ? (b ? tr('qr_lg_found', QR_BRANDS[b.key].n) : (current.matrix && linkType ? tr('qr_lg_nofound') : tr('qr_lg_hint'))) : (st.logo === 'custom' && !custom.logo ? tr('qr_lg_pick') : tr('qr_lg_hint'));
    }
    function paintStyle() {
      var box = q(body, '#tbq-style'); if (!box) return;
      box.innerHTML = '<h4>' + esc(tr('qr_logo')) + '</h4>' + segHtml(['auto', 'none', 'custom'], st.logo, 'data-logo', function (v) { return tr(v === 'auto' ? 'qr_lg_auto' : v === 'none' ? 'qr_lg_none' : 'qr_lg_mine'); }) +
        (st.logo === 'custom' ? '<label class="tb-file" style="margin-top:10px"><input type="file" id="tbq-logo-file" accept="image/*">' + esc(tr('qr_lg_pick')) + '</label>' : '') +
        '<p class="mp-hint" id="tbq-lgmsg" aria-live="polite"></p>';
      paintLogoMsg();
    }
    /* ---- carte à partager ---- */
    function cardDefaults() {
      var b = curBrand(), n = b ? QR_BRANDS[b.key].n : '', dom = '';
      if (!b && current.text) { try { dom = new URL(current.text).hostname.replace(/^www\./, ''); } catch (e) { dom = ''; } }
      return { b: b, name: b ? (b.handle ? '@' + b.handle : n) : dom, sub: b ? (b.group ? tr('qc_group', n) : (b.handle ? n : '')) : '', cap: b ? (b.group ? tr('qc_cap_grp', n) : tr('qc_cap_def', n)) : tr('qc_cap_def', dom || '…'), bg: b ? QR_BRANDS[b.key].c : '#14263f' };
    }
    function paintCardBox() {
      var box = q(body, '#tbq-cardbox'); if (!box) return;
      if (st.type !== 'text' && st.type !== 'wa') { box.innerHTML = ''; brandSig = ''; return; }
      var d = cardDefaults(), c = st.card;
      brandSig = (d.b ? d.b.key + '|' + d.b.handle + '|' + d.b.group : '') + '|' + st.type;
      function fld(id, k, val, ph, ta) {
        return '<div class="mp-field"><label for="tbq-' + id + '">' + esc(tr(k)) + '</label>' + (ta ? '<textarea id="tbq-' + id + '" data-cf="' + id + '" class="text-input" rows="2" maxlength="180" placeholder="' + esc(ph) + '">' + esc(val) + '</textarea>'
          : '<input id="tbq-' + id + '" data-cf="' + id + '" class="text-input" maxlength="60" autocomplete="off" placeholder="' + esc(ph) + '" value="' + esc(val) + '">') + '</div>';
      }
      box.innerHTML = '<div class="tb-card"><h4>' + esc(tr('qc_title')) + '</h4><p class="mp-hint" style="margin:0 0 8px">' + esc(tr('qc_hint')) + '</p>' +
        fld('name', 'qc_name', c.name, d.name) + fld('sub', 'qc_sub', c.sub, d.sub) + fld('cap', 'qc_cap', c.cap, d.cap, 1) +
        '<h4 style="margin-top:12px">' + esc(tr('qc_photo')) + '</h4>' + segHtml(['auto', 'custom', 'none'], c.av, 'data-av', function (v) { return tr(v === 'auto' ? 'qc_ph_auto' : v === 'custom' ? 'qc_ph_mine' : 'qc_ph_none'); }) +
        (c.av === 'custom' ? '<label class="tb-file" style="margin-top:10px"><input type="file" id="tbq-av-file" accept="image/*">' + esc(tr('qr_lg_pick')) + '</label>' : '') +
        '<p class="mp-hint" id="tbq-avs" aria-live="polite"></p>' +
        '<div class="mp-two" style="align-items:center;margin-top:8px"><label class="mp-color"><input type="color" id="tbq-cbg" value="' + (c.bg || d.bg) + '"><span>' + esc(tr('qc_color')) + '</span></label><button type="button" class="tb-mini alt" id="tbq-cbg-auto">' + esc(tr('qc_ph_auto')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" id="tbq-cdl">' + ctx.svg('download', 16) + ' ' + esc(tr('qc_dl')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbq-csh">' + ctx.svg('share', 16) + ' ' + esc(tr('qc_share')) + '</button></div></div>';
      avatarStatus();
    }
    function avatarTarget() {
      var d = cardDefaults(), b = d.b;
      return b && QR_BRANDS[b.key].av && b.handle ? { provider: QR_BRANDS[b.key].av, handle: b.handle } : null;
    }
    function avatarStatus() {
      var e = q(body, '#tbq-avs'); if (!e) return; var c = st.card;
      if (c.av === 'none') { e.textContent = ''; return; }
      if (c.av === 'custom') { e.textContent = custom.av ? '' : tr('qr_lg_pick'); return; }
      var t = avatarTarget();
      if (!t) { e.textContent = curBrand() || current.matrix ? tr('qc_av_nohandle') : ''; return; }
      var key = t.provider + '/' + t.handle.toLowerCase();
      e.textContent = tr('qc_av_search', '@' + t.handle) + ' ' + tr('qc_av_ext'); avKey = key;
      avatarLoad(t.provider, t.handle).then(function (img) {
        if (avKey !== key || !live(body)) return; var e2 = q(body, '#tbq-avs'); if (e2 && st.card.av === 'auto') e2.textContent = img ? tr('qc_av_ok') : tr('qc_av_fail');
      });
    }
    function resolveAvatar(cb) {
      var c = st.card; if (c.av === 'none') return cb(null);
      if (c.av === 'custom') return cb(custom.av);
      var t = avatarTarget(); if (!t) return cb(null);
      avatarLoad(t.provider, t.handle).then(cb);
    }
    function afterRender() {
      paintLogoMsg();
      var d = cardDefaults(), sig = (st.type === 'text' || st.type === 'wa') ? ((d.b ? d.b.key + '|' + d.b.handle + '|' + d.b.group : '') + '|' + st.type) : '';
      if (sig !== brandSig && !(q(body, '#tbq-cardbox') && q(body, '#tbq-cardbox').contains(document.activeElement))) {
        clearTimeout(brandTimer); brandTimer = setTimeout(function () { if (live(body)) paintCardBox(); }, 450);
      }
    }
    function roundRect(c2, x, y, w, h, r) { c2.beginPath(); c2.moveTo(x + r, y); c2.arcTo(x + w, y, x + w, y + h, r); c2.arcTo(x + w, y + h, x, y + h, r); c2.arcTo(x, y + h, x, y, r); c2.arcTo(x, y, x + w, y, r); c2.closePath(); }
    function cardFonts() {
      if (!(root.FontFace && root.document && document.fonts)) return Promise.resolve();
      var jobs = [['cn-f-mont-800.woff', '800'], ['cn-f-mont-500.woff', '500']].map(function (f) {
        return new FontFace('Montserrat', 'url(/' + f[0] + ') format("woff")', { weight: f[1] }).load().then(function (ff) { document.fonts.add(ff); });
      });
      return Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 2500); })]).catch(function () { /* police système */ });
    }
    function cardBlob(cb) {
      if (!current.matrix || (st.type !== 'text' && st.type !== 'wa')) { ctx.toast(tr('qr_need')); return; }
      var d = cardDefaults(), c0 = st.card, b = d.b, W = 1080, H = 1920, SANS = '"Montserrat","Helvetica Neue",Arial,sans-serif';
      var name = (c0.name || d.name || 'QR').trim(), sub = c0.sub || d.sub, cap = c0.cap || d.cap, bg = c0.bg || d.bg, src = logoSrc();
      cardFonts().then(function () { resolveAvatar(function (avImg) { (b ? function (f) { brandImage(b.key, f); } : function (f) { f(null); })(function (bImg) {
        var qrCv = document.createElement('canvas'); drawQr(qrCv, current.matrix, 640, st.fg, st.bg, st.shape);
        function draw() {
          var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
          if (b && QR_BRANDS[b.key].grad && !c0.bg) { var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#515BD4'); g.addColorStop(0.38, '#9B3DB5'); g.addColorStop(0.72, '#DD2A7B'); g.addColorStop(1, '#F58529'); c.fillStyle = g; } else c.fillStyle = bg;
          c.fillRect(0, 0, W, H);
          var light = lum(bg) > 0.55 && !(b && QR_BRANDS[b.key].grad && !c0.bg), ink = light ? '#14263f' : '#ffffff';
          var cx = 90, cy = 470, cw = 900, ch = 1030, ax = W / 2, ar = 150;
          c.save(); c.shadowColor = 'rgba(0,0,0,0.28)'; c.shadowBlur = 70; c.shadowOffsetY = 26; c.fillStyle = '#ffffff'; roundRect(c, cx, cy, cw, ch, 64); c.fill(); c.restore();
          c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ax, cy, ar + 14, 0, Math.PI * 2); c.fill();
          c.save(); c.beginPath(); c.arc(ax, cy, ar, 0, Math.PI * 2); c.clip();
          if (avImg) coverDraw(c, avImg, ax, cy, ar * 2);
          else if (bImg) c.drawImage(bImg, ax - ar, cy - ar, ar * 2, ar * 2);
          else { c.fillStyle = '#14263f'; c.fillRect(ax - ar, cy - ar, ar * 2, ar * 2); c.fillStyle = '#ffffff'; c.font = '800 150px ' + SANS; c.fillText((name.replace(/^@/, '').charAt(0) || 'Q').toUpperCase(), ax, cy + 52); }
          c.restore();
          var y = cy + ar + 96; c.fillStyle = '#14263f'; c.font = '800 66px ' + SANS;
          wrapLines(c, name, cw - 110).slice(0, 2).forEach(function (t) { c.fillText(t, W / 2, y); y += 78; });
          y -= 78;
          if (sub) { y += 62; c.fillStyle = '#5b6778'; c.font = '500 42px ' + SANS; c.fillText(wrapLines(c, sub, cw - 110)[0], W / 2, y); }
          var qTop = y + 50, qSize = Math.min(600, cy + ch - 56 - qTop);
          c.drawImage(qrCv, (W - qSize) / 2, qTop, qSize, qSize);
          c.fillStyle = ink; c.font = '500 46px ' + SANS; var cy2 = cy + ch + 120;
          wrapLines(c, cap, 860).slice(0, 4).forEach(function (t) { c.fillText(t, W / 2, cy2); cy2 += 64; });
          c.globalAlpha = 0.7; c.font = '500 28px ' + SANS; c.fillText(tr('pc_foot'), W / 2, H - 60); c.globalAlpha = 1;
          cv.toBlob(function (bl) { if (bl) cb(bl, 'coeurnoh-carte-qr.png'); }, 'image/png');
        }
        if (src) paintLogo(qrCv, current.matrix.length, src, draw); else draw();
      }); }); });
    }
    function paintTypes() { q(body, '#tbq-types').innerHTML = segHtml(QR_TYPES, st.type, 'data-type', function (v) { return tr(QR_TYPE_KEY[v]); }); }
    function paintForm() {
      q(body, '#tbq-form').innerHTML = fieldsHtml(); phoneInit(body);
      if (st.type === 'pay') { var last = (store.get('cn_tb_qr_last', {}) || {})[st.pay]; if (last) putPayForm(last); }
      paintProf();
    }
    /* ---- mémoire des dernières valeurs, profils de paiement, carte à imprimer ---- */
    function readPayForm() {
      var o = { pay: st.pay, f: {}, iso: '', num: '', u: 0 };
      [].forEach.call(body.querySelectorAll('#tbq-form [data-f]'), function (e) { if (e.type !== 'checkbox') o.f[e.getAttribute('data-f')] = e.value; });
      var c = q(body, '#tbq-p-c'), n = q(body, '#tbq-p-n');
      if (c) { o.iso = c.getAttribute('data-v') || ''; o.u = c.hasAttribute('data-user') ? 1 : 0; } if (n) o.num = n.value;
      return o;
    }
    function putPayForm(o) {
      [].forEach.call(body.querySelectorAll('#tbq-form [data-f]'), function (e) {
        var v = o.f ? o.f[e.getAttribute('data-f')] : null;
        if (v == null || e.type === 'checkbox') return;
        if (e.tagName === 'SELECT' && ![].some.call(e.options, function (op) { return op.value === v; })) return;
        e.value = v;
      });
      var c = q(body, '#tbq-p-c'), n = q(body, '#tbq-p-n');
      if (c && o.iso) { cbSet(c, o.iso); if (o.u) c.setAttribute('data-user', '1'); }
      if (n && o.num != null) n.value = o.num;
    }
    function rememberPay() {
      if (st.type !== 'pay') return;
      var all = store.get('cn_tb_qr_last', {}) || {}; all[st.pay] = readPayForm(); store.set('cn_tb_qr_last', all);
    }
    function profList() { var l = store.get('cn_tb_qr_prof', []); return Array.isArray(l) ? l : []; }
    function profLabel(d) {
      var f = d.f || {}, main = f.nm || f.u || (f.a ? String(f.a).slice(0, 14) + '…' : '') || (d.num ? prettyNumber(String(fullNumber(dialOf(d.iso || 'CD'), d.num) || '')) : '') || '';
      return String(main).slice(0, 30) + (main ? ' · ' : '') + tr('pay_m_' + d.pay);
    }
    function paintProf() {
      var box = q(body, '#tbq-prof'); if (!box) return;
      if (st.type !== 'pay') { box.innerHTML = ''; return; }
      var list = profList();
      box.innerHTML = '<div class="tb-card"><h4>' + esc(tr('pf_title')) + '</h4><p class="mp-hint" style="margin:0 0 8px">' + esc(tr('pf_hint')) + '</p>' +
        '<div class="mp-actions"><button type="button" class="btn btn-outline" id="tbq-psave">' + esc(tr('pf_save')) + '</button></div>' +
        list.map(function (d, i) {
          return '<div class="tb-saved"><span>' + esc(profLabel(d)) + '</span><button type="button" class="tb-mini" data-puse="' + i + '">' + esc(tr('hs_use')) + '</button><button type="button" class="tb-mini alt" data-pdel="' + i + '">' + esc(tr('hs_del')) + '</button></div>';
        }).join('') +
        '<div class="mp-actions" style="margin-top:10px"><button type="button" class="btn btn-primary" id="tbq-card">' + ctx.svg('download', 16) + ' ' + esc(tr('pc_btn')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbq-cardshare">' + ctx.svg('share', 16) + ' ' + esc(tr('pc_share')) + '</button></div></div>';
    }
    function cardInfo() {
      var m = st.pay, am = get('am'), amN = am ? trimNum(am.replace(',', '.')) : '', L = [], unit = get('cur') || 'USD';
      if (m === 'momo') {
        L.push({ t: get('op') || PAY_OPS[0], b: 1 }); if (get('nm')) L.push({ t: get('nm') });
        L.push({ t: prettyNumber(readPhone(body, 'tbq-p') || ''), b: 1, big: 1 });
      } else if (m === 'crypto') {
        var coin = get('coin') || 'USDT', nets = COINS[coin], net = nets ? (get('net') || nets[0]) : '';
        L.push({ t: coin + (net ? ' · ' + tr('pc_net') + ' ' + net : ''), b: 1 }); if (get('nm')) L.push({ t: get('nm') });
        L.push({ t: get('a'), mono: 1 }); unit = coin;
      } else if (m === 'link') {
        L.push({ t: (get('u') || '').replace(/^https?:\/\//i, '').split('/')[0], b: 1, big: 1 });
      } else if (m === 'paypal') {
        L.push({ t: 'paypal.me/' + get('u').replace(/^https?:\/\/(www\.)?paypal\.(me|com\/paypalme)\//i, '').replace(/^(www\.)?paypal\.me\//i, '').replace(/^@/, '').split(/[/?#]/)[0], b: 1, big: 1 });
      } else {
        L.push({ t: get('nm'), b: 1 }); L.push({ t: (get('ib') || '').replace(/\s+/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim(), mono: 1 }); unit = 'EUR';
      }
      if (amN && m !== 'link') L.push({ t: tr('pay_t_amount') + ' : ' + amN + ' ' + unit, b: 1 });
      if (get('m') && (m === 'momo' || m === 'bank')) L.push({ t: get('m') });
      return { head: tr('pay_m_' + m), lines: L, step: tr('pc_s_' + m) };
    }
    function wrapLines(c2, text, maxW) {
      var out = [], words = String(text).split(/\s+/), line = '';
      words.forEach(function (w) {
        while (c2.measureText(w).width > maxW && w.length > 1) { var k = w.length; while (k > 1 && c2.measureText(w.slice(0, k)).width > maxW) k--; if (line) { out.push(line); line = ''; } out.push(w.slice(0, k)); w = w.slice(k); }
        var t = line ? line + ' ' + w : w;
        if (c2.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
      });
      if (line) out.push(line);
      return out;
    }
    function payCardBlob(cb) {
      if (st.type !== 'pay' || !current.matrix) { ctx.toast(tr('qr_need')); return; }
      var info = cardInfo(), W = 1080, M = 70, SANS = '"Montserrat","Helvetica Neue",Arial,sans-serif', MONO = 'ui-monospace,Menlo,Consolas,monospace';
      function fonts() {
        if (!(root.FontFace && root.document && document.fonts)) return Promise.resolve();
        var jobs = [['cn-f-mont-800.woff', '800'], ['cn-f-mont-500.woff', '500']].map(function (f) {
          return new FontFace('Montserrat', 'url(/' + f[0] + ') format("woff")', { weight: f[1] }).load().then(function (ff) { document.fonts.add(ff); });
        });
        return Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 2500); })]).catch(function () { /* police système */ });
      }
      fonts().then(function () {
        var cv = document.createElement('canvas'), c2 = cv.getContext('2d'), rows = [], y;
        cv.width = W; cv.height = 2400; c2.textBaseline = 'alphabetic';
        info.lines.forEach(function (l) {
          var size = l.big ? 64 : l.mono ? 34 : l.b ? 46 : 40;
          c2.font = (l.b ? '800 ' : '500 ') + size + 'px ' + (l.mono ? MONO : SANS);
          wrapLines(c2, l.t, W - 2 * M).forEach(function (t) { rows.push({ t: t, f: c2.font, size: size, b: l.b }); });
        });
        c2.font = '500 36px ' + SANS; var stepRows = wrapLines(c2, info.step, W - 2 * M);
        var textH = rows.reduce(function (a, r) { return a + r.size * 1.45; }, 0), H = 250 + 90 + 760 + 60 + textH + 40 + stepRows.length * 52 + 150;
        cv.height = Math.round(H); c2 = cv.getContext('2d'); c2.textBaseline = 'alphabetic';
        c2.fillStyle = '#ffffff'; c2.fillRect(0, 0, W, cv.height);
        c2.fillStyle = '#14263f'; c2.fillRect(0, 0, W, 250);
        c2.fillStyle = '#ffffff'; c2.textAlign = 'center'; c2.font = '800 92px ' + SANS; c2.fillText(tr('pc_title'), W / 2, 130);
        c2.font = '500 40px ' + SANS; c2.fillStyle = '#c9d6e8'; c2.fillText(info.head, W / 2, 200);
        var tmp = document.createElement('canvas'); drawQr(tmp, current.matrix, 720, st.fg, st.bg, st.shape);
        c2.fillStyle = '#ffffff'; c2.strokeStyle = '#dde4ee'; c2.lineWidth = 4; var qx = (W - 760) / 2, qy = 250 + 70;
        c2.fillRect(qx, qy, 760, 760); c2.strokeRect(qx + 2, qy + 2, 756, 756); c2.drawImage(tmp, qx + 20, qy + 20, 720, 720);
        y = qy + 760 + 80; c2.fillStyle = '#14263f';
        rows.forEach(function (r) { y += r.size * 1.1; c2.font = r.f; c2.fillText(r.t, W / 2, y); y += r.size * 0.35; });
        y += 30; c2.fillStyle = '#1d4f91'; c2.fillRect(W / 2 - 60, y, 120, 6); y += 50;
        c2.fillStyle = '#5b6778'; c2.font = '500 36px ' + SANS; stepRows.forEach(function (t) { y += 52; c2.fillText(t, W / 2, y - 8); });
        c2.fillStyle = '#8a95a6'; c2.font = '500 28px ' + SANS; c2.fillText(tr('pc_foot'), W / 2, cv.height - 50);
        cv.toBlob(function (b) { if (b) cb(b, 'coeurnoh-carte-paiement.png'); }, 'image/png');
      });
    }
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
      if (t === 'pay') return payPayload();
      if (t === 'geo') {
        var la = parseFloat(String(get('la')).replace(',', '.')), lo = parseFloat(String(get('ln')).replace(',', '.'));
        if (!get('la') && !get('ln')) return { need: 1 };
        if (!(la >= -90 && la <= 90 && lo >= -180 && lo <= 180)) return { err: 'qr_need' };
        return { text: 'https://www.google.com/maps?q=' + la.toFixed(6) + ',' + lo.toFixed(6) };
      }
      return { need: 1 };
    }
    function payPayload() {
      var m = st.pay, am = get('am'), amN = am ? am.replace(',', '.') : '';
      if (am && !/^\d{1,12}(\.\d{1,8})?$/.test(amN)) return { err: 'pay_bad_amt' };
      if (m === 'link') {
        var u = get('u'); if (!u) return { need: 1 };
        if (!/^(https?:\/\/)?[^\s/]+\.[^\s/]{2,}(\/\S*)?$/i.test(u)) return { err: 'pay_bad_url' };
        return { text: /^https?:\/\//i.test(u) ? u : 'https://' + u, auto: !/^https?:\/\//i.test(u) };
      }
      if (m === 'paypal') {
        var pu = get('u').replace(/^https?:\/\/(www\.)?paypal\.(me|com\/paypalme)\//i, '').replace(/^(www\.)?paypal\.me\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
        if (!pu) return { need: 1 };
        if (!/^[A-Za-z0-9._-]{1,40}$/.test(pu)) return { err: 'pay_bad_user' };
        return { text: 'https://www.paypal.me/' + pu + (amN ? '/' + trimNum(amN) + (get('cur') || 'USD') : '') };
      }
      if (m === 'momo') {
        var ph = readPhone(body, 'tbq-p'); if (ph === '') return { need: 1 }; if (ph === null) return { err: 'wa_invalid' };
        var lines = [tr('pay_t_momo') + ' — ' + (get('op') || PAY_OPS[0]), prettyNumber(ph)];
        if (get('nm')) lines.push(tr('pay_t_name') + ' : ' + get('nm'));
        if (amN) lines.push(tr('pay_t_amount') + ' : ' + trimNum(amN) + ' ' + (get('cur') || 'USD'));
        if (get('m')) lines.push(tr('pay_t_note') + ' : ' + get('m'));
        return { text: lines.join('\n') };
      }
      if (m === 'crypto') {
        var coin = get('coin') || 'USDT', nets = COINS[coin], net = nets ? (get('net') || nets[0]) : '', addr = get('a');
        if (!addr) return { need: 1 };
        if (!ADDR_RE[coinFamily(coin, net)].test(addr)) return { err: 'pay_bad_addr' };
        return { text: cryptoUri(coin, addr, amN, get('nm')), net: net, crypto: 1 };
      }
      var nm = get('nm'), ib = get('ib'); if (!nm && !ib) return { need: 1 };
      if (!nm) return { need: 1 };
      var iban = ibanOk(ib); if (!iban) return { err: 'pay_bad_iban' };
      var eur = amN ? parseFloat(amN) : 0; if (eur && (eur < 0.01 || eur > 999999999.99)) return { err: 'pay_bad_amt' };
      return { text: ['BCD', '002', '1', 'SCT', get('bic').replace(/\s+/g, '').toUpperCase(), nm.slice(0, 70), iban, eur ? 'EUR' + eur.toFixed(2) : '', '', '', get('m').slice(0, 140), ''].join('\n') };
    }
    function render() {
      var canvas = q(body, '#tbq-canvas'), msg = q(body, '#tbq-msg'), c = canvas.getContext('2d');
      msg.className = 'mp-hint'; current = { text: '', matrix: null };
      var p = payload();
      if (p.need || p.err) {
        c.clearRect(0, 0, canvas.width, canvas.height);
        msg.textContent = p.err ? (p.err === 'wa_invalid' ? ctx.t('wa_invalid') : tr(p.err)) : tr('qr_need');
        if (p.err) msg.classList.add('err');
        rid++; afterRender();
        return;
      }
      var m = root.CNQR ? root.CNQR.encode(p.text) : null;
      if (!m) { c.clearRect(0, 0, canvas.width, canvas.height); msg.classList.add('err'); msg.textContent = ctx.t('qr_too_long'); return; }
      drawQr(canvas, m, 660, st.fg, st.bg, st.shape);
      current = { text: p.text, matrix: m };
      var myId = ++rid, lgSrc = logoSrc();
      if (lgSrc) paintLogo(canvas, m.length, lgSrc, function () { }, function () { return myId === rid; });
      afterRender();
      var bytes = (typeof TextEncoder !== 'undefined') ? new TextEncoder().encode(p.text).length : p.text.length;
      var warn = (lum(st.fg) >= lum(st.bg) || contrast(st.fg, st.bg) < 3) ? ctx.t('qr_contrast') + ' ' : '';
      msg.textContent = warn + (p.auto ? tr('qr_https') + ' ' : '') + tr('qr_info', (m.length - 17) / 4, bytes) + (p.crypto ? ' ' + tr('pay_crypto_warn') + (p.net ? ' ' + tr('pay_net_note', p.net) : '') : '');
      if (warn) msg.classList.add('err');
    }
    function exportBlob(kind, cb) {
      if (!current.matrix) return;
      var src = logoSrc();
      if (kind === 'svg') { cb(new Blob([qrSvg(current.matrix, st.fg, st.bg, st.shape, src)], { type: 'image/svg+xml' }), 'coeurnoh-qr.svg'); return; }
      var big = document.createElement('canvas'); drawQr(big, current.matrix, st.size, st.fg, st.bg, st.shape);
      var fin = function () { big.toBlob(function (b) { if (b) cb(b, 'coeurnoh-qr.png'); }, 'image/png'); };
      if (src) paintLogo(big, current.matrix.length, src, fin); else fin();
    }

    layout();
    if (pend && pend.text) { var tv = q(body, '[data-f="v"]'); if (tv) tv.value = pend.text; }
    qrEnsure().then(render).catch(function () { var m = q(body, '#tbq-msg'); if (m) { m.className = 'mp-hint err'; m.textContent = ctx.t('unavailable'); } });

    on(body, 'click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button') : null; if (!b || !body.contains(b)) return;
      var type = b.getAttribute('data-type'), shape = b.getAttribute('data-shape'), size = b.getAttribute('data-size'), col = b.getAttribute('data-c'), fill = b.getAttribute('data-fill'), pay = b.getAttribute('data-pay'), lgo = b.getAttribute('data-logo'), avs = b.getAttribute('data-av');
      if (pay) { st.pay = pay; saveSt(); paintForm(); render(); }
      else if (type) { st.type = type; saveSt(); paintTypes(); paintForm(); render(); paintCardBox(); }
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
      else if (b.id === 'tbq-psave') { var pl = profList(); pl.unshift(readPayForm()); store.set('cn_tb_qr_prof', pl.slice(0, 8)); paintProf(); ctx.toast(tr('pf_saved')); }
      else if (b.getAttribute('data-puse') != null) {
        var d = profList()[+b.getAttribute('data-puse')]; if (!d) return;
        st.type = 'pay'; st.pay = PAY_METHODS.indexOf(d.pay) >= 0 ? d.pay : 'momo'; st.p = Object.assign({}, d.f || {}); saveSt(); paintTypes(); paintForm(); putPayForm(d); rememberPay(); render();
      }
      else if (b.getAttribute('data-pdel') != null) { var l3 = profList(); l3.splice(+b.getAttribute('data-pdel'), 1); store.set('cn_tb_qr_prof', l3); paintProf(); }
      else if (b.id === 'tbq-card') payCardBlob(function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbq-cardshare') payCardBlob(function (blob, name) { shareBlob(blob, name, ''); });
      else if (lgo) { st.logo = lgo; saveSt(); paintStyle(); render(); }
      else if (avs) { st.card.av = avs; saveSt(); paintCardBox(); }
      else if (b.id === 'tbq-cbg-auto') { st.card.bg = ''; saveSt(); paintCardBox(); }
      else if (b.id === 'tbq-cdl') cardBlob(function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbq-csh') cardBlob(function (blob, name) { shareBlob(blob, name, ''); });
      else if (b.id === 'tbq-png') exportBlob('png', function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbq-svg') exportBlob('svg', function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbq-share') exportBlob('png', function (blob, name) { shareBlob(blob, name, current.text.length < 300 ? current.text : ''); });
      else if (b.id === 'tbq-copy') { if (current.text) copy(current.text, b); }
    });
    on(body, 'input', function (ev) {
      var id = ev.target.id, cf = ev.target.getAttribute && ev.target.getAttribute('data-cf');
      if (cf) { st.card[cf] = ev.target.value.slice(0, cf === 'cap' ? 180 : 60); saveSt(); return; }
      if (id === 'tbq-cbg') { st.card.bg = ev.target.value; saveSt(); return; }
      if (ev.target.closest && ev.target.closest('#tbq-form')) rememberPay();
      if (id === 'tbq-fg') { st.fg = ev.target.value; saveSt(); paintOptions(); render(); }
      else if (id === 'tbq-bg') { st.bg = ev.target.value; saveSt(); render(); }
      else if (ev.target.closest && ev.target.closest('#tbq-form')) render();
    });
    on(body, 'change', function (ev) {
      var tg = ev.target;
      if (tg.id === 'tbq-logo-file' && tg.files && tg.files[0]) { fileToImage(tg.files[0], 512, function (img, url) { if (!img) { ctx.toast(ctx.t('unavailable')); return; } custom.logo = img; custom.logoUrl = url; paintStyle(); render(); }); return; }
      if (tg.id === 'tbq-av-file' && tg.files && tg.files[0]) { fileToImage(tg.files[0], 768, function (img) { if (!img) { ctx.toast(ctx.t('unavailable')); return; } custom.av = img; avatarStatus(); }); return; }
      if (!(tg.closest && tg.closest('#tbq-form'))) return;
      rememberPay();
      if (st.type === 'pay' && tg.getAttribute && tg.getAttribute('data-f') && tg.tagName === 'SELECT') {
        var id = tg.getAttribute('data-f'); st.p[id] = tg.value; saveSt();
        if (id === 'coin') { var keep = {}; [].forEach.call(body.querySelectorAll('#tbq-form [data-f]'), function (e) { if (e.tagName === 'INPUT') keep[e.getAttribute('data-f')] = e.value; }); paintForm(); Object.keys(keep).forEach(function (k) { var e = q(body, '[data-f="' + k + '"]'); if (e) e.value = keep[k]; }); }
      }
      render();
    });
  };

  /* ================================================================ LIEN WHATSAPP */
  builders.waOld = function (body) {
    var saved = store.get('cn_tb_wa', {}) || {};
    body.innerHTML =
      phoneHtml('tbw', 'wa_number') +
      '<div class="mp-field"><label>' + esc(tr('wa_tpl')) + '</label><div class="tb-seg sm" id="tbw-tpl">' +
      ['info', 'order', 'price', 'book', 'help'].map(function (k) { return '<button type="button" data-tpl="' + k + '">' + esc(tr('wa_l_' + k)) + '</button>'; }).join('') + '</div></div>' +
      '<div class="mp-field"><label for="tbw-m">' + esc(ctx.t('wa_msg')) + '</label><textarea id="tbw-m" class="text-input" rows="3" maxlength="500"></textarea></div>' +
      '<div id="tbw-out" aria-live="polite"></div>';
    phoneInit(body);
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

  /* ================================================================ TEXTES STYLÉS (bio, nom, légende) */
  var FS_A = {
    plain: {},
    bold: { U: 0x1D400, l: 0x1D41A, d: 0x1D7CE },
    italic: { U: 0x1D434, l: 0x1D44E, ex: { h: 'ℎ' } },
    bolditalic: { U: 0x1D468, l: 0x1D482 },
    scriptb: { U: 0x1D4D0, l: 0x1D4EA },
    script: { U: 0x1D49C, l: 0x1D4B6, exU: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ' }, ex: { e: 'ℯ', g: 'ℊ', o: 'ℴ' } },
    fraktur: { U: 0x1D504, l: 0x1D51E, exU: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' } },
    frakturb: { U: 0x1D56C, l: 0x1D586 },
    double: { U: 0x1D538, l: 0x1D552, d: 0x1D7D8, exU: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' } },
    sansb: { U: 0x1D5D4, l: 0x1D5EE, d: 0x1D7EC },
    sans: { U: 0x1D5A0, l: 0x1D5BA, d: 0x1D7E2 },
    sansi: { U: 0x1D608, l: 0x1D622, d: 0x1D7E2 },
    sansbi: { U: 0x1D63C, l: 0x1D656, d: 0x1D7EC },
    mono: { U: 0x1D670, l: 0x1D68A, d: 0x1D7F6 },
    circle: { U: 0x24B6, l: 0x24D0, circle: 1 },
    square: { U: 0x1F130, l: 0x1F130 },
    circleb: { U: 0x1F150, l: 0x1F150 },
    paren: { U: 0x1F110, l: 0x249C },
    full: { U: 0xFF21, l: 0xFF41, d: 0xFF10 },
    small: { small: 1 }, sup: { sup: 1 }, sub: { sub: 1 }, flip: { flip: 1 }
  };
  /* Retournements : lettres tête en bas (majuscules et minuscules) et miroir. Quand le téléphone ne sait pas dessiner UNE lettre précise,
     on garde la lettre normale : jamais de carré vide. */
  var FLIPU = { A: '∀', B: 'ᗺ', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: '⅁', J: 'ſ', K: '⋊', L: '⅂', M: 'W', P: 'Ԁ', R: 'ᴚ', T: '⊥', U: '∩', V: 'Λ', W: 'M', Y: '⅄' };
  var MIR = { a: 'ɒ', b: 'd', c: 'ɔ', d: 'b', e: 'ɘ', f: 'ꟻ', p: 'q', q: 'p', r: 'ɿ', s: 'ƨ', '3': 'Ɛ', B: 'ᗺ', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'ꟻ', J: 'Ⴑ', K: 'ꓘ', L: '⅃', N: 'И', P: 'ꟼ', Q: 'Ϙ', R: 'Я', S: 'Ƨ', Z: 'Ƹ' };
  var FS_FX = { under: '̲', dunder: '̳', over: '̅', strike: '̶', slash: '̸', dotb: '̣', tildeo: '̴', xb: '͓', tildeb: '̰' };
  var SMALL = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
  var SUP = { a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  var SUB = { a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ', '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
  var FLIP = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ㄣ', '5': 'ϛ', '6': '9', '7': 'ㄥ', '8': '8', '9': '6', '0': '0', '?': '¿', '!': '¡', '.': '˙', ',': '\'' };
  /* Les 65 styles : alphabets Unicode, traits, alphabets + trait, lettres espacées, mélanges (premier mot différent). */
  var FS = [];
  function addStyle(id, cat, o) { o.id = id; o.cat = cat; FS.push(o); }
  [['bold', 'bold'], ['italic', 'elegant'], ['bolditalic', 'bold'], ['scriptb', 'elegant'], ['script', 'elegant'], ['fraktur', 'elegant'], ['frakturb', 'elegant'], ['double', 'elegant'],
    ['sansb', 'bold'], ['sans', 'clean'], ['sansi', 'clean'], ['sansbi', 'bold'], ['mono', 'clean'], ['circle', 'shape'], ['square', 'shape'], ['paren', 'shape'], ['full', 'clean'],
    ['small', 'small'], ['sup', 'small'], ['sub', 'small'], ['flip', 'tf'], ['circleb', 'shape']].forEach(function (r) { addStyle(r[0], r[1], { a: FS_A[r[0]], flip: r[0] === 'flip' }); });
  addStyle('rot', 'tf', { rot: 1 }); addStyle('rev', 'tf', { rev: 1 }); addStyle('mirror', 'tf', { mirror: 1 });
  Object.keys(FS_FX).forEach(function (k) { addStyle('fx_' + k, 'line', { a: FS_A.plain, comb: FS_FX[k] }); });
  ['bold', 'sansb', 'scriptb', 'frakturb', 'mono', 'double'].forEach(function (b) {
    ['under', 'strike', 'over'].forEach(function (fx) { addStyle(b + '_' + fx, 'line', { a: FS_A[b], comb: FS_FX[fx] }); });
  });
  addStyle('bold_dunder', 'line', { a: FS_A.bold, comb: FS_FX.dunder });
  addStyle('sansbi_under', 'line', { a: FS_A.sansbi, comb: FS_FX.under });
  [['plain', ' '], ['plain', '·'], ['plain', '-'], ['sansb', ' '], ['sansb', '·'], ['small', ' '], ['small', '·'], ['bold', ' '], ['bold', '·'], ['sans', ' '], ['plain', '•'], ['plain', '✦']].forEach(function (r) {
    addStyle('sp_' + r[0] + '_' + (r[1] === ' ' ? 'sp' : r[1] === '·' ? 'dot' : r[1] === '•' ? 'bul' : r[1] === '✦' ? 'star' : 'dash'), 'tf', { a: FS_A[r[0]], sep: r[1] });
  });
  [['sansb', 'sans'], ['scriptb', 'sans'], ['bold', 'plain'], ['double', 'plain'], ['sansb', 'plain']].forEach(function (r) {
    addStyle('mx_' + r[0] + '_' + r[1], 'mix', { mix: [{ a: FS_A[r[0]] }, { a: FS_A[r[1]] }] });
  });
  /* Seules les familles lisibles sont proposées : les traits (lettres + signes combinés), les lettres espacées et les mélanges
     s'affichaient en barres, points ou carrés vides sur beaucoup de téléphones. Leurs définitions restent pour les tests. */
  var FS_CATS = ['all', 'bold', 'elegant', 'clean', 'shape', 'small', 'tf', 'fav'];
  var FS_SHOWN = { bold: 1, elegant: 1, clean: 1, shape: 1, small: 1, tf: 1 };
  /* Détection de ce que le téléphone sait réellement dessiner : on compare chaque lettre au « carré vide » du système. */
  var glyphCtx = null, glyphTofu = null, glyphCache = {}, styleOkCache = {};
  function glyphSig(ch) {
    var c = glyphCtx; c.clearRect(0, 0, 44, 44); c.fillStyle = '#000'; c.fillText(ch, 4, 32);
    var d = c.getImageData(0, 0, 44, 44).data, sig = '', ink = 0, i;
    for (i = 3; i < d.length; i += 4 * 5) { if (d[i] > 40) { ink++; sig += '1'; } else sig += '0'; }
    return ink ? sig : '';
  }
  function glyphOk(ch) {
    if (glyphCache[ch] !== undefined) return glyphCache[ch];
    var ok = true;
    try {
      if (!glyphCtx) {
        var cv = document.createElement('canvas'); cv.width = cv.height = 44; glyphCtx = cv.getContext('2d', { willReadFrequently: true }); glyphCtx.font = '28px sans-serif'; glyphCtx.textBaseline = 'alphabetic';
        glyphTofu = [glyphSig('\u{10FFFE}'), glyphSig('\u{10FFFD}')];
      }
      var g = glyphSig(ch); ok = !!g && glyphTofu.indexOf(g) < 0;
    } catch (e) { ok = true; }
    glyphCache[ch] = ok; return ok;
  }
  function styleSupported(st) {
    if (styleOkCache[st.id] !== undefined) return styleOkCache[st.id];
    var ok = true;
    try { Array.from(styleText('Abc1', st)).forEach(function (ch) { if (ch.trim() && !glyphOk(ch)) ok = false; }); } catch (e) { ok = true; }
    styleOkCache[st.id] = ok; return ok;
  }
  function shownStyles() { return FS.filter(function (st) { return FS_SHOWN[st.cat] && styleSupported(st); }); }
  var FS_FRAMES = { none: ['', ''], dash: ['— ', ' —'], dot: ['· ', ' ·'], bullet: ['• ', ' •'], bar: ['| ', ' |'], bracket: ['[ ', ' ]'], paren: ['( ', ' )'], guill: ['« ', ' »'], corner: ['【 ', ' 】'], wave: ['~ ', ' ~'], star: ['✦ ', ' ✦'], diamond: ['◆ ', ' ◆'], arrow: ['▸ ', ' ◂'], check: ['', ' ✓'], flower: ['✿ ', ' ✿'], heart: ['♡ ', ' ♡'], crown: ['♛ ', ' ♛'], spark: ['✧ ', ' ✧'], leaf: ['❦ ', ' ❦'], cross: ['✞ ', ' ✞'] };
  var FS_RULES = { none: '', thin: '─', double: '═', thick: '━', dots: '·' };
  var FS_PLATFORMS = { instagram: ['Instagram', 150], tiktok: ['TikTok', 80], whatsapp: ['WhatsApp', 139], x: ['X', 160], facebook: ['Facebook', 101] };
  var DECORS = Object.keys(FS_FRAMES);
  function mapChar(ch, a) {
    var c = ch.charCodeAt(0);
    if (a.small) return (c >= 97 && c <= 122) ? SMALL[ch] : ch;
    if (a.sup) return SUP[ch.toLowerCase()] || ch;
    if (a.sub) return SUB[ch.toLowerCase()] || ch;
    if (!a.U) return ch;
    if (c >= 65 && c <= 90) return (a.exU && a.exU[ch]) || String.fromCodePoint(a.U + c - 65);
    if (c >= 97 && c <= 122) return (a.ex && a.ex[ch]) || String.fromCodePoint(a.l + c - 97);
    if (c >= 48 && c <= 57) { if (a.circle) return String.fromCodePoint(c === 48 ? 0x24EA : 0x2460 + c - 49); if (a.d) return String.fromCodePoint(a.d + c - 48); }
    return ch;
  }
  function units(str) {
    var u = [];
    Array.from(str).forEach(function (ch) { var c = ch.charCodeAt(0); if (c >= 0x300 && c <= 0x36f && u.length) u[u.length - 1] += ch; else u.push(ch); });
    return u;
  }
  function okOr(g, d) { return g && glyphOk(g) ? g : d; }
  function flipChar(ch) {
    var lo = ch.toLowerCase(), base = FLIP[lo];
    if (ch !== lo && FLIPU[ch]) return okOr(FLIPU[ch], base || ch);
    return base ? okOr(base, ch) : ch;
  }
  function mirrorUnit(u) { var m = MIR[u.charAt(0)]; return m && glyphOk(m) ? m + u.slice(1) : u; }
  /* Garde les accents : on style la lettre de base, puis on remet les accents combinés après. */
  function styleText(text, st) {
    var s = stripToBase(String(text || '')).replace(/\r/g, ''), chars = Array.from(s), out = '', i, ch, c;
    if (st.flip || st.rot) {
      var fl = [];
      for (i = 0; i < chars.length; i++) { ch = chars[i]; if (/[̀-ͯ]/.test(ch)) continue; fl.push(flipChar(ch)); }
      return (st.flip ? fl.reverse() : fl).join('');
    }
    if (st.rev || st.mirror) {
      return s.split('\n').map(function (line) {
        var u = units(line).reverse();
        return (st.mirror ? u.map(mirrorUnit) : u).join('');
      }).join('\n');
    }
    if (st.mix) {
      var m = /^(\s*\S+)([\s\S]*)$/.exec(s);
      return m ? styleText(m[1], st.mix[0]) + styleText(m[2], st.mix[1]) : s;
    }
    var a = st.a || FS_A.plain;
    for (i = 0; i < chars.length; i++) {
      ch = chars[i]; c = ch.charCodeAt(0);
      if (c >= 0x300 && c <= 0x36f) { out += ch; continue; }
      if (ch === '\n' || ch === ' ') { out += ch; continue; }
      out += mapChar(ch, a) + (st.comb || '');
    }
    if (st.sep) {
      out = out.split('\n').map(function (line) {
        return line.split(' ').map(function (w) { return units(w).join(st.sep); }).join(st.sep === ' ' ? '   ' : '  ');
      }).join('\n');
    }
    return out;
  }
  function applyCase(text, mode) {
    if (mode === 'up') return text.toUpperCase();
    if (mode === 'lo') return text.toLowerCase();
    if (mode === 'ti') return text.toLowerCase().replace(/(^|[\s\-'’(])(\S)/g, function (m0, a, b) { return a + b.toUpperCase(); });
    return text;
  }
  var measureCtx = null;
  function textW(str) {
    try { if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d'); measureCtx.font = '16px sans-serif'; return measureCtx.measureText(str).width; } catch (e) { return Array.from(str).length * 9; }
  }
  /* Assemble le texte final : cadre autour de chaque ligne, lignes décoratives, position (gauche, centre, droite) et décalage. */
  function arrange(lines, o) {
    var fr = FS_FRAMES[o.fr] || FS_FRAMES.none, rule = FS_RULES[o.ru] || '', out = [];
    lines.forEach(function (l) {
      if (!l.trim()) { out.push(''); return; }
      out.push(o.fp === 'before' ? fr[0] + l : o.fp === 'after' ? l + fr[1] : fr[0] + l + fr[1]);
    });
    var maxW = 0; out.forEach(function (l) { maxW = Math.max(maxW, textW(l)); });
    if (rule) {
      var rw = textW(rule) || 8, n = Math.max(6, Math.min(40, Math.round(maxW / rw))), r = new Array(n + 1).join(rule);
      if (o.rp === 'top' || o.rp === 'both') out.unshift(r);
      if (o.rp === 'bottom' || o.rp === 'both') out.push(r);
      maxW = Math.max(maxW, textW(r));
    }
    var padCh = glyphOk('⠁') ? '⠀' : ' ', bw = textW(padCh); if (bw < 3) bw = textW(' ') || 4.5;
    return out.map(function (l) {
      if (!l) return l;
      var pad = (o.ind | 0) + (o.al === 'c' ? Math.round((maxW - textW(l)) / 2 / bw) : o.al === 'r' ? Math.round((maxW - textW(l)) / bw) : 0);
      return pad > 0 ? new Array(Math.min(pad, 80) + 1).join(padCh) + l : l;
    });
  }
  var FS_MODELS = ['free', 'pro', 'lines', 'bullets', 'arrow', 'min'];
  function composeBio(S) {
    if (S.m === 'free') return S.t;
    var n = S.n.trim(), j = S.j.trim(), c = S.c.trim(), k = S.k.trim(), L;
    if (S.m === 'pro') L = [n, [j, c].filter(Boolean).join(' | '), k];
    else if (S.m === 'lines') L = [n, n && (j || c || k) ? '────────' : '', j, c, k];
    else if (S.m === 'bullets') L = [n, j && '▪ ' + j, c && '▪ ' + c, k && '▪ ' + k];
    else if (S.m === 'arrow') L = [[n, j].filter(Boolean).join(' | '), c && '→ ' + c, k && '→ ' + k];
    else L = [[n, j, c].filter(Boolean).join(' · '), k];
    return L.filter(Boolean).join('\n');
  }
  var STAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>';
  var STAR_O = STAR.replace('fill="currentColor"', 'fill="none"');
  builders.fontText = function (body) {
    var sv = store.get('cn_tb_font2', {}) || {};
    function pick(v, list, d) { return list.indexOf(v) >= 0 ? v : d; }
    var S = {
      t: typeof sv.t === 'string' ? sv.t.slice(0, 300) : '', m: pick(sv.m, FS_MODELS, 'free'),
      n: String(sv.n || '').slice(0, 40), j: String(sv.j || '').slice(0, 50), c: String(sv.c || '').slice(0, 30), k: String(sv.k || '').slice(0, 40),
      cs: pick(sv.cs, ['n', 'up', 'lo', 'ti'], 'n'), al: pick(sv.al, ['l', 'c', 'r'], 'l'), ind: Math.max(0, Math.min(20, sv.ind | 0)),
      fr: pick(sv.fr, DECORS, 'none'), fp: pick(sv.fp, ['around', 'before', 'after'], 'around'), ru: pick(sv.ru, Object.keys(FS_RULES), 'none'), rp: pick(sv.rp, ['top', 'bottom', 'both'], 'both'),
      cat: pick(sv.cat, FS_CATS, 'all'), pl: pick(sv.pl, Object.keys(FS_PLATFORMS), 'instagram'), fav: Array.isArray(sv.fav) ? sv.fav.filter(function (x) { return typeof x === 'string'; }).slice(0, 80) : []
    };
    function seg(list, active, attr, label) {
      return '<div class="tb-seg sm" role="group">' + list.map(function (v) { return '<button type="button" ' + attr + '="' + esc(v) + '" class="' + (v === active ? 'on' : '') + '" aria-pressed="' + (v === active) + '">' + esc(label(v)) + '</button>'; }).join('') + '</div>';
    }
    function field(id, key, max) { return '<div class="mp-field"><label for="tbf-' + id + '">' + esc(tr(key)) + '</label><input id="tbf-' + id + '" data-in="' + id + '" class="text-input" type="text" maxlength="' + max + '" autocomplete="off" value="' + esc(S[id]) + '"></div>'; }
    function paintInputs() {
      q(body, '#tbf-inputs').innerHTML = S.m === 'free'
        ? '<div class="mp-field"><label for="tbf-in">' + esc(ctx.t('font_ph')) + '</label><textarea id="tbf-in" data-in="t" class="text-input" rows="3" maxlength="300" placeholder="Coeurnoh"></textarea></div>'
        : '<div class="mp-two">' + field('n', 'ft_f_name', 40) + field('j', 'ft_f_job', 50) + '</div><div class="mp-two">' + field('c', 'ft_f_city', 30) + field('k', 'ft_f_contact', 40) + '</div>';
      var ta = q(body, '#tbf-in'); if (ta) ta.value = S.t;
    }
    function paintControls() {
      q(body, '#tbf-model').innerHTML = seg(FS_MODELS, S.m, 'data-m', function (v) { return tr('ft_m_' + v); });
      q(body, '#tbf-case').innerHTML = seg(['n', 'up', 'lo', 'ti'], S.cs, 'data-cs', function (v) { return tr('ft_c_' + v); });
      q(body, '#tbf-al').innerHTML = seg(['l', 'c', 'r'], S.al, 'data-al', function (v) { return tr('ft_a_' + v); });
      q(body, '#tbf-fr').innerHTML = seg(DECORS, S.fr, 'data-fr', function (v) { return v === 'none' ? tr('ft_none') : (FS_FRAMES[v][0] + 'x' + FS_FRAMES[v][1]).replace('x', '…').trim(); });
      q(body, '#tbf-fp').innerHTML = seg(['around', 'before', 'after'], S.fp, 'data-fp', function (v) { return tr('ft_p_' + v); });
      q(body, '#tbf-ru').innerHTML = seg(Object.keys(FS_RULES), S.ru, 'data-ru', function (v) { return v === 'none' ? tr('ft_r_none') : v === 'dots' ? tr('ft_r_dots') : tr('ft_r_' + v) + ' ' + FS_RULES[v] + FS_RULES[v] + FS_RULES[v]; });
      q(body, '#tbf-rp').innerHTML = seg(['top', 'bottom', 'both'], S.rp, 'data-rp', function (v) { return tr('ft_rp_' + v); });
      q(body, '#tbf-pl').innerHTML = seg(Object.keys(FS_PLATFORMS), S.pl, 'data-pl', function (v) { return FS_PLATFORMS[v][0] + ' · ' + FS_PLATFORMS[v][1]; });
      q(body, '#tbf-cat').innerHTML = seg(FS_CATS, S.cat, 'data-cat', function (v) { return tr('ft_cat_' + v); });
      q(body, '#tbf-ind').value = S.ind;
    }
    body.innerHTML =
      '<div class="tb-card"><h4>' + esc(tr('ft_model')) + '</h4><div id="tbf-model"></div><div id="tbf-inputs"></div><p class="mp-hint" id="tbf-count"></p></div>' +
      '<details class="tb-card tb-det2" open><summary>' + esc(tr('ft_decor')) + ' · ' + esc(tr('ft_align')) + '</summary>' +
      '<div class="mp-field"><label>' + esc(tr('ft_case')) + '</label><div id="tbf-case"></div></div>' +
      '<div class="mp-field"><label>' + esc(tr('ft_align')) + '</label><div id="tbf-al"></div><label for="tbf-ind">' + esc(tr('ft_indent')) + '</label><input type="range" class="tb-range" id="tbf-ind" min="0" max="20" value="0"></div>' +
      '<div class="mp-field"><label>' + esc(tr('ft_frame')) + '</label><div id="tbf-fr"></div><label>' + esc(tr('ft_pos')) + '</label><div id="tbf-fp"></div></div>' +
      '<div class="mp-field"><label>' + esc(tr('ft_rule')) + '</label><div id="tbf-ru"></div><div id="tbf-rp"></div></div>' +
      '<p class="mp-hint">' + esc(tr('ft_pad_note')) + '</p></details>' +
      '<div class="mp-field"><label>' + esc(tr('hs_platform')) + '</label><div id="tbf-pl"></div></div>' +
      '<div class="mp-field"><label>' + esc(tr('ft_count', shownStyles().length)) + '</label><div id="tbf-cat"></div></div>' +
      '<p class="mp-hint" id="tbf-tfn"></p><div id="tbf-out"></div><p class="mp-hint" id="tbf-hid"></p><p class="mp-hint">' + esc(tr('ft_note_img')) + '</p><p class="mp-hint">' + esc(ctx.t('font_note')) + '</p>';
    var out = q(body, '#tbf-out'), cnt = q(body, '#tbf-count'), rows = [];
    function save() { store.set('cn_tb_font2', S); }
    function render() {
      save();
      var raw = composeBio(S), base = applyCase(raw.trim() ? raw : 'Coeurnoh', S.cs), lim = FS_PLATFORMS[S.pl][1];
      var list = shownStyles().filter(function (st) { return S.cat === 'all' ? true : S.cat === 'fav' ? S.fav.indexOf(st.id) >= 0 : st.cat === S.cat; });
      rows = list.map(function (st) { return arrange(styleText(base, st).split('\n'), S).join('\n'); });
      out.innerHTML = rows.length ? rows.map(function (r, i) {
        var n = Array.from(r).length, over = n > lim, fav = S.fav.indexOf(list[i].id) >= 0;
        return '<div class="mp-out tb-fs"><span class="mp-out-text">' + esc(r) + '</span>' + (list[i].cat === 'tf' ? '<small class="tb-fsn">' + esc(tr('ft_n_' + (/^sp_/.test(list[i].id) ? 'sp' : list[i].id))) + '</small>' : '') + '<div class="tb-fsb"><button type="button" class="mp-copy" data-i="' + i + '">' + esc(ctx.t('copy')) + '</button>' +
          '<button type="button" class="tb-star' + (fav ? ' on' : '') + '" data-star="' + esc(list[i].id) + '" aria-pressed="' + fav + '" aria-label="' + esc(tr('ft_fav_aria')) + '">' + (fav ? STAR : STAR_O) + '</button></div>' +
          '<small class="tb-fsc' + (over ? ' over' : '') + '">' + n + ' / ' + lim + (over ? ' · ' + esc(tr('ft_over', n - lim)) : '') + '</small></div>';
      }).join('') : '<p class="mp-hint">' + esc(tr('pk_none')) + '</p>';
      cnt.textContent = tr('ft_chars', Array.from(raw).length);
      var tfn = q(body, '#tbf-tfn'); if (tfn) tfn.textContent = S.cat === 'tf' ? tr('ft_tf_note') : '';
      var hid = FS.filter(function (st) { return FS_SHOWN[st.cat]; }).length - shownStyles().length, hp = q(body, '#tbf-hid'); if (hp) hp.textContent = hid > 0 ? tr('ft_hidden', hid) : '';
      out._list = list;
    }
    on(body, 'click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button') : null; if (!b || !body.contains(b)) return;
      var a;
      if ((a = b.getAttribute('data-i'))) { copy(rows[+a], b); return; }
      if ((a = b.getAttribute('data-star'))) { var k = S.fav.indexOf(a); if (k >= 0) S.fav.splice(k, 1); else S.fav.unshift(a); render(); return; }
      var map = { 'data-m': 'm', 'data-cs': 'cs', 'data-al': 'al', 'data-fr': 'fr', 'data-fp': 'fp', 'data-ru': 'ru', 'data-rp': 'rp', 'data-pl': 'pl', 'data-cat': 'cat' };
      Object.keys(map).forEach(function (attr) { var v = b.getAttribute(attr); if (v !== null) { S[map[attr]] = v; if (attr === 'data-m') paintInputs(); paintControls(); render(); } });
    });
    on(body, 'input', function (ev) {
      var t = ev.target;
      if (t.id === 'tbf-ind') { S.ind = +t.value; render(); return; }
      var k = t.getAttribute && t.getAttribute('data-in'); if (!k) return;
      S[k] = t.value; render();
    });
    paintInputs(); paintControls(); render();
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
    if (!force && cache && cache.rates && now - cache.f < 50000) return Promise.resolve({ rates: cache.rates, t: cache.t, f: cache.f, src: cache.src, stale: false });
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
  function curName(code) { return curNameIn(code, ctx.lang); }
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
      '<div class="mp-field"><label>' + esc(tr('fx_from')) + '</label>' + cbHtml('tbx-from', 'cur', saved.f || 'USD', tr('fx_from')) + '</div>' +
      '<button type="button" class="mp-swap" id="tbx-swap" aria-label="swap">' + ctx.svg('swap', 18) + '</button>' +
      '<div class="mp-field"><label>' + esc(tr('fx_to')) + '</label>' + cbHtml('tbx-to', 'cur', saved.t || 'CDF', tr('fx_to')) + '</div>' +
      '<div class="mp-result-card" aria-live="polite"><div class="mp-result-big" id="tbx-res">…</div><div class="mp-result-sub" id="tbx-sub">' + esc(ctx.t('fx_loading')) + '</div><div class="mp-result-sub" id="tbx-inv"></div></div>' +
      '<div id="tbx-others"></div><p class="mp-hint" id="tbx-note"></p><div aria-hidden="true" style="height:84px"></div>';
    var amt = q(body, '#tbx-amt'), from = q(body, '#tbx-from'), to = q(body, '#tbx-to');

    var noRates = null;
    /* Sans taux (hors ligne au départ) la liste reste utilisable : on propose toutes les devises connues. */
    function fxItems() {
      if (state) return currencyItems(state.rates);
      if (!noRates) { noRates = {}; CDATA.forEach(function (c) { noRates[c.cur] = 1; }); FX_POP.concat(FX_MORE).forEach(function (c) { noRates[c] = 1; }); }
      return currencyItems(noRates);
    }
    cbWire(body); cbInit(from, fxItems, saved.f || 'USD'); cbInit(to, fxItems, saved.t || 'CDF');
    function fillSelects() {
      var have = state.rates;
      if (!have[from.value]) from.value = 'USD';
      if (!have[to.value]) to.value = 'EUR';
      cbPaint(from); cbPaint(to);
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
      note.innerHTML = (state.stale ? '<b>' + esc(tr('fx_stale', stamp(state.f))) + '</b><br>' : esc(tr('fx_checked', clock(state.f))) + ' · ' + esc(tr('fx_every_1')) + '<br>') +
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
    // Vérification automatique chaque minute tant que l'outil est ouvert (la source principale se met à jour toutes les 5 minutes).
    var timer = setInterval(function () {
      if (!live(body)) { clearInterval(timer); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('online', onNet); return; }
      if (!document.hidden) refresh(true);
    }, 60000);
    function onVis() { if (!document.hidden && live(body) && state && Date.now() - state.f > 50000) refresh(true); }
    function onNet() { if (live(body)) refresh(true); }
    document.addEventListener('visibilitychange', onVis); window.addEventListener('online', onNet);
  };

  /* ================================================================ AFFICHES */
  var PS_FORMATS = { sq: [1080, 1080], pt: [1080, 1350], st: [1080, 1920], ls: [1280, 720], a4: [1240, 1754], pin: [1000, 1500], fbc: [1640, 624], xh: [1500, 500] };
  var PS_FMT_LIT = { a4: 'A4 (impression)', pin: 'Pinterest', fbc: 'Facebook', xh: 'X' };
  var PS_STYLES = ['hi', 'quote', 'promo', 'event', 'sale', 'minimal', 'photo'];
  var PS_PALETTES = [
    { bg: '#0b0b0d', hi: '#ffe100' }, { bg: '#14263f', hi: '#ffffff' }, { bg: '#1d4f91', hi: '#ffffff' },
    { bg: '#f4f6f9', hi: '#28374f' }, { bg: '#0b3d2e', hi: '#f2c94c' }, { bg: '#7a1f2b', hi: '#ffffff' },
    { bg: '#ffffff', hi: '#1d4f91' }, { bg: '#2b1b4e', hi: '#f5c542' }, { bg: '#0f3057', hi: '#00b8a9' },
    { bg: '#14263f', bg2: '#1d4f91', gd: 'd', hi: '#ffffff' }, { bg: '#0b3d2e', bg2: '#1b7f5c', gd: 'd', hi: '#f2c94c' },
    { bg: '#5b1220', bg2: '#b3303f', gd: 'd', hi: '#ffffff' }, { bg: '#111827', bg2: '#374151', gd: 'v', hi: '#fbbf24' },
    { bg: '#f4f6f9', bg2: '#d3deee', gd: 'v', hi: '#14263f' }
  ];
  var PS_FONTS = {
    mod: ['800 {S}px Sora, "Arial Black", Arial, sans-serif'], cla: ['700 {S}px Georgia, "Times New Roman", serif'], imp: ['900 {S}px Impact, "Arial Black", sans-serif'],
    pop: ['700 {S}px "CN Pop", Arial, sans-serif', 'CN Pop', 'cn-pop-700.woff2', '700', 'Pop'], dis: ['700 {S}px "CN Display", Arial, sans-serif', 'CN Display', 'cn-display-700.woff2', '700', 'Display'],
    pag: ['700 {S}px "CN Pagella", Georgia, serif', 'CN Pagella', 'cn-pag-700.woff2', '700', 'Pagella'], bon: ['700 {S}px "CN Bonum", Georgia, serif', 'CN Bonum', 'cn-bon-700.woff2', '700', 'Bonum'],
    sch: ['700 {S}px "CN Schola", Georgia, serif', 'CN Schola', 'cn-sch-700.woff2', '700', 'Schola'], adv: ['700 {S}px "CN Adventor", Arial, sans-serif', 'CN Adventor', 'cn-adv-700.woff2', '700', 'Adventor'],
    cho: ['400 {S}px "CN Chorus", "Apple Chancery", cursive', 'CN Chorus', 'cn-cho-400.woff2', '400', 'Chorus']
  };
  var psFontOk = {};
  /* Les polices du site sont chargées seulement quand on les choisit (fichiers à la racine du site, rien chez un tiers). */
  function psLoadFont(key, done) {
    var f = PS_FONTS[key];
    if (!f || !f[1] || psFontOk[key] || !document.fonts) { if (done) done(); return; }
    psFontOk[key] = 1;
    function fin() { if (done) done(); }
    try {
      if (document.fonts.check('700 20px "' + f[1] + '"')) { fin(); return; }
      var face = new FontFace(f[1], 'url(/' + f[2] + ') format("woff2")', { weight: f[3] });
      face.load().then(function (ff) { document.fonts.add(ff); fin(); }, fin);
    } catch (e) { fin(); }
  }
  function psTpl(key) { return (PS_FONTS[key] || PS_FONTS.mod)[0]; }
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
    var pad = Math.round(Math.min(W, H) * 0.025), fs = Math.max(14, Math.round(Math.min(W, H) * 0.02));
    c.save(); c.font = '600 ' + fs + 'px Inter, Arial, sans-serif';
    var label = 'Coeurnoh Universe', tw = c.measureText(label).width, px = Math.round(fs * 0.7), py = Math.round(fs * 0.45);
    var pw = tw + px * 2, ph = fs + py * 2, x = W - pw - pad, y = H - ph - pad;
    c.globalAlpha = 0.34; c.fillStyle = '#000'; psRound(c, x, y, pw, ph, ph / 2); c.fill();
    c.globalAlpha = 0.7; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, x + pw / 2, y + ph / 2 + fs * 0.04);
    c.restore();
  }
  function psInk(hex) { return lum(hex) > 0.45 ? '#111111' : '#ffffff'; }

  builders.memeOld = function (body) {
    var saved = store.get('cn_tb_ps2', {}) || {};
    function hex(v, d) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : d; }
    var S = {
      fmt: PS_FORMATS[saved.fmt] ? saved.fmt : 'sq', style: PS_STYLES.indexOf(saved.style) >= 0 ? saved.style : 'hi',
      pal: Math.min(PS_PALETTES.length - 1, Math.max(0, saved.pal | 0)), font: PS_FONTS[saved.font] ? saved.font : 'mod',
      pos: /^(top|mid|bot)$/.test(saved.pos) ? saved.pos : 'bot', size: Math.min(140, Math.max(60, saved.size | 0 || 100)), zoom: 100, img: null,
      al: /^[lcr]$/.test(saved.al) ? saved.al : 'l', gd: /^(none|v|d|h|r)$/.test(saved.gd) ? saved.gd : 'none', tx: hex(saved.tx, ''), tg: !!saved.tg, bd: !!saved.bd,
      bg: hex(saved.bg, ''), bg2: hex(saved.bg2, ''), hi: hex(saved.hi, '')
    };
    if (!S.bg) { S.bg = PS_PALETTES[S.pal].bg; S.hi = PS_PALETTES[S.pal].hi; S.bg2 = PS_PALETTES[S.pal].bg2 || '#1d4f91'; S.gd = PS_PALETTES[S.pal].gd || 'none'; }
    if (!S.hi) S.hi = PS_PALETTES[S.pal].hi;
    if (!S.bg2) S.bg2 = '#1d4f91';
    var text = { t: '', s: '', p: '', c: '', a: '' };
    var okDraw = false;
    function saveSt() { store.set('cn_tb_ps2', { fmt: S.fmt, style: S.style, pal: S.pal, font: S.font, pos: S.pos, size: S.size, al: S.al, gd: S.gd, tx: S.tx, tg: S.tg, bd: S.bd, bg: S.bg, bg2: S.bg2, hi: S.hi }); }
    function seg(list, active, attr, label) {
      return '<div class="tb-seg sm">' + list.map(function (v) { return '<button type="button" ' + attr + '="' + v + '" class="' + (v === active ? 'on' : '') + '" aria-pressed="' + (v === active) + '">' + esc(label(v)) + '</button>'; }).join('') + '</div>';
    }
    function fmtLabel(v) { return T['ps_f_' + v] ? tr('ps_f_' + v) : PS_FMT_LIT[v]; }
    function fontLabel(v) { return T['ps_fn_' + v] ? tr('ps_fn_' + v) : PS_FONTS[v][4]; }
    function fieldsFor(style) {
      function f(id, key, rows, max) { return '<div class="mp-field"><label for="tbp-' + id + '">' + esc(tr(key)) + '</label>' + (rows ? '<textarea id="tbp-' + id + '" class="text-input" rows="' + rows + '" maxlength="' + max + '"></textarea>' : '<input id="tbp-' + id + '" class="text-input" type="text" maxlength="' + max + '" autocomplete="off">') + '</div>'; }
      if (style === 'hi') return f('t', 'ps_text', 4, 240);
      if (style === 'quote') return f('t', 'ps_text', 4, 240) + f('a', 'ps_author', 0, 50);
      if (style === 'promo') return f('t', 'ps_title', 2, 90) + f('s', 'ps_sub', 2, 140) + f('p', 'ps_price', 0, 30) + f('c', 'ps_contact', 0, 50);
      if (style === 'event') return f('t', 'ps_title', 2, 90) + f('s', 'ps_sub', 2, 160) + f('p', 'ps_when', 0, 60) + f('c', 'ps_contact', 0, 50);
      if (style === 'sale') return f('t', 'ps_title', 2, 60) + f('p', 'ps_big', 0, 14) + f('s', 'ps_sub', 2, 120) + f('c', 'ps_contact', 0, 50);
      if (style === 'minimal') return f('t', 'ps_title', 3, 120) + f('s', 'ps_sub', 2, 160) + f('c', 'ps_contact', 0, 50);
      return '<label class="tb-file"><input type="file" id="tbp-photo" accept="image/*">' + esc(tr('ps_pick')) + '</label>' + f('t', 'ps_text', 3, 140) +
        '<div class="mp-field"><label>' + esc(tr('ps_pos')) + '</label>' + seg(['top', 'mid', 'bot'], S.pos, 'data-pos', function (v) { return tr('ps_' + v); }) + '</div>' +
        '<div class="mp-field"><label for="tbp-zoom">' + esc(tr('ps_zoom')) + '</label><input type="range" class="tb-range" id="tbp-zoom" min="100" max="250" value="' + S.zoom + '"></div>';
    }
    function swatch(p, i) {
      return '<button type="button" data-pal="' + i + '" class="' + (i === S.pal ? 'on' : '') + '" style="background:' + p.bg + '" aria-label="' + (i + 1) + '">' +
        (p.bg2 ? '<b style="position:absolute;left:0;top:0;bottom:0;width:50%;border-radius:50% 0 0 50%;background:' + p.bg + '"></b><b style="position:absolute;right:0;top:0;bottom:0;width:50%;border-radius:0 50% 50% 0;background:' + p.bg2 + '"></b>' : '') +
        '<i style="background:' + p.hi + '"></i></button>';
    }
    function layout() {
      body.innerHTML =
        '<div class="mp-field"><label>' + esc(tr('ps_style')) + '</label>' + seg(PS_STYLES, S.style, 'data-style', function (v) { return tr('ps_s_' + v); }) + '</div>' +
        '<div class="mp-field"><label>' + esc(tr('ps_format')) + '</label>' + seg(Object.keys(PS_FORMATS), S.fmt, 'data-fmt', fmtLabel) +
        '<p class="mp-hint">' + esc(tr('ps_dims', PS_FORMATS[S.fmt][0], PS_FORMATS[S.fmt][1])) + '</p></div>' +
        '<div id="tbp-fields">' + fieldsFor(S.style) + '</div>' +
        '<div class="tb-card"><h4>' + esc(tr('ps_sec_text')) + '</h4>' +
        '<div class="mp-field"><label>' + esc(tr('ps_font')) + '</label>' + seg(Object.keys(PS_FONTS), S.font, 'data-font', fontLabel) + '</div>' +
        '<div class="mp-field"><label for="tbp-size">' + esc(tr('ps_size')) + '</label><input type="range" class="tb-range" id="tbp-size" min="60" max="140" value="' + S.size + '"></div>' +
        '<div class="mp-field"><label>' + esc(tr('ft_align')) + '</label>' + seg(['l', 'c', 'r'], S.al, 'data-al', function (v) { return tr('ft_a_' + v); }) + '</div>' +
        '<div class="mp-two"><label class="mp-color"><input type="color" id="tbp-tx" value="' + (S.tx || psInk(S.bg)) + '"><span>' + esc(tr('ps_txcol')) + '</span></label>' +
        '<button type="button" class="tb-mini alt" id="tbp-txauto">' + esc(tr('ps_auto')) + '</button></div>' +
        '<label class="tb-chk"><input type="checkbox" id="tbp-tg"' + (S.tg ? ' checked' : '') + '> ' + esc(tr('ps_tgrad')) + '</label></div>' +
        '<div class="tb-card"><h4>' + esc(tr('ps_sec_bg')) + '</h4>' +
        '<div class="tb-sw" id="tbp-sw">' + PS_PALETTES.map(swatch).join('') + '</div>' +
        '<div class="mp-two"><label class="mp-color"><input type="color" id="tbp-bg" value="' + S.bg + '"><span>' + esc(ctx.t('meme_bg_color')) + '</span></label>' +
        '<label class="mp-color"><input type="color" id="tbp-hi" value="' + S.hi + '"><span>' + esc(ctx.t('meme_highlight_color')) + '</span></label></div>' +
        '<div class="mp-field"><label>' + esc(tr('ps_grad')) + '</label>' + seg(['none', 'v', 'd', 'h', 'r'], S.gd, 'data-gd', function (v) { return tr('ps_g_' + v); }) + '</div>' +
        (S.gd !== 'none' ? '<label class="mp-color"><input type="color" id="tbp-bg2" value="' + S.bg2 + '"><span>' + esc(tr('ps_bg2')) + '</span></label>' : '') +
        '<label class="tb-chk"><input type="checkbox" id="tbp-bd"' + (S.bd ? ' checked' : '') + '> ' + esc(tr('ps_border')) + '</label></div>' +
        '<div class="tb-stage"><canvas id="tbp-canvas" width="1080" height="1080" role="img" aria-label="' + esc(tr('ps_style')) + '"></canvas></div>' +
        '<p class="mp-hint" id="tbp-msg" aria-live="polite"></p>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" id="tbp-png">' + ctx.svg('download', 16) + ' ' + esc(tr('c_save_png')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbp-jpg">' + ctx.svg('download', 16) + ' ' + esc(tr('ps_jpg')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-outline" id="tbp-share">' + ctx.svg('share', 16) + ' ' + esc(ctx.t('share')) + '</button></div>';
      ['t', 's', 'p', 'c', 'a'].forEach(function (k) { var e = q(body, '#tbp-' + k); if (e) e.value = text[k]; });
      draw();
      if (document.fonts && document.fonts.load) { document.fonts.load('800 40px Sora').then(function () { if (body.isConnected) draw(); }).catch(function () { /* ignore */ }); }
      psLoadFont(S.font, function () { if (body.isConnected) draw(); });
    }
    function readText() { ['t', 's', 'p', 'c', 'a'].forEach(function (k) { var e = q(body, '#tbp-' + k); if (e) text[k] = e.value; }); }
    function paintBg(c, W, H) {
      if (S.gd === 'none') { c.fillStyle = S.bg; c.fillRect(0, 0, W, H); return; }
      var g;
      if (S.gd === 'v') g = c.createLinearGradient(0, 0, 0, H);
      else if (S.gd === 'h') g = c.createLinearGradient(0, 0, W, 0);
      else if (S.gd === 'r') g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.05, W / 2, H / 2, Math.max(W, H) * 0.75);
      else g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, S.bg); g.addColorStop(1, S.bg2);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    function draw() {
      readText();
      var canvas = q(body, '#tbp-canvas'), msg = q(body, '#tbp-msg'); if (!canvas) return;
      var W = PS_FORMATS[S.fmt][0], H = PS_FORMATS[S.fmt][1]; canvas.width = W; canvas.height = H;
      var m = Math.min(W, H), wide = W / H > 1.6;
      var c = canvas.getContext('2d'), fontTpl = psTpl(S.font), mul = S.size / 100, pad = Math.round(m * 0.08), maxW = W - pad * 2;
      var txt = S.tx || psInk(S.bg), ink = S.tx || psInk(S.hi), inkHi = psInk(S.hi);
      var ax = S.al === 'l' ? pad : S.al === 'r' ? W - pad : W / 2, ta = S.al === 'l' ? 'left' : S.al === 'r' ? 'right' : 'center';
      /* Couleur du texte : unie, ou dégradée vers la couleur forte si demandé. */
      function tf(x0, y0, x1, y1) {
        if (!S.tg) return txt;
        var g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, txt); g.addColorStop(1, S.hi); return g;
      }
      paintBg(c, W, H); okDraw = false; msg.className = 'mp-hint';
      var has = text.t.trim();
      if (S.style === 'photo' && !S.img) { msg.textContent = ctx.t('meme_photo_required'); return; }
      if (S.style !== 'photo' && !has) { msg.textContent = tr('ps_need_text'); return; }
      c.textBaseline = 'middle';
      if (S.style === 'hi') {
        var fit = psFit(c, text.t, fontTpl, Math.round(m * 0.085 * mul), 28, maxW - 60, H - pad * 2.4, 1.5), fs = fit.size, bh = Math.round(fs * 1.38), gap = Math.round(fs * 0.34);
        var total = fit.lines.length * bh + (fit.lines.length - 1) * gap, y = (H - total) / 2;
        c.font = fontTpl.replace('{S}', fs); c.textAlign = 'center';
        fit.lines.forEach(function (l) {
          var w = c.measureText(l).width + fs * 0.7, x = S.al === 'l' ? pad : S.al === 'r' ? W - pad - w : (W - w) / 2;
          c.fillStyle = S.hi; psRound(c, x, y, w, bh, fs * 0.16); c.fill();
          c.fillStyle = S.tx || inkHi; c.fillText(l, x + w / 2, y + bh / 2 + fs * 0.03); y += bh + gap;
        });
      } else if (S.style === 'quote') {
        var qf = psFit(c, text.t, fontTpl, Math.round(m * 0.07 * mul), 26, maxW, H * 0.55, 1.35), qs = qf.size, lines = qf.lines, th = lines.length * qs * 1.35;
        var top = (H - th) / 2 - (text.a.trim() ? qs * 0.9 : 0);
        c.fillStyle = S.hi; c.font = '800 ' + Math.round(m * 0.28) + 'px Georgia, serif'; c.textAlign = ta; c.textBaseline = 'alphabetic';
        c.fillText('“', ax, Math.max(Math.round(m * 0.22), top - qs * 0.4)); c.textBaseline = 'middle';
        c.fillStyle = tf(ax, top, ax, top + th); c.font = fontTpl.replace('{S}', qs); c.textAlign = ta;
        lines.forEach(function (l, i) { c.fillText(l, ax, top + qs * 0.675 + i * qs * 1.35); });
        if (text.a.trim()) { c.fillStyle = S.hi; c.font = '700 ' + Math.round(qs * 0.62) + 'px Inter, Arial, sans-serif'; c.fillText('— ' + text.a.trim(), ax, top + th + qs * 0.9); }
      } else if (S.style === 'promo') {
        var tf1 = psFit(c, text.t.toUpperCase(), fontTpl, Math.round(m * 0.12 * mul), 30, maxW, H * 0.34, 1.12);
        var ty = pad + tf1.size * 0.7;
        c.textAlign = ta; c.font = fontTpl.replace('{S}', tf1.size); c.fillStyle = tf(pad, ty, W - pad, ty + tf1.size * tf1.lines.length);
        tf1.lines.forEach(function (l, i) { c.fillText(l, ax, ty + i * tf1.size * 1.12); });
        var after = ty + tf1.lines.length * tf1.size * 1.12, bw = Math.round(m * 0.16), bx = S.al === 'l' ? pad : S.al === 'r' ? W - pad - bw : (W - bw) / 2;
        c.fillStyle = S.hi; c.fillRect(bx, after - tf1.size * 0.2, bw, Math.max(6, Math.round(m * 0.01)));
        var sy = after + tf1.size * 0.7;
        if (text.s.trim()) {
          var sf = psFit(c, text.s, '600 {S}px Inter, Arial, sans-serif', Math.round(m * 0.05 * mul), 20, maxW, H * 0.22, 1.4);
          c.fillStyle = txt; c.globalAlpha = 0.92; c.font = '600 ' + sf.size + 'px Inter, Arial, sans-serif';
          sf.lines.forEach(function (l, i) { c.fillText(l, ax, sy + i * sf.size * 1.4); }); c.globalAlpha = 1;
        }
        var by = H - pad - Math.round(m * 0.05);
        if (text.p.trim()) {
          var ps = Math.round(m * 0.075 * Math.min(mul, 1.15)); c.font = fontTpl.replace('{S}', ps);
          var pw = Math.min(maxW, c.measureText(text.p.trim()).width + ps * 1.1), ph = Math.round(ps * 1.5), py = by - ph - Math.round(m * 0.045), px = S.al === 'l' ? pad : S.al === 'r' ? W - pad - pw : (W - pw) / 2;
          c.fillStyle = S.hi; psRound(c, px, py, pw, ph, ps * 0.2); c.fill();
          c.fillStyle = S.tx || inkHi; c.textAlign = 'center'; c.fillText(text.p.trim(), px + pw / 2, py + ph / 2 + ps * 0.03);
        }
        if (text.c.trim()) { c.fillStyle = txt; c.font = '700 ' + Math.round(m * 0.034) + 'px Inter, Arial, sans-serif'; c.textAlign = ta; c.fillText(text.c.trim(), ax, by); }
      } else if (S.style === 'event') {
        var yy = pad;
        if (text.p.trim()) { // date et lieu : étiquette en haut
          var es = Math.round(m * 0.04 * Math.min(mul, 1.2)); c.font = '700 ' + es + 'px Inter, Arial, sans-serif';
          var lab = text.p.trim().toUpperCase(), lw = Math.min(maxW, c.measureText(lab).width + es * 1.4), lh = Math.round(es * 1.9), lx = S.al === 'l' ? pad : S.al === 'r' ? W - pad - lw : (W - lw) / 2;
          c.fillStyle = S.hi; psRound(c, lx, yy, lw, lh, lh / 2); c.fill();
          c.fillStyle = S.tx || inkHi; c.textAlign = 'center'; c.fillText(lab, lx + lw / 2, yy + lh / 2 + es * 0.04); yy += lh + Math.round(m * 0.05);
        }
        var evf = psFit(c, text.t.toUpperCase(), fontTpl, Math.round(m * 0.115 * mul), 30, maxW, H * (wide ? 0.4 : 0.36), 1.1);
        c.textAlign = ta; c.font = fontTpl.replace('{S}', evf.size); c.fillStyle = tf(pad, yy, W - pad, yy + evf.size * evf.lines.length);
        evf.lines.forEach(function (l, i) { c.fillText(l, ax, yy + evf.size * 0.55 + i * evf.size * 1.1); });
        var ey = yy + evf.lines.length * evf.size * 1.1 + Math.round(m * 0.03);
        c.fillStyle = S.hi; var ew = Math.round(m * 0.14), exx = S.al === 'l' ? pad : S.al === 'r' ? W - pad - ew : (W - ew) / 2; c.fillRect(exx, ey, ew, Math.max(6, Math.round(m * 0.009)));
        if (text.s.trim()) {
          var ef = psFit(c, text.s, '500 {S}px Inter, Arial, sans-serif', Math.round(m * 0.045 * mul), 18, maxW, H * 0.26, 1.45);
          c.fillStyle = txt; c.font = '500 ' + ef.size + 'px Inter, Arial, sans-serif'; c.textAlign = ta;
          ef.lines.forEach(function (l, i) { c.fillText(l, ax, ey + Math.round(m * 0.06) + i * ef.size * 1.45); });
        }
        if (text.c.trim()) {
          var cy = H - pad - Math.round(m * 0.03);
          c.globalAlpha = 0.5; c.fillStyle = S.hi; c.fillRect(pad, cy - Math.round(m * 0.06), maxW, 2); c.globalAlpha = 1;
          c.fillStyle = txt; c.font = '700 ' + Math.round(m * 0.034) + 'px Inter, Arial, sans-serif'; c.textAlign = ta; c.fillText(text.c.trim(), ax, cy);
        }
      } else if (S.style === 'sale') {
        var cy0 = H / 2, tz = psFit(c, text.t.toUpperCase(), fontTpl, Math.round(m * 0.08 * mul), 24, maxW, H * 0.2, 1.1);
        var big = text.p.trim();
        var bg0 = big ? psFit(c, big, psTpl(S.font === 'cla' || S.font === 'cho' ? 'imp' : S.font), Math.round(m * 0.34 * mul), 60, maxW, H * (wide ? 0.55 : 0.36), 1) : { size: 0, lines: [] };
        var blockH = tz.lines.length * tz.size * 1.1 + (big ? bg0.size * 1.05 + m * 0.03 : 0), y0 = cy0 - blockH / 2 - (text.s.trim() ? m * 0.04 : 0);
        c.textAlign = ta; c.font = fontTpl.replace('{S}', tz.size); c.fillStyle = tf(pad, y0, W - pad, y0 + blockH);
        tz.lines.forEach(function (l, i) { c.fillText(l, ax, y0 + tz.size * 0.55 + i * tz.size * 1.1); });
        var yb = y0 + tz.lines.length * tz.size * 1.1 + m * 0.03;
        if (big) { c.font = bg0.size ? c.font : c.font; c.font = psTpl(S.font === 'cla' || S.font === 'cho' ? 'imp' : S.font).replace('{S}', bg0.size); c.fillStyle = S.hi; c.fillText(bg0.lines[0] || big, ax, yb + bg0.size * 0.5); yb += bg0.size * 1.05; }
        if (text.s.trim()) {
          var sf2 = psFit(c, text.s, '600 {S}px Inter, Arial, sans-serif', Math.round(m * 0.045 * mul), 18, maxW, H * 0.18, 1.4);
          c.fillStyle = txt; c.font = '600 ' + sf2.size + 'px Inter, Arial, sans-serif';
          sf2.lines.forEach(function (l, i) { c.fillText(l, ax, yb + m * 0.05 + i * sf2.size * 1.4); });
        }
        if (text.c.trim()) {
          var cs = Math.round(m * 0.04); c.font = '700 ' + cs + 'px Inter, Arial, sans-serif';
          var cw = Math.min(maxW, c.measureText(text.c.trim()).width + cs * 1.6), chh = Math.round(cs * 1.9), cx0 = S.al === 'l' ? pad : S.al === 'r' ? W - pad - cw : (W - cw) / 2, cyy = H - pad - chh;
          c.fillStyle = S.hi; psRound(c, cx0, cyy, cw, chh, chh / 2); c.fill();
          c.fillStyle = S.tx || inkHi; c.textAlign = 'center'; c.fillText(text.c.trim(), cx0 + cw / 2, cyy + chh / 2 + cs * 0.04);
        }
      } else if (S.style === 'minimal') {
        var mf = psFit(c, text.t, fontTpl, Math.round(m * 0.1 * mul), 28, maxW, H * 0.5, 1.15), my = (H - mf.lines.length * mf.size * 1.15) / 2 - (text.s.trim() ? m * 0.05 : 0);
        c.textAlign = ta; c.font = fontTpl.replace('{S}', mf.size); c.fillStyle = tf(pad, my, W - pad, my + mf.lines.length * mf.size);
        mf.lines.forEach(function (l, i) { c.fillText(l, ax, my + mf.size * 0.55 + i * mf.size * 1.15); });
        var mry = my + mf.lines.length * mf.size * 1.15 + m * 0.03, mw = Math.round(m * 0.1), mx = S.al === 'l' ? pad : S.al === 'r' ? W - pad - mw : (W - mw) / 2;
        c.fillStyle = S.hi; c.fillRect(mx, mry, mw, Math.max(4, Math.round(m * 0.006)));
        if (text.s.trim()) {
          var msf = psFit(c, text.s, '500 {S}px Inter, Arial, sans-serif', Math.round(m * 0.04 * mul), 18, maxW, H * 0.22, 1.5);
          c.fillStyle = txt; c.globalAlpha = 0.82; c.font = '500 ' + msf.size + 'px Inter, Arial, sans-serif';
          msf.lines.forEach(function (l, i) { c.fillText(l, ax, mry + m * 0.06 + i * msf.size * 1.5); }); c.globalAlpha = 1;
        }
        if (text.c.trim()) { c.fillStyle = txt; c.globalAlpha = 0.85; c.font = '700 ' + Math.round(m * 0.03) + 'px Inter, Arial, sans-serif'; c.textAlign = ta; c.fillText(text.c.trim(), ax, H - pad - Math.round(m * 0.02)); c.globalAlpha = 1; }
      } else { // photo
        var iw = S.img.naturalWidth || S.img.width, ih = S.img.naturalHeight || S.img.height, k = Math.max(W / iw, H / ih) * (S.zoom / 100), dw = iw * k, dh = ih * k;
        c.drawImage(S.img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        if (has) {
          var pf = psFit(c, text.t, fontTpl, Math.round(m * 0.075 * mul), 26, maxW, H * 0.4, 1.3), bandH = Math.round(pf.lines.length * pf.size * 1.3 + pf.size * 1.4);
          var by0 = S.pos === 'top' ? 0 : S.pos === 'mid' ? (H - bandH) / 2 : H - bandH;
          c.globalAlpha = 0.82; c.fillStyle = S.bg; c.fillRect(0, by0, W, bandH); c.globalAlpha = 1;
          c.fillStyle = tf(pad, by0, W - pad, by0 + bandH); c.textAlign = ta; c.font = fontTpl.replace('{S}', pf.size);
          pf.lines.forEach(function (l, i) { c.fillText(l, ax, by0 + pf.size * 0.7 + pf.size * 0.6 + i * pf.size * 1.3 - pf.size * 0.6); });
        }
      }
      if (S.bd) { var bi = Math.round(m * 0.03); c.strokeStyle = S.hi; c.lineWidth = Math.max(3, Math.round(m * 0.004)); c.strokeRect(bi, bi, W - bi * 2, H - bi * 2); }
      psMark(c, W, H);
      okDraw = true; msg.textContent = tr('ps_ready');
    }
    function exportImg(type, cb) {
      if (!okDraw) return;
      q(body, '#tbp-canvas').toBlob(function (b) { if (b) cb(b, 'coeurnoh-affiche-' + Date.now() + (type === 'image/jpeg' ? '.jpg' : '.png')); }, type, 0.92);
    }
    layout();
    on(body, 'click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button') : null; if (!b || !body.contains(b)) return;
      var a;
      if ((a = b.getAttribute('data-style'))) { readText(); S.style = a; saveSt(); layout(); }
      else if ((a = b.getAttribute('data-fmt'))) { readText(); S.fmt = a; saveSt(); layout(); }
      else if ((a = b.getAttribute('data-font'))) { readText(); S.font = a; saveSt(); layout(); }
      else if ((a = b.getAttribute('data-pos'))) { readText(); S.pos = a; saveSt(); layout(); }
      else if ((a = b.getAttribute('data-al'))) { readText(); S.al = a; saveSt(); layout(); }
      else if ((a = b.getAttribute('data-gd'))) { readText(); S.gd = a; saveSt(); layout(); }
      else if ((a = b.getAttribute('data-pal'))) {
        readText(); var P = PS_PALETTES[+a]; S.pal = +a; S.bg = P.bg; S.hi = P.hi; if (P.bg2) { S.bg2 = P.bg2; S.gd = P.gd; } else S.gd = 'none'; S.tx = ''; saveSt(); layout();
      }
      else if (b.id === 'tbp-txauto') { readText(); S.tx = ''; saveSt(); layout(); }
      else if (b.id === 'tbp-png') exportImg('image/png', function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbp-jpg') exportImg('image/jpeg', function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbp-share') exportImg('image/png', function (blob, name) { shareBlob(blob, name, ''); });
    });
    on(body, 'input', function (ev) {
      var id = ev.target.id;
      if (id === 'tbp-size') { S.size = +ev.target.value; saveSt(); draw(); }
      else if (id === 'tbp-zoom') { S.zoom = +ev.target.value; draw(); }
      else if (id === 'tbp-bg') { S.bg = ev.target.value; saveSt(); draw(); }
      else if (id === 'tbp-bg2') { S.bg2 = ev.target.value; saveSt(); draw(); }
      else if (id === 'tbp-hi') { S.hi = ev.target.value; saveSt(); draw(); }
      else if (id === 'tbp-tx') { S.tx = ev.target.value; saveSt(); draw(); }
      else if (/^tbp-[tspca]$/.test(id)) draw();
    });
    on(body, 'change', function (ev) {
      var id = ev.target.id;
      if (id === 'tbp-tg') { S.tg = ev.target.checked; saveSt(); draw(); return; }
      if (id === 'tbp-bd') { S.bd = ev.target.checked; saveSt(); draw(); return; }
      if (id !== 'tbp-photo') return;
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
    art: ['art', 'photo', 'photographie', 'peinture', 'dessin', 'artiste', 'creation', 'design', 'illustration', 'sculpture', 'artafricain', 'creative', 'portrait', 'galerie', 'artwork', 'culture'],
    jobs: ['emploi', 'recrutement', 'offredemploi', 'jobs', 'hiring', 'carriere', 'cv', 'stage', 'travail', 'candidature', 'rh', 'freelance', 'jobsearch', 'entretien', 'opportunite', 'talent'],
    crypto: ['crypto', 'bitcoin', 'blockchain', 'ethereum', 'usdt', 'trading', 'web3', 'nft', 'defi', 'binance', 'investir', 'cryptoafrica', 'altcoins', 'wallet', 'forex', 'finance'],
    gaming: ['gaming', 'jeuxvideo', 'gamer', 'esport', 'playstation', 'xbox', 'pubg', 'freefire', 'fifa', 'minecraft', 'mobilegaming', 'streamer', 'twitch', 'gamersoftiktok', 'fortnite', 'codmobile'],
    books: ['livre', 'livres', 'lecture', 'bookstagram', 'roman', 'litterature', 'auteur', 'booklover', 'bibliotheque', 'poesie', 'ebook', 'lire', 'nouveaulivre', 'bookworm', 'ecrivain', 'librairie'],
    movies: ['cinema', 'film', 'serie', 'netflix', 'nollywood', 'acteur', 'comedie', 'bandeannonce', 'tournage', 'realisateur', 'moviesafrica', 'courtmetrage', 'theatre', 'streaming', 'showbiz', 'actrice'],
    ngo: ['ong', 'humanitaire', 'solidarite', 'benevolat', 'association', 'don', 'communaute', 'impact', 'developpement', 'ensemble', 'aide', 'enfants', 'education', 'sante', 'volontariat', 'changement'],
    shop: ['boutique', 'shopping', 'promo', 'livraison', 'commande', 'nouveaute', 'vente', 'solde', 'bonplan', 'achat', 'ecommerce', 'enligne', 'stock', 'arrivage', 'offre', 'discount'],
    football: ['football', 'foot', 'match', 'ligue', 'but', 'supporter', 'coupe', 'leopards', 'mondial', 'can', 'transfert', 'entrainement', 'joueur', 'stade', 'pronostic', 'goal'],
    beauty: ['beaute', 'salon', 'coiffure', 'ongles', 'maquillage', 'tresses', 'perruque', 'soins', 'esthetique', 'barber', 'tissage', 'manucure', 'glow', 'beautysalon', 'cheveux', 'spa']
  };
  var HS_NICHES = ['general', 'fashion', 'music', 'business', 'food', 'fitness', 'travel', 'faith', 'humor', 'tech', 'realestate', 'education', 'health', 'agri', 'auto', 'events', 'family', 'art', 'shop', 'beauty', 'jobs', 'books', 'movies', 'football', 'gaming', 'crypto', 'ngo'];
  var HS_REGIONS = {
    cd: ['rdc', 'congo', 'kinshasa', 'lubumbashi', 'goma', 'bukavu', 'congolais', 'drc', 'kongo', 'afriquecentrale'],
    af: ['afrique', 'africa', 'madeinafrica', 'africanvibes', 'africanculture', 'afriqueunie', 'visitafrica', 'africanbusiness', 'afrofrancophone', 'fiereafricaine'],
    wd: ['viral', 'explore', 'discover', 'trending', 'follow', 'instagood', 'tiktok', 'newpost', 'share', 'community'],
    cg: ['brazzaville', 'pointenoire', 'congobrazza', 'congolaise', 'congo242', 'madeincongo', 'dolisie', 'oyo', 'kongo', 'afriquecentrale'],
    cm: ['cameroun', 'cameroon', 'douala', 'yaounde', 'camerounais', 'bafoussam', 'kribi', 'bamenda', 'garoua', 'madeincameroon', 'cameroun237'],
    ci: ['cotedivoire', 'abidjan', 'ivoirien', 'bouake', 'yamoussoukro', 'sanpedro', 'abj', 'ivoiriens', 'madeincotedivoire', 'ci225'],
    sn: ['senegal', 'dakar', 'senegalais', 'thies', 'saintlouis', 'touba', 'teranga', 'sunugal', 'madeinsenegal', 'sn221'],
    ga: ['gabon', 'libreville', 'gabonais', 'portgentil', 'franceville', 'gabonaise', 'madeingabon', 'ga241'],
    bi: ['burundi', 'bujumbura', 'burundais', 'gitega', 'madeinburundi', 'afriquedelest', 'bi257'],
    rw: ['rwanda', 'kigali', 'rwandais', 'musanze', 'huye', 'visitrwanda', 'madeinrwanda', 'afriquedelest', 'rw250'],
    ug: ['uganda', 'kampala', 'ugandan', 'entebbe', 'jinja', 'pearlofafrica', 'madeinuganda', 'ugandabusiness', 'ug256'],
    ke: ['kenya', 'nairobi', 'kenyan', 'mombasa', 'kisumu', 'nakuru', 'madeinkenya', 'kenyabusiness', 'ke254'],
    tz: ['tanzania', 'daressalaam', 'dodoma', 'arusha', 'zanzibar', 'tanzanian', 'mwanza', 'madeintanzania', 'tz255'],
    ng: ['nigeria', 'lagos', 'abuja', 'nigerian', 'naija', 'portharcourt', 'kano', 'kaduna', 'madeinnigeria', 'ng234'],
    gh: ['ghana', 'accra', 'kumasi', 'ghanaian', 'tema', 'takoradi', 'madeinghana', 'ghanabusiness', 'gh233'],
    za: ['southafrica', 'johannesburg', 'capetown', 'durban', 'pretoria', 'mzansi', 'southafrican', 'soweto', 'madeinsouthafrica', 'za27'],
    ma: ['maroc', 'morocco', 'casablanca', 'rabat', 'marrakech', 'tanger', 'fes', 'marocain', 'madeinmorocco', 'ma212'],
    fr: ['france', 'paris', 'lyon', 'marseille', 'francais', 'toulouse', 'bordeaux', 'lille', 'madeinfrance', 'fr33'],
    be: ['belgique', 'belgium', 'bruxelles', 'brussels', 'liege', 'anvers', 'gand', 'belge', 'madeinbelgium'],
    ca: ['canada', 'montreal', 'toronto', 'quebec', 'ottawa', 'vancouver', 'canadien', 'calgary', 'madeincanada'],
    us: ['usa', 'america', 'newyork', 'losangeles', 'chicago', 'houston', 'miami', 'atlanta', 'american', 'madeinusa']
  };
  var HS_REGION_LIST = ['cd', 'af', 'wd'].concat(Object.keys(HS_REGIONS).filter(function (k) { return ['cd', 'af', 'wd'].indexOf(k) < 0; }));
  function regionLabel(k) { return T['hs_r_' + k] ? tr('hs_r_' + k) : regionName(k.toUpperCase()); }
  function shuf(a, seed) {
    var r = a.slice(); if (!seed) return r;
    var x = seed * 9301 + 49297;
    for (var i = r.length - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; var j = Math.floor(x / 233280 * (i + 1)), t = r[i]; r[i] = r[j]; r[j] = t; }
    return r;
  }
  var HS_PLATFORMS = { instagram: 30, tiktok: 8, facebook: 5, x: 3, youtube: 15, linkedin: 5 };
  var HS_PLATFORM_NAME = { instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', x: 'X', youtube: 'YouTube', linkedin: 'LinkedIn' };
  function slugTag(s) { return stripToBase(String(s || '')).replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  /* Renvoie la liste complète des idées, classées de la plus utile à la moins utile (sans doublon). */
  function makeTags(keyword, niche, region, city, seed) {
    var words = String(keyword || '').split(/[\s,;]+/).map(slugTag).filter(Boolean), joined = words.join(''), c = slugTag(city), out = [], seen = {};
    function add(x) { x = slugTag(x); if (x && x.length <= 40 && !seen[x]) { seen[x] = 1; out.push('#' + x); } }
    if (joined) {
      add(joined);
      if (words.length > 1) words.forEach(function (w) { if (w.length > 2) add(w); });
      ['officiel', 'life', 'tips', 'pro', 'shop', region === 'cd' ? 'rdc' : region === 'af' ? 'africa' : (region === 'wd' ? 'world' : region)].forEach(function (suf) { add(joined + suf); });
    }
    if (c) { add(c); add(c + 'life'); add(c + 'officiel'); if (joined) add(joined + c); }
    var pack = shuf(HS_PACKS[niche] || HS_PACKS.general, seed), reg = shuf(HS_REGIONS[region] || HS_REGIONS.cd, seed);
    pack.slice(0, 8).forEach(add); reg.slice(0, 6).forEach(add); pack.slice(8).forEach(add); reg.slice(6).forEach(add);
    shuf(HS_PACKS.general, seed).forEach(add);
    return out.slice(0, 48);
  }
  /* ---------------------------------------------------------------- carte « hashtags » : même mise en page que l'exemple « 13 hashtags for Reels »
     (fond noir, tuiles numérotées sur 2 colonnes, # en couleurs, titre blanc + mot orange, pied de carte avec bouton). Mesures prises sur l'image d'exemple (736 px de large). */
  var HC = { S: 1080 / 736, BG: '#0b0a0f', TILE: '#1b1a22', TILEB: '#242328', ACC: '#ff6326', NUM: '#a3a2aa', COLS: ['#ff6326', '#e0245e', '#9584fa', '#ffa8ff', '#10b883', '#fbb143'] };
  var HC_ACCENT = { instagram: 'Reels', tiktok: 'TikTok', facebook: 'Facebook', x: 'X', youtube: 'Shorts', linkedin: 'LinkedIn' };
  var hcFontP = null;
  function hcFonts() {
    if (hcFontP) return hcFontP;
    if (!(root.FontFace && root.document && document.fonts)) { hcFontP = Promise.resolve(); return hcFontP; }
    var jobs = [['CNHC Black', 'cn-f-archivoblack.woff', '400'], ['CNHC Sans', 'cn-f-mont-500.woff', '500'], ['CNHC Sans', 'cn-f-mont-800.woff', '800']].map(function (f) {
      return new FontFace(f[0], 'url(/' + f[1] + ') format("woff")', { weight: f[2] }).load().then(function (ff) { document.fonts.add(ff); }, function () { /* police du téléphone */ });
    });
    hcFontP = Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 3500); })]).then(function () { /* prêt */ });
    return hcFontP;
  }
  /* Texte avec espace entre les lettres (même résultat sur tous les téléphones) ; renvoie la largeur. */
  function hcSpaced(c, text, x, y, sp, draw) {
    var w = 0, i, cw;
    for (i = 0; i < text.length; i++) { cw = c.measureText(text[i]).width; if (draw) c.fillText(text[i], x + w, y); w += cw + (i < text.length - 1 ? sp : 0); }
    return w;
  }
  function hcRound(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  /* d = { tags[], brand, badge, forw, accent, sub (avec {0}), label, save1, save2, url, btn } */
  function drawHashCard(d) {
    var s = HC.S, W = 1080, tags = d.tags || [], n = tags.length, i, c, cv = document.createElement('canvas');
    var pitch = 97.17, th = 83, gap = 13, X0 = 31, X1 = 704, FULL = X1 - X0, CW = 331;
    var SANS = '"CNHC Sans","Montserrat","Helvetica Neue",Arial,sans-serif', TXT = 'Arial,"Liberation Sans",Helvetica,Roboto,sans-serif', BLK = '"CNHC Black","Archivo Black","Arial Black",Impact,sans-serif';
    cv.width = W; cv.height = 1620; c = cv.getContext('2d');
    /* titre : taille réglée pour que « 13 hashtags » mesure comme dans l'exemple */
    c.font = '400 100px ' + BLK; var tw100 = c.measureText(n + ' hashtags').width || 600, tsize = Math.min(397 * s / (c.measureText('13 hashtags').width || 600) * 100, 408 * s / tw100 * 100);
    /* phrase d'explication (le groupe « N hashtags » est en gras), à la ligne si besoin */
    var subSize = 16.2 * s, parts = String(d.sub || '').split('{0}'), cnt = n + ' hashtags', words = [];
    function pushWords(t, b) { String(t).split(/\s+/).filter(Boolean).forEach(function (w) { words.push({ t: w, b: b }); }); }
    pushWords(parts[0], false); if (parts.length > 1) { pushWords(cnt, true); pushWords(parts.slice(1).join(' '), false); }
    var lines = [], cur = [], curW = 0, maxW = FULL * s, spw;
    c.font = '400 ' + subSize + 'px ' + TXT; spw = c.measureText(' ').width;
    words.forEach(function (w) {
      c.font = (w.b ? '700 ' : '400 ') + subSize + 'px ' + TXT; var ww = c.measureText(w.t).width;
      if (cur.length && curW + spw + ww > maxW) { lines.push(cur); cur = []; curW = 0; }
      cur.push({ t: w.t, b: w.b, w: ww }); curW += (cur.length > 1 ? spw : 0) + ww;
    });
    if (cur.length) lines.push(cur);
    var shift = (Math.max(1, lines.length) - 1) * 23;
    var rows = Math.max(1, Math.ceil(n / 2)), top = 292 + shift, bottom = top + (rows - 1) * pitch + th;
    var Hr = Math.max(bottom + 146, 760), H = Math.round(Hr * s);
    cv.height = H; c = cv.getContext('2d');
    c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    /* fond + deux halos très discrets (rouge en haut à droite, orange en bas à gauche) */
    c.fillStyle = HC.BG; c.fillRect(0, 0, W, H);
    var g = c.createRadialGradient(W, 30 * s, 0, W, 30 * s, 520 * s); g.addColorStop(0, 'rgba(225,29,72,0.115)'); g.addColorStop(1, 'rgba(225,29,72,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(0, H, 0, 0, H, 560 * s); g.addColorStop(0, 'rgba(255,99,38,0.10)'); g.addColorStop(1, 'rgba(255,99,38,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    /* nom en haut à gauche + étiquette en haut à droite */
    c.fillStyle = '#ffffff'; c.font = '500 100px ' + SANS; var bw100 = c.measureText(d.brand).width || 100, bsize = Math.min(24.6 * s, 230 * s / bw100 * 100);
    c.font = '500 ' + bsize + 'px ' + SANS; c.fillText(d.brand, X0 * s, 47.5 * s);
    c.strokeStyle = '#ffffff'; c.lineWidth = 0.7 * s; c.strokeText(d.brand, X0 * s, 47.5 * s);
    var bs = 8.9 * s, bsp = 1.5 * s; c.font = '800 ' + bs + 'px ' + SANS;
    var bt = String(d.badge || '').toUpperCase(), btw = hcSpaced(c, bt, 0, 0, bsp, false), pw = btw + 25 * s, px = X1 * s - pw;
    c.fillStyle = 'rgba(255,99,38,0.15)'; hcRound(c, px, 32 * s, pw, 22 * s, 11 * s); c.fill();
    c.strokeStyle = 'rgba(255,99,38,0.32)'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = HC.ACC; hcSpaced(c, bt, px + 12.5 * s, 46.4 * s, bsp, true);
    /* titre en deux lignes */
    c.font = '400 ' + tsize + 'px ' + BLK; if ('letterSpacing' in c) c.letterSpacing = (-0.6 * s) + 'px';
    function heavy(txt, x, y, col, sz) { c.fillStyle = col; c.strokeStyle = col; c.lineWidth = sz * 0.034; c.fillText(txt, x, y); c.strokeText(txt, x, y); }
    heavy(n + ' hashtags', X0 * s, 147 * s, '#ffffff', tsize);
    var l2a = String(d.forw || '') + ' ', l2b = String(d.accent || '') + '.', size2 = tsize, w2;
    c.font = '400 ' + size2 + 'px ' + BLK; w2 = c.measureText(l2a + l2b).width;
    if (w2 > FULL * s) { size2 = size2 * FULL * s / w2; c.font = '400 ' + size2 + 'px ' + BLK; w2 = c.measureText(l2a + l2b).width; }
    heavy(l2a, X0 * s, 203 * s, '#ffffff', size2); var wa = c.measureText(l2a).width;
    heavy(l2b, X0 * s + wa, 203 * s, HC.ACC, size2);
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    /* explication */
    lines.forEach(function (ln, li) {
      var xx = X0 * s;
      ln.forEach(function (w, wi) {
        c.font = (w.b ? '700 ' : '400 ') + subSize + 'px ' + TXT; c.fillStyle = w.b ? '#ffffff' : 'rgba(255,255,255,0.86)';
        c.fillText(w.t, xx, (237 + li * 23) * s); xx += w.w + spw;
      });
    });
    /* « TENDANCES DU JOUR » + filet */
    c.font = '800 ' + 11 * s + 'px ' + SANS; c.fillStyle = HC.ACC;
    var lw = hcSpaced(c, String(d.label || '').toUpperCase(), X0 * s + 1, (276 + shift) * s, 2.75 * s, true);
    c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(X0 * s + lw + 12 * s, (271.6 + shift) * s, (X1 - X0) * s - lw - 12 * s, Math.max(1, 1.2 * s * 0.8));
    /* tuiles numérotées */
    for (i = 0; i < n; i++) {
      var full = (i === n - 1) && (n % 2 === 1), col = i % 2, row = Math.floor(i / 2), tx = X0 + (full ? 0 : col * (CW + gap)), tw = full ? FULL : CW, ty = top + row * pitch;
      c.fillStyle = HC.TILE; hcRound(c, tx * s, ty * s, tw * s, th * s, 16 * s); c.fill();
      c.strokeStyle = HC.TILEB; c.lineWidth = Math.max(1, s * 0.85); c.stroke();
      c.fillStyle = HC.NUM; c.font = '400 ' + 15 * s + 'px ' + BLK; hcSpaced(c, ('0' + (i + 1)).slice(-2), (tx + 24) * s, (ty + 46.5) * s, 0.9 * s, true);
      var raw = String(tags[i] || '').replace(/^#/, ''), size = 28.4 * s, avail = (tw - 68 - 7) * s, hw;
      c.font = '400 ' + size + 'px ' + BLK; hw = c.measureText('#').width;
      var textW = c.measureText(raw).width;
      if (hw + textW > avail) { size = Math.max(10 * s, size * avail / (hw + textW)); c.font = '400 ' + size + 'px ' + BLK; hw = c.measureText('#').width; }
      c.lineWidth = size * 0.018;
      c.fillStyle = c.strokeStyle = HC.COLS[i % HC.COLS.length]; c.fillText('#', (tx + 68) * s, (ty + 51.5) * s); c.strokeText('#', (tx + 68) * s, (ty + 51.5) * s);
      c.fillStyle = c.strokeStyle = '#ffffff'; c.fillText(raw, (tx + 68) * s + hw, (ty + 51.5) * s); c.strokeText(raw, (tx + 68) * s + hw, (ty + 51.5) * s);
    }
    /* pied de carte */
    var fy = Hr - 82;
    c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(X0 * s, fy * s, FULL * s, Math.max(1, 1.2 * s * 0.8));
    c.font = '800 ' + 16.2 * s + 'px ' + SANS; c.fillStyle = '#ffffff'; var s1 = String(d.save1 || ''), wv = c.measureText(s1).width;
    c.fillText(s1, X0 * s, (fy + 31) * s); c.fillStyle = HC.ACC; c.fillText(String(d.save2 || ''), X0 * s + wv, (fy + 31) * s);
    c.font = '800 ' + 9.2 * s + 'px ' + SANS; c.fillStyle = '#7e7d86'; hcSpaced(c, String(d.url || '').toUpperCase(), X0 * s, (fy + 46) * s, 1.2 * s, true);
    /* bouton orange avec flèche */
    c.font = '800 ' + 12.6 * s + 'px ' + SANS; var btx = String(d.btn || ''), btw2 = c.measureText(btx).width, bw = 20 + btw2 / s + 9 + 18 + 17, bx = X1 - bw, by = fy + 15, bh = 36;
    c.save(); c.shadowColor = 'rgba(255,99,38,0.38)'; c.shadowBlur = 20 * s; c.shadowOffsetY = 6 * s;
    g = c.createLinearGradient(bx * s, 0, X1 * s, 0); g.addColorStop(0, '#ff6326'); g.addColorStop(1, '#e64a12'); c.fillStyle = g; hcRound(c, bx * s, by * s, bw * s, bh * s, bh / 2 * s); c.fill(); c.restore();
    c.fillStyle = '#ffffff'; c.fillText(btx, (bx + 20) * s, (by + 22.2) * s);
    var ccx = (X1 - 17 - 9) * s, ccy = (by + bh / 2) * s;
    c.fillStyle = 'rgba(0,0,0,0.17)'; c.beginPath(); c.arc(ccx, ccy, 9 * s, 0, 6.2832); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 1.3 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(ccx - 3.6 * s, ccy); c.lineTo(ccx + 3.6 * s, ccy); c.moveTo(ccx + 1.2 * s, ccy - 2.6 * s); c.lineTo(ccx + 3.8 * s, ccy); c.lineTo(ccx + 1.2 * s, ccy + 2.6 * s); c.stroke();
    return cv;
  }

  builders.hash = function (body) {
    var saved = store.get('cn_tb_hs_opt', {}) || {};
    var o = { niche: HS_PACKS[saved.niche] ? saved.niche : 'general', region: HS_REGIONS[saved.region] ? saved.region : 'cd', plat: HS_PLATFORMS[saved.plat] ? saved.plat : 'instagram', seed: 0,
      tone: ['warm', 'pro', 'insp', 'promo'].indexOf(saved.tone) >= 0 ? saved.tone : 'warm', len: ['s', 'm', 'l'].indexOf(saved.len) >= 0 ? saved.len : 'm', wt: saved.wt !== false, cs: 0 };
    var cand = [], sel = {};
    var HC_COUNTS = [6, 9, 13, 16, 20];
    var hcs = store.get('cn_tb_hs_card', {}) || {}; if (typeof hcs !== 'object') hcs = {};
    o.hn = HC_COUNTS.indexOf(hcs.n) >= 0 ? hcs.n : 13; o.hedit = false;
    var hcLast = null, hcTok = 0, hcTimer = null;
    function nicheLabel(k) { return T['n_' + k] ? tr('n_' + k) : ctx.t('n_' + k); }
    body.innerHTML =
      '<div class="mp-field"><label for="tbh-kw">' + esc(ctx.t('hs_kw')) + '</label><input type="text" id="tbh-kw" class="text-input" maxlength="40" autocomplete="off"></div>' +
      '<div class="mp-two"><div class="mp-field"><label for="tbh-niche">' + esc(ctx.t('hs_niche')) + '</label><select id="tbh-niche" class="text-input">' +
      HS_NICHES.map(function (k) { return '<option value="' + k + '"' + (k === o.niche ? ' selected' : '') + '>' + esc(nicheLabel(k)) + '</option>'; }).join('') + '</select></div>' +
      '<div class="mp-field"><label for="tbh-city">' + esc(tr('hs_city')) + '</label><input type="text" id="tbh-city" class="text-input" maxlength="30" autocomplete="off"></div></div>' +
      '<div class="mp-field"><label for="tbh-reg">' + esc(tr('hs_region')) + '</label><select id="tbh-reg" class="text-input">' +
      HS_REGION_LIST.map(function (k) { return '<option value="' + k + '"' + (k === o.region ? ' selected' : '') + '>' + esc(regionLabel(k)) + '</option>'; }).join('') + '</select></div>' +
      '<div class="mp-field"><label>' + esc(tr('hs_platform')) + '</label><div class="tb-seg sm" id="tbh-plat"></div></div>' +
      '<div id="tbh-cardbox"></div><div id="tbh-out" aria-live="polite"></div><div id="tbh-cap" class="tb-cap"></div><div id="tbh-saved"></div>';
    var kw = q(body, '#tbh-kw'), city = q(body, '#tbh-city'), niche = q(body, '#tbh-niche'), out = q(body, '#tbh-out');
    function limit() { return HS_PLATFORMS[o.plat]; }
    /* ---- carte à partager (même modèle que l'exemple « 13 hashtags for Reels ») ---- */
    function hcText(k) { var v = hcs[k]; return typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : ''; }
    function hcDefaults() {
      return { brand: 'coeurnoh', badge: tr('hc_badge'), accent: HC_ACCENT[o.plat] || 'Reels', url: 'coeurnohuniverse.com', btn: tr('hc_btn') };
    }
    function hcData() {
      var d = hcDefaults(), tags = chosen().slice(0, o.hn);
      return { tags: tags, brand: hcText('brand') || d.brand, badge: hcText('badge') || d.badge, forw: tr('hc_for'), accent: hcText('accent') || d.accent, sub: tr('hc_sub'), label: tr('hc_label'), save1: tr('hc_save1'), save2: tr('hc_save2'), url: hcText('url') || d.url, btn: hcText('btn') || d.btn };
    }
    function paintCardBox() {
      var box = q(body, '#tbh-cardbox'); if (!box) return; var d = hcDefaults();
      function fld(k, key) { return '<div class="mp-field"><label for="tbh-cf-' + k + '">' + esc(tr(key)) + '</label><input type="text" id="tbh-cf-' + k + '" data-hcf="' + k + '" class="text-input" maxlength="40" autocomplete="off" placeholder="' + esc(d[k]) + '" value="' + esc(hcs[k] || '') + '"></div>'; }
      box.innerHTML = '<div class="tb-card"><h4>' + esc(tr('hc_title')) + '</h4><p class="mp-hint" style="margin:0 0 4px">' + esc(tr('hc_hint')) + '</p>' +
        '<div class="tb-cardprev" id="tbh-cprev"><canvas id="tbh-cv" width="540" height="810" role="img" aria-label="' + esc(tr('hc_title')) + '"></canvas></div>' +
        '<div class="mp-field"><label>' + esc(tr('hc_count')) + '</label><div class="tb-seg sm" id="tbh-cn">' + HC_COUNTS.map(function (v) { return '<button type="button" data-hcn="' + v + '" class="' + (v === o.hn ? 'on' : '') + '" aria-pressed="' + (v === o.hn) + '">' + v + '</button>'; }).join('') + '</div></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" id="tbh-cdl">' + esc(tr('hc_dl')) + '</button><button type="button" class="btn btn-outline" id="tbh-csh">' + esc(tr('hc_sh')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="tb-mini alt" id="tbh-cedit" aria-expanded="' + o.hedit + '">' + esc(tr('hc_edit')) + '</button></div>' +
        (o.hedit ? '<div class="tb-cfields">' + fld('brand', 'hc_f_brand') + fld('badge', 'hc_f_badge') + fld('accent', 'hc_f_acc') + fld('url', 'hc_f_url') + fld('btn', 'hc_f_btn') + '<button type="button" class="tb-mini alt" id="tbh-creset">' + esc(tr('hc_reset')) + '</button></div>' : '') + '</div>';
      renderCard();
    }
    function renderCard() {
      clearTimeout(hcTimer);
      hcTimer = setTimeout(function () {
        var my = ++hcTok, d = hcData(), prev = q(body, '#tbh-cprev'); if (!prev) return;
        if (!d.tags.length) { prev.classList.add('is-empty'); prev.innerHTML = esc(tr('hc_none')); hcLast = null; return; }
        hcFonts().then(function () {
          if (my !== hcTok || !body.isConnected) return;
          var cv = drawHashCard(d); hcLast = cv;
          var pv = q(body, '#tbh-cv');
          if (!pv) { prev.classList.remove('is-empty'); prev.innerHTML = '<canvas id="tbh-cv" role="img" aria-label="' + esc(tr('hc_title')) + '"></canvas>'; pv = q(body, '#tbh-cv'); }
          prev.classList.remove('is-empty');
          var pw = 720, ph = Math.round(cv.height * pw / cv.width); pv.width = pw; pv.height = ph;
          var pc = pv.getContext('2d'); pc.imageSmoothingQuality = 'high'; pc.drawImage(cv, 0, 0, pw, ph);
        });
      }, 60);
    }
    function cardBlob(cb) {
      var d = hcData(); if (!d.tags.length) { ctx.toast(tr('hc_none')); return; }
      hcFonts().then(function () { drawHashCard(d).toBlob(function (b) { if (b) cb(b, 'coeurnoh-hashtags.png'); }, 'image/png'); });
    }
    function paintSegs() {
      q(body, '#tbh-plat').innerHTML = Object.keys(HS_PLATFORMS).map(function (p) { return '<button type="button" data-plat="' + p + '" class="' + (p === o.plat ? 'on' : '') + '">' + HS_PLATFORM_NAME[p] + ' · ' + HS_PLATFORMS[p] + '</button>'; }).join('');
    }
    function chosen() { return cand.filter(function (t) { return sel[t]; }); }
    function regenerate() {
      store.set('cn_tb_hs_opt', o);
      cand = makeTags(kw.value, o.niche, o.region, city.value, o.seed); sel = {};
      cand.slice(0, limit()).forEach(function (t) { sel[t] = 1; });
      paintOut();
    }
    function paintOut() {
      var n = chosen().length;
      out.innerHTML = '<div class="tb-tags">' + cand.map(function (t) { return '<button type="button" class="tb-tag' + (sel[t] ? ' on' : '') + '" data-tag="' + esc(t) + '" aria-pressed="' + (!!sel[t]) + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
        '<p class="mp-hint"><b>' + esc(tr('hs_sel', n, limit())) + '</b> — ' + esc(tr('hs_tip', limit())) + '</p>' +
        '<div class="mp-actions"><button type="button" class="btn btn-primary" id="tbh-copy">' + esc(tr('hs_copy_sel')) + '</button>' +
        '<button type="button" class="btn btn-outline" id="tbh-all">' + esc(ctx.t('hs_copy_all')) + '</button></div>' +
        '<div class="mp-field"><label for="tbh-own">' + esc(tr('hs_add')) + '</label><div class="tb-add"><input type="text" id="tbh-own" class="text-input" maxlength="40" autocomplete="off" autocapitalize="off" placeholder="#"><button type="button" class="tb-mini" id="tbh-addb">' + esc(tr('hs_add_btn')) + '</button></div></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-outline" id="tbh-col">' + esc(tr('hs_copy_col')) + '</button><button type="button" class="btn btn-outline" id="tbh-shuffle">' + esc(tr('hs_shuffle')) + '</button></div>' +
        '<div class="mp-actions"><button type="button" class="btn btn-outline" id="tbh-save">' + esc(tr('hs_save')) + '</button></div>';
      paintSaved();
      paintCaps();
      renderCard();
    }
    var capFail = false, capList = [];
    function paintCaps() {
      var box = q(body, '#tbh-cap'); if (!box) return;
      var head = '<h4>' + esc(tr('hs_cap')) + '</h4><p class="mp-hint" style="margin:0 0 8px">' + esc(tr('hs_cap_hint')) + '</p>' +
        '<div class="mp-field"><label>' + esc(tr('hs_tone')) + '</label><div class="tb-seg sm" id="tbh-tone">' + ['warm', 'pro', 'insp', 'promo'].map(function (t) { return '<button type="button" data-tone="' + t + '" class="' + (t === o.tone ? 'on' : '') + '">' + esc(tr('hs_tone_' + t)) + '</button>'; }).join('') + '</div></div>' +
        '<div class="mp-field"><label>' + esc(tr('hs_len')) + '</label><div class="tb-seg sm" id="tbh-len">' + ['s', 'm', 'l'].map(function (t) { return '<button type="button" data-len="' + t + '" class="' + (t === o.len ? 'on' : '') + '">' + esc(tr('hs_len_' + t)) + '</button>'; }).join('') + '</div></div>' +
        '<label class="tb-chk"><input type="checkbox" id="tbh-wt"' + (o.wt ? ' checked' : '') + '><span>' + esc(tr('hs_cap_tags')) + '</span></label>';
      if (!root.CNCaptions) { capList = []; box.innerHTML = head + (capFail ? '<p class="mp-hint">' + esc(tr('hs_cap_fail')) + '</p>' : ''); return; }
      capList = root.CNCaptions.make({ lang: ctx.lang, tone: o.tone, len: o.len, topic: kw.value.trim() || (o.niche !== 'general' ? nicheLabel(o.niche) : ''), city: city.value, platform: o.plat, tags: o.wt ? chosen() : [], seed: o.cs, count: 3 });
      box.innerHTML = head + capList.map(function (v, i) {
        return '<div class="tb-cap-t">' + esc(v.text) + '</div><div class="tb-cap-m"><span>' + esc(tr('hs_cap_count', v.chars, v.limit)) + '</span><button type="button" class="tb-mini" data-capcopy="' + i + '">' + esc(tr('hs_cap_copy')) + '</button></div>';
      }).join('') + '<div class="mp-actions" style="margin-top:10px"><button type="button" class="btn btn-outline" id="tbh-capmore">' + esc(tr('hs_cap_more')) + '</button></div>';
    }
    function loadCaps() {
      paintCaps();
      if (root.CNCaptions) return;
      ensureScript('captions-pro.js?v=20261216', function () { return !!root.CNCaptions; }).then(function () { if (body.isConnected) paintCaps(); }, function () { capFail = true; if (body.isConnected) paintCaps(); });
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
      if ((a = b.getAttribute('data-plat'))) { o.plat = a; paintSegs(); regenerate(); paintCardBox(); }
      else if ((a = b.getAttribute('data-hcn'))) { o.hn = +a; hcs.n = o.hn; store.set('cn_tb_hs_card', hcs); paintCardBox(); }
      else if (b.id === 'tbh-cdl') cardBlob(function (blob, name) { saveBlob(blob, name); });
      else if (b.id === 'tbh-csh') cardBlob(function (blob, name) { shareBlob(blob, name, ''); });
      else if (b.id === 'tbh-cedit') { o.hedit = !o.hedit; paintCardBox(); }
      else if (b.id === 'tbh-creset') { hcs = { n: o.hn }; store.set('cn_tb_hs_card', hcs); paintCardBox(); }
      else if ((a = b.getAttribute('data-tag'))) {
        if (sel[a]) delete sel[a]; else if (chosen().length >= limit()) { ctx.toast(tr('hs_tip', limit())); return; } else sel[a] = 1;
        paintOut();
      }
      else if (b.id === 'tbh-copy') { var c = chosen(); if (c.length) copy(c.join(' '), b); }
      else if (b.id === 'tbh-all') copy(cand.join(' '), b);
      else if ((a = b.getAttribute('data-tone'))) { o.tone = a; store.set('cn_tb_hs_opt', o); paintCaps(); }
      else if ((a = b.getAttribute('data-len'))) { o.len = a; store.set('cn_tb_hs_opt', o); paintCaps(); }
      else if (b.id === 'tbh-capmore') { o.cs = (o.cs + 1) % 997; paintCaps(); }
      else if ((a = b.getAttribute('data-capcopy'))) { var cv = capList[+a]; if (cv) copy(cv.text, b); }
      else if (b.id === 'tbh-col') { var c2 = chosen(); if (c2.length) copy(c2.join('\n'), b); }
      else if (b.id === 'tbh-shuffle') { o.seed = (o.seed + 1) % 997; regenerate(); }
      else if (b.id === 'tbh-addb') {
        var own = q(body, '#tbh-own'), tag = slugTag(own.value); if (!tag) return;
        var full = '#' + tag; if (cand.indexOf(full) < 0) cand.unshift(full);
        if (chosen().length < limit()) sel[full] = 1; own.value = ''; paintOut();
      }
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
    on(body, 'input', function (ev) { var k = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-hcf'); if (!k) return; hcs[k] = String(ev.target.value).slice(0, 40); store.set('cn_tb_hs_card', hcs); renderCard(); });
    on(body, 'change', function (ev) { if (ev.target && ev.target.id === 'tbh-wt') { o.wt = !!ev.target.checked; store.set('cn_tb_hs_opt', o); paintCaps(); } });
    on(niche, 'change', function () { o.niche = niche.value; o.seed = 0; regenerate(); });
    on(q(body, '#tbh-reg'), 'change', function (ev) { o.region = ev.target.value; o.seed = 0; regenerate(); });
    paintSegs(); paintCardBox(); regenerate(); loadCaps();
  };

  /* ---------------------------------------------------------------- studio de design (fichier chargé à la demande) */
  var DESIGN_SRC = 'design-pro.js?v=20261228';
  function loadDesign() { return ensureScript(DESIGN_SRC, function () { return !!(root.CNDesign && root.CNDesign.mountStudio); }); }
  function openDesign(body, kind, fallback) {
    var withToggle = kind === 'bio';
    var m = withToggle && store.get('cn_tb_bio_mode2', 'img') === 'txt' ? 'txt' : 'img';
    body.innerHTML = (withToggle ? '<div class="tb-card"><div class="tb-seg" id="tbd-mode" role="group"></div><p class="mp-hint">' + esc(tr('ds_bio_hint')) + '</p></div>' : '') +
      '<div id="tbd-host"><p class="mp-hint">' + esc(tr('ds_load')) + '</p></div>';
    var host = q(body, '#tbd-host'), token = 0;
    function paintMode() {
      if (!withToggle) return;
      q(body, '#tbd-mode').innerHTML = [['img', 'ds_img'], ['txt', 'ds_txt']].map(function (r) { return '<button type="button" data-dm="' + r[0] + '" class="' + (m === r[0] ? 'on' : '') + '" aria-pressed="' + (m === r[0]) + '">' + esc(tr(r[1])) + '</button>'; }).join('');
    }
    function paint() {
      var my = ++token; paintMode();
      if (m === 'txt') { host.innerHTML = ''; fallback(host); return; }
      host.innerHTML = '<p class="mp-hint">' + esc(tr('ds_load')) + '</p>';
      loadDesign().then(function () {
        if (my !== token || !host.isConnected) return;
        host.innerHTML = '';
        root.CNDesign[withToggle ? 'mountBio' : 'mountStudio'](host, { ctx: ctx, h: { esc: esc, store: store, saveBlob: saveBlob, shareBlob: shareBlob, copy: copy } });
      }, function () {
        if (my !== token || !host.isConnected) return;
        host.innerHTML = '<p class="mp-hint">' + esc(tr('ds_fail')) + '</p><div id="tbd-fb"></div>'; fallback(q(host, '#tbd-fb'));
      });
    }
    on(body, 'click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-dm]') : null;
      if (!b || !body.contains(b)) return;
      m = b.getAttribute('data-dm'); store.set('cn_tb_bio_mode2', m); paint();
    });
    paint();
  }
  /* ================================================================ LIENS DE CONTACT (module contact-links.js, chargé à la demande) */
  function loadContact() {
    return ensureScript('contact-links.js?v=20261217', function () { return !!(root.CNContact && root.CNContact.mount); });
  }
  builders.wa = function (body) {
    body.innerHTML = '<p class="mp-hint">' + esc(tr('ds_load')) + '</p>';
    var host = document.createElement('div');
    loadContact().then(function () {
      if (!body.isConnected) return;
      body.innerHTML = ''; body.appendChild(host);
      root.CNContact.mount(host, {
        esc: esc, lang: ctx.lang, store: store, copy: copy, shareText: shareText, t: ctx.t, svg: ctx.svg, toast: ctx.toast,
        phoneHtml: phoneHtml, phoneInit: phoneInit, readPhone: readPhone,
        openQr: function (link) { root.CNToolbox.pendingQr = { text: link }; if (ctx.openTool) ctx.openTool('qr'); }
      });
    }, function () {
      if (!body.isConnected) return;
      body.innerHTML = '<p class="mp-hint">' + esc(tr('ds_fail')) + '</p><div id="tbw-fb"></div>'; builders.waOld(q(body, '#tbw-fb'));
    });
  };
  builders.font = function (body) { openDesign(body, 'bio', builders.fontText); };
  builders.meme = function (body) { openDesign(body, 'poster', builders.memeOld); };

  /* ---------------------------------------------------------------- point d'entrée */
  var api = {
    pendingQr: null,
    has: function (id) { return !!builders[id]; },
    /* carte « hashtags » (réutilisable) : renvoie un canvas prêt à enregistrer */
    hashCard: function (data) { return hcFonts().then(function () { return drawHashCard(data); }); },
    build: function (id, body, c) {
      if (!builders[id] || !body) return false;
      c = c || {};
      ctx.lang = LANGS.indexOf(c.lang) >= 0 ? c.lang : 'fr';
      ctx.t = c.t || ctx.t; ctx.toast = c.toast || ctx.toast; ctx.svg = c.svg || ctx.svg; ctx.getUser = c.getUser || ctx.getUser; ctx.openTool = c.openTool || null;
      injectCss();
      /* Chaque ouverture reçoit son propre conteneur : les écouteurs et minuteries d'un outil précédent disparaissent avec lui
         (le conteneur de l'application est le même pour tous les outils et ne serait jamais vidé de ses anciens écouteurs). */
      var host = body;
      if (body.ownerDocument && body.ownerDocument.createElement && body.appendChild) {
        body.innerHTML = '';
        host = body.ownerDocument.createElement('div'); host.className = 'tb-tool'; body.appendChild(host);
      }
      builders[id](host);
      return true;
    },
    _t: { glyphOk: glyphOk, shownStyles: shownStyles, styleText: styleText, fullNumber: fullNumber, makeTags: makeTags, FSTYLES: FS, DECORS: DECORS, FS_FRAMES: FS_FRAMES, applyCase: applyCase, arrange: arrange, composeBio: composeBio, ibanOk: ibanOk, cryptoUri: cryptoUri, toUnits: toUnits, ADDR_RE: ADDR_RE, coinFamily: coinFamily, CDATA: CDATA, norm: norm, TZ_C: TZ_C, FX_SOURCES: FX_SOURCES, T: T, LANGS: LANGS, COUNTRIES: COUNTRIES, qrSvg: qrSvg, wifiEsc: wifiEsc, contrast: contrast }
  };
  root.CNToolbox = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
