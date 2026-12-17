// Prueba de extremo a extremo (necesita playwright y `python3 -m http.server 8765` en esta carpeta): node tests/e2e.js
const { chromium } = require('playwright'); const assert = require('assert');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/openfoodfacts/, r => r.abort());
  await p.goto('http://localhost:8765/index.html');
  // 1. Datos de la versión anterior (Mis Calorías) se migran sin perder nada
  await p.evaluate(() => {
    const t = new Date().toISOString().slice(0, 10);
    localStorage.setItem('calorias:data', JSON.stringify({ profile: { sex: 'M', age: 40, h: 175, w: 100, act: 1.375, src: '' }, goal: 'Bajar',
      entries: [{ id: 5, date: t, meal: 'Colación', name: 'Manzana', desc: '100 g', g: 100, k: 52, p: 0, c: 14, fa: 0, fi: 2 }, { id: 6, date: t, meal: 'Once', name: 'Pan', desc: '50 g', g: 50, k: 135, p: 4, c: 25, fa: 1, fi: 1 }],
      preps: [{ id: 7, name: 'Lentejas', ver: 1, ings: [], tot: { k: 1000, p: 0, c: 0, fa: 0, w: 100 }, remaining: 0.5, date: t }, { id: 8, name: 'Lentejas', ver: 2, ings: [], tot: { k: 1200, p: 0, c: 0, fa: 0, w: 100 }, remaining: 1, date: t }],
      mine: [], favs: [], recents: [], lastBackup: Date.now(), seenIntro: true, nid: 9 }));
  });
  await p.reload(); await p.waitForSelector('.addb');
  const m = await p.evaluate(() => ({ plan: D.plan, rec: D.recipes.map(r => [r.name, r.tot.k]), ent: D.entries.length, meals: D.meals.filter(x => x.on).map(x => x.name), shown: mealsFor(TODAY).map(x => x.name) }));
  assert.strictEqual(m.plan.obj, 'Bajar'); assert.deepStrictEqual(m.rec, [['Lentejas', 1200]]); assert.strictEqual(m.ent, 2);
  assert.deepStrictEqual(m.meals, ['Desayuno', 'Almuerzo', 'Cena']);
  assert.ok(m.shown.includes('Colación') && m.shown.includes('Once'), 'las comidas desactivadas con registros siguen visibles ese día');
  // 2. Desactivar una comida no borra el historial
  const k = await p.evaluate(() => { D.meals.find(x => x.name === 'Once').on = false; save(); return D.entries.length });
  assert.strictEqual(k, 2);
  // 3. Receta: registrar 0,25 y luego editar con el mismo nombre no cambia lo ya registrado
  await p.evaluate(() => { S.ad = { meal: 'Almuerzo', view: 'rec', tab: 'todos', q: '', key: 'r:8', s: 0, g: 100, por: 0.25 }; addRec(); });
  let e = await p.evaluate(() => D.entries.find(x => x.rid === 8)); assert.strictEqual(Math.round(e.k), 300);
  await p.evaluate(() => { const r = recipeById(8); r.ings = [{ key: 'c:0', name: 'X', lab: null, s: 0, g: 100, k: 2000, p: 0, c: 0, fa: 0, fi: 0, multi: false }]; recEdit(8); saveRecipe(false); });
  const after = await p.evaluate(() => ({ r: recipeById(8).tot.k, e: D.entries.find(x => x.rid === 8).k }));
  assert.strictEqual(after.r, 2000); assert.strictEqual(Math.round(after.e), 300);
  // 4. Plan: tope de gramos y menores de edad
  const pv = await p.evaluate(() => [planPreview({ obj: 'Bajar', target: '90', rate: 'cus', cus: '2000' }).err, planPreview({ obj: 'Bajar', target: '90', rate: 'nor' }).g, planPreview({ obj: 'Bajar', target: '120', rate: 'nor' }).err]);
  assert.ok(/Máximo/.test(pv[0])); assert.strictEqual(pv[1], 600); assert.ok(/menor/.test(pv[2]));
  await p.evaluate(() => { D.profile.age = 15; save(); S.tab = 'aj'; S.pd = null; render(); });
  assert.strictEqual(await p.evaluate(() => goalKcal()), null);
  assert.strictEqual(await p.locator('#plan .seg button').count(), 1);
  // 5. Códigos de barras: alimento propio con código se encuentra tipeando; editor de recetas busca
  await p.evaluate(() => { D.mine.push({ id: 9001, code: '7802910007338', name: 'Yogur prueba', k: 65, p: 6, c: 7, fa: 1, por: 140 }); S.tab = 'hoy'; render(); openAdd('Desayuno'); sSearch('7802910007338'); });
  assert.ok(/Yogur prueba/.test(await p.evaluate(() => document.body.innerHTML)));
  const sh = await p.evaluate(() => searchHtml('7802910007338') + '|' + searchHtml('1234567890123'));
  assert.ok(/Yogur prueba/.test(sh) && /crear el código 1234567890123/.test(sh));
  await p.evaluate(() => { closeModal && 0; newFood('5551234567', 0); });
  assert.strictEqual(await p.inputValue('#nf_code'), '5551234567');
  await p.evaluate(() => { scan(); scanTips(); });
  assert.ok(await p.isVisible('#sct'));
  // 6. Porción por defecto y porciones/unidades
  await p.evaluate(() => { D.mine.push({ id: 9002, code: '', name: 'Yogur 34', k: 100, p: 3, c: 10, fa: 3, por: 34 }); S.ad = { meal: 'Desayuno', view: 'list', tab: 'todos', q: '', key: null, s: 0, g: 100, por: 0.25 }; pickSheet('m:9002'); });
  assert.strictEqual(await p.inputValue('#gin'), '34');
  await p.evaluate(() => setU('3'));
  assert.strictEqual(await p.evaluate(() => S.ad.g), 102);
  await p.evaluate(() => setG('68'));
  assert.strictEqual(await p.inputValue('#uin'), '2');
  assert.strictEqual(await p.locator('.chips.big .ch').count(), 3);
  // 7. Hoy: detalle, copiar, eliminar con deshacer; código en alimento común; duplicar receta
  await p.evaluate(() => { D.entries = []; S.date = TODAY; S.tab = 'hoy'; S.sel = null; S.xo = null; D.entries.push({ id: 7001, date: TODAY, meal: 'Desayuno', name: 'Pan', desc: '50 g', g: 50, per: { k: 250, p: 8, c: 50, fa: 2, fi: 0 }, k: 125, p: 4, c: 25, fa: 1, fi: 0 }, { id: 7002, date: TODAY, meal: 'Desayuno', name: 'Queso', desc: '20 g', g: 20, per: { k: 300, p: 20, c: 1, fa: 25, fi: 0 }, k: 60, p: 4, c: 0.2, fa: 5, fi: 0 }); render(); });
  await p.evaluate(() => eTap(7001));
  assert.ok(/50 g · 125 kcal/.test(await p.evaluate(() => document.body.innerText)));
  await p.evaluate(() => { copyModal([7001]); });
  await p.evaluate(() => doCopy([7001]));
  assert.strictEqual(await p.evaluate(() => D.entries.filter(e => e.name === 'Pan').length), 2);
  assert.strictEqual(await p.evaluate(() => D.entries.find(e => e.name === 'Pan' && e.id !== 7001).meal), 'Desayuno');
  await p.evaluate(() => { window.confirm = () => true; delEntries([7001, 7002]); });
  assert.strictEqual(await p.evaluate(() => D.entries.filter(e => e.date === TODAY).length), 0);
  await p.click('#toast button');
  assert.strictEqual(await p.evaluate(() => D.entries.filter(e => e.date === TODAY).length), 2);
  await p.evaluate(() => { S.ad = { meal: 'Desayuno', view: 'list', tab: 'todos', q: '', key: null, s: 0, g: 100, por: 0.25 }; pickSheet('c:0'); renderSheet(); });
  await p.evaluate(() => { document.getElementById('bcin').value = '7801234567895'; saveCode(); });
  assert.ok(await p.evaluate(() => D.codes['7801234567895'] && D.codes['7801234567895'].k === 'c:0'));
  const sc = await p.evaluate(() => searchAll('7801234567895').m);
  assert.deepStrictEqual(sc, ['c:0']);
  await p.evaluate(() => { closeSheet(); recDup(8); });
  assert.ok(await p.evaluate(() => D.recipes.some(r => /copia/.test(r.name))));
  // 8. Plan inicial fijo, hito de ritmo, recálculo por pesaje y reinicio
  await p.evaluate(() => { window.confirm = () => true; D.profile = { sex: 'M', nac: '', age: 40, h: 175, w: 100, act: 1.375, src: '' }; D.plan = { obj: 'Mantener', target: 0, rate: 'nor', grams: 0, start: '', startW: 0, gnow: 0, cambios: [] }; CLM.set('calorias', TODAY, { peso: 100 }); S.tab = 'aj'; S.pd = null; render(); });
  await p.evaluate(() => { S.pd = { obj: 'Bajar', target: '90', rate: 'nor', cus: '' }; planSave(); });
  let q = await p.evaluate(() => ({ g: D.plan.grams, s: D.plan.start, w: D.plan.startW, c: D.plan.cambios.length, k: goalKcal() }));
  assert.strictEqual(q.g, 600); assert.strictEqual(q.w, 100); assert.strictEqual(q.c, 0);
  await p.evaluate(() => { D.plan.start = '2026-12-15'; save(); S.pd = { obj: 'Bajar', target: '90', rate: 'lig', cus: '' }; planSave(); });
  q = await p.evaluate(() => ({ g: D.plan.grams, s: D.plan.start, c: D.plan.cambios.length, gn: D.plan.gnow, k: goalKcal() }));
  assert.strictEqual(q.s, '2026-12-15'); assert.strictEqual(q.g, 600); assert.strictEqual(q.c, 1); assert.strictEqual(q.gn, 300);
  const k1 = q.k;
  await p.evaluate(() => { CLM.set('calorias', TODAY, { peso: 95 }); });
  const k2 = await p.evaluate(() => goalKcal());
  assert.notStrictEqual(k1, k2);
  await p.evaluate(() => planReset());
  q = await p.evaluate(() => ({ s: D.plan.start, w: D.plan.startW, c: D.plan.cambios.length }));
  assert.strictEqual(q.w, 95); assert.strictEqual(q.c, 0);
  assert.ok(await p.evaluate(() => /Plan inicial/.test(document.getElementById('plan').innerText)));
  // 9. Dictado: frase -> alimentos reales de la base -> agregar a la comida
  await p.evaluate(() => { D.entries = []; S.tab = 'hoy'; S.date = TODAY; render(); openAdd('Almuerzo'); voz(); document.getElementById('vzt').value = '250 de pollo sin piel y 100 de arroz cocido y un completo italiano'; vozRun(); });
  const vz = await p.evaluate(() => ({ n: S.vz.items.length, no: S.vz.no.length, a: S.vz.items[0].cands[0].food.name, g: [Math.round(vozCalc(S.vz.items[0]).g), Math.round(vozCalc(S.vz.items[1]).g)], st: S.vz.items[1].state }));
  assert.strictEqual(vz.n, 2); assert.strictEqual(vz.no, 1); assert.ok(/pollo/i.test(vz.a)); assert.deepStrictEqual(vz.g, [250, 100]);
  await p.evaluate(() => vozAdd());
  const ev = await p.evaluate(() => D.entries.map(e => [e.meal, Math.round(e.g)]));
  assert.deepStrictEqual(ev, [['Almuerzo', 250], ['Almuerzo', 100]]);
  assert.deepStrictEqual(errs, []); console.log('e2e ok'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
