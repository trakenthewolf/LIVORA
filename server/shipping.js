/**
 * LIVORA - Motor de envíos
 * Calcula opciones de envío por provincia / código postal y transportista.
 * Los precios son configurables desde el panel. Estructura lista para,
 * en el futuro, reemplazar los precios fijos por cotizaciones reales de
 * OCA / Correo Argentino / Andreani sin cambiar el resto del sistema.
 */

const CARRIERS = [
  { id: 'oca', name: 'OCA', enabled: true, etaMin: 2, etaMax: 5 },
  { id: 'correo', name: 'Correo Argentino', enabled: true, etaMin: 3, etaMax: 7 },
  { id: 'andreani', name: 'Andreani', enabled: true, etaMin: 2, etaMax: 5 },
  { id: 'pickup', name: 'Retiro en local (Mendoza)', enabled: true, etaMin: 0, etaMax: 1 }
];

// Provincias / jurisdicciones de Argentina para el selector de checkout.
const PROVINCES = [
  'Buenos Aires',
  'CABA',
  'Catamarca',
  'Chaco',
  'Chubut',
  'Córdoba',
  'Corrientes',
  'Entre Ríos',
  'Formosa',
  'Jujuy',
  'La Pampa',
  'La Rioja',
  'Mendoza',
  'Misiones',
  'Neuquén',
  'Río Negro',
  'Salta',
  'San Juan',
  'San Luis',
  'Santa Cruz',
  'Santa Fe',
  'Santiago del Estero',
  'Tierra del Fuego',
  'Tucumán'
];

const ZONES = [
  {
    id: 'caba', name: 'CABA',
    provinces: ['CABA', 'Ciudad Autónoma de Buenos Aires', 'Capital Federal', 'Ciudad de Buenos Aires'],
    cpRanges: [[1000, 1499]], etaAdjust: 0,
    prices: { oca: 4900, correo: 4300, andreani: 5200, pickup: 0 }
  },
  {
    id: 'gba', name: 'Buenos Aires / GBA',
    provinces: ['Buenos Aires', 'Provincia de Buenos Aires'],
    cpRanges: [[1500, 1999]], etaAdjust: 0,
    prices: { oca: 5900, correo: 5100, andreani: 6200, pickup: 0 }
  },
  {
    id: 'centro', name: 'Centro',
    provinces: ['Córdoba', 'Cordoba', 'Santa Fe', 'Entre Ríos', 'Entre Rios'],
    cpRanges: [[2000, 3999], [5000, 5999]], etaAdjust: 1,
    prices: { oca: 6900, correo: 5900, andreani: 7200, pickup: 0 }
  },
  {
    id: 'cuyo', name: 'Cuyo',
    provinces: ['Mendoza', 'San Juan', 'San Luis', 'La Rioja'],
    cpRanges: [[5400, 5799], [5700, 5799]], etaAdjust: 1,
    prices: { oca: 6500, correo: 5600, andreani: 6800, pickup: 0 }
  },
  {
    id: 'noa', name: 'NOA',
    provinces: ['Salta', 'Jujuy', 'Tucumán', 'Tucuman', 'Catamarca', 'Santiago del Estero'],
    cpRanges: [[4000, 4999]], etaAdjust: 2,
    prices: { oca: 8200, correo: 7100, andreani: 8600, pickup: 0 }
  },
  {
    id: 'nea', name: 'NEA',
    provinces: ['Chaco', 'Corrientes', 'Misiones', 'Formosa'],
    cpRanges: [[3000, 3999]], etaAdjust: 2,
    prices: { oca: 8500, correo: 7400, andreani: 8900, pickup: 0 }
  },
  {
    id: 'patagonia', name: 'Patagonia',
    provinces: ['Neuquén', 'Neuquen', 'Río Negro', 'Rio Negro', 'Chubut', 'Santa Cruz', 'Tierra del Fuego', 'Antártida e Islas del Atlántico Sur'],
    cpRanges: [[8000, 9499]], etaAdjust: 3,
    prices: { oca: 9800, correo: 8600, andreani: 10400, pickup: 0 }
  },
  {
    id: 'default', name: 'Resto del país',
    provinces: [], cpRanges: [], etaAdjust: 2,
    prices: { oca: 7800, correo: 6800, andreani: 8200, pickup: 0 }
  }
];

const DEFAULT_SHIPPING = {
  enabled: true,
  origin: { province: 'Mendoza', postalCode: '5500' },
  carriers: CARRIERS,
  zones: ZONES
};

function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

function norm(str) {
  return String(str || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

function cpNumber(postalCode) {
  const digits = String(postalCode || '').replace(/\D/g, '');
  if (!digits) return null;
  const n = parseInt(digits.slice(0, 4), 10);
  return Number.isFinite(n) ? n : null;
}

function pickNum(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Combina la configuración guardada con los valores por defecto,
 * tolerando objetos parciales o de versiones anteriores.
 */
function mergeShipping(raw) {
  const base = clone(DEFAULT_SHIPPING);
  if (!raw || typeof raw !== 'object') return base;

  if (raw.enabled !== undefined) base.enabled = raw.enabled !== false;
  if (raw.origin && typeof raw.origin === 'object') {
    base.origin = {
      province: String(raw.origin.province || base.origin.province),
      postalCode: String(raw.origin.postalCode || base.origin.postalCode)
    };
  }

  if (Array.isArray(raw.carriers)) {
    base.carriers = base.carriers.map(c => {
      const found = raw.carriers.find(x => x && x.id === c.id);
      if (!found) return c;
      return {
        ...c,
        enabled: found.enabled !== false,
        etaMin: Math.max(0, pickNum(found.etaMin, c.etaMin)),
        etaMax: Math.max(0, pickNum(found.etaMax, c.etaMax))
      };
    });
  }

  if (Array.isArray(raw.zones)) {
    base.zones = base.zones.map(z => {
      const found = raw.zones.find(x => x && x.id === z.id);
      if (!found) return z;
      const prices = { ...z.prices };
      if (found.prices && typeof found.prices === 'object') {
        for (const c of base.carriers) {
          if (c.id === 'pickup') { prices.pickup = 0; continue; }
          if (found.prices[c.id] !== undefined) prices[c.id] = Math.max(0, pickNum(found.prices[c.id], prices[c.id] || 0));
        }
      }
      return {
        ...z,
        name: String(found.name || z.name),
        etaAdjust: Math.max(0, pickNum(found.etaAdjust, z.etaAdjust)),
        prices
      };
    });
  }

  return base;
}

function resolveZone(shipping, { province, postalCode } = {}) {
  const prov = norm(province);
  if (prov) {
    const byProv = shipping.zones.find(z =>
      z.id !== 'default' && Array.isArray(z.provinces) && z.provinces.some(p => norm(p) === prov)
    );
    if (byProv) return byProv;
  }
  const cp = cpNumber(postalCode);
  if (cp != null) {
    const byCp = shipping.zones.find(z =>
      z.id !== 'default' && Array.isArray(z.cpRanges) && z.cpRanges.some(([a, b]) => cp >= a && cp <= b)
    );
    if (byCp) return byCp;
  }
  return shipping.zones.find(z => z.id === 'default') || shipping.zones[shipping.zones.length - 1];
}

/**
 * Devuelve la cotización completa para un carrito.
 * `settings` es el objeto completo de settings (para freeShippingMin).
 */
function quote(settings, { province, postalCode, subtotal } = {}) {
  const s = settings || {};
  const shipping = mergeShipping(s.shipping);
  const zone = resolveZone(shipping, { province, postalCode });
  const sub = Math.max(0, Number(subtotal) || 0);
  const freeMin = Math.max(0, Number(s.freeShippingMin || 0));
  const freeShipping = freeMin > 0 && sub >= freeMin;

  const options = shipping.carriers
    .filter(c => c && c.enabled !== false)
    .map(c => {
      const isPickup = c.id === 'pickup';
      let price = isPickup ? 0 : Number(zone.prices[c.id] || 0);
      if (freeShipping && !isPickup) price = 0;
      const etaMin = Math.max(0, Number(c.etaMin || 0) + Number(zone.etaAdjust || 0));
      const etaMax = Math.max(etaMin, Number(c.etaMax || 0) + Number(zone.etaAdjust || 0));
      return {
        id: c.id,
        name: c.name,
        price,
        isFree: price === 0,
        pickup: isPickup,
        etaMin,
        etaMax,
        zoneId: zone.id,
        zoneName: zone.name
      };
    });

  return {
    enabled: shipping.enabled !== false,
    zone: { id: zone.id, name: zone.name },
    freeShipping,
    freeShippingMin: freeMin,
    options
  };
}

/**
 * Elige una opción concreta para guardar en el pedido.
 * Si el transportista pedido no existe usa el más económico no-retiro.
 */
function selectOption(settings, { province, postalCode, subtotal, carrierId } = {}) {
  const q = quote(settings, { province, postalCode, subtotal });
  if (!q.enabled || !q.options.length) return { quote: q, selected: null };
  let selected = q.options.find(o => o.id === carrierId);
  if (!selected) {
    const paid = q.options.filter(o => !o.pickup).sort((a, b) => a.price - b.price);
    selected = paid[0] || q.options[0];
  }
  return { quote: q, selected };
}

/**
 * Sanea y normaliza el objeto de envíos que llega desde el panel.
 */
function sanitizeShipping(input) {
  const merged = mergeShipping(input);
  return {
    enabled: merged.enabled !== false,
    origin: merged.origin,
    carriers: merged.carriers.map(c => ({
      id: c.id, name: c.name,
      enabled: c.enabled !== false,
      etaMin: Math.max(0, pickNum(c.etaMin, 0)),
      etaMax: Math.max(0, pickNum(c.etaMax, 0))
    })),
    zones: merged.zones.map(z => ({
      id: z.id, name: z.name,
      provinces: z.provinces,
      cpRanges: z.cpRanges,
      etaAdjust: Math.max(0, pickNum(z.etaAdjust, 0)),
      prices: z.prices
    }))
  };
}

module.exports = {
  DEFAULT_SHIPPING,
  CARRIERS,
  ZONES,
  PROVINCES,
  mergeShipping,
  sanitizeShipping,
  resolveZone,
  quote,
  selectOption,
  cpNumber,
  norm
};
