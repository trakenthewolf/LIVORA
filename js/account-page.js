(function(){
  const authBox = document.getElementById('accountAuth');
  if(!authBox) return;
  const panel = document.getElementById('accountPanel');
  const verifyBox = document.getElementById('accountVerify');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const loginError = document.getElementById('loginError');
  const registerError = document.getElementById('registerError');
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutBtnVerify = document.getElementById('logoutBtnVerify');
  const adminLink = document.getElementById('adminLink');

  const verifyCodeForm = document.getElementById('verifyCodeForm');
  const verifyError = document.getElementById('verifyError');
  const verifySuccess = document.getElementById('verifySuccess');
  const resendCodeBtn = document.getElementById('resendCodeBtn');
  const resendHint = document.getElementById('resendHint');
  const completeProfileForm = document.getElementById('completeProfileForm');
  const profileError = document.getElementById('profileError');
  const verifyStepEmail = document.getElementById('verifyStepEmail');
  const verifyStepProfile = document.getElementById('verifyStepProfile');
  const verifyTitle = document.getElementById('verifyTitle');
  const verifyText = document.getElementById('verifyText');

  let currentUser = null;

  function showError(el, msg){ if(!el) return; el.textContent = msg; el.style.display='block'; }
  function clearError(el){ if(!el) return; el.textContent=''; el.style.display='none'; }
  function showSuccess(el,msg){ if(!el) return; el.textContent=msg; el.style.display='block'; }
  function escapeHtml(str){ return String(str||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

  // tabs
  document.querySelectorAll('[data-auth-tab]').forEach(btn => {
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('[data-auth-tab]').forEach(b=>b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const tab = btn.getAttribute('data-auth-tab');
      loginForm.style.display = tab === 'login' ? '' : 'none';
      registerForm.style.display = tab === 'register' ? '' : 'none';
      clearError(loginError); clearError(registerError);
    });
  });

  function statusLabel(s){
    const map = { pendiente:'Pendiente', pagado:'Pagado', enviado:'Enviado', entregado:'Entregado', cancelado:'Cancelado' };
    return map[s] || s;
  }

  function setLoggedOutUI(){
    panel.style.display = 'none';
    verifyBox.style.display = 'none';
    authBox.style.display = '';
  }

  function showVerifyUI(user, opts = {}){
    currentUser = user;
    authBox.style.display = 'none';
    panel.style.display = 'none';
    verifyBox.style.display = '';
    clearError(verifyError); clearError(profileError);
    verifySuccess.style.display='none';

    const needsEmail = !user.emailVerified;
    const needsProfile = !user.profileComplete;

    if (needsEmail) {
      verifyTitle.textContent = 'Verificá tu email';
      verifyText.textContent = `Te enviamos un código de 6 dígitos a ${user.email}. Ingresalo para activar tu cuenta.`;
      verifyStepEmail.style.display = '';
      verifyStepProfile.style.display = 'none';
      if (opts.devCode && resendHint) {
        resendHint.textContent = `Modo prueba (sin email configurado): tu código es ${opts.devCode}`;
        resendHint.style.display = 'block';
      } else if (resendHint) {
        resendHint.textContent = '';
      }
    } else if (needsProfile) {
      verifyTitle.textContent = 'Completá tus datos';
      verifyText.textContent = 'Para comprar de forma segura, necesitamos algunos datos. Solo te toma un minuto.';
      verifyStepEmail.style.display = 'none';
      verifyStepProfile.style.display = '';
      // prefill
      const setVal = (id, v) => { const el=document.getElementById(id); if(el && !el.value) el.value = v || ''; };
      setVal('profileName', user.name || '');
      setVal('profilePhone', user.phone || '');
      setVal('profileDni', user.dni || '');
      setVal('profileCity', user.city || '');
    } else {
      showLoggedIn(user);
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

  function renderAccountData(user){
    const box = document.getElementById('accountData');
    if(!box) return;
    const rows = [
      ['Nombre', user.name],
      ['Email', user.email],
      ['Teléfono', user.phone || '-'],
      ['DNI', user.dni || '-'],
      ['Localidad', user.city || '-']
    ];
    box.innerHTML = rows.map(([k,v]) => `
      <div class="account-data__row"><span class="account-data__k">${k}</span><span class="account-data__v">${escapeHtml(v || '-')}</span></div>
    `).join('');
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
    const bP = document.getElementById('badgeProfile');
    if(bV){ bV.classList.toggle('is-ok', !!user.emailVerified); bV.textContent = user.emailVerified ? 'Email verificado' : 'Email sin verificar'; }
    if(bP){ bP.classList.toggle('is-ok', !!user.profileComplete); bP.textContent = user.profileComplete ? 'Perfil completo' : 'Perfil incompleto'; }

    renderAccountData(user);
    loadOrders();
  }

  function routeUser(user, opts={}){
    if(!user) return setLoggedOutUI();
    if(!user.emailVerified || !user.profileComplete) return showVerifyUI(user, opts);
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

  // Register
  registerForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(registerError);
    const fd = new FormData(registerForm);
    const payload = Object.fromEntries(fd.entries());
    payload.acceptedTerms = !!fd.get('acceptedTerms');
    try{
      const data = await LivoraStore.api('../api/auth/register', { method:'POST', body: JSON.stringify(payload) });
      routeUser(data.user, { devCode: data.devCode });
    } catch(err){ showError(registerError, err.message); }
  });

  // Verify email
  if (verifyCodeForm) verifyCodeForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(verifyError); verifySuccess.style.display='none';
    const code = (document.getElementById('verifyCodeInput').value || '').replace(/[^0-9]/g,'');
    if(code.length !== 6) return showError(verifyError, 'Ingresá el código de 6 dígitos.');
    try{
      const data = await LivoraStore.api('../api/auth/verify-email', { method:'POST', body: JSON.stringify({ code }) });
      showSuccess(verifySuccess, '¡Email verificado!');
      // if profile incomplete, show profile step
      setTimeout(()=> routeUser(data.user), 500);
    } catch(err){ showError(verifyError, err.message); }
  });

  // Resend code
  if (resendCodeBtn) resendCodeBtn.addEventListener('click', async ()=>{
    clearError(verifyError); verifySuccess.style.display='none';
    resendCodeBtn.disabled = true;
    try{
      const data = await LivoraStore.api('../api/auth/resend-code', { method:'POST', body:'{}' });
      if (data.alreadyVerified) { showSuccess(verifySuccess, 'Tu email ya está verificado.'); routeUser((await LivoraStore.getMe()) || currentUser); return; }
      showSuccess(verifySuccess, 'Te enviamos un nuevo código.');
      if (data.devCode && resendHint) { resendHint.textContent = `Modo prueba (sin email configurado): tu código es ${data.devCode}`; resendHint.style.display='block'; }
    } catch(err){ showError(verifyError, err.message); }
    finally {
      setTimeout(()=>{ resendCodeBtn.disabled = false; }, 3000);
    }
  });

  // Complete profile
  if (completeProfileForm) completeProfileForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(profileError);
    const fd = new FormData(completeProfileForm);
    try{
      const data = await LivoraStore.api('../api/auth/complete-profile', { method:'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
      routeUser(data.user);
    } catch(err){ showError(profileError, err.message); }
  });

  async function logout(){
    try{ await LivoraStore.api('../api/auth/logout', { method:'POST', body:'{}' }); }catch(_){}
    setLoggedOutUI();
  }
  if (logoutBtn) logoutBtn.addEventListener('click', logout);
  if (logoutBtnVerify) logoutBtnVerify.addEventListener('click', logout);

  async function initGoogleSignIn(){
    const wrap = document.getElementById('googleSignInWrap');
    const btn = document.getElementById('googleSignInBtn');
    const note = document.getElementById('googleSignInNote');
    if(!wrap || !btn) return;

    function getClientId(){ return (window.LEVEECEIA_CONFIG && LEVEECEIA_CONFIG.googleClientId) || ''; }

    async function setup(){
      const clientId = getClientId();
      if(!clientId){
        if(note) note.style.display = 'block';
        btn.innerHTML = '';
        return;
      }
      if(note) note.style.display = 'none';

      // load GSI script once
      if(!window.google || !window.google.accounts || !window.google.accounts.id){
        await new Promise((resolve, reject) => {
          const existing = document.querySelector('script[data-gsi]');
          if(existing){ existing.addEventListener('load', resolve); existing.addEventListener('error', reject); return; }
          const s = document.createElement('script');
          s.src = 'https://accounts.google.com/gsi/client';
          s.async = true; s.defer = true; s.setAttribute('data-gsi','1');
          s.onload = resolve; s.onerror = () => reject(new Error('No se pudo cargar Google Sign-In'));
          document.head.appendChild(s);
        }).catch(()=>{ if(note){ note.style.display='block'; note.textContent='No se pudo cargar Google Sign-In. Verificá tu conexión.'; } });
      }
      if(!window.google || !window.google.accounts || !window.google.accounts.id) return;

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          clearError(loginError); clearError(registerError);
          try{
            const data = await LivoraStore.api('../api/auth/google', {
              method:'POST',
              body: JSON.stringify({ credential: response.credential })
            });
            // Google verifies email; but we may need profile completion (DNI/localidad/teléfono)
            routeUser(data.user);
          } catch(err){
            showError(loginError, err.message || 'No se pudo iniciar sesión con Google');
          }
        },
        ux_mode: 'popup'
      });

      btn.innerHTML = '';
      window.google.accounts.id.renderButton(btn, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        logo_alignment: 'left',
        width: 320
      });
    }

    if(getClientId()) setup();
    window.addEventListener('livora:config', setup);
    setTimeout(setup, 800);
  }

  (async ()=>{
    // If redirected from checkout with reason
    const params = new URLSearchParams(location.search);
    const reason = params.get('reason');
    const user = await LivoraStore.getMe();
    if(user) {
      routeUser(user);
      if (reason === 'verify') {
        // focus verify
        const code = document.getElementById('verifyCodeInput'); if(code) code.focus();
      }
    } else {
      setLoggedOutUI();
      if (reason === 'login') {
        showError(loginError, 'Iniciá sesión o creá tu cuenta para continuar con la compra.');
        // scroll to auth
        authBox.scrollIntoView({behavior:'smooth', block:'start'});
      }
    }
    initGoogleSignIn();
  })();
})();
