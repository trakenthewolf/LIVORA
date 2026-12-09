const { RESEND_API_KEY, BREVO_API_KEY, EMAIL_FROM, STORE_NAME } = require('./config');

function parseFrom(fromStr, fallbackEmail) {
  const raw = String(fromStr || '').trim();
  const m = raw.match(/^(.*)<([^>]+)>$/);
  if (m) return { name: m[1].trim().replace(/^"|"$/g, '') || STORE_NAME, email: m[2].trim() };
  if (raw && raw.includes('@')) return { name: STORE_NAME, email: raw };
  return { name: STORE_NAME, email: fallbackEmail };
}

async function sendViaResend({ to, subject, html, text, from, replyTo }) {
  const payload = { from, to: [to], subject, html, text };
  if (replyTo) payload.reply_to = replyTo;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('[mailer][resend] error', data);
    throw new Error(data.message || 'No se pudo enviar el email (Resend)');
  }
  return { ok: true, id: data.id, provider: 'resend' };
}

async function sendViaBrevo({ to, subject, html, text, from, replyTo }) {
  const sender = parseFrom(from, '');
  if (!sender.email) throw new Error('Configurá EMAIL_FROM con el email remitente verificado en Brevo (ej: tu@gmail.com)');
  const payload = {
    sender,
    to: [{ email: to }],
    subject,
    htmlContent: html,
    textContent: text || ''
  };
  if (replyTo) payload.replyTo = { email: replyTo };
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': BREVO_API_KEY,
      'Content-Type': 'application/json',
      'accept': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('[mailer][brevo] error', data);
    throw new Error((data && data.message) || 'No se pudo enviar el email (Brevo)');
  }
  return { ok: true, id: data.messageId, provider: 'brevo' };
}

async function sendEmail({ to, subject, html, text, replyTo }) {
  const from = EMAIL_FROM || `${STORE_NAME} <onboarding@resend.dev>`;

  if (BREVO_API_KEY) {
    return sendViaBrevo({ to, subject, html, text, from: EMAIL_FROM || '', replyTo });
  }

  if (RESEND_API_KEY) {
    return sendViaResend({ to, subject, html, text, from, replyTo });
  }

  // Dev fallback: no external email provider configured.
  console.log('================ EMAIL (DEV FALLBACK) ================');
  console.log('To:', to);
  console.log('Subject:', subject);
  console.log('Text:', text || '');
  console.log('HTML:', html || '');
  console.log('======================================================');
  return { ok: true, dev: true };
}

function verificationEmail({ name, link }) {
  const safeName = String(name || '').split(' ')[0] || 'Hola';
  const subject = `Activá tu cuenta - ${STORE_NAME}`;
  const text = `Hola ${safeName},\n\nActivá tu cuenta de ${STORE_NAME} con este enlace:\n${link}\n\nEste enlace vence en 60 minutos.\n\nSi no creaste esta cuenta, podés ignorar este mensaje.`;
  const html = `
  <div style="margin:0;padding:32px 16px;background:#FBF8F5;font-family:Arial,sans-serif;color:#3d2f2c;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #eadfd8;padding:32px;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B89A72;">${STORE_NAME}</p>
      <h1 style="margin:0 0 16px;font-size:28px;line-height:1.2;color:#5B1824;font-weight:500;">Activá tu cuenta</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.8;">Hola ${safeName}, hacé clic en el botón para activar tu cuenta y poder comprar en ${STORE_NAME}.</p>
      <div style="margin:28px 0;text-align:center;">
        <a href="${link}" style="display:inline-block;background:#5B1824;color:#ffffff;text-decoration:none;padding:14px 28px;font-size:13px;letter-spacing:1px;text-transform:uppercase;">Activar mi cuenta</a>
      </div>
      <p style="margin:0 0 12px;font-size:13px;line-height:1.8;color:#6a5f5b;">O copiá y pegá este enlace en tu navegador:</p>
      <p style="margin:0 0 20px;font-size:12px;line-height:1.7;word-break:break-all;color:#7a6f6c;">${link}</p>
      <p style="margin:0 0 8px;font-size:14px;line-height:1.8;color:#6a5f5b;">Este enlace vence en <strong>60 minutos</strong>.</p>
      <p style="margin:0;font-size:13px;line-height:1.8;color:#7a6f6c;">Si no creaste esta cuenta, podés ignorar este mensaje.</p>
    </div>
  </div>`;
  return { subject, text, html };
}

function passwordResetEmail({ name, link }) {
  const safeName = String(name || '').split(' ')[0] || 'Hola';
  const subject = `Restablecé tu contraseña - ${STORE_NAME}`;
  const text = `Hola ${safeName},\n\nRecibimos un pedido para restablecer la contraseña de tu cuenta en ${STORE_NAME}.\n\nUsá este enlace:\n${link}\n\nEste enlace vence en 60 minutos. Si no fuiste vos, podés ignorar este mensaje.`;
  const html = `
  <div style="margin:0;padding:32px 16px;background:#FBF8F5;font-family:Arial,sans-serif;color:#3d2f2c;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #eadfd8;padding:32px;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B89A72;">${STORE_NAME}</p>
      <h1 style="margin:0 0 16px;font-size:28px;line-height:1.2;color:#5B1824;font-weight:500;">Restablecé tu contraseña</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.8;">Hola ${safeName}, recibimos un pedido para restablecer la contraseña de tu cuenta en ${STORE_NAME}.</p>
      <div style="margin:28px 0;text-align:center;">
        <a href="${link}" style="display:inline-block;background:#5B1824;color:#ffffff;text-decoration:none;padding:14px 28px;font-size:13px;letter-spacing:1px;text-transform:uppercase;">Crear nueva contraseña</a>
      </div>
      <p style="margin:0 0 12px;font-size:13px;line-height:1.8;color:#6a5f5b;">O copiá y pegá este enlace en tu navegador:</p>
      <p style="margin:0 0 20px;font-size:12px;line-height:1.7;word-break:break-all;color:#7a6f6c;">${link}</p>
      <p style="margin:0 0 8px;font-size:14px;line-height:1.8;color:#6a5f5b;">Este enlace vence en <strong>60 minutos</strong>.</p>
      <p style="margin:0;font-size:13px;line-height:1.8;color:#7a6f6c;">Si no pediste esto, podés ignorar este mensaje. Tu contraseña no va a cambiar.</p>
    </div>
  </div>`;
  return { subject, text, html };
}

function contactEmail({ name, email, subject, message }) {
  const safeName = String(name || '').trim() || 'Alguien';
  const safeEmail = String(email || '').trim();
  const safeSubject = String(subject || 'Consulta').trim();
  const safeMessage = String(message || '').trim();
  const subjectLine = `[LIVORA Web] ${safeSubject} - ${safeName}`;
  const text = `Nuevo mensaje desde la web de ${STORE_NAME}\n\nNombre: ${safeName}\nEmail: ${safeEmail}\nAsunto: ${safeSubject}\n\nMensaje:\n${safeMessage}`;
  const esc = (str) => String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/\n/g,'<br>');
  const html = `
  <div style="margin:0;padding:32px 16px;background:#FBF8F5;font-family:Arial,sans-serif;color:#3d2f2c;">
    <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #eadfd8;padding:32px;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B89A72;">${STORE_NAME}</p>
      <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;color:#5B1824;font-weight:500;">Nuevo mensaje de contacto</h1>
      <p style="margin:0 0 6px;font-size:14px;"><strong>Nombre:</strong> ${esc(safeName)}</p>
      <p style="margin:0 0 6px;font-size:14px;"><strong>Email:</strong> ${esc(safeEmail)}</p>
      <p style="margin:0 0 18px;font-size:14px;"><strong>Asunto:</strong> ${esc(safeSubject)}</p>
      <div style="padding:18px;background:#FBF8F5;border:1px solid #eadfd8;">
        <p style="margin:0 0 8px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#7a6f6c;">Mensaje</p>
        <p style="margin:0;font-size:15px;line-height:1.8;color:#3d2f2c;">${esc(safeMessage)}</p>
      </div>
      <p style="margin:18px 0 0;font-size:12px;color:#7a6f6c;">Podés responder directamente a este correo para contactar a ${esc(safeName)}.</p>
    </div>
  </div>`;
  return { subject: subjectLine, text, html, replyTo: safeEmail };
}

module.exports = { sendEmail, verificationEmail, passwordResetEmail, contactEmail };
