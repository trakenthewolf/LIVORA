const { RESEND_API_KEY, EMAIL_FROM, STORE_NAME, BASE_URL } = require('./config');

async function sendEmail({ to, subject, html, text }) {
  const from = EMAIL_FROM || `${STORE_NAME} <onboarding@resend.dev>`;
  if (!RESEND_API_KEY) {
    // Dev fallback: no external email provider configured.
    console.log('================ EMAIL (DEV FALLBACK) ================');
    console.log('To:', to);
    console.log('Subject:', subject);
    console.log('Text:', text || '');
    console.log('HTML:', html || '');
    console.log('======================================================');
    return { ok: true, dev: true };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from, to: [to], subject, html, text })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('[mailer] error', data);
    throw new Error(data.message || 'No se pudo enviar el email');
  }
  return { ok: true, id: data.id };
}

function verificationEmail({ name, code }) {
  const safeName = String(name || '').split(' ')[0] || 'Hola';
  const subject = `${code} es tu código de verificación - ${STORE_NAME}`;
  const text = `Hola ${safeName},\n\nTu código de verificación de ${STORE_NAME} es: ${code}\n\nEste código vence en 15 minutos.\n\nSi no creaste esta cuenta, podés ignorar este mensaje.`;
  const html = `
  <div style="margin:0;padding:32px 16px;background:#FBF8F5;font-family:Arial,sans-serif;color:#3d2f2c;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #eadfd8;padding:32px;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#B89A72;">${STORE_NAME}</p>
      <h1 style="margin:0 0 16px;font-size:28px;line-height:1.2;color:#5B1824;font-weight:500;">Verificá tu cuenta</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.8;">Hola ${safeName}, usá este código para verificar tu cuenta y poder comprar en ${STORE_NAME}.</p>
      <div style="margin:24px 0;padding:20px;background:#FBF8F5;border:1px solid #eadfd8;text-align:center;">
        <p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#7a6f6c;">Tu código</p>
        <p style="margin:0;font-size:36px;letter-spacing:10px;font-weight:700;color:#5B1824;">${code}</p>
      </div>
      <p style="margin:0 0 8px;font-size:14px;line-height:1.8;color:#6a5f5b;">Este código vence en <strong>15 minutos</strong>.</p>
      <p style="margin:0;font-size:13px;line-height:1.8;color:#7a6f6c;">Si no creaste esta cuenta, podés ignorar este mensaje.</p>
    </div>
  </div>`;
  return { subject, text, html };
}

module.exports = { sendEmail, verificationEmail };
