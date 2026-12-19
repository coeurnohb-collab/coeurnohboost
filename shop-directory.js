/* Annuaire des vendeurs de la Boutique — chargé seulement quand la personne ouvre l'onglet « Vendeurs ».
   - Les données viennent du serveur (action shop_directory) : uniquement des champs PUBLICS (nom de boutique, pays, ville, catégories, logo, couverture).
   - « En ligne » est calculé par le serveur d'après la présence réelle ; jamais pour une personne qui a choisi d'être discrète.
   - Aucune écriture ici : la boutique se présente depuis « Ma boutique » → « Contacts et paiement ». */
(function (root) {
  'use strict';
  var U = {
    title: ['Annuaire des vendeurs', 'Seller directory', 'Directorio de vendedores', 'Elenco dei venditori', 'Diretório de vendedores', 'Verkäuferverzeichnis', 'Orodha ya wauzaji', 'Lisiti ya batekisi'],
    sub: ['Trouve une boutique par son nom, son pays ou sa catégorie, puis contacte le vendeur directement.', 'Find a shop by name, country or category, then contact the seller directly.', 'Encuentra una tienda por nombre, país o categoría y contacta directamente con el vendedor.', 'Trova un negozio per nome, paese o categoria e contatta direttamente il venditore.', 'Encontra uma loja pelo nome, país ou categoria e contacta diretamente o vendedor.', 'Finde einen Shop nach Name, Land oder Kategorie und kontaktiere den Verkäufer direkt.', 'Tafuta duka kwa jina, nchi au aina, kisha wasiliana na muuzaji moja kwa moja.', 'Zwa ndako na nkombo, ekolo to lolenge, sima kosolola na motekisi mbala moko.'],
    ph: ['Nom de boutique, ville…', 'Shop name, city…', 'Nombre de tienda, ciudad…', 'Nome del negozio, città…', 'Nome da loja, cidade…', 'Shopname, Stadt…', 'Jina la duka, mji…', 'Nkombo ya ndako, engumba…'],
    clear_q: ['Effacer la recherche', 'Clear search', 'Borrar búsqueda', 'Cancella ricerca', 'Limpar pesquisa', 'Suche löschen', 'Futa utafutaji', 'Longola boluki'],
    country_all: ['Tous les pays', 'All countries', 'Todos los países', 'Tutti i paesi', 'Todos os países', 'Alle Länder', 'Nchi zote', 'Bikolo nyonso'],
    country_lbl: ['Pays', 'Country', 'País', 'Paese', 'País', 'Land', 'Nchi', 'Ekolo'],
    cat_all: ['Toutes', 'All', 'Todas', 'Tutte', 'Todas', 'Alle', 'Zote', 'Nyonso'],
    count_1: ['1 boutique', '1 shop', '1 tienda', '1 negozio', '1 loja', '1 Shop', 'duka 1', 'ndako 1'],
    count_n: ['{n} boutiques', '{n} shops', '{n} tiendas', '{n} negozi', '{n} lojas', '{n} Shops', 'maduka {n}', 'ndako {n}'],
    none_t: ['Aucune boutique trouvée', 'No shop found', 'No se encontró ninguna tienda', 'Nessun negozio trovato', 'Nenhuma loja encontrada', 'Kein Shop gefunden', 'Hakuna duka lililopatikana', 'Ndako moko te ezwami'],
    none_s: ['Essaie un autre mot, un autre pays ou une autre catégorie.', 'Try another word, country or category.', 'Prueba con otra palabra, país o categoría.', 'Prova un’altra parola, un altro paese o un’altra categoria.', 'Tenta outra palavra, outro país ou outra categoria.', 'Versuche ein anderes Wort, Land oder eine andere Kategorie.', 'Jaribu neno lingine, nchi nyingine au aina nyingine.', 'Meká liloba mosusu, ekolo mosusu to lolenge mosusu.'],
    reset: ['Effacer les filtres', 'Clear filters', 'Borrar filtros', 'Cancella filtri', 'Limpar filtros', 'Filter löschen', 'Futa vichujio', 'Longola bafiltre'],
    empty_t: ['L’annuaire se remplit', 'The directory is filling up', 'El directorio se está llenando', 'L’elenco si sta riempiendo', 'O diretório está a encher', 'Das Verzeichnis füllt sich', 'Orodha inajazwa', 'Lisiti ezali kotonda'],
    empty_s: ['Aucune boutique n’est encore présentée. Sois parmi les premiers : ajoute le nom, le pays et les contacts de ta boutique.', 'No shop has been presented yet. Be among the first: add your shop’s name, country and contacts.', 'Aún no hay ninguna tienda presentada. Sé de los primeros: añade el nombre, el país y los contactos de tu tienda.', 'Nessun negozio è ancora presentato. Sii tra i primi: aggiungi nome, paese e contatti del tuo negozio.', 'Ainda não há nenhuma loja apresentada. Sê dos primeiros: adiciona o nome, o país e os contactos da tua loja.', 'Noch ist kein Shop vorgestellt. Sei einer der Ersten: Trage Namen, Land und Kontakte deines Shops ein.', 'Bado hakuna duka lililowasilishwa. Kuwa miongoni mwa wa kwanza: weka jina, nchi na mawasiliano ya duka lako.', 'Ndako moko te emonisami naino. Zala na bato ya liboso : tia nkombo, ekolo mpe nzela ya kosolola ya ndako na yo.'],
    empty_btn: ['Présenter ma boutique', 'Present my shop', 'Presentar mi tienda', 'Presenta il mio negozio', 'Apresentar a minha loja', 'Meinen Shop vorstellen', 'Wasilisha duka langu', 'Monisa ndako na ngai'],
    login_t: ['Connecte-toi pour voir l’annuaire', 'Log in to see the directory', 'Inicia sesión para ver el directorio', 'Accedi per vedere l’elenco', 'Inicia sessão para ver o diretório', 'Melde dich an, um das Verzeichnis zu sehen', 'Ingia ili uone orodha', 'Kota mpo na komona lisiti'],
    login_btn: ['Se connecter', 'Log in', 'Iniciar sesión', 'Accedi', 'Iniciar sessão', 'Anmelden', 'Ingia', 'Kota'],
    err: ['Impossible de charger l’annuaire. Vérifie ta connexion.', 'Could not load the directory. Check your connection.', 'No se pudo cargar el directorio. Comprueba tu conexión.', 'Impossibile caricare l’elenco. Controlla la connessione.', 'Não foi possível carregar o diretório. Verifica a ligação.', 'Das Verzeichnis konnte nicht geladen werden. Prüfe deine Verbindung.', 'Imeshindwa kupakia orodha. Angalia muunganisho wako.', 'Lisiti ekoki kofungwama te. Tala entaneti na yo.'],
    retry: ['Réessayer', 'Retry', 'Reintentar', 'Riprova', 'Tentar de novo', 'Erneut versuchen', 'Jaribu tena', 'Meká lisusu'],
    loading: ['Chargement…', 'Loading…', 'Cargando…', 'Caricamento…', 'A carregar…', 'Wird geladen…', 'Inapakia…', 'Ezali kofungwama…'],
    more: ['Voir plus de boutiques', 'See more shops', 'Ver más tiendas', 'Vedi altri negozi', 'Ver mais lojas', 'Mehr Shops anzeigen', 'Tazama maduka zaidi', 'Tala ndako mosusu'],
    open: ['Voir la boutique', 'View shop', 'Ver tienda', 'Vedi negozio', 'Ver loja', 'Shop ansehen', 'Tazama duka', 'Tala ndako'],
    contact: ['Contacter', 'Contact', 'Contactar', 'Contatta', 'Contactar', 'Kontakt', 'Wasiliana', 'Kosolola'],
    online: ['En ligne', 'Online', 'En línea', 'Online', 'Online', 'Online', 'Mtandaoni', 'Na entaneti'],
    verified: ['Vendeur vérifié', 'Verified seller', 'Vendedor verificado', 'Venditore verificato', 'Vendedor verificado', 'Geprüfter Verkäufer', 'Muuzaji aliyethibitishwa', 'Motekisi andimami'],
    cta_t: ['Tu vends aussi ?', 'Do you sell too?', '¿Tú también vendes?', 'Vendi anche tu?', 'Também vendes?', 'Verkaufst du auch?', 'Je, wewe pia unauza?', 'Yo mpe ozali koteka?'],
    cta_s: ['Présente ta boutique ici : les clients te trouvent par pays et par catégorie.', 'Present your shop here: customers find you by country and category.', 'Presenta tu tienda aquí: los clientes te encuentran por país y categoría.', 'Presenta qui il tuo negozio: i clienti ti trovano per paese e categoria.', 'Apresenta aqui a tua loja: os clientes encontram-te por país e categoria.', 'Stelle deinen Shop hier vor: Kunden finden dich nach Land und Kategorie.', 'Wasilisha duka lako hapa: wateja wanakupata kwa nchi na aina.', 'Monisa ndako na yo awa : bayanoli bakozwa yo na ekolo mpe lolenge.'],
    adm_rm: ["Retirer de l’annuaire (admin)", "Remove from directory (admin)", "Quitar del directorio (admin)", "Rimuovi dall’elenco (admin)", "Remover do diretório (admin)", "Aus dem Verzeichnis entfernen (Admin)", "Ondoa kwenye orodha (msimamizi)", "Longola na lisiti (admin)"],
    adm_confirm: ["Retirer cette boutique de l’annuaire ? Ses articles restent en ligne.", "Remove this shop from the directory? Its items stay online.", "¿Quitar esta tienda del directorio? Sus artículos siguen en línea.", "Rimuovere questo negozio dall’elenco? I suoi articoli restano online.", "Remover esta loja do diretório? Os artigos continuam online.", "Diesen Shop aus dem Verzeichnis entfernen? Seine Artikel bleiben online.", "Ondoa duka hili kwenye orodha? Bidhaa zake zinabaki mtandaoni.", "Longola ndako oyo na lisiti ? Biloko na yango ekotikala na entaneti."],
    adm_done: ["Boutique retirée de l’annuaire.", "Shop removed from the directory.", "Tienda quitada del directorio.", "Negozio rimosso dall’elenco.", "Loja removida do diretório.", "Shop aus dem Verzeichnis entfernt.", "Duka limeondolewa kwenye orodha.", "Ndako elongolami na lisiti."],
    cta_btn: ['Ajouter ma boutique', 'Add my shop', 'Añadir mi tienda', 'Aggiungi il mio negozio', 'Adicionar a minha loja', 'Meinen Shop hinzufügen', 'Ongeza duka langu', 'Bakisa ndako na ngai']
  };
  var TAGS = ['fr', 'en', 'es', 'it', 'pt', 'de', 'sw', 'fr'];   // noms de pays : en lingala on utilise le français (Intl ne connaît pas toujours le lingala)

  var ST = { q: '', country: '', cat: '', page: 0, items: [], total: 0, more: false, countries: [], cats: [], busy: false, err: '', loaded: false, at: 0 };
  var ENV = null, HOST = null, seq = 0, qTimer = null, FRESH_MS = 60000;

  function L() { var l = ENV && ENV.lang ? ENV.lang() : 0; return l >= 0 && l < 8 ? l : 0; }
  function tr(k, vars) {
    var a = U[k] || [], s = a[L()] || a[1] || a[0] || k;
    if (vars) Object.keys(vars).forEach(function (x) { s = s.split('{' + x + '}').join(String(vars[x])); });
    return s;
  }
  function esc(s) { return ENV.esc(s); }
  var dn = {};
  function regionName(iso) {
    var fix = ({ 0: { CD: 'RD Congo' }, 1: { CD: 'DR Congo' }, 7: { CD: 'RD Congo' } })[L()];
    if (fix && fix[iso]) return fix[iso];
    try {
      var tag = TAGS[L()];
      var d = dn[tag] || (dn[tag] = new Intl.DisplayNames([tag], { type: 'region' }));
      return d.of(iso) || iso;
    } catch (e) { return iso; }
  }
  function alive() { return !!(HOST && HOST.isConnected !== false && document.body.contains(HOST) && HOST.querySelector('#sxd')); }

  /* ---------- Mise en page ---------- */
  var CSS =
    '.sxd{padding-top:6px}.sxd h3{margin:10px 2px 2px;font-size:1.1rem;font-weight:800;color:var(--sx-ink)}.sxd-sub{margin:0 2px 12px;color:var(--sx-mut);font-size:.84rem;line-height:1.4}' +
    '.sxd-filters{display:grid;gap:10px;margin:0 0 4px}.sxd-sel{width:100%;border:1.5px solid var(--sx-line);border-radius:12px;padding:11px 12px;background:var(--sx-card);color:var(--sx-ink);font:inherit;font-weight:700;font-size:.88rem;min-height:44px}' +
    '.sxd-sel:focus-visible{outline:3px solid var(--sx-ring);outline-offset:2px}' +
    '.sxd-chips{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 6px;scrollbar-width:none;-webkit-overflow-scrolling:touch}.sxd-chips::-webkit-scrollbar{display:none}' +
    '.sxd-chip{flex:0 0 auto;border:1px solid var(--sx-line);border-radius:999px;background:var(--sx-card);color:var(--sx-ink);padding:8px 13px;font-size:.78rem;font-weight:700;white-space:nowrap;min-height:38px}' +
    '.sxd-chip em{font-style:normal;color:var(--sx-mut);font-weight:700;margin-left:5px}.sxd-chip.on{background:var(--sx-sel);border-color:var(--sx-sel);color:#fff}.sxd-chip.on em{color:#dbe3ef}' +
    '.sxd-chip:focus-visible{outline:3px solid var(--sx-ring);outline-offset:2px}' +
    '.sxd-count{margin:4px 2px 10px;font-size:.8rem;font-weight:700;color:var(--sx-mut)}' +
    '.sxd-list{display:grid;gap:12px}@media(min-width:720px){.sxd-list{grid-template-columns:1fr 1fr}}' +
    '.sxd-card{display:flex;flex-direction:column;background:var(--sx-card);border:1px solid var(--sx-line);border-radius:16px;overflow:hidden;min-width:0}' +
    '.sxd-cover{height:82px;background:var(--sx-gt);flex:0 0 auto;overflow:hidden}.sxd-cover img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.sxd-body{padding:0 14px 14px;margin-top:-26px;position:relative;display:flex;flex-direction:column;gap:9px;flex:1}' +
    '.sxd-top{display:flex;align-items:flex-end;gap:10px;min-width:0}' +
    '.sxd-logo{flex:0 0 auto;width:58px;height:58px;border-radius:15px;border:3px solid var(--sx-card);background:var(--sx-gt);overflow:hidden;display:flex;align-items:center;justify-content:center;color:var(--sx-slate);font-weight:800;font-size:1.3rem}.sxd-logo img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.sxd-id{min-width:0;flex:1;padding-bottom:2px}.sxd-id h4{margin:0;font-size:1rem;line-height:1.25;font-weight:800;color:var(--sx-ink);display:flex;align-items:center;gap:5px;min-width:0}.sxd-id h4 span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}' +
    '.sxd-id small{display:flex;align-items:center;gap:6px;color:var(--sx-mut);font-size:.76rem;font-weight:600;margin-top:2px;flex-wrap:wrap}.sxd-iso{display:inline-block;border:1px solid var(--sx-line);border-radius:6px;padding:0 5px;font-size:.66rem;font-weight:800;letter-spacing:.04em;color:var(--sx-slate)}' +
    '.sxd-on{display:inline-flex;align-items:center;gap:5px;font-size:.72rem;font-weight:800;color:#1c6b3a;white-space:nowrap}.sxd-on i{width:8px;height:8px;border-radius:50%;background:#2e9d57;display:inline-block}' +
    'html[data-theme="dark"] .sxd-on{color:#7fd6a0}' +
    '.sxd-about{margin:0;color:var(--sx-ink);font-size:.84rem;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}' +
    '.sxd-tags{display:flex;gap:6px;flex-wrap:wrap}.sxd-tag{background:var(--sx-gt);color:var(--sx-slate);border-radius:999px;padding:4px 10px;font-size:.7rem;font-weight:800}' +
    '.sxd-thumbs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.sxd-thumbs img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:10px;background:var(--sx-gt);display:block}' +
    '.sxd-acts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:auto;padding-top:2px}.sxd-acts .sx-btn{min-height:42px;padding:9px 8px}' +
    '.sxd-msg{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:28px 18px;background:var(--sx-card);border:1px solid var(--sx-line);border-radius:16px;margin-top:6px}.sxd-msg b{font-size:1rem;color:var(--sx-ink)}.sxd-msg p{margin:0;color:var(--sx-mut);font-size:.84rem;line-height:1.45;max-width:420px}.sxd-msg svg{color:var(--sx-slate)}' +
    '.sxd-sk{height:210px;border-radius:16px;background:var(--sx-gt);animation:sxdp 1.3s ease-in-out infinite}@keyframes sxdp{50%{opacity:.55}}@media(prefers-reduced-motion:reduce){.sxd-sk{animation:none}}' +
    '.sxd-more{display:flex;justify-content:center;margin:16px 0 4px}.sxd-more .sx-btn{min-width:210px}' +
    '.sxd-cta{margin-top:22px;background:var(--sx-gt);border-radius:16px;padding:16px;display:grid;gap:6px}.sxd-cta b{font-size:1rem;color:var(--sx-ink)}.sxd-cta p{margin:0 0 6px;color:var(--sx-mut);font-size:.84rem;line-height:1.45}';
  function ensureStyle() {
    if (document.getElementById('sxd-style')) return;
    var st = document.createElement('style'); st.id = 'sxd-style'; st.textContent = CSS; document.head.appendChild(st);
  }

  function shellHtml() {
    return '<section class="sxd" id="sxd" aria-label="' + esc(tr('title')) + '">' +
      '<h3>' + esc(tr('title')) + '</h3><p class="sxd-sub">' + esc(tr('sub')) + '</p>' +
      '<div class="sx-search">' + ENV.svg('search', 18) + '<input id="sxd-q" type="search" enterkeyhint="search" autocomplete="off" maxlength="80" placeholder="' + esc(tr('ph')) + '" aria-label="' + esc(tr('ph')) + '" value="' + esc(ST.q) + '">' +
      '<button type="button" id="sxd-qx" data-d="clearq" aria-label="' + esc(tr('clear_q')) + '"' + (ST.q ? '' : ' hidden') + '>' + ENV.svg('x', 16) + '</button></div>' +
      '<div class="sxd-filters"><select class="sxd-sel" id="sxd-country" aria-label="' + esc(tr('country_lbl')) + '"></select></div>' +
      '<div class="sxd-chips" id="sxd-chips" role="group"></div>' +
      '<div class="sxd-count" id="sxd-count" role="status" aria-live="polite"></div>' +
      '<div id="sxd-list"></div><div id="sxd-foot"></div></section>';
  }
  function countryOptions() {
    var h = '<option value="">' + esc(tr('country_all')) + '</option>', seen = {};
    ST.countries.forEach(function (c) { seen[c.iso] = 1; h += '<option value="' + esc(c.iso) + '"' + (ST.country === c.iso ? ' selected' : '') + '>' + esc(regionName(c.iso)) + ' (' + (c.n | 0) + ')</option>'; });
    if (ST.country && !seen[ST.country]) h += '<option value="' + esc(ST.country) + '" selected>' + esc(regionName(ST.country)) + '</option>';
    return h;
  }
  function chipsHtml() {
    var h = '<button type="button" class="sxd-chip' + (ST.cat ? '' : ' on') + '" data-d="cat" data-cat="" aria-pressed="' + !ST.cat + '">' + esc(tr('cat_all')) + '</button>';
    ST.cats.forEach(function (c) { h += '<button type="button" class="sxd-chip' + (ST.cat === c.id ? ' on' : '') + '" data-d="cat" data-cat="' + esc(c.id) + '" aria-pressed="' + (ST.cat === c.id) + '">' + esc(ENV.catLabel(c.id)) + '<em>' + (c.n | 0) + '</em></button>'; });
    if (ST.cat && !ST.cats.some(function (c) { return c.id === ST.cat; })) h += '<button type="button" class="sxd-chip on" data-d="cat" data-cat="' + esc(ST.cat) + '" aria-pressed="true">' + esc(ENV.catLabel(ST.cat)) + '</button>';
    return h;
  }
  function initial(name) { var s = String(name || '').trim(); return s ? s.charAt(0).toUpperCase() : '?'; }
  function cardHtml(r) {
    var cover = r.cover ? '<img src="' + ENV.img(r.cover) + '" alt="" loading="lazy" decoding="async">' : '';
    var pic = r.logo || r.photoURL;
    var logo = pic ? '<img src="' + ENV.img(pic) + '" alt="" loading="lazy" decoding="async">' : esc(initial(r.shopName));
    var where = [];
    if (r.country) where.push('<span class="sxd-iso">' + esc(r.country) + '</span>');
    var place = [r.city, r.country ? regionName(r.country) : ''].filter(Boolean).join(', ');
    if (place) where.push(esc(place));
    if (r.online) where.push('<span class="sxd-on"><i></i>' + esc(tr('online')) + '</span>');
    var th = ENV.thumbs(r.uid) || [];
    var thumbs = th.length ? '<div class="sxd-thumbs" aria-hidden="true">' + th.slice(0, 3).map(function (u) { return '<img src="' + ENV.img(u) + '" alt="" loading="lazy" decoding="async">'; }).join('') + '</div>' : '';
    return '<article class="sxd-card" data-uid="' + esc(r.uid) + '"><div class="sxd-cover">' + cover + '</div><div class="sxd-body">' +
      '<div class="sxd-top"><div class="sxd-logo">' + logo + '</div><div class="sxd-id"><h4><span>' + esc(r.shopName) + '</span>' + (r.verified ? '<span title="' + esc(tr('verified')) + '" aria-label="' + esc(tr('verified')) + '" style="display:inline-flex;flex:0 0 auto">' + ENV.badge() + '</span>' : '') + '</h4>' +
      (where.length ? '<small>' + where.join(' ') + '</small>' : '') + '</div></div>' +
      (r.about ? '<p class="sxd-about">' + esc(r.about) + '</p>' : '') +
      (r.cats && r.cats.length ? '<div class="sxd-tags">' + r.cats.slice(0, 3).map(function (c) { return '<span class="sxd-tag">' + esc(ENV.catLabel(c)) + '</span>'; }).join('') + '</div>' : '') +
      thumbs +
      '<div class="sxd-acts"><button type="button" class="sx-btn sx-green sx-sm" data-d="open" data-uid="' + esc(r.uid) + '">' + esc(tr('open')) + '</button>' +
      '<button type="button" class="sx-btn sx-out sx-sm" data-d="contact" data-uid="' + esc(r.uid) + '" data-name="' + esc(r.shopName) + '">' + esc(tr('contact')) + '</button></div>' +
      (ENV.isAdmin && ENV.isAdmin() ? '<button type="button" class="sx-btn sx-ghost sx-sm" data-d="dirrm" data-uid="' + esc(r.uid) + '">' + esc(tr('adm_rm')) + '</button>' : '') + '</div></article>';
  }
  function msgHtml(icon, title, sub, btn, act) {
    return '<div class="sxd-msg">' + ENV.svg(icon, 34) + '<b>' + esc(title) + '</b>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + (btn ? '<button type="button" class="sx-btn sx-green" data-d="' + act + '">' + esc(btn) + '</button>' : '') + '</div>';
  }
  function paint() {
    if (!alive()) return;
    var $ = function (id) { return HOST.querySelector('#' + id); };
    var list = $('sxd-list'), foot = $('sxd-foot'), count = $('sxd-count'), chips = $('sxd-chips'), sel = $('sxd-country'), qx = $('sxd-qx');
    if (qx) qx.hidden = !ST.q;
    if (!ENV.me()) {
      HOST.querySelector('.sxd-filters').hidden = true; chips.hidden = true; count.textContent = '';
      list.innerHTML = msgHtml('store', tr('login_t'), '', tr('login_btn'), 'login'); foot.innerHTML = ''; return;
    }
    HOST.querySelector('.sxd-filters').hidden = false; chips.hidden = false;
    if (sel) sel.innerHTML = countryOptions();
    chips.innerHTML = chipsHtml();
    var filtered = !!(ST.q || ST.country || ST.cat);
    if (ST.err && !ST.items.length) {
      count.textContent = ''; list.innerHTML = msgHtml('refresh', tr('err'), '', tr('retry'), 'retry'); foot.innerHTML = ''; return;
    }
    if (ST.busy && !ST.items.length) {
      count.textContent = tr('loading'); var sk = ''; for (var i = 0; i < 4; i++) sk += '<div class="sxd-sk"></div>';
      list.innerHTML = '<div class="sxd-list" aria-busy="true">' + sk + '</div>'; foot.innerHTML = ''; return;
    }
    count.textContent = ST.loaded ? (ST.total === 1 ? tr('count_1') : tr('count_n', { n: ST.total })) : '';
    if (!ST.items.length) {
      list.innerHTML = filtered ? msgHtml('search', tr('none_t'), tr('none_s'), tr('reset'), 'reset') : msgHtml('store', tr('empty_t'), tr('empty_s'), tr('empty_btn'), 'mine');
    } else {
      list.innerHTML = '<div class="sxd-list">' + ST.items.map(cardHtml).join('') + '</div>';
    }
    var f = '';
    if (ST.more) f += '<div class="sxd-more"><button type="button" class="sx-btn sx-out" data-d="more"' + (ST.busy ? ' disabled' : '') + '>' + esc(ST.busy ? tr('loading') : tr('more')) + '</button></div>';
    if (ST.err && ST.items.length) f += '<div class="sxd-msg" role="alert"><p>' + esc(tr('err')) + '</p><button type="button" class="sx-btn sx-green" data-d="retry">' + esc(tr('retry')) + '</button></div>';
    if (ST.items.length || !filtered) f += '<div class="sxd-cta"><b>' + esc(tr('cta_t')) + '</b><p>' + esc(tr('cta_s')) + '</p><button type="button" class="sx-btn sx-out" data-d="mine">' + ENV.svg('store', 16) + esc(tr('cta_btn')) + '</button></div>';
    foot.innerHTML = f;
  }

  /* ---------- Chargement (toujours par le serveur) ---------- */
  // mode : 'new' (nouvelle recherche : on vide la liste), 'append' (page suivante), 'refresh' (mise à jour discrète quand on revient sur l'onglet)
  function load(mode) {
    if (!ENV.me()) { paint(); return; }
    var my = ++seq, append = mode === 'append', quiet = mode === 'refresh';
    if (mode === 'new') { ST.items = []; ST.total = 0; ST.more = false; ST.loaded = false; ST.page = 0; }
    ST.busy = !quiet; ST.err = ''; paint();
    ENV.api('shop_directory', { q: ST.q, country: ST.country, cat: ST.cat, page: append ? ST.page + 1 : 0 }).then(function (d) {
      if (my !== seq) return;
      var items = Array.isArray(d.items) ? d.items : [];
      if (append) { var have = {}; ST.items.forEach(function (x) { have[x.uid] = 1; }); items.forEach(function (x) { if (!have[x.uid]) ST.items.push(x); }); }
      else ST.items = items;
      ST.page = d.page | 0; ST.total = d.total | 0; ST.more = !!d.more; ST.countries = Array.isArray(d.countries) ? d.countries : []; ST.cats = Array.isArray(d.cats) ? d.cats : [];
      ST.loaded = true; ST.at = Date.now(); ST.busy = false; ST.err = ''; paint();
    }, function () {
      if (my !== seq) return;
      ST.busy = false; ST.err = quiet ? '' : 'err'; paint();
    });
  }
  function resetFilters() { ST.q = ''; ST.country = ''; ST.cat = ''; var q = HOST && HOST.querySelector('#sxd-q'); if (q) q.value = ''; load('new'); }

  function onClick(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-d]') : null; if (!el || !HOST.contains(el)) return;
    var a = el.getAttribute('data-d'), uid = el.getAttribute('data-uid');
    if (a === 'open') ENV.openSeller(uid);
    else if (a === 'contact') ENV.contact(uid, el.getAttribute('data-name') || '');
    else if (a === 'cat') { var c = el.getAttribute('data-cat') || ''; ST.cat = (ST.cat === c) ? '' : c; load('new'); }
    else if (a === 'more') { if (!ST.busy) load('append'); }
    else if (a === 'retry') load(ST.items.length > 0 ? 'append' : 'new');
    else if (a === 'reset') resetFilters();
    else if (a === 'clearq') { ST.q = ''; var q = HOST.querySelector('#sxd-q'); if (q) { q.value = ''; q.focus(); } load('new'); }
    else if (a === 'dirrm') {
      if (!ENV.isAdmin || !ENV.isAdmin() || !window.confirm(tr('adm_confirm'))) return;
      el.disabled = true;
      ENV.api('shop_directory_block', { uid: uid, blocked: true }).then(function () {
        ST.items = ST.items.filter(function (x) { return x.uid !== uid; }); ST.total = Math.max(0, ST.total - 1); paint(); if (ENV.toast) ENV.toast(tr('adm_done'), 'success');
      }, function () { el.disabled = false; if (ENV.toast) ENV.toast(tr('err'), 'error'); });
    }
    else if (a === 'mine') ENV.openSettings();
    else if (a === 'login') ENV.needLogin();
  }
  function onInput(e) {
    if (!e.target || e.target.id !== 'sxd-q') return;
    var v = e.target.value.trim(); clearTimeout(qTimer);
    var qx = HOST.querySelector('#sxd-qx'); if (qx) qx.hidden = !v;
    qTimer = setTimeout(function () { if (v === ST.q) return; ST.q = v; load('new'); }, 300);
  }
  function onChange(e) {
    if (e.target && e.target.id === 'sxd-country') { ST.country = e.target.value || ''; load('new'); }
  }

  /* env = { api, esc, svg, img, badge, catLabel, thumbs, lang, me, needLogin, openSeller, contact, openSettings } */
  function mount(host, env) {
    ENV = env; ensureStyle();
    if (HOST !== host) { HOST = host; host.addEventListener('click', onClick); host.addEventListener('input', onInput); host.addEventListener('change', onChange); }
    host.innerHTML = shellHtml();
    paint();
    if (!env.me()) return;
    if (!ST.loaded) load('new'); else if (Date.now() - ST.at > FRESH_MS) load('refresh');
  }
  root.CNShopDir = { mount: mount, _t: { U: U, tr: function (k, v, l) { var s = (U[k] || [])[l == null ? 0 : l] || ''; if (v) Object.keys(v).forEach(function (x) { s = s.split('{' + x + '}').join(String(v[x])); }); return s; } } };
})(typeof window !== 'undefined' ? window : globalThis);
