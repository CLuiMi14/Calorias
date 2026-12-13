# Mis Calorías (PWA)

App para registrar calorías y macros. Los datos quedan solo en el teléfono (localStorage + IndexedDB para fotos).

## Publicar (GitHub Pages)
1. Crea un repositorio nuevo (por ejemplo `Calorias`) y sube TODO el contenido de esta carpeta.
2. Settings > Pages > Deploy from a branch > main / root.
3. Abre `https://<tu-usuario>.github.io/Calorias/` en el celular e instálala (menú del navegador > Instalar aplicación).

Para poder traer el peso desde AyuNova, ambas apps deben estar bajo el mismo dominio (`<tu-usuario>.github.io`).

## Datos
- `data/curated.json`: alimentos comunes en español (USDA FoodData Central, CC0). Crudo/cocido.
- `data/usda.json`: todos los alimentos USDA Foundation + SR Legacy (nombres en inglés).
- `data/off_cl.json`: productos chilenos de Open Food Facts (ODbL / DbCL). Datos colaborativos.
Si cambias archivos, sube `VERSION` en `sw.js` para que los teléfonos se actualicen.
