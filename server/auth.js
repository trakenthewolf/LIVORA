const crypto = require('crypto');
const { readDb, update, uid, now } = require('./db');
const { SESSION_DAYS } = require('./config');

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('scrypt:')) return false;
  const [, salt, hash] = stored.split(':');
  const test = crypto.scryptSync(String(password), salt, 64).toString('hex');
  try { return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(test, 'hex')); }
  catch { return false; }
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, verificationCodeHash, verificationCodeExpiresAt, verificationAttempts, ...rest } = user;
  // computed helpers for frontend
  rest.emailVerified = !!user.emailVerified;
  rest.profileComplete = isProfileComplete(user);
  rest.canPurchase = !!user.emailVerified && isProfileComplete(user);
  return rest;
}

function normalizeDni(dni) {
  return String(dni || '').replace(/[^0-9]/g, '');
}

function isProfileComplete(user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const name = String(user.name || '').trim();
  const dni = normalizeDni(user.dni);
  const city = String(user.city || '').trim();
  const phone = String(user.phone || '').trim();
  return name.length >= 5 && dni.length >= 7 && dni.length <= 9 && city.length >= 2 && phone.length >= 8;
}

function generateVerificationCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function hashCode(code) {
  return crypto.createHash('sha256').update(String(code)).digest('hex');
}

function setVerificationCode(user, minutes = 15) {
  const code = generateVerificationCode();
  user.verificationCodeHash = hashCode(code);
  user.verificationCodeExpiresAt = new Date(Date.now() + minutes * 60 * 1000).toISOString();
  user.verificationAttempts = 0;
  user.verificationSentAt = new Date().toISOString();
  return code;
}

function verifyCodeForUser(user, code) {
  if (!user || !user.verificationCodeHash || !user.verificationCodeExpiresAt) {
    return { ok: false, reason: 'No hay un código pendiente. Pedí uno nuevo.' };
  }
  if (new Date(user.verificationCodeExpiresAt).getTime() < Date.now()) {
    return { ok: false, reason: 'El código venció. Pedí uno nuevo.' };
  }
  user.verificationAttempts = Number(user.verificationAttempts || 0) + 1;
  if (user.verificationAttempts > 8) {
    return { ok: false, reason: 'Demasiados intentos. Pedí un código nuevo.' };
  }
  const ok = hashCode(code) === user.verificationCodeHash;
  if (!ok) return { ok: false, reason: 'Código incorrecto.' };
  user.emailVerified = true;
  user.verifiedAt = new Date().toISOString();
  user.verificationCodeHash = null;
  user.verificationCodeExpiresAt = null;
  user.verificationAttempts = 0;
  return { ok: true };
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const session = {
    token,
    userId,
    createdAt: now(),
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400000).toISOString()
  };
  update(db => { db.sessions.push(session); });
  return session;
}

function getSession(token) {
  if (!token) return null;
  const db = readDb();
  const session = db.sessions.find(s => s.token === token && new Date(s.expiresAt) > new Date());
  if (!session) return null;
  const user = db.users.find(u => u.id === session.userId);
  if (!user) return null;
  return { session, user };
}

function destroySession(token) {
  if (!token) return;
  update(db => { db.sessions = db.sessions.filter(s => s.token !== token); });
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function getTokenFromReq(req) {
  const cookies = parseCookies(req);
  if (cookies.livora_session) return cookies.livora_session;
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7);
  return null;
}

function getAuth(req) {
  const token = getTokenFromReq(req);
  const auth = getSession(token);
  if (!auth) return null;
  return { ...auth, token, user: sanitizeUser(auth.user) };
}

function requireAuth(req, res) {
  const auth = getAuth(req);
  if (!auth) {
    res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'No autenticado' }));
    return null;
  }
  return auth;
}

function requireAdmin(req, res) {
  const auth = requireAuth(req, res);
  if (!auth) return null;
  if (auth.user.role !== 'admin') {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'No autorizado' }));
    return null;
  }
  return auth;
}

module.exports = {
  hashPassword, verifyPassword, sanitizeUser,
  createSession, getSession, destroySession,
  parseCookies, getTokenFromReq, getAuth, requireAuth, requireAdmin,
  normalizeDni, isProfileComplete, generateVerificationCode, setVerificationCode, verifyCodeForUser
};
