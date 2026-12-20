/* Configuración de mantenimiento de esta app: solo lo que coincide aquí se puede borrar. */
(function (r) {
  var C = {
    "label": "Gramo a Gramo",
    "cache": "calorias-",
    "prefixes": [
      "calorias:"
    ],
    "keys": [],
    "idb": [
      "calorias-photos"
    ],
    "shared": true
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  else { r.CL_MANT = C; if (r.CLMant) r.CLMant.auto(C); }
})(typeof window !== 'undefined' ? window : globalThis);
