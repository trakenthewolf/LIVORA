const fs = require('fs');
const path = require('path');
const { DB_PATH, DATA_DIR } = require('./config');

const EMPTY_DB = {
  users: [],
  sessions: [],
  products: [],
  orders: [],
  settings: {
    storeName: 'LIVORA',
    whatsapp: '5491112345678',
    instagram: 'https://instagram.com/livora',
    tiktok: 'https://tiktok.com/@livora',
    facebook: 'https://facebook.com/livora',
    email: 'hola@livora.com',
    phone: '+54 11 1234-5678',
    address: 'Mendoza, Argentina',
    freeShippingMin: 120000,
    shippingFlat: 6000,
    mercadoPagoAccessToken: '',
    announcement: 'Nuevos ingresos disponibles | Envíos a todo el país'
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
    return { ...EMPTY_DB, ...data, settings: { ...EMPTY_DB.settings, ...(data.settings || {}) } };
  } catch (e) {
    return JSON.parse(JSON.stringify(EMPTY_DB));
  }
}

function writeDb(db) {
  ensureDb();
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
  return db;
}

function update(mutator) {
  const db = readDb();
  const result = mutator(db) || db;
  writeDb(db);
  return result;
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
    .slice(0, 80) || 'producto';
}

module.exports = { readDb, writeDb, update, uid, now, slugify, ensureDb };
