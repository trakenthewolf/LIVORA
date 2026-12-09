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
  const { passwordHash, verificationCodeHash, verificationCodeExpiresAt, verificationAttempts, verifyTokenHash, verifyTokenExpiresAt, ...rest } = user;
  rest.emailVerified = !!user.emailVerified;
  rest.profileComplete = isProfileComplete(user);
  rest.canPurchase = !!user.emailVerified && isProfileComplete(user);
  rest.hasShipping = hasShippingData(user);
  rest.avatarUrl = user.avatarUrl || '';
  return rest;
}

function isProfileComplete(user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const name = String(user.name || '').trim();
  return name.length >= 2;
}

function hasShippingData(user) {
  if (!user) return false;
  const name = String(user.fullName || user.name || '').trim();
  const phone = String(user.phone || '').trim();
  const address = String(user.address || '').trim();
  const city = String(user.city || '').trim();
  const province = String(user.province || '').trim();
  return name.length >= 3 && phone.replace(/[^0-9]/g,'').length >= 8 && address.length >= 4 && city.length >= 2 && province.length >= 2;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function setVerificationToken(user, minutes = 60) {
  const token = crypto.randomBytes(32).toString('hex');
  user.verifyTokenHash = hashToken(token);
  user.verifyTokenExpiresAt = new Date(Date.now() + minutes * 60 * 1000).toISOString();
  user.verificationSentAt = new Date().toISOString();
  // clear legacy code fields if present
  user.verificationCodeHash = null;
  user.verificationCodeExpiresAt = null;
  user.verificationAttempts = 0;
  return token;
}

function verifyTokenForUser(user, token) {
  if (!user || !user.verifyTokenHash || !user.verifyTokenExpiresAt) {
    return { ok: false, reason: 'No hay un enlace de verificación pendiente. Pedí uno nuevo.' };
  }
  if (new Date(user.verifyTokenExpiresAt).getTime() < Date.now()) {
    return { ok: false, reason: 'El enlace venció. Pedí uno nuevo.' };
  }
  const ok = hashToken(token) === user.verifyTokenHash;
  if (!ok) return { ok: false, reason: 'El enlace de verificación no es válido. Pedí uno nuevo.' };
  user.emailVerified = true;
  user.verifiedAt = new Date().toISOString();
  user.verifyTokenHash = null;
  user.verifyTokenExpiresAt = null;
  return { ok: true };
}

function setPasswordResetToken(user, minutes = 60) {
  const token = crypto.randomBytes(32).toString('hex');
  user.resetTokenHash = hashToken(token);
  user.resetTokenExpiresAt = new Date(Date.now() + minutes * 60 * 1000).toISOString();
  user.resetTokenSentAt = new Date().toISOString();
  return token;
}

function verifyPasswordResetToken(user, token) {
  if (!user || !user.resetTokenHash || !user.resetTokenExpiresAt) {
    return { ok: false, reason: 'El enlace de recuperación no es válido o ya fue usado. Pedí uno nuevo.' };
  }
  if (new Date(user.resetTokenExpiresAt).getTime() < Date.now()) {
    return { ok: false, reason: 'El enlace de recuperación venció. Pedí uno nuevo.' };
  }
  const ok = hashToken(token) === user.resetTokenHash;
  if (!ok) return { ok: false, reason: 'El enlace de recuperación no es válido. Pedí uno nuevo.' };
  user.resetTokenHash = null;
  user.resetTokenExpiresAt = null;
  user.resetTokenSentAt = null;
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
  isProfileComplete, hasShippingData, setVerificationToken, verifyTokenForUser, hashToken,
  setPasswordResetToken, verifyPasswordResetToken
};
