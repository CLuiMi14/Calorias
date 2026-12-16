// Pruebas de plan.js: node tests/plan.test.js
const assert = require('assert'); const G = require('../plan.js'); let n = 0; const t = (m, f) => { f(); n++; console.log('ok -', m); };
t('IMC', () => { assert.ok(Math.abs(G.imc(104, 175) - 33.96) < 0.01); assert.strictEqual(G.imc(0, 175), null); });
t('tramos por IMC', () => { assert.deepStrictEqual(G.tramos('Bajar', 34), [0.3, 0.6, 1]); assert.deepStrictEqual(G.tramos('Bajar', 22), [0.1, 0.4, 0.8]); assert.deepStrictEqual(G.tramos('Subir', 22), [0.15, 0.25, 0.5]); });
t('IMC exacto 25 usa tramo alto', () => assert.deepStrictEqual(G.tramos('Bajar', 25), [0.3, 0.6, 1]));
t('gramos por semana y tope', () => { assert.strictEqual(G.gramsWeek(104, 0.6), 624); assert.strictEqual(G.capGrams('Bajar', 104), 1040); assert.strictEqual(G.capGrams('Subir', 70), 350); assert.strictEqual(G.capGrams('Mantener', 70), 0); });
t('déficit diario ~ 624 g/sem = 686 kcal', () => assert.strictEqual(G.deltaKcal(624), 686));
t('meta diaria respeta el piso', () => { assert.deepStrictEqual(G.dailyGoal(2686, 'Bajar', 624, 1500), { kcal: 2000, limited: false }); assert.deepStrictEqual(G.dailyGoal(1800, 'Bajar', 624, 1500), { kcal: 1500, limited: true }); assert.strictEqual(G.dailyGoal(2000, 'Subir', 350, 1500).kcal, 2390); assert.strictEqual(G.dailyGoal(2000, 'Mantener', 0, 1500).kcal, 2000); });
t('semanas y fecha fin', () => { assert.ok(Math.abs(G.weeksTo(104, 90, 624) - 22.44) < 0.01); assert.strictEqual(G.planEnd({ obj: 'Bajar', startW: 104, target: 90, grams: 624, start: '2026-12-01' }), '2027-05-08'); });
t('peso esperado', () => { const p = { obj: 'Bajar', startW: 104, target: 90, grams: 700, start: '2026-12-01' }; assert.ok(Math.abs(G.expected(p, '2026-12-15') - 102.6) < 1e-9); assert.strictEqual(G.expected(p, '2030-01-01'), 90); assert.strictEqual(G.expected(p, '2026-11-01'), 104); });
t('pendiente y llegada', () => { const pts = [{ f: '2026-12-01', v: 104 }, { f: '2026-12-08', v: 103.2 }, { f: '2026-12-15', v: 102.4 }]; const s = G.slope(pts, '2026-12-16'); assert.ok(Math.abs(s - (-0.8 / 7)) < 1e-9); const e = G.eta(102.4, 90, s, '2026-12-16'); assert.strictEqual(e, '2027-04-04'); });
t('sin datos suficientes no hay ritmo', () => { assert.strictEqual(G.slope([{ f: '2026-12-15', v: 100 }], '2026-12-16'), null); assert.strictEqual(G.slope([{ f: '2026-12-14', v: 100 }, { f: '2026-12-16', v: 99 }], '2026-12-16'), null); });
t('si va al revés no hay fecha', () => assert.strictEqual(G.eta(100, 90, 0.05, '2026-12-16'), null));
t('subir: llegada', () => assert.ok(G.eta(70, 75, 0.05, '2026-12-16') > '2026-12-16'));
console.log(n + ' pruebas ok');
