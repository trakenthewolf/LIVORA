/**
 * LIVORA - Configuración global
 * Configurá acá los datos de tu tienda. Si usás el servidor incluido (server/index.js),
 * estos valores también se cargan desde /api/config/public.
 */
const LEVEECEIA_CONFIG = {
  // URL de tienda (fallback). Con el servidor propio se usa la tienda interna.
  catalogUrl: 'pages/tienda.html',
  mercadoLibreUrl: 'pages/tienda.html',
  tiendaNube: '',
  whatsapp: '5492617581821',
  email: 'hola@livora.com',
  instagram: 'https://instagram.com/livora',
  tiktok: 'https://tiktok.com/@livora',
  facebook: 'https://facebook.com/livora',
  storeName: 'LIVORA',
  currency: 'ARS',
  freeShippingMin: 120000,
  shippingFlat: 6000,
  adminUrl: 'pages/admin.html'
};

// Exponer la config en window: otros scripts la leen como window.LEVEECEIA_CONFIG
// (una declaración `const` de nivel superior NO queda como propiedad de window).
window.LEVEECEIA_CONFIG = LEVEECEIA_CONFIG;

// Carga configuración pública desde el backend (si está corriendo)
(async function loadPublicConfig() {
  try {
    const base = window.location.pathname.includes('/pages/') ? '../' : '';
    const res = await fetch(base + 'api/config/public', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) return;
    const cfg = await res.json();
    Object.assign(LEVEECEIA_CONFIG, cfg);
    window.__LIVORA_CONFIG_LOADED__ = true;
    window.dispatchEvent(new CustomEvent('livora:config', { detail: cfg }));
  } catch (e) { /* modo estático */ }
})();
