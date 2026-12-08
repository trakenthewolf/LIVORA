const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(__dirname, '..', 'assets', 'images', 'uploads');

module.exports = {
  PORT: process.env.PORT || 3000,
  HOST: process.env.HOST || '0.0.0.0',
  BASE_URL: process.env.BASE_URL || 'http://localhost:3000',
  DATA_DIR,
  DB_PATH: process.env.DB_PATH || path.join(DATA_DIR, 'db.json'),
  UPLOADS_DIR,
  SESSION_DAYS: 30,
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'admin@livora.com',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'Livora2026!',
  MP_ACCESS_TOKEN: process.env.MP_ACCESS_TOKEN || '',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '268459716008-gq58oo01nee0q0a3pcnfahbm32ckiedm.apps.googleusercontent.com',
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  EMAIL_FROM: process.env.EMAIL_FROM || '',
  STORE_NAME: 'LIVORA',
  CURRENCY: 'ARS'
};
