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
  assert.deepStrictEqual(errs, []); console.log('e2e ok'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
