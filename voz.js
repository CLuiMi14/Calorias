/* voz.js — Intérprete de frases dictadas en español para registrar alimentos. Puro: se prueba con node (tests/voz.test.js). */
(function (root) {
  'use strict';
  var NUM = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
    dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
    cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500,
    seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900, mil: 1000, medio: 0.5, media: 0.5, cuarto: 0.25 };
  var TENS = { veinte: 1, treinta: 1, cuarenta: 1, cincuenta: 1, sesenta: 1, setenta: 1, ochenta: 1, noventa: 1 };
  var UNITS = { g: 'g', gr: 'g', grs: 'g', gramo: 'g', gramos: 'g', kg: 'kg', kilo: 'kg', kilos: 'kg', kilogramo: 'kg', kilogramos: 'kg', ml: 'ml', cc: 'ml', mililitro: 'ml', mililitros: 'ml',
    litro: 'l', litros: 'l', unidad: 'u', unidades: 'u', unid: 'u', porcion: 'p', porciones: 'p', taza: 'taza', tazas: 'taza', cucharada: 'cda', cucharadas: 'cda',
    cucharadita: 'cdta', cucharaditas: 'cdta', vaso: 'vaso', vasos: 'vaso', rebanada: 'u', rebanadas: 'u', tajada: 'u', tajadas: 'u', pieza: 'u', piezas: 'u' };
  var FILL = { quiero: 1, agrega: 1, agregar: 1, agregame: 1, anota: 1, anotar: 1, registra: 1, registrar: 1, comi: 1, desayuno: 1, almuerzo: 1, cena: 1, once: 1, colacion: 1, snack: 1, me: 1, desayune: 1, almorce: 1, cene: 1, tome: 1, hoy: 1, de: 1, del: 1, la: 1, el: 1, los: 1, las: 1, unos: 1, unas: 1, algo: 1, con: 0, mi: 1, en: 1, al: 1, a: 1, lo: 1 };
  var STATE = { cocido: 'coc', cocida: 'coc', cocidos: 'coc', cocidas: 'coc', hervido: 'coc', hervida: 'coc', crudo: 'cru', cruda: 'cru', crudos: 'cru', crudas: 'cru' };

  function norm(s) { return String(s).toLowerCase().replace(/yogh?urt/g, 'yogur').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(\d),(\d)/g, '$1.$2').replace(/[^a-z0-9.]+/g, ' ').replace(/\s*\.\s*(?!\d)/g, ' ').trim(); }
  function sing(t) { return t.length > 4 && /es$/.test(t) && !/(ces|des|nes)$/.test(t) ? t.slice(0, -2) : t.length > 3 && /s$/.test(t) ? t.slice(0, -1) : t; }

  /* palabras de número -> dígitos ("doscientos cincuenta" -> 250, "treinta y cinco" -> 35) */
  function numerar(txt) {
    var w = txt.split(' '), out = [], i = 0;
    while (i < w.length) {
      var t = w[i];
      if (/^\d+(\.\d+)?$/.test(t)) { out.push(t); i++; continue; }
      if (t in NUM) {
        var tot = 0, cur = NUM[t], j = i + 1, any = true, last = t;
        // suma de palabras consecutivas: centenas + decenas (+ "y" + unidad)
        while (j < w.length) {
          var n = w[j];
          if (n === 'y' && last in TENS && j + 1 < w.length && w[j + 1] in NUM && NUM[w[j + 1]] < 10 && NUM[w[j + 1]] >= 1) { j++; continue; }
          if (n in NUM && NUM[n] !== 0.5 && NUM[n] !== 0.25 && NUM[last] >= NUM[n] && !(last === 'mil' && NUM[n] >= 1000) && !(NUM[last] < 100 && NUM[n] >= 10 && !(last in TENS) )) {
            if (n === 'mil') break;
            cur += NUM[n]; last = n; j++; continue;
          }
          if (n === 'mil' && cur < 1000) { cur *= 1000; last = n; j++; continue; }
          break;
        }
        tot = cur; out.push(String(tot)); i = j; continue;
      }
      out.push(t); i++;
    }
    return out.join(' ');
  }

  function aGramos(qty, unit, food) {
    if (qty == null) return null;
    if (unit === 'g' || unit === 'ml') return { g: qty, nota: unit === 'ml' ? 'ml contados como g' : '' };
    if (unit === 'kg' || unit === 'l') return { g: qty * 1000, nota: '' };
    if (unit === 'cda') return { g: qty * 15, nota: 'cucharada ≈ 15 g' };
    if (unit === 'cdta') return { g: qty * 5, nota: 'cucharadita ≈ 5 g' };
    if (unit === 'vaso') return { g: qty * 200, nota: 'vaso ≈ 200 g' };
    if (unit === 'taza') return { g: qty * 240, nota: 'taza ≈ 240 g' };
    var por = food && food.por; // gramos de 1 porción/unidad
    if (por > 0) return { g: Math.round(qty * por * 10) / 10, nota: qty + ' × ' + por + ' g' };
    return { g: null, nota: 'sin porción conocida' };
  }

  /* separa la frase en pedazos (uno por alimento) */
  function trozos(txt) {
    var seg = txt.split(/\s+(?:y|e|mas|ademas|tambien)\s+|\s*[,;]\s*/).map(function (s) { return s.trim(); }).filter(Boolean), out = [];
    seg.forEach(function (s) {
      var w = s.split(' '), idx = [];
      w.forEach(function (t, i) { if (/^\d+(\.\d+)?$/.test(t)) idx.push(i); });
      // varias cantidades en un mismo pedazo sin "y": "250 de pollo 100 de arroz" -> se corta antes de cada número que tenga nombre detrás
      if (idx.length > 1) {
        var cut = [0];
        idx.forEach(function (i, k) { if (k > 0) { var prev = w[i - 1]; var u = UNITS[prev]; if (!(u) && prev !== 'de') cut.push(i); else if (u === undefined) cut.push(i); } });
        cut.push(w.length);
        for (var c = 0; c < cut.length - 1; c++) out.push(w.slice(cut[c], cut[c + 1]).join(' '));
      } else out.push(s);
    });
    return out;
  }

  function parsePedazo(s) {
    var w = s.split(' '), qty = null, unit = null, rest = [], st = null;
    for (var i = 0; i < w.length; i++) {
      var t = w[i];
      if (qty == null && /^\d+(\.\d+)?$/.test(t)) {
        qty = parseFloat(t); var nx = w[i + 1];
        if (nx && UNITS[nx]) { unit = UNITS[nx]; i++; }
        if (w[i + 1] === 'de' || w[i + 1] === 'del') i++;
        continue;
      }
      if (!unit && qty == null && UNITS[t] && /^(?:\d|$)/.test(w[i + 1] || '0') && false) continue;
      if (STATE[t]) { st = STATE[t]; continue; }
      if (t in FILL && FILL[t]) continue;
      if (/^(gramos?|g|gr|grs)$/.test(t)) { if (qty != null) unit = unit || 'g'; continue; }
      rest.push(t);
    }
    // "pollo 200 gramos": cantidad detrás del nombre ya quedó capturada arriba; "un yogur" -> 1 unidad
    if (qty != null && !unit) unit = null; // sin unidad: si el número es chico (<=12) se toma como unidades; si no, gramos
    return { qty: qty, unit: unit, q: rest, state: st, raw: s };
  }

  function puntuar(q, f) {
    if (!q.length) return 0;
    var qt = q.map(sing), ft = f.toks, hit = 0, fh = 0;
    qt.forEach(function (t) {
      var best = 0;
      ft.forEach(function (x) { if (x === t) best = Math.max(best, 1); else if (t.length >= 4 && (x.indexOf(t) === 0 || t.indexOf(x) === 0) && x.length >= 4) best = Math.max(best, 0.75); });
      hit += best;
    });
    ft.forEach(function (x) { if (qt.indexOf(x) >= 0) fh++; });
    var cov = hit / qt.length, pre = ft.length ? fh / ft.length : 0;
    return (cov * 0.75 + pre * 0.25) * (f.w || 1);
  }

  function indexar(foods) {
    return foods.map(function (f) {
      var toks = norm(f.name + ' ' + (f.alias || []).join(' ')).split(' ').filter(function (t) { return t && ['de', 'en', 'la', 'el', 'y', 'aprox', 'comida', 'rapida', 'lata', 'fiambre'].indexOf(t) < 0 || false; }).map(sing);
      var nm = norm(f.name).split(' ').filter(Boolean).map(sing);
      var main = nm.filter(function (t) { return ['de', 'en', 'la', 'el', 'y'].indexOf(t) < 0; });
      return Object.assign({}, f, { toks: Array.from(new Set(main.concat(norm((f.alias || []).join(' ')).split(' ').filter(Boolean).map(sing)))) });
    });
  }

  function interpretar(frase, foods) {
    var txt = numerar(norm(frase)), items = [], noEnt = [];
    trozos(txt).forEach(function (s) {
      var p = parsePedazo(s);
      if (!p.q.length) { if (s.trim()) noEnt.push({ texto: s, motivo: 'no encontré un alimento' }); return; }
      var cand = foods.map(function (f) { return { f: f, s: puntuar(p.q, f) }; }).filter(function (x) { return x.s >= 0.5; })
        .sort(function (a, b) { return b.s - a.s || (b.f.mine ? 1 : 0) - (a.f.mine ? 1 : 0) || a.f.toks.length - b.f.toks.length; }).slice(0, 4);
      if (!cand.length) { noEnt.push({ texto: s, motivo: 'no está en la muestra de alimentos' }); return; }
      var unit = p.unit, qty = p.qty;
      if (qty != null && !unit) unit = qty <= 12 && cand[0].f.por > 0 ? 'u' : 'g';
      items.push({ raw: s, qty: qty, unit: unit, state: p.state, cand: cand.map(function (c) { return { food: c.f, score: Math.round(c.s * 100) / 100 }; }), sure: cand[0].s >= 0.85 && (!cand[1] || cand[0].s - cand[1].s >= 0.15) });
    });
    return { items: items, noEntendidos: noEnt, texto: txt };
  }
  var API = { interpretar: interpretar, indexar: indexar, aGramos: aGramos, numerar: numerar, norm: norm };
  root.GGVoz = API; if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
