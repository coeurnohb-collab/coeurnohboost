/* =========================================================
   BÉNÉFICES PAR PÉRIODE — page admin (lecture seule)
   Avant : l'onglet relisait TOUTES les commandes à chaque ouverture (de plus en plus lent et coûteux en lectures Firestore).
   Maintenant : seules les commandes de la période choisie sont lues (par défaut 30 jours), jamais plus de 3 000 d'un coup,
   sauf si l'administrateur choisit explicitement « Tout ».
   Ce fichier ne contient que la logique (calcul + requête) ; l'affichage est dans admin.js (loadProfitAdmin).
   Aucun solde n'est écrit ici : c'est un rapport.
   ========================================================= */
(function (root) {
  'use strict';
  var LIMIT = 3000;
  var PERIODS = [
    { id: 'today', label: "Aujourd'hui" },
    { id: '7', label: '7 derniers jours' },
    { id: '30', label: '30 derniers jours' },
    { id: 'month', label: 'Ce mois-ci' },
    { id: '92', label: '3 derniers mois' },
    { id: 'all', label: 'Tout (peut être lent)' }
  ];
  var DEFAULT_PERIOD = '30';
  var round2 = function (n) { return Math.round((Number(n) || 0) * 100) / 100; };

  function label(period) {
    for (var i = 0; i < PERIODS.length; i++) if (PERIODS[i].id === period) return PERIODS[i].label;
    return PERIODS[2].label;
  }

  /* Début de la période (texte ISO, comme le champ createdAt des commandes) ; null = depuis toujours. */
  function periodStart(period, now) {
    now = now || new Date();
    if (period === 'all') return null;
    var d;
    if (period === 'today') d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    else if (period === 'month') d = new Date(now.getFullYear(), now.getMonth(), 1);
    else {
      var n = parseInt(period, 10);
      if (!(n > 0 && n <= 366)) n = parseInt(DEFAULT_PERIOD, 10);
      d = new Date(now.getTime() - n * 86400000);
    }
    return d.toISOString();
  }

  /* Calcul sur une liste de commandes (objets). Revenus et coûts : seulement les commandes dont le coût MoreThanPanel est connu. */
  function compute(orders) {
    var revenue = 0, cost = 0, withCost = 0, unknown = 0;
    (orders || []).forEach(function (d) {
      d = d || {};
      if (typeof d.mtpCost === 'number' && isFinite(d.mtpCost)) {
        revenue += Number(d.price) || 0;
        cost += d.mtpCost;
        withCost++;
      } else if (d.status === 'processing' || d.status === 'completed') {
        unknown++; // commande automatisée ou terminée dont le coût est inconnu : signalée à part, jamais comptée
      }
    });
    revenue = round2(revenue); cost = round2(cost);
    var profit = round2(revenue - cost);
    return { revenue: revenue, cost: cost, profit: profit, margin: revenue > 0 ? (profit / revenue) * 100 : 0, countWithCost: withCost, unknown: unknown };
  }

  /* Lit les commandes de la période (jamais toute la collection sauf « Tout ») puis calcule. */
  function load(db, period, now) {
    var start = periodStart(period, now);
    var q = db.collection('orders');
    if (start) q = q.where('createdAt', '>=', start).orderBy('createdAt', 'desc').limit(LIMIT);
    return q.get().then(function (snap) {
      var list = [];
      snap.forEach(function (doc) { list.push(doc.data()); });
      var r = compute(list);
      r.period = period; r.start = start; r.read = list.length;
      r.truncated = !!start && list.length >= LIMIT;
      return r;
    });
  }

  var api = { LIMIT: LIMIT, PERIODS: PERIODS, DEFAULT_PERIOD: DEFAULT_PERIOD, label: label, periodStart: periodStart, compute: compute, load: load };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CNProfit = api;
})(typeof window !== 'undefined' ? window : globalThis);
