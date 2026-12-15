// api/_lib/academy-catalog-plus.js
// Extension du catalogue des auto-études : de nouveaux domaines pour couvrir les métiers, les langues et les études du monde entier.
// Chargé par academy-catalog.js (qui lui passe ses outils G, langGroup et CATEGORIES). Données pures : pas d'accès base de données.
// Textes écrits « français|English ». Les sujets sont libres : l'élève peut toujours écrire le sien.

module.exports = function extend(tools) {
  const { G, langGroup, CATEGORIES } = tools;
  const add = (catId, groups) => {
    const c = CATEGORIES.find((x) => x.id === catId);
    if (!c) return;
    groups.forEach((g) => { if (!c.groups.some((x) => x.id === g.id)) c.groups.push(g); });
  };

  /* ---------------- Langues ---------------- */
  add('languages', [
    langGroup('Coréen|Korean', { extra: ['Hangul : lire et écrire l\'alphabet coréen|Hangul: reading and writing the Korean alphabet'] }),
    langGroup('Hindi|Hindi', { extra: ['Devanagari : lire et écrire l\'alphabet|Devanagari: reading and writing the alphabet'] }),
    langGroup('Indonésien et malais|Indonesian and Malay'),
    langGroup('Grec|Greek', { extra: ['L\'alphabet grec|The Greek alphabet'] }),
    langGroup('Polonais|Polish'),
    langGroup('Hébreu|Hebrew', { extra: ['L\'alphabet hébreu|The Hebrew alphabet'] }),
    langGroup('Persan (farsi)|Persian (Farsi)'),
    langGroup('Amharique|Amharic'),
    langGroup('Zoulou|Zulu'),
    langGroup('Yoruba|Yoruba'),
    langGroup('Haoussa|Hausa'),
    langGroup('Kikongo|Kikongo'),
    langGroup('Tshiluba|Tshiluba'),
    langGroup('Kinyarwanda|Kinyarwanda'),
    langGroup('Latin|Latin', { skip: ['Compréhension orale', 'Langue des affaires'] }),
    // Langues du Cameroun et d'Afrique centrale, de l'Ouest, de l'Est et australe
    langGroup('Douala (duálá)|Douala (Duálá)', { skip: ['Analyse de texte', 'Langue des affaires'], extra: ['Salutations, politesse et vie quotidienne en douala|Greetings, politeness and daily life in Douala', 'Les tons et la prononciation du douala|Tones and pronunciation in Douala', 'Proverbes et traditions du peuple douala|Proverbs and traditions of the Douala people'] }),
    langGroup('Ewondo|Ewondo', { skip: ['Analyse de texte', 'Langue des affaires'] }),
    langGroup('Basaa (bassa)|Basaa (Bassa)', { skip: ['Analyse de texte', 'Langue des affaires'] }),
    langGroup('Bulu|Bulu', { skip: ['Analyse de texte', 'Langue des affaires'] }),
    langGroup('Ghomala\' (bamiléké)|Ghomala\' (Bamileke)', { skip: ['Analyse de texte', 'Langue des affaires'] }),
    langGroup('Fulfulde (peul)|Fulfulde (Fula)'),
    langGroup('Sango|Sango', { skip: ['Analyse de texte', 'Langue des affaires'] }),
    langGroup('Wolof|Wolof'),
    langGroup('Bambara|Bambara'),
    langGroup('Mooré|Mooré', { skip: ['Analyse de texte', 'Langue des affaires'] }),
    langGroup('Twi (akan)|Twi (Akan)'),
    langGroup('Igbo|Igbo'),
    langGroup('Kirundi|Kirundi'),
    langGroup('Somali|Somali'),
    langGroup('Oromo|Oromo'),
    langGroup('Tigrinya|Tigrinya'),
    langGroup('Shona|Shona'),
    langGroup('Xhosa|Xhosa'),
    langGroup('Sesotho|Sesotho'),
    langGroup('Setswana|Setswana'),
    langGroup('Malgache|Malagasy'),
    // Langues du monde
    langGroup('Ukrainien|Ukrainian'),
    langGroup('Roumain|Romanian'),
    langGroup('Suédois|Swedish'),
    langGroup('Tchèque|Czech'),
    langGroup('Vietnamien|Vietnamese'),
    langGroup('Thaï|Thai'),
    langGroup('Bengali|Bengali'),
    langGroup('Ourdou|Urdu'),
    langGroup('Tamoul|Tamil'),
    langGroup('Tagalog (philippin)|Tagalog (Filipino)'),
    langGroup('Créole haïtien|Haitian Creole', { skip: ['Analyse de texte', 'Langue des affaires'] })
  ]);

  /* ---------------- Informatique ---------------- */
  add('tech', [
    G('Design UX/UI|UX/UI design', ['Comprendre les utilisateurs et leurs besoins|Understanding users and their needs', 'Maquettes et prototypes|Wireframes and prototypes', 'Design d\'interface mobile|Mobile interface design', 'Accessibilité et lisibilité|Accessibility and readability', 'Systèmes de design et composants|Design systems and components', 'Tester son interface avec de vrais utilisateurs|Testing your interface with real users']),
    G('Création de jeux vidéo|Game development', ['Concevoir un jeu : idée et règles|Designing a game: idea and rules', 'Moteurs de jeu : les bases|Game engines: the basics', 'Programmer le gameplay|Programming gameplay', 'Graphismes 2D et animation|2D graphics and animation', 'Son et musique de jeu|Game sound and music', 'Publier et vendre son jeu|Publishing and selling your game']),
    G('Git, DevOps et déploiement|Git, DevOps and deployment', ['Git et GitHub pour débutants|Git and GitHub for beginners', 'Travailler en équipe avec les branches|Working in a team with branches', 'Mettre un site en ligne|Putting a site online', 'Conteneurs et Docker|Containers and Docker', 'Automatiser les tests et les livraisons|Automating tests and releases', 'Surveiller une application en production|Monitoring an application in production']),
    G('Blockchain et cryptomonnaies|Blockchain and cryptocurrencies', ['Comprendre la blockchain|Understanding the blockchain', 'Portefeuilles et sécurité|Wallets and security', 'Reconnaître les arnaques|Recognising scams', 'Contrats intelligents : les bases|Smart contracts: the basics', 'Cryptomonnaies et règles locales|Cryptocurrencies and local rules']),
    G('Tests et qualité logicielle|Software testing and quality', ['Pourquoi tester un logiciel|Why test software', 'Écrire des cas de test|Writing test cases', 'Tests automatisés|Automated testing', 'Trouver et signaler un bug|Finding and reporting a bug', 'Métier de testeur QA|Working as a QA tester']),
    G('Support informatique et assistance|IT support and helpdesk', ['Diagnostiquer une panne d\'ordinateur|Diagnosing a computer fault', 'Installer et configurer un poste|Installing and setting up a workstation', 'Réseaux domestiques et Wi-Fi|Home networks and Wi-Fi', 'Sauvegarde et récupération de données|Backup and data recovery', 'Accueillir et aider l\'utilisateur|Welcoming and helping the user'])
  ]);

  /* ---------------- Business ---------------- */
  add('business', [
    G('Commerce en ligne|E-commerce', ['Lancer sa boutique en ligne|Launching your online shop', 'Fiches produits qui vendent|Product pages that sell', 'Paiement mobile et livraison|Mobile payment and delivery', 'Vendre sur les réseaux sociaux|Selling on social media', 'Service client et retours|Customer service and returns', 'Suivre ses ventes et ses marges|Tracking sales and margins']),
    G('Immobilier|Real estate', ['Comprendre le marché immobilier|Understanding the property market', 'Acheter, vendre, louer : étapes et documents|Buying, selling, renting: steps and documents', 'Estimer la valeur d\'un bien|Valuing a property', 'Métier d\'agent immobilier|Working as an estate agent', 'Gérer un bien locatif|Managing a rental property']),
    G('Banque, assurance et microfinance|Banking, insurance and microfinance', ['Comment fonctionne une banque|How a bank works', 'Crédit : types, taux et remboursement|Credit: types, rates and repayment', 'Assurances : couvrir les risques|Insurance: covering risks', 'Microfinance et tontines|Microfinance and community savings', 'Paiement mobile et monnaie électronique|Mobile payments and e-money']),
    G('Import-export et douane|Import-export and customs', ['Les bases du commerce international|International trade basics', 'Documents et formalités douanières|Customs documents and procedures', 'Incoterms et transport de marchandises|Incoterms and freight', 'Trouver des fournisseurs fiables|Finding reliable suppliers', 'Calculer le coût complet d\'un import|Calculating the full cost of an import']),
    G('Petit commerce et boutique|Small shop management', ['Gérer son stock|Managing stock', 'Fixer ses prix et sa marge|Setting prices and margin', 'Tenir un cahier de caisse|Keeping a cash book', 'Fidéliser ses clients|Keeping customers loyal', 'Séparer l\'argent du commerce et l\'argent personnel|Separating shop money from personal money']),
    G('Création de plan d\'affaires et financement|Business plans and funding', ['Étudier son marché|Studying your market', 'Rédiger un plan d\'affaires|Writing a business plan', 'Prévisions financières simples|Simple financial forecasts', 'Trouver un financement|Finding funding', 'Présenter son projet à des investisseurs|Pitching to investors']),
    G('Gestion de la qualité et des processus|Quality and process management', ['Notions de qualité et de normes|Quality and standards basics', 'Cartographier un processus|Mapping a process', 'Résoudre un problème avec méthode|Solving problems with a method', 'Audits et amélioration continue|Audits and continuous improvement', 'Lean et réduction des gaspillages|Lean and waste reduction'])
  ]);

  /* ---------------- Sciences ---------------- */
  add('science', [
    G('Géologie et mines|Geology and mining', ['Roches, minéraux et formation de la Terre|Rocks, minerals and Earth formation', 'Lire une carte géologique|Reading a geological map', 'Prospection et exploitation minière|Prospecting and mining', 'Eau souterraine et forages|Groundwater and boreholes', 'Sécurité et environnement des mines|Mine safety and environment']),
    G('Énergies renouvelables et solaire|Renewable energy and solar', ['Les sources d\'énergie|Energy sources', 'Panneaux solaires : fonctionnement|How solar panels work', 'Dimensionner un système solaire autonome|Sizing an off-grid solar system', 'Batteries, onduleurs et régulateurs|Batteries, inverters and charge controllers', 'Hydroélectricité, biogaz et éolien|Hydropower, biogas and wind', 'Économies d\'énergie à la maison|Saving energy at home']),
    G('Climat et météorologie|Climate and weather', ['Comprendre la météo|Understanding the weather', 'Lire une carte météo|Reading a weather map', 'Le changement climatique|Climate change', 'Climats d\'Afrique et du monde|Climates of Africa and the world', 'S\'adapter aux événements extrêmes|Adapting to extreme events']),
    G('Écologie et biodiversité|Ecology and biodiversity', ['Écosystèmes et chaînes alimentaires|Ecosystems and food chains', 'Forêts, fleuves et biodiversité du Bassin du Congo|Forests, rivers and biodiversity of the Congo Basin', 'Pollution et déchets|Pollution and waste', 'Développement durable|Sustainable development', 'Protéger la nature près de chez soi|Protecting nature near home']),
    G('Robotique|Robotics', ['Qu\'est-ce qu\'un robot|What is a robot', 'Capteurs et moteurs|Sensors and motors', 'Programmer un robot simple|Programming a simple robot', 'Microcontrôleurs : Arduino|Microcontrollers: Arduino', 'Construire un projet robotique|Building a robotics project']),
    G('Biotechnologie et agroalimentaire|Biotechnology and food science', ['Fermentation et transformation des aliments|Fermentation and food processing', 'Conservation et sécurité alimentaire|Food preservation and safety', 'Génétique : les bases|Genetics: the basics', 'Laboratoire : bonnes pratiques|Laboratory good practice', 'Qualité et normes alimentaires|Food quality and standards'])
  ]);

  /* ---------------- Santé ---------------- */
  add('health', [
    G('Dentisterie et santé bucco-dentaire|Dentistry and oral health', ['Anatomie de la bouche et des dents|Anatomy of the mouth and teeth', 'Hygiène et prévention des caries|Hygiene and cavity prevention', 'Maladies des gencives|Gum diseases', 'Soins courants et urgences dentaires|Common treatments and dental emergencies', 'Assistant dentaire : le métier|Working as a dental assistant']),
    G('Pédiatrie|Paediatrics', ['Croissance et développement de l\'enfant|Child growth and development', 'Vaccination et calendrier|Vaccination and schedules', 'Maladies fréquentes de l\'enfant|Common childhood illnesses', 'Alimentation du nourrisson|Infant feeding', 'Signes de danger chez l\'enfant|Danger signs in children']),
    G('Laboratoire médical|Medical laboratory', ['Prélèvements et hygiène|Sampling and hygiene', 'Hématologie : les bases|Haematology: the basics', 'Microbiologie et parasitologie|Microbiology and parasitology', 'Biochimie sanguine|Blood biochemistry', 'Qualité et sécurité au laboratoire|Laboratory quality and safety']),
    G('Kinésithérapie et réadaptation|Physiotherapy and rehabilitation', ['Muscles, articulations et mouvement|Muscles, joints and movement', 'Prévenir et soulager les douleurs du dos|Preventing and easing back pain', 'Rééducation après blessure|Rehabilitation after injury', 'Exercices thérapeutiques|Therapeutic exercises', 'Accompagner une personne âgée|Supporting an older person']),
    G('Santé animale et vétérinaire|Animal health and veterinary basics', ['Anatomie et comportement des animaux|Animal anatomy and behaviour', 'Vaccination et vermifugation|Vaccination and deworming', 'Maladies courantes du bétail|Common livestock diseases', 'Soins aux animaux de compagnie|Pet care', 'Hygiène et biosécurité d\'un élevage|Farm hygiene and biosecurity']),
    G('Gestion des soins et des structures de santé|Healthcare administration', ['Organisation d\'un centre de santé|Organising a health centre', 'Dossiers patients et confidentialité|Patient records and confidentiality', 'Gestion des médicaments et des stocks|Managing medicines and stock', 'Qualité et sécurité des soins|Care quality and safety', 'Accueil et orientation des patients|Welcoming and guiding patients'])
  ]);

  /* ---------------- Mathématiques ---------------- */
  add('math', [
    G('Mathématiques du primaire et du collège|Primary and middle school maths', ['Nombres, fractions et décimaux|Numbers, fractions and decimals', 'Pourcentages et proportionnalité|Percentages and proportionality', 'Géométrie plane|Plane geometry', 'Problèmes de la vie courante|Everyday problems', 'Équations simples|Simple equations', 'Mesures et conversions|Measurement and conversions']),
    G('Mathématiques du lycée|High school maths', ['Fonctions et courbes|Functions and graphs', 'Suites numériques|Sequences', 'Trigonométrie|Trigonometry', 'Dérivées et applications|Derivatives and applications', 'Probabilités et dénombrement|Probability and counting', 'Vecteurs et géométrie dans l\'espace|Vectors and 3D geometry']),
    G('Mathématiques financières|Financial mathematics', ['Intérêts simples et composés|Simple and compound interest', 'Annuités et remboursement d\'un prêt|Annuities and loan repayment', 'Taux de change et conversions|Exchange rates and conversions', 'Évaluer un investissement|Evaluating an investment', 'Calculs commerciaux : marge, TVA, remises|Business calculations: margin, VAT, discounts']),
    G('Statistiques avec tableur|Statistics with spreadsheets', ['Saisir et nettoyer des données|Entering and cleaning data', 'Moyenne, médiane et écart-type|Mean, median and standard deviation', 'Graphiques clairs|Clear charts', 'Corrélation et régression simple|Correlation and simple regression', 'Enquête et échantillonnage|Surveys and sampling'])
  ]);

  /* ---------------- Arts ---------------- */
  add('arts', [
    G('Cuisine et pâtisserie|Cooking and pastry', ['Bases de la cuisine et hygiène|Cooking basics and hygiene', 'Cuisine africaine : plats et techniques|African cooking: dishes and techniques', 'Pâtisserie et boulangerie|Pastry and baking', 'Techniques de découpe et de cuisson|Cutting and cooking techniques', 'Cuisine pour vendre : coûts et portions|Cooking to sell: costs and portions', 'Cuisines du monde|World cuisines']),
    G('Animation et 3D|Animation and 3D', ['Principes de l\'animation|Principles of animation', 'Modélisation 3D : les bases|3D modelling basics', 'Animation de personnages|Character animation', 'Textures, lumières et rendu|Textures, lighting and rendering', 'Motion design pour les réseaux sociaux|Motion design for social media']),
    G('Coiffure, beauté et esthétique|Hairdressing, beauty and aesthetics', ['Hygiène et matériel du salon|Salon hygiene and tools', 'Types de cheveux et de peaux|Hair and skin types', 'Coupes, tresses et mise en forme|Cuts, braids and styling', 'Maquillage : techniques de base|Makeup: basic techniques', 'Soins du visage et des mains|Face and hand care', 'Ouvrir et gérer un salon|Opening and running a salon']),
    G('Architecture|Architecture', ['Lire et dessiner un plan|Reading and drawing a plan', 'Histoire et styles d\'architecture|Architectural history and styles', 'Concevoir une maison simple|Designing a simple house', 'Matériaux et climat|Materials and climate', 'Logiciels de dessin et de modélisation|Drawing and modelling software']),
    G('Audio, podcast et radio|Audio, podcasting and radio', ['Enregistrer une voix propre|Recording a clean voice', 'Monter un épisode|Editing an episode', 'Écrire pour l\'oreille|Writing for the ear', 'Animer et interviewer|Hosting and interviewing', 'Publier et faire connaître son podcast|Publishing and promoting your podcast']),
    G('Montage vidéo et création de contenu|Video editing and content creation', ['Choisir son matériel avec un petit budget|Choosing gear on a small budget', 'Filmer avec un téléphone|Filming with a phone', 'Monter une vidéo : coupes, rythme, sous-titres|Editing a video: cuts, pace, subtitles', 'Écrire un scénario court|Writing a short script', 'Miniatures et titres qui donnent envie|Thumbnails and titles that attract viewers', 'Gagner de l\'argent avec ses vidéos|Earning money from your videos'])
  ]);

  /* ---------------- Sport ---------------- */
  add('sport', [
    G('Randonnée, camping et survie|Hiking, camping and survival', ['Préparer une sortie en sécurité|Preparing a safe outing', 'S\'orienter avec une carte et une boussole|Navigating with a map and compass', 'Camper : matériel et installation|Camping: gear and setup', 'Eau, feu et abri|Water, fire and shelter', 'Premiers secours en pleine nature|Wilderness first aid']),
    G('Danse et fitness dansé|Dance and dance fitness', ['Rythme et musicalité|Rhythm and musicality', 'Danses africaines : bases|African dance: basics', 'Danses de couple|Partner dances', 'Chorégraphie : apprendre et créer|Choreography: learning and creating', 'Échauffement et prévention des blessures|Warm-up and injury prevention']),
    G('Golf et tennis de table|Golf and table tennis', ['Règles et vocabulaire|Rules and vocabulary', 'Technique de base|Basic technique', 'Équipement|Equipment', 'Tactique et stratégie|Tactics and strategy', 'Entraînement et progression|Training and progress']),
    G('Esport et jeux vidéo compétitifs|Esports and competitive gaming', ['Comprendre l\'esport|Understanding esports', 'Entraînement et analyse de ses parties|Training and reviewing your games', 'Communication et jeu d\'équipe|Communication and teamwork', 'Santé : sommeil, yeux et posture|Health: sleep, eyes and posture', 'Devenir créateur ou entraîneur|Becoming a creator or coach'])
  ]);

  /* ---------------- Examens ---------------- */
  add('exams', [
    G('Tests d\'admission internationaux (SAT, GRE, GMAT)|International admission tests (SAT, GRE, GMAT)', ['Comprendre le format des tests|Understanding the test formats', 'Raisonnement quantitatif|Quantitative reasoning', 'Lecture critique et vocabulaire|Critical reading and vocabulary', 'Rédaction de l\'essai|Essay writing', 'Gestion du temps pendant l\'épreuve|Time management during the test', 'Plan de révision sur 8 semaines|An 8-week study plan']),
    G('Concours de la fonction publique|Civil service exams', ['Comprendre le concours et le dossier|Understanding the exam and the application', 'Culture générale|General knowledge', 'Droit public et institutions|Public law and institutions', 'Épreuves écrites : note de synthèse|Written tests: summary notes', 'Entretien devant le jury|Interview with the panel']),
    G('Certifications informatiques|IT certifications', ['Choisir sa certification|Choosing your certification', 'Réseaux : bases pour CCNA|Networking: CCNA basics', 'Bases pour CompTIA A+ et Security+|CompTIA A+ and Security+ basics', 'Cloud : bases pour AWS ou Azure|Cloud: AWS or Azure basics', 'Réviser avec des questions types|Studying with practice questions']),
    G('Certifications professionnelles|Professional certifications', ['Gestion de projet : PMP et PRINCE2|Project management: PMP and PRINCE2', 'Comptabilité et finance : ACCA, CFA, CPA|Accounting and finance: ACCA, CFA, CPA', 'Qualité et audit|Quality and auditing', 'Ressources humaines : certifications|Human resources certifications', 'Construire un plan d\'étude réaliste|Building a realistic study plan']),
    G('Examens d\'État et baccalauréats d\'Afrique|African national and baccalaureate exams', ['Comprendre les épreuves et les coefficients|Understanding the papers and weightings', 'Mathématiques : sujets types|Maths: typical papers', 'Français : dissertation et commentaire|French: essay and text commentary', 'Sciences : méthode pour les exercices|Sciences: method for exercises', 'Organiser ses révisions|Organising your revision'])
  ]);

  /* ---------------- Métiers ---------------- */
  add('career', [
    G('Mécanique automobile et moto|Automotive and motorcycle mechanics', ['Comment fonctionne un moteur|How an engine works', 'Entretien courant : vidange, freins, pneus|Routine maintenance: oil, brakes, tyres', 'Diagnostiquer une panne|Diagnosing a fault', 'Électricité et batterie du véhicule|Vehicle electrics and battery', 'Moto : entretien et réparations|Motorcycle maintenance and repairs', 'Ouvrir et gérer un garage|Opening and running a garage']),
    G('Électricité du bâtiment et installation solaire|Building electrics and solar installation', ['Lois de base de l\'électricité|Basic laws of electricity', 'Lire un schéma électrique|Reading an electrical diagram', 'Installer prises, lampes et tableau|Installing sockets, lights and a panel', 'Protection et sécurité électrique|Electrical protection and safety', 'Installer un kit solaire|Installing a solar kit', 'Dépannage d\'une installation|Troubleshooting an installation']),
    G('Soudure et métallurgie|Welding and metalwork', ['Sécurité et équipement du soudeur|Welder safety and equipment', 'Soudure à l\'arc|Arc welding', 'Lire un plan de soudure|Reading a welding drawing', 'Découpe et assemblage de métaux|Cutting and joining metal', 'Fabriquer portails, grilles et charpentes|Making gates, grilles and frames']),
    G('Menuiserie et ébénisterie|Carpentry and woodwork', ['Les bois et leurs usages|Types of wood and their uses', 'Outils et sécurité|Tools and safety', 'Assemblages de base|Basic joints', 'Fabriquer un meuble simple|Making a simple piece of furniture', 'Finitions et vernis|Finishing and varnish', 'Calculer le prix d\'une commande|Pricing a job']),
    G('Plomberie et assainissement|Plumbing and sanitation', ['Réseaux d\'eau : principes|Water supply: principles', 'Raccords, tuyaux et outils|Fittings, pipes and tools', 'Réparer fuites et robinets|Fixing leaks and taps', 'Installer sanitaires et chauffe-eau|Installing sanitary fittings and water heaters', 'Assainissement et fosses|Sanitation and septic tanks']),
    G('Journalisme et médias|Journalism and media', ['Écrire une information claire|Writing a clear news story', 'Vérifier ses sources et lutter contre les fausses nouvelles|Checking sources and fighting misinformation', 'Interview et reportage|Interviews and reporting', 'Éthique et droit de la presse|Ethics and press law', 'Journalisme sur mobile et réseaux sociaux|Mobile and social media journalism']),
    G('Traduction et interprétariat|Translation and interpreting', ['Méthodes de traduction|Translation methods', 'Outils de traduction assistée|Computer-assisted translation tools', 'Traduction juridique, technique et commerciale|Legal, technical and business translation', 'Interprétariat de liaison et consécutif|Liaison and consecutive interpreting', 'Devenir traducteur indépendant|Becoming a freelance translator']),
    G('Centre d\'appels et service client|Call centres and customer support', ['Accueillir un client au téléphone|Handling a customer call', 'Gérer un client mécontent|Handling an unhappy customer', 'Écrire des réponses claires|Writing clear replies', 'Outils de support et suivi des demandes|Support tools and ticket tracking', 'Mesurer la satisfaction client|Measuring customer satisfaction']),
    G('Organisations humanitaires et ONG|NGOs and humanitarian work', ['Comment fonctionne une ONG|How an NGO works', 'Monter un projet et un budget|Building a project and a budget', 'Demander un financement|Applying for funding', 'Suivi, évaluation et rapports|Monitoring, evaluation and reporting', 'Travailler sur le terrain en sécurité|Working safely in the field']),
    G('Aviation et compagnies aériennes|Aviation and airlines', ['Comment vole un avion|How an aircraft flies', 'Métiers de l\'aéroport|Airport careers', 'Personnel navigant : formation et service en cabine|Cabin crew: training and service', 'Sécurité et réglementation aérienne|Aviation safety and regulation', 'Anglais de l\'aviation|Aviation English']),
    G('Recherche d\'emploi, CV et entretiens|Job search, CV and interviews', ['Écrire un CV clair|Writing a clear CV', 'Lettre de motivation|Cover letters', 'Trouver des offres et se faire remarquer|Finding offers and getting noticed', 'Réussir un entretien|Succeeding in an interview', 'Négocier son salaire|Negotiating a salary', 'Profil professionnel en ligne|Your professional profile online'])
  ]);

  /* ---------------- Société ---------------- */
  add('society', [
    G('Droits humains et citoyenneté|Human rights and citizenship', ['Les droits humains : histoire et principes|Human rights: history and principles', 'Droits de l\'enfant et de la femme|Children\'s and women\'s rights', 'Devoirs et participation du citoyen|Duties and civic participation', 'Les institutions de protection des droits|Human rights institutions', 'Défendre ses droits au quotidien|Defending your rights in daily life']),
    G('Géopolitique|Geopolitics', ['Lire une carte du monde politique|Reading a political world map', 'Grandes puissances et alliances|Major powers and alliances', 'Ressources, énergie et conflits|Resources, energy and conflicts', 'L\'Afrique dans le monde|Africa in the world', 'Organisations internationales|International organisations']),
    G('Anthropologie et cultures|Anthropology and cultures', ['Qu\'est-ce que la culture|What is culture', 'Familles, parenté et traditions|Families, kinship and traditions', 'Langues et identités|Languages and identities', 'Arts, rites et croyances|Arts, rites and beliefs', 'Rencontre des cultures|Cultural encounters']),
    G('Religions du monde (culture générale)|World religions (general knowledge)', ['Pourquoi étudier les religions|Why study religions', 'Judaïsme, christianisme et islam|Judaism, Christianity and Islam', 'Hindouisme et bouddhisme|Hinduism and Buddhism', 'Religions traditionnelles africaines|African traditional religions', 'Dialogue et respect entre croyances|Dialogue and respect between beliefs']),
    G('Communication, médias et information|Communication, media and information', ['Comment fonctionnent les médias|How media work', 'Reconnaître les fausses informations|Spotting false information', 'Publicité et influence|Advertising and influence', 'Prendre la parole dans les médias|Speaking in the media', 'Réseaux sociaux : usages et risques|Social media: uses and risks'])
  ]);

  /* ---------------- Développement personnel ---------------- */
  add('personal', [
    G('Mémoire et techniques d\'apprentissage|Memory and learning techniques', ['Comment fonctionne la mémoire|How memory works', 'Apprendre plus vite avec la répétition espacée|Learning faster with spaced repetition', 'Prendre des notes efficaces|Taking effective notes', 'Se concentrer et éviter les distractions|Focusing and avoiding distractions', 'Apprendre seul avec Internet|Self-learning with the internet']),
    G('Pensée critique et créativité|Critical thinking and creativity', ['Raisonner sans se tromper|Reasoning without being fooled', 'Résoudre un problème étape par étape|Solving a problem step by step', 'Générer des idées|Generating ideas', 'Prendre une bonne décision|Making a good decision', 'Débattre avec respect|Debating with respect']),
    G('Vivre et voyager à l\'étranger|Living and travelling abroad', ['Préparer un voyage|Preparing a trip', 'Visas et documents : bien s\'informer|Visas and documents: getting reliable information', 'S\'installer dans un nouveau pays|Settling in a new country', 'Budget et argent à l\'étranger|Budget and money abroad', 'Comprendre une autre culture|Understanding another culture']),
    G('Bricolage, jardinage et entretien de la maison|DIY, gardening and home care', ['Outils et réparations simples|Tools and simple repairs', 'Peinture et petits travaux|Painting and small jobs', 'Potager et plantes|Vegetable garden and plants', 'Entretien et organisation de la maison|Home upkeep and organisation', 'Économiser l\'eau et l\'énergie|Saving water and energy']),
    G('Négociation et résolution de conflits|Negotiation and conflict resolution', ['Préparer une négociation|Preparing a negotiation', 'Écouter et reformuler|Listening and rephrasing', 'Gérer la colère et la tension|Managing anger and tension', 'Médiation entre deux personnes|Mediating between two people', 'Dire non avec respect|Saying no respectfully']),
    G('Gestion du stress et bien-être au quotidien|Stress management and everyday wellbeing', ['Comprendre le stress|Understanding stress', 'Respiration et relaxation|Breathing and relaxation', 'Sommeil de qualité|Good sleep', 'Équilibre travail-vie privée|Work-life balance', 'Savoir demander de l\'aide|Knowing when to ask for help'])
  ]);
};
