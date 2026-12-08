(function(){
  const authBox = document.getElementById('accountAuth');
  if(!authBox) return;
  const panel = document.getElementById('accountPanel');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const loginError = document.getElementById('loginError');
  const registerError = document.getElementById('registerError');
  const logoutBtn = document.getElementById('logoutBtn');
  const adminLink = document.getElementById('adminLink');

  function showError(el, msg){ el.textContent = msg; el.style.display='block'; }
  function clearError(el){ el.textContent=''; el.style.display='none'; }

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
            ${(o.items||[]).map(it=>`<div class="order-card__item"><span>${it.quantity} x ${it.name}</span><span>${LivoraStore.money(it.price*it.quantity)}</span></div>`).join('')}
          </div>
          <div class="order-card__foot">
            <span>Total</span><strong>${LivoraStore.money(o.total)}</strong>
          </div>
        </div>`).join('');
    } catch(e){ box.innerHTML = '<p class="products__empty">No se pudieron cargar los pedidos.</p>'; }
  }

  async function showLoggedIn(user){
    authBox.style.display = 'none';
    panel.style.display = '';
    document.getElementById('accountName').textContent = user.name || 'Mi cuenta';
    document.getElementById('accountEmail').textContent = user.email || '';
    adminLink.style.display = user.role === 'admin' ? '' : 'none';
    loadOrders();
  }

  function showLoggedOut(){
    panel.style.display = 'none';
    authBox.style.display = '';
  }

  loginForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(loginError);
    const fd = new FormData(loginForm);
    try{
      const data = await LivoraStore.api('../api/auth/login', { method:'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
      showLoggedIn(data.user);
    } catch(err){ showError(loginError, err.message); }
  });

  registerForm.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(registerError);
    const fd = new FormData(registerForm);
    try{
      const data = await LivoraStore.api('../api/auth/register', { method:'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
      showLoggedIn(data.user);
    } catch(err){ showError(registerError, err.message); }
  });

  logoutBtn.addEventListener('click', async ()=>{
    try{ await LivoraStore.api('../api/auth/logout', { method:'POST', body:'{}' }); }catch(_){}
    showLoggedOut();
  });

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
            showLoggedIn(data.user);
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

    // config may load async
    if(getClientId()) setup();
    window.addEventListener('livora:config', setup);
    // also try after a short delay (config fetch)
    setTimeout(setup, 800);
  }

  (async ()=>{
    const user = await LivoraStore.getMe();
    if(user) showLoggedIn(user); else showLoggedOut();
    initGoogleSignIn();
  })();
})();
