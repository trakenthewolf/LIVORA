const fs = require('fs');
const path = require('path');
const { DB_PATH, DATA_DIR } = require('./config');
const { DEFAULT_SHIPPING } = require('./shipping');

const EMPTY_DB = {
  users: [],
  sessions: [],
  products: [],
  orders: [],
  settings: {
    storeName: 'LIVORA',
    whatsapp: '5492617581821',
    instagram: 'https://instagram.com/livora',
    tiktok: 'https://tiktok.com/@livora',
    facebook: 'https://facebook.com/livora',
    email: 'hola@livora.com',
    phone: '+54 9 261 758-1821',
    address: 'Mendoza, Argentina',
    city: 'Mendoza',
    province: 'Mendoza',
    aboutText: 'LIVORA es una marca pensada para mujeres que eligen sentirse únicas. Seleccionamos piezas y productos con estética, calidad y detalle.',
    aboutMission: 'Acercarte una experiencia de compra simple, linda y confiable, con productos que te hagan sentir bien.',
    freeShippingMin: 120000,
    shippingFlat: 6000,
    mercadoPagoAccessToken: '',
    announcement: 'Nuevos ingresos disponibles | Envíos a todo el país',
    promoBannerEnabled: false,
    promoBannerText: '',
    promoBannerLink: '',
    bankAlias: 'user02.x1',
    bankCbu: '0720068788000004984386',
    bankHolder: 'Luis Maximiliano Ferreria',
    bankName: 'Santander',
    bankAccount: '068-049843/8',
    shipping: DEFAULT_SHIPPING,
    categories: [
      { id: 'lenceria', name: 'Lencería', subcategories: ['Conjuntos', 'Bodies', 'Tops', 'Bombachas'] },
      { id: 'portacosmeticos', name: 'Portacosméticos', subcategories: ['Neceser', 'Organizadores', 'Estuches'] },
      { id: 'maquillaje', name: 'Maquillaje', subcategories: ['Labiales', 'Gloss', 'Sets'] },
      { id: 'accesorios', name: 'Accesorios', subcategories: ['Billeteras', 'Carteras', 'Bolsos', 'Otros'] }
    ],
    banners: []
  }
};

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(EMPTY_DB, null, 2));
  }
}

function readDb() {
  ensureDb();
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const data = JSON.parse(raw);
    const settings = { ...EMPTY_DB.settings, ...(data.settings || {}) };
    // ensure categories exist
    if (!Array.isArray(settings.categories) || !settings.categories.length) settings.categories = EMPTY_DB.settings.categories;
    return { ...EMPTY_DB, ...data, settings };
  } catch (e) {
    return JSON.parse(JSON.stringify(EMPTY_DB));
  }
}

function writeDb(db) {
  ensureDb();
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
}

function update(mutator) {
  const db = readDb();
  const result = mutator(db);
  writeDb(db);
  return result === undefined ? db : result;
}

function uid(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function now() { return new Date().toISOString(); }

function slugify(str) {
  return String(str || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';
}

module.exports = { readDb, writeDb, update, uid, now, slugify, EMPTY_DB };
