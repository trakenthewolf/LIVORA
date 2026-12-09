(function(){
  const authBox = document.getElementById('accountAuth');
  if(!authBox) return;
  const panel = document.getElementById('accountPanel');
  const verifyBox = document.getElementById('accountVerify');
  const resetBox = document.getElementById('resetBox');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const forgotForm = document.getElementById('forgotForm');
  const loginError = document.getElementById('loginError');
  const registerError = document.getElementById('registerError');
  const forgotError = document.getElementById('forgotError');
  const forgotSuccess = document.getElementById('forgotSuccess');
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutBtnVerify = document.getElementById('logoutBtnVerify');
  const adminLink = document.getElementById('adminLink');

  const verifyError = document.getElementById('verifyError');
  const verifySuccess = document.getElementById('verifySuccess');
  const resendLinkBtn = document.getElementById('resendLinkBtn');
  const resendHint = document.getElementById('resendHint');
  const devVerifyLinkWrap = document.getElementById('devVerifyLinkWrap');
  const devVerifyLink = document.getElementById('devVerifyLink');

  const showForgotBtn = document.getElementById('showForgotBtn');
  const backToLoginBtn = document.getElementById('backToLoginBtn');
  const resetForm = document.getElementById('resetForm');
  const resetError = document.getElementById('resetError');
  const resetSuccess = document.getElementById('resetSuccess');
  const resetBackBtn = document.getElementById('resetBackBtn');
  const devResetLinkWrap = document.getElementById('devResetLinkWrap');
  const devResetLink = document.getElementById('devResetLink');

  let currentUser = null;
  let pendingAvatarDataUrl = null;

  function showError(el, msg){ if(!el) return; el.textContent = msg; el.style.display='block'; }
  function clearError(el){ if(!el) return; el.textContent=''; el.style.display='none'; }
  function showSuccess(el,msg){ if(!el) return; el.textContent=msg; el.style.display='block'; }
  function clearSuccess(el){ if(!el) return; el.textContent=''; el.style.display='none'; }
  function escapeHtml(str){ return String(str||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

  // tabs
  document.querySelectorAll('[data-auth-tab]').forEach(btn => {
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('[data-auth-tab]').forEach(b=>b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const tab = btn.getAttribute('data-auth-tab');
      loginForm.style.display = tab === 'login' ? '' : 'none';
      registerForm.style.display = tab === 'register' ? '' : 'none';
      if (forgotForm) forgotForm.style.display = 'none';
      clearError(loginError); clearError(registerError);
      clearError(forgotError); clearSuccess(forgotSuccess);
    });
  });

  if (showForgotBtn) showForgotBtn.addEventListener('click', ()=>{
    loginForm.style.display = 'none';
    registerForm.style.display = 'none';
    if (forgotForm) forgotForm.style.display = '';
    clearError(loginError); clearError(forgotError); clearSuccess(forgotSuccess);
    const em = document.getElementById('forgotEmail');
    const loginEmail = loginForm && loginForm.querySelector('[name="email"]');
    if (em && loginEmail && loginEmail.value && !em.value) em.value = loginEmail.value;
  });
  if (backToLoginBtn) backToLoginBtn.addEventListener('click', ()=>{
    if (forgotForm) forgotForm.style.display = 'none';
    registerForm.style.display = 'none';
    loginForm.style.display = '';
    clearError(forgotError); clearSuccess(forgotSuccess);
  });

  function statusLabel(s){
    const map = { pendiente:'Pendiente', pagado:'Pagado', enviado:'Enviado', entregado:'Entregado', cancelado:'Cancelado' };
    return map[s] || s;
  }

  function setLoggedOutUI(){
    panel.style.display = 'none';
    verifyBox.style.display = 'none';
    if (resetBox) resetBox.style.display = 'none';
    authBox.style.display = '';
    if (loginForm) loginForm.style.display = '';
    if (registerForm) registerForm.style.display = 'none';
    if (forgotForm) forgotForm.style.display = 'none';
  }

  function showVerifyUI(user, opts = {}){
    currentUser = user || null;
    authBox.style.display = 'none';
    panel.style.display = 'none';
    verifyBox.style.display = '';
    clearError(verifyError); clearSuccess(verifySuccess);
    const verifyText = document.getElementById('verifyText');
    const email = (user && user.email) || opts.email || 'tu email';
    if (verifyText) {
      if (opts.devVerifyLink) {
        verifyText.textContent = `Modo prueba (sin servicio de email configurado). Usá el enlace de abajo para activar la cuenta de ${email}.`;
      } else {
        verifyText.textContent = `Te enviamos un enlace de activación a ${email}. Abrilo para activar tu cuenta y poder comprar.`;
      }
    }
    if (opts.devVerifyLink && devVerifyLink && devVerifyLinkWrap) {
      devVerifyLink.href = opts.devVerifyLink;
      devVerifyLinkWrap.style.display = 'block';
    } else if (devVerifyLinkWrap) {
      devVerifyLinkWrap.style.display = 'none';
    }
    // Si no hay sesión iniciada (recién se creó la cuenta), ocultar acciones que requieren sesión
    const loggedIn = opts.loggedIn !== undefined ? !!opts.loggedIn : !!(user && user.id);
    if (resendLinkBtn) resendLinkBtn.style.display = loggedIn ? '' : 'none';
    if (logoutBtnVerify) {
      logoutBtnVerify.style.display = '';
      if (loggedIn) {
        logoutBtnVerify.dataset.mode = 'logout';
        logoutBtnVerify.textContent = 'Cerrar sesión';
      } else {
        logoutBtnVerify.dataset.mode = 'back';
        logoutBtnVerify.textContent = 'Volver';
      }
    }
  }

  function initial(name, email){
    const src = (name || email || 'L').trim();
    return (src[0] || 'L').toUpperCase();
  }

  function applyAvatar(imgEl, fallbackEl, url, name, email){
    const safe = String(url||'').trim();
    if (safe) {
      imgEl.src = safe;
      imgEl.style.display = 'block';
      fallbackEl.style.display = 'none';
    } else {
      imgEl.removeAttribute('src');
      imgEl.style.display = 'none';
      fallbackEl.textContent = initial(name, email);
      fallbackEl.style.display = 'flex';
    }
  }

  async function loadOrders(){
    const box = document.getElementById('myOrders');
    try{
      const data = await LivoraStore.api('../api/my/orders');
      const orders = data.orders || [];
      if(!orders.length){ box.innerHTML = '<p class="products__empty">Todavía no tenés pedidos.</p>'; return; }
      box.innerHTML = orders.map(o => `
        <div class="order-card">
          <div class="order-card__head">
            <div>
              <p class="order-card__number">Pedido ${o.number}</p>
              <p class="order-card__date">${new Date(o.createdAt).toLocaleString('es-AR')}</p>
            </div>
            <span class="order-status order-status--${o.status}">${statusLabel(o.status)}</span>
          </div>
          <div class="order-card__items">
            ${(o.items||[]).map(it=>{
              const variant = [it.size?`Talle ${escapeHtml(it.size)}`:'', it.color?escapeHtml(it.color):''].filter(Boolean).join(' · ');
              return `<div class="order-card__item"><span>${it.quantity} x ${escapeHtml(it.name)}${variant?` <small>(${variant})</small>`:''}</span><span>${LivoraStore.money(it.price*it.quantity)}</span></div>`;
            }).join('')}
          </div>
          <div class="order-card__foot">
            <span>Total</span><strong>${LivoraStore.money(o.total)}</strong>
          </div>
        </div>`).join('');
    } catch(e){ box.innerHTML = '<p class="products__empty">No se pudieron cargar los pedidos.</p>'; }
  }

  function fillProfileForms(user){
    const set = (id, v) => { const el = document.getElementById(id); if(el) el.value = v || ''; };
    set('profileName', user.name || '');
    set('profileEmail', user.email || '');
    set('shipFullName', user.fullName || '');
    set('shipPhone', user.phone || '');
    set('shipAddress', user.address || '');
    set('shipCity', user.city || '');
    set('shipProvince', user.province || '');
    set('shipPostalCode', user.postalCode || '');

    applyAvatar(
      document.getElementById('accountAvatarImg'),
      document.getElementById('accountAvatarFallback'),
      user.avatarUrl, user.name, user.email
    );
    applyAvatar(
      document.getElementById('avatarPreview'),
      document.getElementById('avatarPreviewFallback'),
      pendingAvatarDataUrl || user.avatarUrl, user.name, user.email
    );
  }

  async function showLoggedIn(user){
    currentUser = user;
    authBox.style.display = 'none';
    verifyBox.style.display = 'none';
    panel.style.display = '';
    document.getElementById('accountName').textContent = user.name || 'Mi cuenta';
    document.getElementById('accountEmail').textContent = user.email || '';
    adminLink.style.display = user.role === 'admin' ? '' : 'none';
    const bV = document.getElementById('badgeVerified');
    if(bV){ bV.classList.toggle('is-ok', !!user.emailVerified); bV.textContent = user.emailVerified ? 'Cuenta activada' : 'Cuenta sin activar'; }
    fillProfileForms(user);
    loadOrders();
  }

  function routeUser(user, opts={}){
    if(!user) return setLoggedOutUI();
    if(!user.emailVerified) return showVerifyUI(user, opts);
    return showLoggedIn(user);
  }

  // Login
  loginForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(loginError);
    const fd = new FormData(loginForm);
    try{
      const data = await LivoraStore.api('../api/auth/login', { method:'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
      routeUser(data.user);
    } catch(err){ showError(loginError, err.message); }
  });

  // Forgot password
  if (forgotForm) forgotForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(forgotError); clearSuccess(forgotSuccess);
    if (devResetLinkWrap) devResetLinkWrap.style.display = 'none';
    const fd = new FormData(forgotForm);
    const email = String((fd.get('email') || '')).trim().toLowerCase();
    const submitBtn = forgotForm.querySelector('button[type="submit"]');
    const original = submitBtn ? submitBtn.innerHTML : null;
    if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<span>Enviando...</span>'; }
    try{
      const data = await LivoraStore.api('../api/auth/forgot-password', { method:'POST', body: JSON.stringify({ email }) });
      showSuccess(forgotSuccess, data.message || 'Si el email está registrado, te enviamos un enlace para restablecer tu contraseña.');
      if (data.devResetLink && devResetLink && devResetLinkWrap) { devResetLink.href = data.devResetLink; devResetLinkWrap.style.display = 'block'; }
    } catch(err){ showError(forgotError, err.message); }
    finally { if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = original; } }
  });

  // Register
  registerForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(registerError);
    const fd = new FormData(registerForm);
    const payload = Object.fromEntries(fd.entries());
    payload.acceptedTerms = !!fd.get('acceptedTerms');
    const allowedDomains = new Set(['gmail.com','googlemail.com','hotmail.com','hotmail.es','hotmail.com.ar','hotmail.com.mx','outlook.com','outlook.es','outlook.com.ar','outlook.com.mx','live.com','live.com.ar','live.com.mx','yahoo.com','yahoo.com.ar','yahoo.es','yahoo.com.mx','icloud.com','me.com','mac.com','proton.me','protonmail.com']);
    const email = String(payload.email || '').trim().toLowerCase();
    const domain = email.split('@')[1] || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showError(registerError, 'Ingresá un email válido.'); return; }
    if (!allowedDomains.has(domain)) { showError(registerError, 'Usá un email válido (Gmail, Hotmail, Outlook, Yahoo, iCloud, etc.).'); return; }
    if (payload.password !== payload.password2) { showError(registerError, 'Las contraseñas no coinciden.'); return; }
    const submitBtn = registerForm.querySelector('button[type="submit"]');
    const original = submitBtn ? submitBtn.innerHTML : null;
    if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<span>Creando cuenta...</span>'; }
    try{
      const data = await LivoraStore.api('../api/auth/register', { method:'POST', body: JSON.stringify(payload) });
      // No se inicia sesión automáticamente: hay que activar desde el email.
      registerForm.reset();
      showVerifyUI(null, { email: data.email || payload.email, devVerifyLink: data.devVerifyLink, loggedIn: false });
      showSuccess(verifySuccess, (data.message || 'Te enviamos un enlace de activación a tu email.') + ' Revisá tu bandeja de entrada y spam.');
    } catch(err){ showError(registerError, err.message); }
    finally { if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = original; } }
  });

  // Resend verification link
  if (resendLinkBtn) resendLinkBtn.addEventListener('click', async ()=>{
    clearError(verifyError); clearSuccess(verifySuccess);
    resendLinkBtn.disabled = true;
    try{
      const data = await LivoraStore.api('../api/auth/resend-verification', { method:'POST', body:'{}' });
      if (data.alreadyVerified) { showSuccess(verifySuccess, 'Tu cuenta ya está activada.'); const me = await LivoraStore.getMe(); routeUser(me || currentUser); return; }
      showSuccess(verifySuccess, 'Te enviamos un nuevo enlace de activación.');
      if (data.devVerifyLink && devVerifyLink && devVerifyLinkWrap) { devVerifyLink.href = data.devVerifyLink; devVerifyLinkWrap.style.display='block'; }
    } catch(err){ showError(verifyError, err.message); }
    finally { setTimeout(()=>{ resendLinkBtn.disabled = false; }, 3000); }
  });

  async function logout(){
    try{ await LivoraStore.api('../api/auth/logout', { method:'POST', body:'{}' }); }catch(_){}
    currentUser = null;
    setLoggedOutUI();
  }
  if (logoutBtn) logoutBtn.addEventListener('click', logout);
  if (logoutBtnVerify) logoutBtnVerify.addEventListener('click', (e)=>{
    // En modo "recién creada la cuenta" (sin sesión) este botón funciona como "Volver"
    if (logoutBtnVerify.dataset.mode === 'back') {
      e.preventDefault();
      setLoggedOutUI();
      return;
    }
    logout(e);
  });

  // Avatar handling (client-side data URL, stored on profile)
  const avatarInput = document.getElementById('avatarInput');
  const removeAvatarBtn = document.getElementById('removeAvatarBtn');
  if (avatarInput) avatarInput.addEventListener('change', async (e)=>{
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { alert('Elegí una imagen válida.'); return; }
    if (file.size > 2 * 1024 * 1024) { alert('La imagen es muy grande (máximo 2MB).'); return; }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    }).catch(()=>null);
    if (!dataUrl) return;
    pendingAvatarDataUrl = String(dataUrl);
    applyAvatar(document.getElementById('avatarPreview'), document.getElementById('avatarPreviewFallback'), pendingAvatarDataUrl, currentUser?.name, currentUser?.email);
  });
  if (removeAvatarBtn) removeAvatarBtn.addEventListener('click', ()=>{
    pendingAvatarDataUrl = '';
    applyAvatar(document.getElementById('avatarPreview'), document.getElementById('avatarPreviewFallback'), '', currentUser?.name, currentUser?.email);
  });

  // Save profile (name + avatar)
  const profileForm = document.getElementById('profileForm');
  if (profileForm) profileForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(document.getElementById('profileError')); clearSuccess(document.getElementById('profileSuccess'));
    const name = document.getElementById('profileName').value.trim();
    const payload = { name };
    if (pendingAvatarDataUrl !== null) payload.avatarUrl = pendingAvatarDataUrl; // '' removes it
    try{
      const data = await LivoraStore.api('../api/auth/me', { method:'PUT', body: JSON.stringify(payload) });
      currentUser = data.user;
      pendingAvatarDataUrl = null;
      fillProfileForms(currentUser);
      document.getElementById('accountName').textContent = currentUser.name || 'Mi cuenta';
      showSuccess(document.getElementById('profileSuccess'), 'Perfil guardado.');
    } catch(err){ showError(document.getElementById('profileError'), err.message); }
  });

  // Save shipping
  const shippingForm = document.getElementById('shippingForm');
  if (shippingForm) shippingForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(document.getElementById('shippingError')); clearSuccess(document.getElementById('shippingSuccess'));
    const fd = new FormData(shippingForm);
    try{
      const data = await LivoraStore.api('../api/auth/me', { method:'PUT', body: JSON.stringify(Object.fromEntries(fd.entries())) });
      currentUser = data.user;
      fillProfileForms(currentUser);
      showSuccess(document.getElementById('shippingSuccess'), 'Datos de envío guardados.');
    } catch(err){ showError(document.getElementById('shippingError'), err.message); }
  });

  // Change password
  const passwordForm = document.getElementById('passwordForm');
  if (passwordForm) passwordForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(document.getElementById('passwordError')); clearSuccess(document.getElementById('passwordSuccess'));
    const fd = new FormData(passwordForm);
    const payload = Object.fromEntries(fd.entries());
    if (payload.newPassword !== payload.newPassword2) { showError(document.getElementById('passwordError'), 'Las contraseñas nuevas no coinciden.'); return; }
    try{
      await LivoraStore.api('../api/auth/me', { method:'PUT', body: JSON.stringify(payload) });
      passwordForm.reset();
      showSuccess(document.getElementById('passwordSuccess'), 'Contraseña actualizada.');
    } catch(err){ showError(document.getElementById('passwordError'), err.message); }
  });

  async function handleVerifyTokenFromUrl(){
    const params = new URLSearchParams(location.search);
    const token = params.get('verify');
    if(!token) return false;
    // Clean URL early to avoid re-trigger
    const clean = location.pathname;
    try{
      const data = await LivoraStore.api('../api/auth/verify-email?token=' + encodeURIComponent(token));
      window.history.replaceState({}, '', clean);
      // reload user (session may have been set by server)
      const me = await LivoraStore.getMe();
      showSuccess(verifySuccess, '¡Tu cuenta fue activada! Ya podés comprar.');
      routeUser(me || data.user);
      return true;
    } catch(err){
      window.history.replaceState({}, '', clean);
      // show error in whichever box is visible
      const me = await LivoraStore.getMe();
      routeUser(me);
      const target = (!me || !me.emailVerified) ? verifyError : document.getElementById('profileError');
      showError(target || verifyError, err.message || 'No se pudo activar la cuenta.');
      return true;
    }
  }

  function showResetUI(token){
    authBox.style.display = 'none';
    panel.style.display = 'none';
    verifyBox.style.display = 'none';
    if (resetBox) resetBox.style.display = '';
    clearError(resetError); clearSuccess(resetSuccess);
    if (resetForm) resetForm.dataset.token = token || '';
  }

  async function handleResetTokenFromUrl(){
    const params = new URLSearchParams(location.search);
    const token = params.get('reset');
    if(!token) return false;
    // keep URL clean? we'll clean after submit; but also clean now to avoid re-render loops on refresh? keep it so user can reload? better clean and store
    const clean = location.pathname;
    window.history.replaceState({}, '', clean + '?resetToken=' + encodeURIComponent(token));
    // store in form
    showResetUI(token);
    // also replace back to clean display but keep token in memory
    window.history.replaceState({}, '', clean);
    return true;
  }

  if (resetForm) resetForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(resetError); clearSuccess(resetSuccess);
    const token = resetForm.dataset.token || '';
    const password = (document.getElementById('resetPassword')?.value || '');
    const password2 = (document.getElementById('resetPassword2')?.value || '');
    if (!token) { showError(resetError, 'El enlace de recuperación no es válido. Pedí uno nuevo.'); return; }
    if (password.length < 6) { showError(resetError, 'La contraseña debe tener al menos 6 caracteres.'); return; }
    if (password !== password2) { showError(resetError, 'Las contraseñas no coinciden.'); return; }
    const submitBtn = resetForm.querySelector('button[type="submit"]');
    const original = submitBtn ? submitBtn.innerHTML : null;
    if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<span>Guardando...</span>'; }
    try{
      const data = await LivoraStore.api('../api/auth/reset-password', { method:'POST', body: JSON.stringify({ token, password, password2 }) });
      showSuccess(resetSuccess, data.message || 'Tu contraseña fue actualizada.');
      resetForm.reset();
      resetForm.dataset.token = '';
      // backend logs the user in
      const me = await LivoraStore.getMe();
      if (me) { setTimeout(()=> routeUser(me), 600); }
    } catch(err){ showError(resetError, err.message); }
    finally { if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = original; } }
  });

  if (resetBackBtn) resetBackBtn.addEventListener('click', ()=>{
    setLoggedOutUI();
  });

  (async ()=>{
    const params = new URLSearchParams(location.search);
    const reason = params.get('reason');
    const didReset = await handleResetTokenFromUrl();
    if (didReset) return;
    const didVerify = await handleVerifyTokenFromUrl();
    if (didVerify) return;
    const user = await LivoraStore.getMe();
    if(user) {
      routeUser(user);
    } else {
      setLoggedOutUI();
      if (reason === 'login') {
        showError(loginError, 'Iniciá sesión o creá tu cuenta para continuar con la compra.');
        authBox.scrollIntoView({behavior:'smooth', block:'start'});
      }
    }
  })();
})();
