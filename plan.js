/* plan.js — cálculos puros de Gramo a Gramo (meta de peso, ritmo, fechas). Sin DOM: se prueba con node tests/plan.test.js */
(function (root) {
  'use strict';
  var DAY = 864e5;
  // Tramos de ritmo semanal como % del peso: [ligera, normal, agresiva]
  var BAJAR_ALTO = [0.3, 0.6, 1], BAJAR_BAJO = [0.1, 0.4, 0.8], SUBIR = [0.15, 0.25, 0.5];
  var TOPE = { Bajar: 1, Subir: 0.5 };       // % del peso por semana, máximo
  var KCAL_KG = 7700;                         // aproximación habitual: ~7.700 kcal por kg de peso corporal

  function imc(w, hCm) { return w > 0 && hCm > 0 ? w / Math.pow(hCm / 100, 2) : null; }
  function tramos(obj, imcV) {
    if (obj === 'Subir') return SUBIR;
    if (obj === 'Bajar') return (imcV != null && imcV < 25) ? BAJAR_BAJO : BAJAR_ALTO;
    return [0, 0, 0];
  }
  var RATE_IDX = { lig: 0, nor: 1, agr: 2 };
  function pctOf(obj, rate, imcV) { return rate in RATE_IDX ? tramos(obj, imcV)[RATE_IDX[rate]] : null; }
  function gramsWeek(startW, pct) { return Math.round(startW * pct / 100 * 1000); }
  function capGrams(obj, startW) { return TOPE[obj] ? Math.round(startW * TOPE[obj] / 100 * 1000) : 0; }
  function deltaKcal(gWeek) { return Math.round(gWeek * KCAL_KG / 1000 / 7); }
  function dailyGoal(tdee, obj, gWeek, floor) {
    var d = deltaKcal(gWeek), r = function (x) { return Math.round(x / 10) * 10; };
    if (obj === 'Bajar') { var k = r(tdee - d); return k < floor ? { kcal: floor, limited: true } : { kcal: k, limited: false }; }
    if (obj === 'Subir') return { kcal: r(tdee + d), limited: false };
    return { kcal: r(tdee), limited: false };
  }
  function weeksTo(cur, target, gWeek) { return gWeek > 0 && target ? Math.abs(cur - target) / (gWeek / 1000) : null; }

  /* fechas ISO AAAA-MM-DD */
  function toDate(f) { return new Date(f + 'T12:00:00Z'); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function addDays(f, n) { return iso(new Date(toDate(f).getTime() + n * DAY)); }
  function diffDays(a, b) { return Math.round((toDate(b) - toDate(a)) / DAY); }

  /* peso que toca según el plan en una fecha (recta desde el peso inicial, sin pasarse de la meta) */
  function expected(plan, f) {
    if (!plan || !plan.grams || !plan.target || !plan.start || !plan.startW) return null;
    var wk = diffDays(plan.start, f) / 7, kg = plan.grams / 1000 * Math.max(0, wk);
    var v = plan.obj === 'Subir' ? plan.startW + kg : plan.startW - kg;
    return plan.obj === 'Subir' ? Math.min(v, plan.target) : Math.max(v, plan.target);
  }
  function planEnd(plan) {
    var w = plan && weeksTo(plan.startW, plan.target, plan.grams);
    return w == null ? null : addDays(plan.start, Math.ceil(w * 7));
  }
  /* pendiente por día (kg/día), mínimos cuadrados con los pesos de los últimos `win` días; null si hay pocos datos */
  function slope(pts, today, win) {
    win = win || 28;
    var a = pts.filter(function (p) { var d = diffDays(p.f, today); return d >= 0 && d <= win; });
    if (a.length < 2) return null;
    a.sort(function (x, y) { return x.f < y.f ? -1 : 1; });
    if (diffDays(a[0].f, a[a.length - 1].f) < 6) return null;
    var n = a.length, xs = a.map(function (p) { return diffDays(a[0].f, p.f); }), ys = a.map(function (p) { return p.v; });
    var mx = xs.reduce(function (s, v) { return s + v; }, 0) / n, my = ys.reduce(function (s, v) { return s + v; }, 0) / n, num = 0, den = 0;
    for (var i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) * (xs[i] - mx); }
    return den ? num / den : null;
  }
  /* fecha estimada de llegada a la meta al ritmo real; null si va en dirección contraria o no hay ritmo */
  function eta(cur, target, slopeDay, today) {
    if (slopeDay == null || !target) return null;
    var need = target - cur;
    if (Math.abs(need) < 0.05) return today;
    if (need * slopeDay <= 0 || Math.abs(slopeDay) < 0.003) return null; // no avanza hacia la meta (o menos de ~20 g/sem)
    var d = Math.ceil(need / slopeDay);
    return d > 3650 ? null : addDays(today, d);
  }
  var api = { DAY: DAY, TOPE: TOPE, KCAL_KG: KCAL_KG, imc: imc, tramos: tramos, pctOf: pctOf, gramsWeek: gramsWeek, capGrams: capGrams, deltaKcal: deltaKcal, dailyGoal: dailyGoal, weeksTo: weeksTo, addDays: addDays, diffDays: diffDays, expected: expected, planEnd: planEnd, slope: slope, eta: eta };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GG = api;
})(typeof window !== 'undefined' ? window : globalThis);
