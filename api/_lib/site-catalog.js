// api/_lib/site-catalog.js : catalogue des modèles de sites par activité (20 activités × 10 modèles = 200 modèles).
// Chaque modèle est un « modèle de site » comme les 43 d'origine (même forme que SITE_TEMPLATES dans render-site.js) :
// une disposition (layout), un ton (bandeau photo, clair ou sombre), des variantes de blocs (pk), un ordre, des réglages de caractère (fx)
// et un couple de polices (fp). Les noms sont les mêmes dans toutes les langues (ce sont des noms propres), donc rien à traduire.
// Format d'une ligne : Nom | couleur | disposition.ton | pk (9 lettres : hr tb st ab sv gl hd ts ft) | ordre | rayon,boutons,cartes,titres | police | options
//   ton : g = photo (bandeau sombre) · l = bandeau clair · d = site entier sombre
//   options : p = réservé Pro · m = barre d'appel collante sur téléphone · s:cat|list|edit|luxe|bold = vitrine boutique
// Les listes de valeurs possibles sont fermées (site-packs.js) : jamais de texte libre dans le CSS.
'use strict';

const ACTIVITIES = [
  ['entreprise', 'ent', 'services'], ['boutique', 'btq', 'commerce'], ['restaurant', 'res', 'commerce'], ['portfolio', 'por', 'creatif'],
  ['smm', 'smm', 'commerce'], ['musique', 'mus', 'creatif'], ['education', 'edu', 'education'], ['sante', 'san', 'services'],
  ['immobilier', 'imm', 'services'], ['evenement', 'evt', 'tourisme'], ['association', 'ass', 'communaute'], ['beaute', 'bea', 'services'],
  ['media', 'med', 'creatif'], ['agence', 'age', 'creatif'], ['hotel', 'hot', 'tourisme'], ['voyage', 'voy', 'tourisme'],
  ['auto', 'aut', 'commerce'], ['sport', 'spo', 'services'], ['juridique', 'jur', 'services'], ['tech', 'tec', 'creatif']
];

const RAW = {
  entreprise: [
    'Atlas|#1e40af|banner.g|nllsrercd|aig|12,md,flat,-|int|m',
    'Pilier|#475569|split.l|ndnfrmbqm|iag|4,sq,line,-|sch|',
    'Méridien|#0f766e|glass.g|sftccsccm|aig|18,md,lift,-|pop|m',
    'Alliance|#7c2d12|magazine.l|ndnpienqc|aig|4,sq,flat,-|pag|p',
    'Horizon|#0284c7|center.l|cftfffcbm|agi|22,pill,lift,-|pop|',
    'Prestige|#c9a227|center.d|nlnpffcqd|aig|2,sq,line,-|pag|p',
    'Nexus|#7c3aed|aurora.d|nftcrccsm|iag|16,md,lift,-|adv|p',
    'Capital|#14532d|studio.l|ndnfiersc|iag|2,sq,line,u|sch|p',
    'Sigma|#be123c|poster.d|nllpfcbcd|iag|0,sq,flat,u|adv|p',
    'Vertex|#0e7490|minimal.l|ndncielbc|aig|10,md,flat,-|int|m'
  ],
  boutique: [
    'Halle|#0f766e|split.l|ndtsccrqm|iga|12,md,lift,-|pop|s:cat',
    'Passage|#f59e0b|banner.d|nlfkceccd|iag|10,md,flat,-|adv|s:cat p',
    'Comptoir|#b45309|center.l|cdtscmcbm|iga|16,md,flat,-|bon|s:list',
    'Quai|#22d3ee|aurora.d|nftcrcccm|iag|20,pill,lift,-|pop|s:list p',
    'Vitrine|#be185d|studio.l|ndnfiersc|iga|2,sq,line,u|pag|s:edit',
    'Maison|#f472b6|glass.d|sfncfmrbc|iag|24,pill,lift,-|cho|s:edit p',
    'Bazar|#ea580c|poster.l|nlnffmbcd|iag|0,sq,flat,u|pop|s:bold',
    'Galerie|#a3e635|poster.d|nfnpfebqd|gia|2,sq,line,u|adv|s:bold p',
    'Marché|#15803d|magazine.l|ndnpiecsc|iag|4,sq,flat,-|bon|s:luxe',
    'Étal|#d6b88a|center.d|nlnpffcqm|iag|2,sq,line,-|pag|s:luxe p'
  ],
  restaurant: [
    'Braise|#c2410c|poster.d|nfnpimbqd|iag|2,sq,line,u|bon|p m',
    'Saveur|#b91c1c|glass.g|cdlfrcccm|aig|18,md,lift,-|pag|m',
    'Terroir|#4d7c0f|center.l|cfnkrfcbm|agi|12,md,flat,-|bon|',
    'Bistrot|#78350f|magazine.l|ndnpierbc|iag|4,sq,line,-|sch|p',
    'Safran|#d97706|split.l|ndfsrmbqm|iag|20,pill,lift,-|pop|m',
    'Gourmet|#0f172a|studio.l|ndnpiecqc|aig|0,sq,line,u|pag|p',
    'Véranda|#0e7490|banner.g|nllfrecsd|aig|14,md,lift,-|int|',
    'Épices|#9a3412|center.d|nlnkfecqd|aig|2,sq,flat,-|bon|p',
    'Fourneau|#facc15|poster.g|nfnprfrcd|iag|0,sq,flat,u|adv|p',
    'Piment|#dc2626|aurora.d|ndtcrfcbc|aig|16,md,lift,-|pop|'
  ],
  portfolio: [
    'Folio|#111827|minimal.l|ndnpiccsc|gai|2,sq,flat,-|int|',
    'Cadre|#7c3aed|studio.l|ndnpifrqm|gia|0,sq,line,u|adv|',
    'Trait|#be123c|magazine.l|ndlktmnqc|gai|4,sq,line,-|pag|p',
    'Lumen|#f59e0b|poster.d|nfnpfsbcd|gia|0,sq,flat,u|pop|p',
    'Prisme|#0ea5e9|aurora.d|nftcrscbm|gai|20,pill,lift,-|adv|p',
    'Esquisse|#64748b|center.g|cdnkrercm|agi|14,md,flat,-|sch|',
    'Palette|#db2777|split.l|ndtfiecbm|gai|22,pill,lift,-|pop|',
    'Focale|#0f766e|glass.d|sfnkcmcqd|gia|12,md,lift,-|int|p',
    'Vernis|#a16207|banner.g|nllsrfrcd|gai|4,sq,line,-|bon|',
    'Croquis|#4338ca|center.l|clnpfmbqm|agi|18,md,flat,-|cho|p'
  ],
  smm: [
    'Pulse|#06b6d4|aurora.d|nftcrccsm|iag|16,md,lift,-|pop|',
    'Signal|#0ea5a4|glass.g|ndlsrmbcd|iag|14,md,lift,-|adv|m',
    'Radar|#ef4444|banner.d|nllsrercd|iag|10,sq,flat,-|int|p',
    'Flux|#8b5cf6|poster.d|nfnfrcbsd|iag|0,sq,flat,u|adv|p',
    'Orbite|#f59e0b|center.d|nlnpfecbm|iag|20,pill,lift,-|pop|',
    'Impact|#e11d48|split.d|ndlfrsrcm|iag|12,md,line,-|pop|p',
    'Éclair|#eab308|minimal.l|ndnpisccd|iag|2,sq,line,u|adv|',
    'Cible|#2563eb|banner.g|ndtkcfbqc|aig|10,md,flat,-|int|m',
    'Vague|#0d9488|center.g|cftpiecqm|iag|22,pill,lift,-|pop|',
    'Spirale|#c026d3|split.g|ndtfrmcbd|iag|18,md,lift,-|cho|p'
  ],
  musique: [
    'Rythme|#9333ea|poster.d|nfncrfbcd|agi|0,sq,flat,u|adv|p',
    'Accord|#2563eb|aurora.d|nftcfmccm|agi|18,md,lift,-|pop|',
    'Vinyle|#f97316|glass.d|slnkcmcbd|gai|14,md,flat,-|bon|p',
    'Scène|#ef4444|center.d|nlnkcscqm|gai|2,sq,line,u|adv|',
    'Tempo|#14b8a6|banner.d|nllsrecsd|agi|10,md,lift,-|int|p',
    'Mélodie|#db2777|studio.l|ndnpifcqc|agi|2,sq,line,-|pag|',
    'Refrain|#a16207|magazine.l|ndlpierbc|gai|4,sq,flat,-|bon|p',
    'Groove|#84cc16|split.d|ndtfrmbcm|agi|20,pill,lift,-|pop|p',
    'Octave|#6366f1|glass.g|cdfkcfcbc|agi|16,md,lift,-|cho|',
    'Basse|#0f172a|center.g|nfnpfsrcd|gai|0,sq,line,u|adv|'
  ],
  education: [
    'Campus|#1d4ed8|banner.g|nllsrerqd|iag|12,md,flat,-|int|m',
    'Savoir|#0f766e|split.l|ndtfrmcbm|iag|18,md,lift,-|pop|',
    'Cursus|#b45309|center.l|cdnkrfbqc|iag|10,md,flat,-|sch|',
    'Thèse|#7c2d12|magazine.l|ndnpienqc|aig|4,sq,line,-|pag|p',
    'Atrium|#0284c7|glass.g|sflfcmcbm|iag|16,md,lift,-|pop|',
    'Promo|#e11d48|minimal.l|ndnpiccbc|iag|2,sq,flat,u|adv|p',
    'Classe|#16a34a|studio.l|ndnfiersc|iag|2,sq,line,-|bon|',
    'Lettres|#6d28d9|split.d|ndlfrecqd|aig|14,md,lift,-|pag|p',
    'Cahier|#ca8a04|center.g|slnkrfbbm|iag|22,pill,lift,-|cho|p',
    'Tableau|#334155|banner.d|nllkrccsm|iag|10,sq,flat,-|sch|p'
  ],
  sante: [
    'Soin|#0d9488|split.l|ndtfrmcbm|aig|18,md,lift,-|pop|m',
    'Vita|#16a34a|center.l|cfnsffcbm|aig|24,pill,lift,-|pop|m',
    'Clinique|#0369a1|banner.g|nllsrercd|aig|10,md,flat,-|int|m',
    'Aloès|#4d7c0f|glass.g|sdtcrecqm|aig|20,pill,lift,-|cho|',
    'Sève|#15803d|minimal.l|ndnpiccsc|aig|12,md,flat,-|int|p',
    'Salus|#be123c|studio.l|ndnfiercc|aig|2,sq,line,-|pag|p',
    'Cardio|#dc2626|split.g|ndlpicrcm|aig|10,md,flat,-|adv|m',
    'Rosée|#db2777|magazine.l|ndnkrcnqm|aig|4,md,line,-|pag|p',
    'Quiétude|#6366f1|center.g|cfnpfebsc|aig|22,pill,lift,-|pop|p',
    'Opale|#0e7490|split.d|ndlscclqc|aig|16,md,lift,-|pop|'
  ],
  immobilier: [
    'Toit|#0f766e|banner.g|nlnsfmrcd|iga|12,md,flat,-|int|m',
    'Foyer|#b45309|split.l|ndfsfccbm|iga|18,md,lift,-|pop|m',
    'Pierre|#57534e|studio.l|ndnpifrqc|iga|2,sq,line,u|sch|',
    'Domaine|#166534|magazine.l|ndlkfmnbc|iga|4,sq,flat,-|pag|p',
    'Résidence|#1e40af|glass.g|sdlfcmcqd|iga|14,md,lift,-|int|',
    'Parcelle|#ca8a04|center.l|cftkfecsm|iga|10,md,flat,-|bon|',
    'Loft|#111827|minimal.l|ndnpiccqc|gia|0,sq,flat,-|adv|p',
    'Villa|#0891b2|poster.g|nflffsrcd|iga|0,sq,flat,u|pop|p',
    'Clef|#c9a227|split.d|nfnfielqd|iga|2,sq,line,-|pag|p',
    'Cadastre|#7c3aed|banner.d|nlfsrecsd|iga|10,md,lift,-|adv|p'
  ],
  evenement: [
    'Fête|#c026d3|poster.d|nfnpfsbcd|gia|0,sq,flat,u|adv|p',
    'Gala|#c9a227|center.d|nlnpffcqd|gia|2,sq,line,-|cho|p',
    'Bal|#be123c|aurora.d|ndtcrfccm|gia|20,pill,lift,-|cho|',
    'Noces|#db2777|center.l|cdnkfmcqm|gia|24,pill,lift,-|cho|',
    'Cérémonie|#78350f|magazine.l|ndlpferbc|gia|4,sq,line,-|pag|p',
    'Lumières|#f59e0b|glass.g|sfnkrscbd|gia|16,md,lift,-|pop|m',
    'Banquet|#0f766e|split.l|ndtfimcbm|gia|14,md,flat,-|bon|m',
    'Réception|#4338ca|studio.l|ndnfiersc|gia|2,sq,line,u|sch|',
    'Confetti|#ea580c|center.g|cfnpimbsm|gia|22,pill,lift,-|pop|',
    'Podium|#ef4444|banner.d|nllsrfrcd|gia|10,md,lift,-|adv|p'
  ],
  association: [
    'Entraide|#b45309|center.l|cdtkrfcbm|aig|18,md,lift,-|pop|',
    'Lien|#0284c7|split.l|ndtfrmcqm|aig|16,md,flat,-|pop|',
    'Racines|#4d7c0f|glass.g|sdlcrecbm|aig|14,md,lift,-|bon|',
    'Commun|#1d4ed8|banner.g|nlnsrmrcd|aig|10,md,flat,-|int|',
    'Solidaire|#dc2626|magazine.l|ndlktenqc|aig|4,sq,line,-|sch|p',
    'Espoir|#0d9488|minimal.l|ndnpiccsm|aig|12,md,flat,-|int|',
    'Union|#6d28d9|studio.l|ndnfiercm|aig|2,sq,line,-|pag|p',
    'Mission|#15803d|center.g|cfnkfmbqm|aig|20,pill,lift,-|pop|p',
    'Cause|#e11d48|poster.g|nfnpffbcd|aig|0,sq,flat,u|adv|p',
    'Partage|#ca8a04|split.g|nltsrecbm|aig|22,pill,lift,-|cho|p'
  ],
  beaute: [
    'Satin|#db2777|center.l|cdnkffcqm|iag|24,pill,lift,-|cho|m',
    'Éclat|#c9a227|split.l|ndtfrmcbm|iag|16,md,lift,-|pag|m',
    'Rose|#e11d48|studio.l|ndnfiercd|iag|2,sq,line,-|pag|',
    'Velours|#7c2d12|minimal.l|ndnpiccsc|iag|2,sq,flat,-|bon|p',
    'Nacre|#a78bfa|glass.g|sfncrecbm|iag|22,pill,lift,-|pop|',
    'Magnolia|#be185d|magazine.l|ndlkrenqc|iag|4,md,line,-|pag|p',
    'Soie|#0f172a|center.d|nlnpfecqd|iag|2,sq,line,-|cho|p',
    'Pétale|#f472b6|banner.g|nllfrfbsm|iag|18,md,lift,-|pop|',
    'Mirage|#8b5cf6|aurora.d|ndtcrsccm|iag|20,pill,lift,-|adv|p',
    'Orchidée|#c026d3|split.d|ndnfrmbqd|iag|14,md,lift,-|cho|p'
  ],
  media: [
    'Gazette|#be123c|magazine.l|ndnpiensc|aig|4,sq,line,-|pag|',
    'Une|#dc2626|poster.d|nfnpfsbcd|aig|0,sq,flat,u|pop|p',
    'Édito|#111827|minimal.l|ndnpiccqc|aig|2,sq,flat,-|sch|',
    'Chronique|#1d4ed8|banner.g|nllsrfrcd|aig|10,sq,flat,-|int|',
    'Reporter|#0f766e|split.l|ndtfrmbqm|aig|12,md,flat,-|pop|',
    'Antenne|#7c3aed|studio.l|ndtfiersc|aig|2,sq,line,u|adv|p',
    'Journal|#ca8a04|glass.d|sdnkrccbd|aig|14,md,lift,-|bon|p',
    'Presse|#475569|center.l|sltffslqc|aig|4,sq,flat,-|sch|',
    'Dépêche|#06b6d4|aurora.d|nftcreccm|aig|16,md,lift,-|adv|p',
    'Tribune|#ea580c|poster.g|fdtkimbqd|aig|0,sq,line,u|pop|p'
  ],
  agence: [
    'Concept|#4f46e5|studio.l|ndnpifrqc|gia|2,sq,line,u|adv|',
    'Brief|#ef4444|poster.d|nfnpfcbcd|gia|0,sq,flat,u|adv|p',
    'Maquette|#111827|minimal.l|ndnpiecsc|gai|0,sq,flat,-|int|',
    'Vecteur|#8b5cf6|aurora.d|nftcreccm|gia|18,md,lift,-|pop|p',
    'Levier|#0ea5e9|split.l|ndtfimcbm|gia|14,md,flat,-|pop|m',
    'Axe|#0f766e|banner.d|nllsifrcd|gia|10,md,lift,-|int|p',
    'Cap|#f59e0b|center.d|nlnpfscbm|gia|2,sq,line,-|adv|p',
    'Marque|#be123c|magazine.l|ndlpienqc|gia|4,sq,flat,-|sch|',
    'Idée|#14b8a6|glass.g|sfnfcfcbm|gia|20,pill,lift,-|pop|m',
    'Kiosque|#a3e635|poster.g|nlncfmnsd|gia|0,sq,flat,u|pop|p'
  ],
  hotel: [
    'Suite|#a16207|glass.g|sfnkcmcqm|gia|16,md,lift,-|pag|m',
    'Palace|#c9a227|center.d|nlnpfmcqd|gia|2,sq,line,-|pag|p m',
    'Riad|#b45309|split.l|ndfsimcbm|gia|20,pill,lift,-|bon|m',
    'Escale|#0369a1|studio.l|ndnfiersc|gia|2,sq,line,-|sch|',
    'Auberge|#78350f|magazine.l|ndlkfmnqc|gia|4,sq,flat,-|bon|p',
    'Lodge|#166534|banner.g|nllsfecbd|gia|12,md,flat,-|int|m',
    'Oasis|#0891b2|minimal.l|ndtpiccsc|gia|10,md,lift,-|pop|',
    'Terrasse|#ea580c|center.l|cfnptfcbm|gia|24,pill,lift,-|cho|p',
    'Pavillon|#6d28d9|aurora.d|ndtcrcccm|gia|18,md,lift,-|adv|p',
    'Belvédère|#0f172a|center.g|cdlpfscqd|gia|2,sq,line,u|adv|'
  ],
  voyage: [
    'Boussole|#0369a1|banner.g|nlnsfmrcd|gia|12,md,flat,-|int|m',
    'Sentier|#4d7c0f|glass.g|sdlkrecqm|gia|16,md,lift,-|bon|',
    'Périple|#ea580c|poster.g|nfnpfsbcd|gia|0,sq,flat,u|pop|p',
    'Escapade|#0891b2|split.l|ndtfimcbm|gia|22,pill,lift,-|pop|m',
    'Safari|#a16207|center.g|cfnkfecbm|gia|14,md,flat,-|bon|',
    'Carnet|#7c2d12|studio.l|ndnpifrqc|gia|2,sq,line,-|pag|p',
    'Dune|#d6a76b|magazine.l|ndlkfmnbc|gia|4,sq,flat,-|pag|p',
    'Odyssée|#4338ca|aurora.d|nftcrcccd|gia|18,md,lift,-|adv|p',
    'Rivage|#14b8a6|minimal.l|ndfpisrqc|gia|10,md,lift,-|pop|',
    'Cap-Vert|#16a34a|split.g|ndlfrscqd|gia|18,md,lift,-|cho|p'
  ],
  auto: [
    'Moteur|#dc2626|poster.d|nfnpimbcd|iag|0,sq,flat,u|adv|m',
    'Piston|#f59e0b|banner.d|nllsrercd|iag|10,sq,flat,-|int|p m',
    'Châssis|#475569|split.d|ndlfrmbqd|iag|10,md,line,-|pop|',
    'Turbo|#0ea5e9|glass.d|sfnprcncd|iag|14,md,lift,-|adv|p',
    'Bitume|#111827|center.g|nlnkfccsd|iag|2,sq,flat,u|pop|',
    'Cylindre|#16a34a|minimal.l|ndnpiccsc|iag|2,sq,flat,-|int|m',
    'Carrosserie|#7c3aed|studio.l|ndnfiersc|iag|0,sq,line,u|adv|',
    'Rallye|#ea580c|banner.g|nllciccsd|iag|10,md,lift,-|pop|p',
    'Pilote|#be123c|split.l|ndtscmbqm|iag|12,md,flat,-|pop|m',
    'Vitesse|#facc15|poster.g|nfnktfncd|iag|0,sq,line,u|bon|p'
  ],
  sport: [
    'Force|#ea580c|poster.d|nfncfmbcd|iag|0,sq,flat,u|adv|m',
    'Sprint|#ef4444|glass.d|sfnkrmcbd|iag|14,md,lift,-|pop|',
    'Arène|#16a34a|banner.d|nllsrfrcd|iag|10,sq,flat,-|int|p',
    'Élan|#06b6d4|aurora.d|nftcrmccm|iag|20,pill,lift,-|pop|p',
    'Défi|#a3e635|split.d|ndlfrscbd|iag|12,md,lift,-|adv|m',
    'Titan|#facc15|center.d|nlnpffcbd|iag|2,sq,line,u|bon|p',
    'Souffle|#0ea5e9|poster.g|nfnktmbsm|iag|0,sq,line,u|pop|',
    'Endurance|#111827|minimal.l|ndnpiccsc|iag|2,sq,flat,u|adv|',
    'Stade|#15803d|split.l|ndtfrmbqm|iag|16,md,lift,-|pop|m',
    'Muscle|#be123c|center.g|cdnkfecbm|iag|18,pill,lift,-|pop|p'
  ],
  juridique: [
    'Droit|#7c2d12|magazine.l|ndnpienqc|aig|4,sq,line,-|sch|',
    'Barreau|#1e3a8a|studio.l|ndffierbc|aig|2,sq,line,-|pag|',
    'Équité|#334155|minimal.l|nlnciccsd|aig|2,sq,flat,-|sch|p',
    'Verdict|#111827|banner.g|nllsrfrqd|aig|4,sq,flat,-|pag|m',
    'Notaire|#9a7b4f|split.l|ndlfrmrqm|aig|2,sq,flat,-|pag|m',
    'Maître|#c9a227|center.d|nlnpffcqd|aig|2,sq,line,-|pag|p',
    'Loi|#0f766e|glass.g|sdlkrecqm|aig|10,md,flat,-|int|',
    'Sceau|#be123c|center.l|cdnkfmrqc|aig|4,sq,line,-|bon|p',
    'Greffe|#4338ca|split.d|ndnfrmbqd|aig|10,md,flat,-|sch|p',
    'Code|#166534|banner.d|nllsifrcd|aig|10,md,lift,-|int|p'
  ],
  tech: [
    'Octet|#6366f1|aurora.d|nftcrmccm|iag|16,md,lift,-|adv|',
    'Nuage|#0ea5e9|split.d|ndtfrmbcd|iag|18,md,lift,-|pop|',
    'Quantum|#8b5cf6|glass.d|sdfkcmcbd|iag|14,md,lift,-|adv|p',
    'Circuit|#10b981|banner.d|nllsrercd|iag|10,sq,flat,-|int|p',
    'Binaire|#111827|minimal.l|ndnpiccsc|iag|0,sq,flat,-|adv|',
    'Matrice|#0f766e|studio.l|ndnfrebsc|iag|0,sq,line,u|adv|',
    'Cortex|#e11d48|center.d|nlnpfscbd|iag|2,sq,line,u|adv|p',
    'Serveur|#2563eb|poster.d|nfnkfsbcd|iag|0,sq,flat,u|pop|p',
    'Algo|#f59e0b|split.l|ndtsimnbm|iag|14,md,lift,-|pop|m',
    'Neurone|#c026d3|center.l|cdnccecbm|iag|22,pill,lift,-|pop|p'
  ]
};

// ---- Polices (fichiers à la racine du site, jamais téléchargées chez un tiers) ----
const FONTS = {
  pop: { fam: 'CN Pop', stack: "'CN Pop','CN Inter',-apple-system,'Segoe UI',Roboto,Arial,sans-serif", faces: [[400, 650, 'cn-pop-500'], [651, 900, 'cn-pop-700']], w: 700, ls: '-.02em' },
  pag: { fam: 'CN Pagella', stack: "'CN Pagella','Palatino Linotype','Book Antiqua',Palatino,Georgia,serif", faces: [[400, 600, 'cn-pag-400'], [601, 900, 'cn-pag-700']], w: 700, ls: '-.005em' },
  bon: { fam: 'CN Bonum', stack: "'CN Bonum','Bookman Old Style',Rockwell,Georgia,serif", faces: [[400, 900, 'cn-bon-700']], w: 700, ls: '-.01em' },
  sch: { fam: 'CN Schola', stack: "'CN Schola','Century Schoolbook','New Century Schoolbook',Georgia,serif", faces: [[400, 900, 'cn-sch-700']], w: 700, ls: '-.01em' },
  adv: { fam: 'CN Adventor', stack: "'CN Adventor','Century Gothic','Avant Garde','CN Inter',Arial,sans-serif", faces: [[400, 600, 'cn-adv-400'], [601, 900, 'cn-adv-700']], w: 700, ls: '-.015em' },
  cho: { fam: 'CN Chorus', stack: "'CN Chorus','Apple Chancery','URW Chancery L','Zapf Chancery',cursive", faces: [[400, 900, 'cn-cho-400']], w: 400, ls: '0' }
};
const FP_LIST = ['int'].concat(Object.keys(FONTS));

// CSS des polices d'un modèle : seules les polices utilisées par ce modèle sont déclarées (léger).
// « cho » (écriture calligraphique) ne sert qu'aux titres de page ; les titres de section prennent alors Adventor.
function fontCss(fp) {
  if (!fp || fp === 'int' || !FONTS[fp]) return '';
  const used = fp === 'cho' ? ['cho', 'adv'] : [fp];
  let css = '';
  used.forEach((k) => {
    FONTS[k].faces.forEach((f) => { css += `@font-face{font-family:'${FONTS[k].fam}';font-style:normal;font-weight:${f[0]} ${f[1]};font-display:swap;src:url(/${f[2]}.woff2) format('woff2')}`; });
  });
  const F = FONTS[fp];
  if (fp === 'cho') {
    const A = FONTS.adv;
    css += `body[class] h1{font-family:${F.stack};font-weight:400;letter-spacing:0;line-height:1.08}body[class] h2,body[class] h3{font-family:${A.stack};font-weight:700;letter-spacing:${A.ls}}`;
  } else {
    css += `body[class] h1,body[class] h2,body[class] h3{font-family:${F.stack};font-weight:${F.w};letter-spacing:${F.ls}}body[class] .stat b{font-family:${F.stack};font-weight:${F.w}}`;
  }
  return css;
}

// ---- Couleurs dérivées (la teinte du modèle donne le fond du bandeau et de la page) ----
function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0); else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}
function hslToHex(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const x = (v) => Math.round(v * 255).toString(16).padStart(2, '0');
  return '#' + x(f(0)) + x(f(8)) + x(f(4));
}
const shade = (hex, l, smax) => { const c = hexToHsl(hex); return hslToHex(c[0], Math.min(c[1], smax == null ? 0.6 : smax), l); };
const tint = (hex, l, s) => { const c = hexToHsl(hex); return hslToHex(c[0], s == null ? 0.5 : s, l); };

const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const R_OK = [0, 2, 4, 10, 12, 14, 16, 18, 20, 22, 24, 26];

function parseLine(type, code, cat, line) {
  const f = line.split('|');
  const name = f[0], accent = f[1], lt = f[2].split('.'), pk9 = f[3], ord = f[4], fxs = f[5].split(','), fp = f[6] || 'int', opts = (f[7] || '').trim().split(/\s+/).filter(Boolean);
  const KEYS = ['hr', 'tb', 'st', 'ab', 'sv', 'gl', 'hd', 'ts', 'ft'];
  const pk = {};
  KEYS.forEach((k, i) => { pk[k] = pk9[i]; });
  pk.ord = ord;
  const tone = lt[1], layout = lt[0];
  const tpl = { accent, shop: 'cat', layout };
  if (tone === 'l') { tpl.hero = 'light'; tpl.hbg = tint(accent, 0.91, 0.55); tpl.bg = tint(accent, 0.972, 0.5); }
  else { if (tone === 'd') tpl.dark = true; tpl.h1 = shade(accent, tone === 'd' ? 0.055 : 0.1, 0.55); tpl.h2 = shade(accent, tone === 'd' ? 0.115 : 0.17, 0.6); }
  const fx = {};
  const r = parseInt(fxs[0], 10); if (!isNaN(r)) fx.r = r;
  if (fxs[1] && fxs[1] !== '-') fx.b = fxs[1];
  if (fxs[2] && fxs[2] !== '-') fx.cd = fxs[2];
  if (fxs[3] === 'u') fx.tt = 'upper';
  tpl.fx = fx;
  tpl.pk = pk;
  tpl.fp = fp;
  tpl.type = type; tpl.cat = cat; tpl.name = name;
  tpl.pro = opts.indexOf('p') >= 0;
  if (opts.indexOf('m') >= 0) tpl.mbar = true;
  opts.forEach((o) => { if (o.indexOf('s:') === 0) tpl.shop = o.slice(2); });
  return { id: code + '-' + slug(name), tpl };
}

const MODELS = {};
const ORDER = [];
ACTIVITIES.forEach((a) => {
  RAW[a[0]].forEach((line) => { const m = parseLine(a[0], a[1], a[2], line); MODELS[m.id] = m.tpl; ORDER.push(m.id); });
});

// Liste compacte envoyée à l'application : [couleur, Pro ? 1 : 0, activité, nom, « disposition:ton »]. Même contenu que le bloc SITE_CATALOG de script.js (un test vérifie l'égalité).
function toClient() {
  const out = {};
  ORDER.forEach((id) => {
    const t = MODELS[id];
    out[id] = [t.accent, t.pro ? 1 : 0, t.type, t.name, t.layout + (t.hero === 'light' ? ':l' : (t.dark ? ':d' : ''))];
  });
  return out;
}
// Modèles d'une activité, dans l'ordre d'affichage (gratuits d'abord, puis Pro).
function modelsOf(type) {
  const ids = ORDER.filter((id) => MODELS[id].type === type);
  return ids.filter((id) => !MODELS[id].pro).concat(ids.filter((id) => MODELS[id].pro));
}

module.exports = { ACTIVITIES, MODELS, ORDER, FONTS, FP_LIST, R_OK, fontCss, toClient, modelsOf };
