const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { PORT, HOST, BASE_URL, UPLOADS_DIR, ADMIN_EMAIL, ADMIN_PASSWORD, MP_ACCESS_TOKEN } = require('./config');
const dbm = require('./db');
const auth = require('./auth');
const mailer = require('./mailer');
const shipping = require('./shipping');
const { json, badRequest, notFound, readJson, readBody, parseUrl, match, serveFile, parseMultipart, safeFilename, slugify } = require('./utils');

const ROOT = path.join(__dirname, '..');

function setSessionCookie(res, token) {
  const secure = BASE_URL.startsWith('https://') ? '; Secure' : '';
  res.setHeader('Set-Cookie', `livora_session=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${60*60*24*30}; SameSite=Lax${secure}`);
}
function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `livora_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`);
}

function seed() {
  dbm.update(db => {
    // admin user (env is source of truth for admin credentials)
    const adminEmail = ADMIN_EMAIL.toLowerCase();
    const existing = db.users.find(u => u.email === adminEmail);
    if (!existing) {
      db.users.push({
        id: dbm.uid('usr_'),
        name: 'Admin LIVORA',
        email: adminEmail,
        passwordHash: auth.hashPassword(ADMIN_PASSWORD),
        role: 'admin',
        phone: '',
        emailVerified: true,
        createdAt: dbm.now()
      });
      console.log(`[seed] Admin creado: ${adminEmail}`);
    } else {
      // keep admin credentials in sync with env
      existing.role = 'admin';
      existing.passwordHash = auth.hashPassword(ADMIN_PASSWORD);
      if (!existing.name) existing.name = 'Admin LIVORA';
      existing.emailVerified = true;
    }
    if (ADMIN_PASSWORD === 'Livora2026!' || adminEmail === 'admin@livora.com') {
      console.warn('[seguridad] Estás usando credenciales admin por defecto. Configurá ADMIN_EMAIL y ADMIN_PASSWORD en variables de entorno.');
    }
    if (!db.products.length) {
      const seedProducts = [
        { name:'Conjunto Aurora', category:'Lencería', line:'lenceria', price:42900, oldPrice:52000, image:'assets/images/product-3.jpg', description:'Conjunto completo en encaje y satén. La pieza perfecta para sentirte única.', badge:'Nuevo', stock:10, featured:true },
        { name:'Conjunto Midnight', category:'Lencería', line:'lenceria', price:45900, oldPrice:null, image:'assets/images/product-7.svg', description:'Conjunto en tonos bordo oscuro con detalles dorados. Edición limitada.', badge:'Nuevo', stock:8, featured:true },
        { name:'Conjunto Encaje Burgundy', category:'Lencería', line:'lenceria', price:44900, oldPrice:null, image:'assets/images/product-1.jpg', description:'Conjunto de encaje francés con tirantes ajustables y acabado premium.', badge:'Nuevo', stock:12, featured:true },
        { name:'Body Elegance', category:'Lencería', line:'lenceria', price:35900, oldPrice:null, image:'assets/images/product-4.jpg', description:'Body de encaje con escote profundo. Diseño sofisticado y sensual.', badge:'Nuevo', stock:10, featured:false },
        { name:'Portacosmético Riviera', category:'Portacosméticos', line:'portacosmeticos', price:18900, oldPrice:null, image:'assets/images/placeholder-portacosmetico.svg', description:'Neceser amplio con interior forrado y cierre premium. Ideal para tu rutina diaria.', badge:'Nuevo', stock:15, featured:true },
        { name:'Organizador de Viaje Bloom', category:'Portacosméticos', line:'portacosmeticos', price:22900, oldPrice:null, image:'assets/images/placeholder-portacosmetico.svg', description:'Organizador compacto con compartimentos para maquillaje y skincare. Perfecto para viajar.', badge:'Nuevo', stock:10, featured:false },
        { name:'Estuche Essential', category:'Portacosméticos', line:'portacosmeticos', price:14900, oldPrice:null, image:'assets/images/placeholder-portacosmetico.svg', description:'Estuche pequeño para llevar tus imprescindibles en la cartera con estilo LIVORA.', badge:'Nuevo', stock:20, featured:false },
        { name:'Gloss Nude Rose', category:'Maquillaje', line:'maquillaje', price:9900, oldPrice:null, image:'assets/images/placeholder-maquillaje.svg', description:'Gloss de brillo suave con tono nude rosado. Hidratación y acabado luminoso.', badge:'Nuevo', stock:25, featured:false },
        { name:'Labial Velvet Burgundy', category:'Maquillaje', line:'maquillaje', price:12900, oldPrice:null, image:'assets/images/placeholder-maquillaje.svg', description:'Labial cremoso de acabado aterciopelado en tono burgundy, el sello LIVORA.', badge:'Nuevo', stock:20, featured:true },
        { name:'Set Glow Essentials', category:'Maquillaje', line:'maquillaje', price:24900, oldPrice:null, image:'assets/images/placeholder-maquillaje.svg', description:'Set de maquillaje con esenciales para un look natural y radiante todos los días.', badge:'Nuevo', stock:12, featured:false },
        { name:'Billetera LIVORA', category:'Accesorios', line:'accesorios', price:19900, oldPrice:null, image:'assets/images/placeholder-accesorios.svg', description:'Billetera práctica y elegante para acompañarte todos los días, con el estilo LIVORA.', badge:'Nuevo', stock:15, featured:false },
        { name:'Cartera Mini Essential', category:'Accesorios', line:'accesorios', price:34900, oldPrice:null, image:'assets/images/placeholder-accesorios.svg', description:'Cartera compacta ideal para tus salidas. Diseño delicado y funcional.', badge:'Nuevo', stock:8, featured:false },
      ];
      db.products = seedProducts.map((p, i) => ({
        id: dbm.uid('prd_'),
        slug: dbm.slugify(p.name),
        name: p.name,
        category: p.category,
        line: p.line,
        price: p.price,
        oldPrice: p.oldPrice,
        image: p.image,
        images: [p.image],
        description: p.description,
        badge: p.badge,
        stock: p.stock,
        featured: !!p.featured,
        active: true,
        createdAt: dbm.now(),
        updatedAt: dbm.now(),
        sort: i
      }));
      console.log(`[seed] ${db.products.length} productos cargados.`);
    }
  });
}

function normalizeImages(p) {
  const arr = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
  if (p.image && !arr.includes(p.image)) arr.unshift(p.image);
  const out = arr.filter(Boolean).slice(0, 8);
  return out.length ? out : (p.image ? [p.image] : []);
}

function publicProduct(p) {
  const images = normalizeImages(p);
  const price = Number(p.price || 0);
  const oldPrice = p.oldPrice !== null && p.oldPrice !== undefined && p.oldPrice !== '' ? Number(p.oldPrice) : null;
  const onSale = !!(oldPrice && oldPrice > price);
  const discountPercent = onSale ? Math.round((1 - (price / oldPrice)) * 100) : 0;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    category: p.category || '',
    subcategory: p.subcategory || '',
    line: p.line || '',
    price,
    oldPrice,
    onSale,
    discountPercent,
    image: images[0] || p.image || '',
    images,
    description: p.description || '',
    badge: p.badge || '',
    stock: Number(p.stock || 0),
    sku: p.sku || '',
    featured: !!p.featured,
    active: p.active !== false,
    sizes: Array.isArray(p.sizes) ? p.sizes.filter(Boolean) : [],
    colors: Array.isArray(p.colors) ? p.colors.filter(c => c && c.name).map(c => ({ name: String(c.name), hex: String(c.hex || '') })) : [],
    tags: Array.isArray(p.tags) ? p.tags.filter(Boolean) : []
  };
}

function calcShipping(subtotal, settings) {
  if (subtotal <= 0) return 0;
  if (settings.freeShippingMin && subtotal >= settings.freeShippingMin) return 0;
  return Number(settings.shippingFlat || 0);
}

async function createMercadoPagoPreference(order, settings, reqUrl) {
  const token = settings.mercadoPagoAccessToken || MP_ACCESS_TOKEN;
  if (!token) return null;
  const base = BASE_URL;
  const body = {
    external_reference: order.id,
    items: order.items.map(it => ({
      id: it.productId,
      title: it.name,
      quantity: it.quantity,
      unit_price: Number(it.price),
      currency_id: 'ARS'
    })),
    payer: { name: order.customer.name, email: order.customer.email },
    back_urls: {
      success: `${base}/pages/checkout.html?status=success&order=${order.id}`,
      pending: `${base}/pages/checkout.html?status=pending&order=${order.id}`,
      failure: `${base}/pages/checkout.html?status=failure&order=${order.id}`
    },
    auto_return: 'approved',
    notification_url: `${base}/api/payments/webhook`,
    statement_descriptor: 'LIVORA'
  };
  if (order.shippingCost > 0) {
    body.items.push({ id: 'shipping', title: 'Envío', quantity: 1, unit_price: Number(order.shippingCost), currency_id: 'ARS' });
  }
  const resp = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify(body)
  });
  const data = await resp.json();
  if (!resp.ok) {
    console.error('[MP] error', data);
    throw new Error(data.message || 'No se pudo crear el pago con Mercado Pago');
  }
  return { id: data.id, init_point: data.init_point, sandbox_init_point: data.sandbox_init_point };
}

const server = http.createServer(async (req, res) => {
  try {
    const url = parseUrl(req);
    const method = req.method.toUpperCase();
    const p = url.pathname;

    // ---------- PUBLIC CONFIG ----------
    if (method === 'GET' && p === '/api/config/public') {
      const db = dbm.readDb();
      const s = db.settings;
      const banners = (Array.isArray(s.banners) ? s.banners : []).filter(b => b && b.active !== false).map(b => ({
        id:b.id, title:b.title, subtitle:b.subtitle, image:b.image, link:b.link, placement:b.placement, cta:b.cta, sort:Number(b.sort||0)
      })).sort((a,b)=>Number(a.sort||0)-Number(b.sort||0));
      return json(res, 200, {
        storeName: s.storeName, whatsapp: s.whatsapp, instagram: s.instagram, tiktok: s.tiktok,
        facebook: s.facebook, email: s.email, phone: s.phone, address: s.address,
        city: s.city || '', province: s.province || '',
        aboutText: s.aboutText || '', aboutMission: s.aboutMission || '',
        freeShippingMin: s.freeShippingMin, shippingFlat: s.shippingFlat, announcement: s.announcement,
        mpEnabled: !!(s.mercadoPagoAccessToken || MP_ACCESS_TOKEN),
        promoBannerEnabled: !!s.promoBannerEnabled,
        promoBannerText: s.promoBannerText || '',
        promoBannerLink: s.promoBannerLink || '',
        bankAlias: s.bankAlias || '',
        bankCbu: s.bankCbu || '',
        bankHolder: s.bankHolder || '',
        bankName: s.bankName || 'Santander',
        bankAccount: s.bankAccount || '',
        provinces: shipping.PROVINCES,
        shipping: (() => {
          const sh = shipping.mergeShipping(s.shipping);
          return {
            enabled: sh.enabled !== false,
            origin: sh.origin,
            carriers: sh.carriers.filter(c => c.enabled !== false).map(c => ({ id: c.id, name: c.name, etaMin: c.etaMin, etaMax: c.etaMax }))
          };
        })(),
        categories: Array.isArray(s.categories) ? s.categories : [],
        banners,
        currency: 'ARS'
      });
    }

    if (method === 'GET' && p === '/api/categories') {
      const db = dbm.readDb();
      const categories = Array.isArray(db.settings?.categories) ? db.settings.categories : [];
      return json(res, 200, { categories });
    }

    // ---------- AUTH ----------
    if (method === 'POST' && p === '/api/auth/register') {
      const body = await readJson(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const password2 = String(body.password2 || body.passwordConfirm || '');
      const acceptedTerms = !!body.acceptedTerms;

      const allowedEmailDomains = new Set(['gmail.com','googlemail.com','hotmail.com','hotmail.es','hotmail.com.ar','hotmail.com.mx','outlook.com','outlook.es','outlook.com.ar','outlook.com.mx','live.com','live.com.ar','live.com.mx','yahoo.com','yahoo.com.ar','yahoo.es','yahoo.com.mx','icloud.com','me.com','mac.com','proton.me','protonmail.com']);
      const emailDomain = email.split('@')[1] || '';
      if (name.length < 2) return badRequest(res, 'Ingresá tu nombre de usuario');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return badRequest(res, 'Email inválido');
      if (!allowedEmailDomains.has(emailDomain)) return badRequest(res, 'Usá un email válido (Gmail, Hotmail, Outlook, Yahoo, iCloud, etc.)');
      if (password.length < 6) return badRequest(res, 'La contraseña debe tener al menos 6 caracteres');
      if (password !== password2) return badRequest(res, 'Las contraseñas no coinciden');
      if (!acceptedTerms) return badRequest(res, 'Tenés que aceptar los términos para crear la cuenta');

      const db = dbm.readDb();
      if (db.users.find(u => (u.email||'').toLowerCase() === email)) return badRequest(res, 'Ya existe una cuenta con ese email. Si es tuya, iniciá sesión o usá "¿Olvidaste tu contraseña?".');

      const user = {
        id: dbm.uid('usr_'),
        name,
        fullName: '',
        email,
        phone: '',
        address: '',
        city: '',
        province: '',
        postalCode: '',
        avatarUrl: '',
        passwordHash: auth.hashPassword(password),
        role: 'customer',
        provider: 'local',
        emailVerified: false,
        acceptedTermsAt: dbm.now(),
        createdAt: dbm.now(),
        updatedAt: dbm.now()
      };
      const token = auth.setVerificationToken(user, 60);
      db.users.push(user);
      dbm.writeDb(db);

      const base = (BASE_URL || (`http://${HOST}:${PORT}`)).replace(/\/$/, '');
      const link = `${base}/pages/cuenta.html?verify=${encodeURIComponent(token)}`;

      const emailConfigured = !!(process.env.RESEND_API_KEY || process.env.BREVO_API_KEY);
      try {
        const mail = mailer.verificationEmail({ name, link });
        await mailer.sendEmail({ to: email, subject: mail.subject, html: mail.html, text: mail.text });
      } catch (err) {
        console.error('[register] email send failed:', err.message);
        // Roll back user creation so they can retry with the same email
        dbm.update(d => { d.users = d.users.filter(u => u.id !== user.id); });
        const reason = (err && err.message) ? err.message : 'No se pudo enviar el email';
        return json(res, 502, { error: `No se pudo enviar el email de activación. ${reason}. Revisá la configuración de Brevo/EMAIL_FROM en Railway.` });
      }

      // No auto-login: la cuenta se activa desde el enlace enviado al email.
      return json(res, 201, {
        ok: true,
        requiresVerification: true,
        email: user.email,
        message: emailConfigured
          ? 'Te enviamos un enlace de activación a tu email.'
          : 'Cuenta creada (modo prueba, sin envío de email configurado).',
        devVerifyLink: (!emailConfigured ? link : undefined)
      });
    }

    if (method === 'POST' && p === '/api/auth/login') {
      const body = await readJson(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const db = dbm.readDb();
      const user = db.users.find(u => u.email === email);
      if (!user || !auth.verifyPassword(password, user.passwordHash)) return json(res, 401, { error: 'Email o contraseña incorrectos' });
      const session = auth.createSession(user.id);
      setSessionCookie(res, session.token);
      return json(res, 200, { user: auth.sanitizeUser(user), token: session.token });
    }

    if ((method === 'GET' || method === 'POST') && p === '/api/auth/verify-email') {
      let token = String(url.searchParams.get('token') || '').trim();
      if (!token && method === 'POST') { try { const b = await readJson(req); token = String(b.token || '').trim(); } catch(e){} }
      if (!token) return badRequest(res, 'Falta el token de verificación');
      let result, sanitized, userId;
      dbm.update(db => {
        const user = db.users.find(u => u.verifyTokenHash && auth.hashToken(token) === u.verifyTokenHash);
        if (!user) { result = { ok: false, reason: 'El enlace de verificación no es válido o ya fue usado.' }; return; }
        userId = user.id;
        result = auth.verifyTokenForUser(user, token);
        if (result.ok) { user.updatedAt = dbm.now(); }
        sanitized = auth.sanitizeUser(user);
      });
      if (!result || !result.ok) return badRequest(res, (result && result.reason) || 'No se pudo verificar');
      // if the user is already logged in keep session; also allow activation from email by creating session
      const existing = auth.getAuth(req);
      if (!existing || existing.user.id !== userId) {
        const session = auth.createSession(userId);
        setSessionCookie(res, session.token);
      }
      return json(res, 200, { ok: true, user: sanitized });
    }

    if (method === 'POST' && (p === '/api/auth/resend-verification' || p === '/api/auth/resend-code')) {
      const a = auth.requireAuth(req, res); if (!a) return;
      let out = { ok: false };
      let userEmail, userName, token;
      dbm.update(db => {
        const user = db.users.find(u => u.id === a.user.id);
        if (!user) return;
        if (user.emailVerified) { out = { ok: true, already: true }; return; }
        const last = user.verificationSentAt ? new Date(user.verificationSentAt).getTime() : 0;
        if (Date.now() - last < 60 * 1000) { out = { ok: false, error: 'Esperá un minuto antes de pedir otro enlace.' }; return; }
        token = auth.setVerificationToken(user, 60);
        user.updatedAt = dbm.now();
        userEmail = user.email; userName = user.name;
        out = { ok: true };
      });
      if (!out.ok) return badRequest(res, out.error || 'No se pudo reenviar');
      if (out.already) return json(res, 200, { ok: true, alreadyVerified: true });
      const base = (BASE_URL || (`http://${HOST}:${PORT}`)).replace(/\/$/, '');
      const link = `${base}/pages/cuenta.html?verify=${encodeURIComponent(token)}`;
      try {
        const mail = mailer.verificationEmail({ name: userName, link });
        await mailer.sendEmail({ to: userEmail, subject: mail.subject, html: mail.html, text: mail.text });
      } catch (err) {
        console.error('[resend] email failed:', err.message);
        return json(res, 500, { error: 'No se pudo enviar el email. Intentá de nuevo.' });
      }
      return json(res, 200, { ok: true, devVerifyLink: ((!process.env.RESEND_API_KEY && !process.env.BREVO_API_KEY) ? link : undefined) });
    }

    // ---------- PASSWORD RESET ----------
    if (method === 'POST' && p === '/api/auth/forgot-password') {
      const body = await readJson(req);
      const email = String(body.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return badRequest(res, 'Ingresá un email válido');

      const emailConfigured = !!(process.env.RESEND_API_KEY || process.env.BREVO_API_KEY);
      let userEmail, userName, token, shouldSend = false;
      dbm.update(db => {
        const user = db.users.find(u => (u.email || '').toLowerCase() === email);
        if (!user) return; // silent
        const last = user.resetTokenSentAt ? new Date(user.resetTokenSentAt).getTime() : 0;
        if (Date.now() - last < 60 * 1000) { shouldSend = false; return; }
        token = auth.setPasswordResetToken(user, 60);
        user.updatedAt = dbm.now();
        userEmail = user.email; userName = user.name;
        shouldSend = true;
      });

      // Always respond the same way to avoid leaking which emails exist.
      if (shouldSend && userEmail) {
        const base = (BASE_URL || (`http://${HOST}:${PORT}`)).replace(/\/$/, '');
        const link = `${base}/pages/cuenta.html?reset=${encodeURIComponent(token)}`;
        try {
          const mail = mailer.passwordResetEmail({ name: userName, link });
          await mailer.sendEmail({ to: userEmail, subject: mail.subject, html: mail.html, text: mail.text });
        } catch (err) {
          console.error('[forgot-password] email send failed:', err.message);
          return json(res, 502, { error: `No se pudo enviar el email de recuperación. ${(err && err.message) || ''}`.trim() });
        }
        return json(res, 200, { ok: true, message: 'Si el email está registrado, te enviamos un enlace para restablecer tu contraseña.', devResetLink: (!emailConfigured ? link : undefined) });
      }

      // Either not found or rate-limited: still respond generically
      return json(res, 200, { ok: true, message: 'Si el email está registrado, te enviamos un enlace para restablecer tu contraseña.' });
    }

    if (method === 'POST' && p === '/api/auth/reset-password') {
      const body = await readJson(req);
      const token = String(body.token || '').trim();
      const password = String(body.password || '');
      const password2 = String(body.password2 || body.passwordConfirm || '');
      if (!token) return badRequest(res, 'Falta el enlace de recuperación');
      if (password.length < 6) return badRequest(res, 'La contraseña debe tener al menos 6 caracteres');
      if (password !== password2) return badRequest(res, 'Las contraseñas no coinciden');

      let result = null, userId = null;
      dbm.update(db => {
        const user = db.users.find(u => u.resetTokenHash && auth.hashToken(token) === u.resetTokenHash);
        if (!user) { result = { ok: false, reason: 'El enlace de recuperación no es válido o ya fue usado. Pedí uno nuevo.' }; return; }
        result = auth.verifyPasswordResetToken(user, token);
        if (!result.ok) return;
        user.passwordHash = auth.hashPassword(password);
        // Owning the mailbox proves email ownership.
        if (!user.emailVerified) { user.emailVerified = true; user.verifiedAt = dbm.now(); }
        user.updatedAt = dbm.now();
        userId = user.id;
      });
      if (!result || !result.ok) return badRequest(res, result && result.reason ? result.reason : 'No se pudo restablecer la contraseña');

      // Invalidate old sessions for safety, then create a fresh one
      dbm.update(db => { db.sessions = (db.sessions || []).filter(s => s.userId !== userId); });
      const session = auth.createSession(userId);
      setSessionCookie(res, session.token);
      const db = dbm.readDb();
      const user = db.users.find(u => u.id === userId);
      return json(res, 200, { ok: true, user: auth.sanitizeUser(user), message: 'Tu contraseña fue actualizada.' });
    }

    if (method === 'POST' && p === '/api/auth/logout') {
      const token = auth.getTokenFromReq(req);
      if (token) auth.destroySession(token);
      clearSessionCookie(res);
      return json(res, 200, { ok: true });
    }

    if (method === 'GET' && p === '/api/auth/me') {
      const a = auth.getAuth(req);
      if (!a) return json(res, 200, { user: null });
      return json(res, 200, { user: a.user });
    }

    if (method === 'PUT' && p === '/api/auth/me') {
      const a = auth.requireAuth(req, res); if (!a) return;
      const body = await readJson(req);
      let updated, err = null;
      dbm.update(db => {
        const u = db.users.find(x => x.id === a.user.id);
        if (!u) return;
        if (body.name !== undefined) {
          const name = String(body.name).trim().slice(0, 80);
          if (name.length < 2) { err = 'Ingresá tu nombre de usuario'; return; }
          u.name = name;
        }
        if (body.fullName !== undefined) u.fullName = String(body.fullName).trim().slice(0, 120);
        if (body.phone !== undefined) u.phone = String(body.phone).trim().slice(0, 40);
        if (body.address !== undefined) u.address = String(body.address).trim().slice(0, 160);
        if (body.city !== undefined) u.city = String(body.city).trim().slice(0, 80);
        if (body.province !== undefined) u.province = String(body.province).trim().slice(0, 80);
        if (body.postalCode !== undefined) u.postalCode = String(body.postalCode).trim().slice(0, 20);
        if (body.avatarUrl !== undefined) u.avatarUrl = String(body.avatarUrl).trim().slice(0, 500);

        if (body.newPassword) {
          const newPw = String(body.newPassword);
          const newPw2 = String(body.newPassword2 || body.newPasswordConfirm || '');
          if (newPw.length < 6) { err = 'La contraseña nueva debe tener al menos 6 caracteres'; return; }
          if (newPw !== newPw2) { err = 'Las contraseñas nuevas no coinciden'; return; }
          // if user has a password, require current
          if (u.passwordHash) {
            const current = String(body.currentPassword || '');
            if (!current || !auth.verifyPassword(current, u.passwordHash)) { err = 'La contraseña actual es incorrecta'; return; }
          }
          u.passwordHash = auth.hashPassword(newPw);
        }
        u.updatedAt = dbm.now();
        updated = auth.sanitizeUser(u);
      });
      if (err) return badRequest(res, err);
      return json(res, 200, { user: updated });
    }

    // ---------- PRODUCTS (public) ----------
    if (method === 'GET' && p === '/api/products') {
      const db = dbm.readDb();
      let items = db.products.filter(pr => pr.active !== false);
      const { line, category, subcategory, q, featured, limit, sale } = Object.fromEntries(url.searchParams);
      if (line) items = items.filter(pr => (pr.line || '') === line);
      if (category) items = items.filter(pr => (pr.category || '').toLowerCase() === category.toLowerCase());
      if (subcategory) items = items.filter(pr => (pr.subcategory || '').toLowerCase() === subcategory.toLowerCase());
      if (featured === '1') items = items.filter(pr => pr.featured);
      if (sale === '1') items = items.filter(pr => pr.oldPrice && Number(pr.oldPrice) > Number(pr.price));
      if (q) {
        const s = q.toLowerCase();
        items = items.filter(pr => (pr.name||'').toLowerCase().includes(s) || (pr.description||'').toLowerCase().includes(s) || (pr.category||'').toLowerCase().includes(s) || (pr.subcategory||'').toLowerCase().includes(s));
      }
      items.sort((a,b) => (a.sort||0)-(b.sort||0) || (a.createdAt < b.createdAt ? 1 : -1));
      if (limit) items = items.slice(0, Math.max(1, Number(limit)||200));
      return json(res, 200, { products: items.map(publicProduct) });
    }

    {
      const m = match(p, '/api/products/:id');
      if (method === 'GET' && m) {
        const db = dbm.readDb();
        const pr = db.products.find(x => x.id === m.id || x.slug === m.id);
        if (!pr || pr.active === false) return notFound(res);
        return json(res, 200, { product: publicProduct(pr) });
      }
    }

    // ---------- ADMIN: PRODUCTS ----------
    if (p.startsWith('/api/admin/')) {
      const a = auth.requireAdmin(req, res); if (!a) return;

      if (method === 'GET' && p === '/api/admin/products') {
        const db = dbm.readDb();
        const items = [...db.products].sort((a,b)=> (a.sort||0)-(b.sort||0) || (a.createdAt < b.createdAt ? 1 : -1));
        return json(res, 200, { products: items });
      }

      const parseList = (v) => Array.isArray(v) ? v.map(x=>String(x).trim()).filter(Boolean) : String(v||'').split(',').map(x=>x.trim()).filter(Boolean);
      const parseColors = (v) => {
        if (Array.isArray(v)) return v.map(c => ({ name: String(c.name||'').trim(), hex: String(c.hex||'').trim() })).filter(c=>c.name);
        return String(v||'').split(',').map(s=>s.trim()).filter(Boolean).map(token => {
          // supports "Negro:#111111" or "Negro|#111111"
          const m = token.split(/[:|]/);
          if (m.length >= 2) return { name: m[0].trim(), hex: m.slice(1).join(':').trim() };
          return { name: token, hex: '' };
        }).filter(c=>c.name);
      };
      const parseImages = (v, fallback) => {
        const arr = Array.isArray(v) ? v : String(v||'').split(/\n|,/);
        const imgs = arr.map(x=>String(x||'').trim()).filter(Boolean);
        if (!imgs.length && fallback) imgs.push(String(fallback).trim());
        return [...new Set(imgs)].slice(0,8);
      };
      const computeDiscount = (basePrice, oldPriceRaw, discountType, discountValue) => {
        const base = Number(basePrice || 0);
        const oldExplicit = (oldPriceRaw === '' || oldPriceRaw === null || oldPriceRaw === undefined) ? null : Number(oldPriceRaw);
        const type = String(discountType || '').trim();
        const val = Number(discountValue || 0);
        let price = base;
        let oldPrice = (oldExplicit !== null && !Number.isNaN(oldExplicit)) ? oldExplicit : null;
        if (type === 'percent' && val > 0 && base > 0) {
          oldPrice = base;
          price = Math.max(0, Math.round(base * (1 - (val / 100))));
        } else if (type === 'amount' && val > 0 && base > 0) {
          oldPrice = base;
          price = Math.max(0, Math.round(base - val));
        } else {
          // no discount type: treat provided price as final, oldPrice as compare-at
          if (oldPrice !== null && !Number.isNaN(oldPrice) && oldPrice > base) {
            // keep
          } else if (oldPrice !== null && !Number.isNaN(oldPrice) && oldPrice > 0) {
            // keep explicit (maybe <=)
          } else {
            oldPrice = null;
          }
        }
        if (oldPrice !== null && oldPrice <= price) oldPrice = null;
        return { price, oldPrice: oldPrice !== null && !Number.isNaN(oldPrice) ? oldPrice : null };
      };

      if (method === 'POST' && p === '/api/admin/products') {
        const body = await readJson(req);
        const name = String(body.name || '').trim();
        if (!name) return badRequest(res, 'El nombre es obligatorio');
        const images = parseImages(body.images, body.image);
        const basePrice = Number(body.price || 0);
        const disc = computeDiscount(basePrice, body.oldPrice, body.discountType, body.discountValue);
        const pr = {
          id: dbm.uid('prd_'),
          slug: dbm.slugify(name),
          name,
          category: String(body.category || 'General').trim(),
          subcategory: String(body.subcategory || '').trim(),
          line: String(body.line || 'general').trim().toLowerCase(),
          sku: String(body.sku || '').trim(),
          price: disc.price,
          oldPrice: disc.oldPrice,
          discountType: String(body.discountType || '').trim(),
          discountValue: Number(body.discountValue || 0) || 0,
          image: images[0] || String(body.image || '').trim(),
          images,
          description: String(body.description || '').trim(),
          badge: String(body.badge || '').trim(),
          stock: Math.max(0, parseInt(body.stock || 0, 10) || 0),
          featured: !!body.featured,
          active: body.active !== false,
          sizes: parseList(body.sizes),
          colors: parseColors(body.colors),
          tags: parseList(body.tags),
          createdAt: dbm.now(),
          updatedAt: dbm.now(),
          sort: Number(body.sort || 0)
        };
        dbm.update(db => db.products.push(pr));
        return json(res, 201, { product: pr });
      }

      {
        const m = match(p, '/api/admin/products/:id');
        if (m && method === 'PUT') {
          const body = await readJson(req);
          let updated = null;
          dbm.update(db => {
            const pr = db.products.find(x => x.id === m.id);
            if (!pr) return;
            if (body.name !== undefined) { pr.name = String(body.name).trim(); pr.slug = dbm.slugify(pr.name); }
            if (body.category !== undefined) pr.category = String(body.category).trim();
            if (body.subcategory !== undefined) pr.subcategory = String(body.subcategory).trim();
            if (body.line !== undefined) pr.line = String(body.line).trim().toLowerCase();
            if (body.sku !== undefined) pr.sku = String(body.sku).trim();
            if (body.discountType !== undefined) pr.discountType = String(body.discountType || '').trim();
            if (body.discountValue !== undefined) pr.discountValue = Number(body.discountValue || 0) || 0;
            const hasDiscountFields = body.discountType !== undefined || body.discountValue !== undefined;
            if (body.price !== undefined || body.oldPrice !== undefined || hasDiscountFields) {
              const basePrice = body.price !== undefined ? Number(body.price || 0) : Number((pr.oldPrice && pr.oldPrice > pr.price ? pr.oldPrice : pr.price) || 0);
              const disc = computeDiscount(basePrice, body.oldPrice !== undefined ? body.oldPrice : (hasDiscountFields ? (pr.oldPrice || basePrice) : pr.oldPrice), pr.discountType, pr.discountValue);
              // if no discount type provided and oldPrice explicitly sent as null/empty, clear
              if (!pr.discountType && body.oldPrice !== undefined && (body.oldPrice === '' || body.oldPrice === null)) {
                pr.price = basePrice; pr.oldPrice = null;
              } else {
                pr.price = disc.price; pr.oldPrice = disc.oldPrice;
              }
            }
            if (body.image !== undefined) pr.image = String(body.image).trim();
            if (body.images !== undefined) pr.images = parseImages(body.images, body.image || pr.image);
            if (pr.images && pr.images.length && !pr.image) pr.image = pr.images[0];
            if (body.description !== undefined) pr.description = String(body.description).trim();
            if (body.badge !== undefined) pr.badge = String(body.badge).trim();
            if (body.sizes !== undefined) pr.sizes = parseList(body.sizes);
            if (body.colors !== undefined) pr.colors = parseColors(body.colors);
            if (body.tags !== undefined) pr.tags = parseList(body.tags);
            if (body.stock !== undefined) pr.stock = Math.max(0, parseInt(body.stock, 10) || 0);
            if (body.featured !== undefined) pr.featured = !!body.featured;
            if (body.active !== undefined) pr.active = !!body.active;
            if (body.sort !== undefined) pr.sort = Number(body.sort || 0);
            pr.updatedAt = dbm.now();
            if (pr.image && (!pr.images || !pr.images.length)) pr.images = [pr.image];
            updated = pr;
          });
          if (!updated) return notFound(res);
          return json(res, 200, { product: updated });
        }
        if (m && method === 'DELETE') {
          let ok = false;
          dbm.update(db => {
            const before = db.products.length;
            db.products = db.products.filter(x => x.id !== m.id);
            ok = db.products.length !== before;
          });
          if (!ok) return notFound(res);
          return json(res, 200, { ok: true });
        }
      }

      if (method === 'POST' && p === '/api/admin/upload') {
        const buf = await readBody(req, 15 * 1024 * 1024);
        const { files } = parseMultipart(req, buf);
        const saved = [];
        if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        for (const f of files) {
          if (!/^image\//i.test(f.contentType)) continue;
          let ext = path.extname(f.filename || '').toLowerCase() || '.jpg';
          // normalize to web-friendly extension
          if (!['.jpg','.jpeg','.png','.webp','.gif'].includes(ext)) ext = '.jpg';
          const base = safeFilename(path.basename(f.filename || 'image', ext)).slice(0,30).replace(/\.[^.]+$/,'') || 'img';
          const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}-${base}.jpg`.replace(/-+\./g,'.');
          const dest = path.join(UPLOADS_DIR, name);
          fs.writeFileSync(dest, f.data);
          // Optimize/compress uploaded images (best-effort) to avoid slow "loading in parts" UX
          try {
            const { spawnSync } = require('child_process');
            // Resize to max 1600px wide and compress as progressive JPEG
            spawnSync('convert', [dest, '-auto-orient', '-strip', '-resize', '1600x1600>', '-sampling-factor', '4:2:0', '-interlace', 'Plane', '-quality', '82', dest], { timeout: 15000 });
          } catch (e) { /* keep original if optimization unavailable */ }
          const finalSize = fs.existsSync(dest) ? fs.statSync(dest).size : f.data.length;
          saved.push({ url: `/assets/images/uploads/${name}`, name: f.filename, size: finalSize });
        }
        if (!saved.length) return badRequest(res, 'No se recibió ninguna imagen válida');
        return json(res, 201, { files: saved });
      }

      // ---------- ADMIN: ORDERS ----------
      if (method === 'GET' && p === '/api/admin/orders') {
        const db = dbm.readDb();
        const orders = [...db.orders].sort((a,b)=> (a.createdAt < b.createdAt ? 1 : -1));
        return json(res, 200, { orders });
      }
      {
        const m = match(p, '/api/admin/orders/:id/status');
        if (m && method === 'PUT') {
          const body = await readJson(req);
          const status = String(body.status || '').trim();
          const allowed = ['pendiente','pagado','empacado','enviado','entregado','cancelado'];
          if (!allowed.includes(status)) return badRequest(res, 'Estado inválido');
          let updated = null;
          let previousStatus = null;
          dbm.update(db => {
            const o = db.orders.find(x => x.id === m.id);
            if (!o) return;
            previousStatus = o.status;
            o.status = status;
            o.statusHistory = Array.isArray(o.statusHistory) ? o.statusHistory : [];
            o.statusHistory.push({ status, at: dbm.now() });
            o.updatedAt = dbm.now();
            updated = JSON.parse(JSON.stringify(o));
          });
          if (!updated) return notFound(res);

          // Notify customer by email (best effort)
          let notified = false;
          let notifyError = null;
          const to = updated.customer && updated.customer.email;
          if (to && previousStatus !== status) {
            try {
              const mail = mailer.orderStatusEmail({ order: updated, status, storeName: (dbm.readDb().settings || {}).storeName || 'LIVORA' });
              if (mail) {
                await mailer.sendEmail({ to, subject: mail.subject, html: mail.html, text: mail.text });
                notified = true;
              }
            } catch (e) {
              notifyError = e.message || 'No se pudo enviar la notificación';
              console.error('[order-status] notify failed:', notifyError);
            }
          }
          return json(res, 200, { order: updated, notified, notifyError });
        }
      }

      {
        const m = match(p, '/api/admin/orders/:id');
        if (m && method === 'DELETE') {
          let deleted = null;
          dbm.update(db => {
            const idx = db.orders.findIndex(x => x.id === m.id);
            if (idx === -1) return;
            const o = db.orders[idx];
            deleted = JSON.parse(JSON.stringify(o));
            // Reponer stock salvo que el pedido ya haya salido / entregado
            if (o.status !== 'enviado' && o.status !== 'entregado') {
              for (const it of o.items || []) {
                const pr = db.products.find(x => x.id === it.productId);
                if (pr) pr.stock = Number(pr.stock || 0) + Number(it.quantity || 0);
              }
            }
            db.orders.splice(idx, 1);
          });
          if (!deleted) return notFound(res);
          return json(res, 200, { ok: true, deleted: { id: deleted.id, number: deleted.number } });
        }
      }

      // ---------- ADMIN: SETTINGS ----------
      if (method === 'GET' && p === '/api/admin/settings') {
        const db = dbm.readDb();
        return json(res, 200, { settings: { ...db.settings, shipping: shipping.mergeShipping(db.settings.shipping) } });
      }
      if (method === 'PUT' && p === '/api/admin/settings') {
        const body = await readJson(req);
        let settings;
        dbm.update(db => {
          const s = db.settings;
          const fields = ['storeName','whatsapp','instagram','tiktok','facebook','email','phone','address','city','province','aboutText','aboutMission','announcement','mercadoPagoAccessToken','bankAlias','bankCbu','bankHolder','bankName','bankAccount','promoBannerText','promoBannerLink'];
          for (const f of fields) if (body[f] !== undefined) s[f] = String(body[f]).trim();
          if (body.freeShippingMin !== undefined) s.freeShippingMin = Number(body.freeShippingMin || 0);
          if (body.shippingFlat !== undefined) s.shippingFlat = Number(body.shippingFlat || 0);
          if (body.shipping !== undefined && body.shipping && typeof body.shipping === 'object') {
            s.shipping = shipping.sanitizeShipping(body.shipping);
          }
          if (body.promoBannerEnabled !== undefined) s.promoBannerEnabled = !!body.promoBannerEnabled;
          if (body.banners !== undefined && Array.isArray(body.banners)) {
            s.banners = body.banners.slice(0, 30).map((b, i) => ({
              id: String(b.id || ('ban_' + Date.now().toString(36) + i)),
              title: String(b.title || '').trim(),
              subtitle: String(b.subtitle || '').trim(),
              image: String(b.image || '').trim(),
              link: String(b.link || '').trim(),
              placement: String(b.placement || 'home').trim().toLowerCase(), // home | shop | both
              cta: String(b.cta || '').trim(),
              active: b.active !== false,
              sort: Number(b.sort || 0)
            })).filter(b => b.image || b.title);
          }
          if (body.categories !== undefined && Array.isArray(body.categories)) {
            const cats = body.categories.map(c => ({
              id: String(c.id || dbm.slugify(c.name || '')).trim(),
              name: String(c.name || '').trim(),
              subcategories: Array.isArray(c.subcategories) ? c.subcategories.map(x=>String(x).trim()).filter(Boolean) : []
            })).filter(c => c.name);
            if (cats.length) s.categories = cats;
          }
          settings = s;
        });
        return json(res, 200, { settings });
      }

      // ---------- ADMIN: STATS ----------
      if (method === 'GET' && p === '/api/admin/stats') {
        const db = dbm.readDb();
        const orders = db.orders || [];
        const paid = orders.filter(o => o.status === 'pagado' || o.status === 'enviado' || o.status === 'entregado');
        const month = dbm.now().slice(0,7);
        const monthPaid = paid.filter(o => String(o.createdAt||'').slice(0,7) === month);
        const recent = [...orders].sort((a,b)=> (a.createdAt < b.createdAt ? 1 : -1)).slice(0,6).map(o=>({
          id:o.id, number:o.number, total:o.total, status:o.status, createdAt:o.createdAt,
          customer: { name: o.customer?.name||'', email:o.customer?.email||'' },
          itemsCount: (o.items||[]).reduce((s,i)=>s+Number(i.quantity||0),0)
        }));
        return json(res, 200, {
          products: db.products.length,
          activeProducts: db.products.filter(p=>p.active!==false).length,
          orders: orders.length,
          pendingOrders: orders.filter(o=>o.status==='pendiente').length,
          revenue: paid.reduce((s,o)=>s + Number(o.total||0), 0),
          revenueMonth: monthPaid.reduce((s,o)=>s + Number(o.total||0), 0),
          users: db.users.filter(u=>u.role!=='admin').length,
          recentOrders: recent
        });
      }

      return notFound(res);
    }

    // ---------- PUBLIC SETTINGS (storefront) ----------
    if (method === 'GET' && p === '/api/public/settings') {
      const db = dbm.readDb();
      const s = db.settings || {};
      const banners = (Array.isArray(s.banners) ? s.banners : []).filter(b => b && b.active !== false).map(b => ({
        id:b.id, title:b.title, subtitle:b.subtitle, image:b.image, link:b.link, placement:b.placement, cta:b.cta, sort:b.sort
      }));
      return json(res, 200, { settings: {
        storeName: s.storeName, whatsapp: s.whatsapp, instagram: s.instagram, tiktok: s.tiktok, facebook: s.facebook,
        email: s.email, phone: s.phone, address: s.address, city: s.city, province: s.province,
        aboutText: s.aboutText, aboutMission: s.aboutMission,
        freeShippingMin: s.freeShippingMin, shippingFlat: s.shippingFlat,
        announcement: s.announcement, promoBannerEnabled: s.promoBannerEnabled, promoBannerText: s.promoBannerText, promoBannerLink: s.promoBannerLink,
        bankAlias: s.bankAlias, bankCbu: s.bankCbu, bankHolder: s.bankHolder, bankName: s.bankName, bankAccount: s.bankAccount,
        categories: s.categories || [],
        banners
      }});
    }

    // ---------- SHIPPING QUOTE ----------
    if (method === 'POST' && p === '/api/shipping/quote') {
      const body = await readJson(req);
      const db = dbm.readDb();
      const subtotal = Math.max(0, Number(body.subtotal || 0));
      const province = String(body.province || '').trim();
      const postalCode = String(body.postalCode || '').trim();
      const q = shipping.quote(db.settings, { province, postalCode, subtotal });
      return json(res, 200, { ...q, provinces: shipping.PROVINCES });
    }

    // ---------- ORDERS ----------
    if (method === 'POST' && p === '/api/orders') {
      const body = await readJson(req);
      const authInfo = auth.getAuth(req);
      if (!authInfo) return json(res, 401, { error: 'Tenés que iniciar sesión para comprar.', code: 'AUTH_REQUIRED' });

      // Reload full user from DB for up-to-date verification status
      const dbFresh = dbm.readDb();
      const fullUser = dbFresh.users.find(u => u.id === authInfo.user.id);
      if (!fullUser) return json(res, 401, { error: 'Sesión inválida. Iniciá sesión de nuevo.', code: 'AUTH_REQUIRED' });
      if (!fullUser.emailVerified) return json(res, 403, { error: 'Tenés que activar tu cuenta antes de comprar. Revisá tu email (te enviamos un enlace de activación).', code: 'EMAIL_NOT_VERIFIED' });

      if (fullUser.role === 'admin') return json(res, 403, { error: 'La cuenta de administrador es solo para gestionar la tienda (no puede realizar compras).', code: 'ADMIN_CANNOT_BUY' });

      const customer = body.customer || {};
      const name = String(customer.name || fullUser.fullName || fullUser.name || '').trim();
      const email = String(customer.email || fullUser.email || '').trim().toLowerCase();
      const phone = String(customer.phone || fullUser.phone || '').trim();
      const city = String(customer.city || fullUser.city || '').trim();
      const address = String(customer.address || fullUser.address || '').trim();
      const province = String(customer.province || fullUser.province || '').trim();
      const postalCode = String(customer.postalCode || fullUser.postalCode || '').trim();
      const notes = String(customer.notes || '').trim();
      const paymentMethod = String(body.paymentMethod || 'mercadopago').trim().toLowerCase();
      const allowedMethods = ['mercadopago','card','transfer'];
      if (!allowedMethods.includes(paymentMethod)) return badRequest(res, 'Método de pago inválido');
      const carrierId = String(body.shippingCarrier || body.carrierId || '').trim();
      const itemsIn = Array.isArray(body.items) ? body.items : [];
      if (!name || !email || !phone || !province) return badRequest(res, 'Completá los datos de contacto y provincia');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return badRequest(res, 'Email inválido');
      if (phone.replace(/[^0-9]/g,'').length < 8) return badRequest(res, 'Ingresá un teléfono válido');
      if (!itemsIn.length) return badRequest(res, 'El carrito está vacío');

      const db = dbm.readDb();
      const settings = db.settings;
      const orderItems = [];
      for (const it of itemsIn) {
        const pid = String(it.productId || it.id || '');
        const qty = Math.max(1, parseInt(it.quantity || 1, 10) || 1);
        const size = String(it.size || '').trim();
        const color = String(it.color || '').trim();
        const pr = db.products.find(x => x.id === pid || x.slug === pid);
        if (!pr || pr.active === false) return badRequest(res, `Producto no disponible (${pid})`);
        if (pr.stock < qty) return badRequest(res, `Sin stock suficiente para ${pr.name}`);
        if (Array.isArray(pr.sizes) && pr.sizes.length && !size) return badRequest(res, `Seleccioná un talle para ${pr.name}`);
        if (Array.isArray(pr.colors) && pr.colors.length && !color) return badRequest(res, `Seleccioná un color para ${pr.name}`);
        orderItems.push({ productId: pr.id, name: pr.name, price: Number(pr.price), quantity: qty, image: (pr.images && pr.images[0]) || pr.image, size, color, sku: pr.sku || '' });
      }
      const subtotal = orderItems.reduce((s, it) => s + it.price * it.quantity, 0);
      const shipSel = shipping.selectOption(settings, { province, postalCode, subtotal, carrierId });
      const chosen = shipSel.selected;
      const isPickup = !!(chosen && chosen.pickup);
      if (shipSel.quote.enabled && !chosen) return badRequest(res, 'No hay métodos de envío disponibles. Elegí otra provincia o contactanos.');
      if (!isPickup && (!address || !city)) return badRequest(res, 'Completá la dirección y la ciudad de envío');
      const shippingCost = chosen ? Number(chosen.price || 0) : calcShipping(subtotal, settings);
      const total = subtotal + shippingCost;
      const shippingInfo = chosen ? {
        carrierId: chosen.id,
        carrierName: chosen.name,
        zoneId: chosen.zoneId,
        zoneName: chosen.zoneName,
        etaMin: chosen.etaMin,
        etaMax: chosen.etaMax,
        price: shippingCost,
        pickup: isPickup
      } : null;
      const userAuth = auth.getAuth(req);
      const order = {
        id: dbm.uid('ord_'),
        number: 'L' + Date.now().toString().slice(-8),
        userId: userAuth ? userAuth.user.id : null,
        customer: { name, email, phone, address: address || (isPickup ? 'Retiro en local' : ''), city: city || (isPickup ? (settings.city || 'Mendoza') : ''), province, postalCode, notes },
        items: orderItems,
        subtotal, shippingCost, total,
        shipping: shippingInfo,
        status: 'pendiente',
        payment: { method: paymentMethod, status: 'pending', preferenceId: null, initPoint: null, mpPaymentId: null, proofUrl: null },
        createdAt: dbm.now(),
        updatedAt: dbm.now()
      };

      // reserve stock
      for (const it of orderItems) {
        const pr = db.products.find(x => x.id === it.productId);
        if (pr) pr.stock = Math.max(0, pr.stock - it.quantity);
      }
      db.orders.push(order);
      dbm.writeDb(db);

      // Mercado Pago (for mercadopago/card). Transfer is handled manually with proof upload.
      if (paymentMethod === 'mercadopago' || paymentMethod === 'card') {
        try {
          const pref = await createMercadoPagoPreference(order, settings, url);
          if (pref) {
            dbm.update(d => {
              const o = d.orders.find(x => x.id === order.id);
              if (o) { o.payment.preferenceId = pref.id; o.payment.initPoint = pref.init_point; o.updatedAt = dbm.now(); }
            });
            order.payment.preferenceId = pref.id;
            order.payment.initPoint = pref.init_point;
          }
        } catch (e) {
          console.error('[MP] preference error:', e.message);
          // keep order as pending; manual coordination fallback
          order.payment.error = e.message;
        }
      }

      return json(res, 201, { order });
    }

    if (method === 'GET' && match(p, '/api/orders/:id')) {
      const m = match(p, '/api/orders/:id');
      const db = dbm.readDb();
      const order = db.orders.find(o => o.id === m.id);
      if (!order) return notFound(res);
      const a = auth.getAuth(req);
      // allow owner or admin or public with exact id (id acts as token-like reference)
      if (order.userId && a && a.user.id !== order.userId && a.user.role !== 'admin') return json(res, 403, { error: 'No autorizado' });
      return json(res, 200, { order });
    }

    if (method === 'GET' && p === '/api/my/orders') {
      const a = auth.requireAuth(req, res); if (!a) return;
      const db = dbm.readDb();
      const orders = db.orders.filter(o => o.userId === a.user.id).sort((a,b)=> (a.createdAt < b.createdAt ? 1 : -1));
      return json(res, 200, { orders });
    }

    // ---------- ORDER TRANSFER PROOF ----------
    {
      const m = match(p, '/api/orders/:id/proof');
      if (method === 'POST' && m) {
        const a = auth.optionalAuth(req); // allow guest orders
        const id = m.id;
        const body = await readJson(req);
        const dataUrl = String(body.dataUrl || '');
        const dm = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (!dm) return badRequest(res, 'Comprobante inválido');
        const mime = (dm[1] || '').toLowerCase();
        const allowed = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'application/pdf': '.pdf' };
        const ext = allowed[mime];
        if (!ext) return badRequest(res, 'Formato no permitido. Usá imagen o PDF.');
        const buf = Buffer.from(dm[2], 'base64');
        if (!buf.length || buf.length > 6 * 1024 * 1024) return badRequest(res, 'El comprobante es muy pesado (máx 6 MB).');
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        const name = `proof_${id}_${Date.now()}${ext}`;
        const dest = path.join(UPLOADS_DIR, name);
        fs.writeFileSync(dest, buf);
        const proofUrl = `/assets/images/uploads/${name}`;
        let order; let forbidden = false;
        dbm.update(db => {
          order = db.orders.find(o => o.id === id);
          if (!order) return;
          if (order.userId) {
            const isOwner = a && a.user && a.user.id === order.userId;
            const isAdmin = a && a.user && a.user.role === 'admin';
            if (!isOwner && !isAdmin) { forbidden = true; order = null; return; }
          }
          if (!order.payment) order.payment = {};
          order.payment.proofUrl = proofUrl;
          order.payment.proofName = String(body.name || name).slice(0, 120);
          order.payment.proofUploadedAt = dbm.now();
          order.payment.status = 'proof_uploaded';
          order.updatedAt = dbm.now();
        });
        if (forbidden) return json(res, 403, { error: 'No autorizado' });
        if (!order) return notFound(res, 'Pedido no encontrado');
        return json(res, 200, { ok: true, proofUrl });
      }
    }

    // ---------- PAYMENTS WEBHOOK ----------
    if (method === 'POST' && p === '/api/payments/webhook') {
      const body = await readJson(req).catch(()=> ({}));
      const topic = url.searchParams.get('topic') || body.type || body.topic;
      const paymentId = url.searchParams.get('id') || (body.data && body.data.id) || body.id;
      // Respond fast
      if (topic === 'payment' || topic === 'payment.created' || url.searchParams.get('type') === 'payment') {
        const token = (dbm.readDb().settings.mercadoPagoAccessToken) || MP_ACCESS_TOKEN;
        if (token && paymentId) {
          try {
            const r = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
              headers: { 'Authorization': `Bearer ${token}` }
            });
            const pay = await r.json();
            if (r.ok && pay.external_reference) {
              dbm.update(db => {
                const o = db.orders.find(x => x.id === pay.external_reference);
                if (!o) return;
                const wasCancelled = o.status === 'cancelado';
                o.payment.mpPaymentId = String(pay.id);
                o.payment.status = pay.status;
                o.payment.statusDetail = pay.status_detail;
                if (pay.status === 'approved') o.status = 'pagado';
                else if (pay.status === 'rejected' || pay.status === 'cancelled') {
                  o.status = 'cancelado';
                  // restore stock once
                  if (!wasCancelled) {
                    for (const it of (o.items || [])) {
                      const pr = db.products.find(x => x.id === it.productId);
                      if (pr) pr.stock = (pr.stock || 0) + (it.quantity || 0);
                    }
                  }
                } else o.status = 'pendiente';
                o.updatedAt = dbm.now();
              });
            }
          } catch (e) { console.error('[webhook] error', e.message); }
        }
      }
      return json(res, 200, { ok: true });
    }

    // Manual confirm (admin fallback when no MP token / cash transfer)
    {
      const m = match(p, '/api/admin/orders/:id/confirm-payment');
      if (method === 'POST' && m) {
        const a = auth.requireAdmin(req, res); if (!a) return;
        let updated;
        dbm.update(db => {
          const o = db.orders.find(x => x.id === m.id);
          if (!o) return;
          o.status = 'pagado';
          o.payment.status = 'approved';
          o.payment.method = o.payment.method || 'manual';
          o.updatedAt = dbm.now();
          updated = o;
        });
        if (!updated) return notFound(res);
        return json(res, 200, { order: updated });
      }
    }

    // ---------- CONTACT ----------
    if (method === 'POST' && p === '/api/contact') {
      const body = await readJson(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const subject = String(body.subject || 'consulta').trim();
      const message = String(body.message || '').trim();

      if (name.length < 2) return badRequest(res, 'Ingresá tu nombre.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return badRequest(res, 'Ingresá un email válido.');
      if (message.length < 10) return badRequest(res, 'Escribí un mensaje un poco más detallado.');
      if (message.length > 4000) return badRequest(res, 'El mensaje es demasiado largo (máximo 4000 caracteres).');

      const db = dbm.readDb();
      const to = (db.settings && db.settings.email) ? String(db.settings.email).trim() : (ADMIN_EMAIL || 'hola@livora.com');
      const subjectMap = {
        consulta: 'Consulta general',
        pedido: 'Consulta sobre pedido',
        cambio: 'Cambio o devolución',
        mayorista: 'Consulta mayorista'
      };
      const subjectLabel = subjectMap[subject] || subject.slice(0, 80);

      const emailConfigured = !!(process.env.RESEND_API_KEY || process.env.BREVO_API_KEY);
      if (!emailConfigured) {
        return json(res, 503, { error: 'El envío de mensajes no está configurado todavía. Escribinos por email o desde la página de contacto.' });
      }
      try {
        const mail = mailer.contactEmail({ name, email, subject: subjectLabel, message });
        await mailer.sendEmail({ to, subject: mail.subject, html: mail.html, text: mail.text, replyTo: email });
      } catch (err) {
        console.error('[contact] email send failed:', err.message);
        return json(res, 502, { error: `No se pudo enviar tu mensaje. ${(err && err.message) ? err.message : 'Intentá de nuevo en unos minutos.'}` });
      }

      return json(res, 200, { ok: true, message: 'Mensaje enviado' });
    }

    // ---------- STATIC FILES ----------
    if (method === 'GET' || method === 'HEAD') {
      let reqPath = decodeURIComponent(p);
      if (reqPath === '/') reqPath = '/index.html';
      // prevent path traversal
      const safe = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');

      // Block sensitive files/folders (never expose server code, db, env, git)
      const lower = safe.toLowerCase();
      const blockedPrefixes = ['/server', '/.git', '/data', '/node_modules'];
      const blockedExact = ['/.env', '/.env.example', '/dockerfile', '/.dockerignore', '/nixpacks.toml', '/package.json', '/package-lock.json', '/readme-tienda.md', '/.gitignore'];
      if (
        blockedPrefixes.some(b => lower === b || lower.startsWith(b + '/')) ||
        blockedExact.includes(lower) ||
        path.basename(lower).startsWith('.env')
      ) {
        return notFound(res);
      }

      // Serve uploads from configured UPLOADS_DIR (supports persistent volume)
      if (safe.startsWith('/assets/images/uploads/')) {
        const upName = path.basename(safe);
        const upPath = path.join(UPLOADS_DIR, upName);
        if (fs.existsSync(upPath) && fs.statSync(upPath).isFile()) {
          return serveFile(res, upPath, req);
        }
      }

      const filePath = path.join(ROOT, safe);
      if (!filePath.startsWith(ROOT)) return notFound(res);

      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        const idx = path.join(filePath, 'index.html');
        if (fs.existsSync(idx)) {
          return serveFile(res, idx, req);
        }
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        return serveFile(res, filePath, req);
      }
      // SPA-ish fallback for pretty paths? no, keep static
      return notFound(res);
    }

    return notFound(res);
  } catch (err) {
    console.error(err);
    if (res.headersSent) return;
    return json(res, 500, { error: err.message || 'Error interno' });
  }
});

seed();
server.listen(PORT, HOST, () => {
  console.log(`LIVORA server running on ${BASE_URL} (port ${PORT})`);
  console.log(`Admin: ${ADMIN_EMAIL}`);
});
