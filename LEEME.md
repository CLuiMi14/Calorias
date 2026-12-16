# Gramo a Gramo (PWA)

App para registrar lo que comes por comida, con calorías y macros, recetas propias por porciones, historial y seguimiento de peso con meta. Antes se llamaba "Mis Calorías"; los datos anteriores se migran solos (misma clave de almacenamiento). Los datos quedan solo en el teléfono (localStorage + IndexedDB para fotos).

## Publicar (GitHub Pages)
Settings > Pages > Deploy from a branch > main / root. Instalar desde el menú del navegador > Instalar aplicación.

## Archivos
- `app.js`: interfaz y datos. `plan.js`: cálculos de meta, ritmo y fecha estimada (con pruebas). `medidas.js`: medidas compartidas con Mi rutina y AyuNova.
- `data/`: curated.json (USDA, español), usda.json (USDA, inglés), off_cl.json (Open Food Facts Chile, ODbL).
- Calorías gastadas: Mi rutina publica `cl_gasto_v1` en el mismo origen (`{v:1,dias:{'AAAA-MM-DD':{k}}}`); esta app solo lo lee.

## Pruebas
`node tests/plan.test.js`, `node tests/medidas.test.js` y, con `python3 -m http.server 8765` en esta carpeta, `node tests/e2e.js` (requiere playwright).

Si cambias archivos, sube `VERSION` en `sw.js` para que los teléfonos se actualicen.
