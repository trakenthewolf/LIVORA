(function(){
  const gate = document.getElementById('adminGate');
  const app = document.getElementById('adminApp');
  if(!gate || !app) return;

  function showError(el,msg){ el.textContent=msg; el.style.display='block'; }
  function clearError(el){ el.textContent=''; el.style.display='none'; }
  function imgSrc(src){ if(!src) return '../assets/images/placeholder-conjunto.svg'; if(/^https?:\/\//.test(src)||src.startsWith('/')) return src; return '../'+src.replace(/^\.\//,''); }

  async function ensureAdmin(){
    const user = await LivoraStore.getMe();
    if(!user){
      gate.innerHTML = `<div class="admin-gate__box"><p class="products__empty">Necesitás iniciar sesión como administrador.</p><a class="btn btn--primary" href="cuenta.html"><span>Iniciar sesión</span></a></div>`;
      return null;
    }
    if(user.role !== 'admin'){
      gate.innerHTML = `<div class="admin-gate__box"><p class="products__empty">Tu cuenta no tiene permisos de administrador.</p><a class="btn btn--outline" href="cuenta.html"><span>Volver a mi cuenta</span></a></div>`;
      return null;
    }
    gate.style.display='none';
    app.style.display='';
    return user;
  }

  // Tabs
  document.querySelectorAll('[data-admin-tab]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('[data-admin-tab]').forEach(b=>b.classList.remove('is-active'));
      btn.classList.add('is-active');
      const tab = btn.getAttribute('data-admin-tab');
      document.querySelectorAll('.admin-panel').forEach(p=>p.style.display='none');
      document.getElementById('adminTab-'+tab).style.display='';
      if(tab==='orders') loadOrders();
      if(tab==='settings') loadSettings();
    });
  });

  // Stats
  async function loadStats(){
    try{
      const s = await LivoraStore.api('../api/admin/stats');
      document.getElementById('adminStats').innerHTML = `
        <div class="admin-stat"><span class="admin-stat__num">${s.activeProducts}</span><span class="admin-stat__label">Productos activos</span></div>
        <div class="admin-stat"><span class="admin-stat__num">${s.orders}</span><span class="admin-stat__label">Pedidos</span></div>
        <div class="admin-stat"><span class="admin-stat__num">${s.pendingOrders}</span><span class="admin-stat__label">Pendientes</span></div>
        <div class="admin-stat"><span class="admin-stat__num">${LivoraStore.money(s.revenue)}</span><span class="admin-stat__label">Ventas cobradas</span></div>`;
    }catch(e){ /* ignore */ }
  }

  // Products
  const tableBody = document.getElementById('productsTableBody');
  const formWrap = document.getElementById('productFormWrap');
  const form = document.getElementById('productForm');
  const formError = document.getElementById('productFormError');
  let products = [];

  function resetForm(){
    form.reset();
    document.getElementById('productId').value='';
    document.getElementById('pActive').checked=true;
    document.getElementById('pFeatured').checked=false;
    document.getElementById('pPreviewWrap').style.display='none';
    clearError(formError);
  }
  function openForm(product){
    resetForm();
    formWrap.style.display='';
    if(product){
      document.getElementById('productId').value=product.id;
      document.getElementById('pName').value=product.name||'';
      document.getElementById('pCategory').value=product.category||'Lencería';
      document.getElementById('pLine').value=product.line||'lenceria';
      document.getElementById('pPrice').value=product.price ?? 0;
      document.getElementById('pOldPrice').value=product.oldPrice ?? '';
      document.getElementById('pStock').value=product.stock ?? 0;
      document.getElementById('pBadge').value=product.badge||'';
      document.getElementById('pDescription').value=product.description||'';
      document.getElementById('pImage').value=product.image||'';
      document.getElementById('pActive').checked = product.active !== false;
      document.getElementById('pFeatured').checked = !!product.featured;
      if(product.image){ document.getElementById('pPreview').src = imgSrc(product.image); document.getElementById('pPreviewWrap').style.display=''; }
    }
    formWrap.scrollIntoView({behavior:'smooth', block:'start'});
  }

  async function loadProducts(){
    const data = await LivoraStore.api('../api/admin/products');
    products = data.products || [];
    if(!products.length){ tableBody.innerHTML = '<tr><td colspan="6">No hay productos todavía.</td></tr>'; return; }
    tableBody.innerHTML = products.map(p=>`
      <tr>
        <td>
          <div class="admin-product-cell">
            <img src="${imgSrc(p.image)}" alt="" class="admin-product-thumb">
            <div><p class="admin-product-name">${p.name}</p><p class="admin-product-id">${p.id}</p></div>
          </div>
        </td>
        <td>${p.category||''}</td>
        <td>${LivoraStore.money(p.price)}</td>
        <td>${p.stock ?? 0}</td>
        <td><span class="admin-pill ${p.active!==false?'is-ok':'is-off'}">${p.active!==false?'Activo':'Oculto'}</span></td>
        <td class="admin-actions">
          <button class="admin-link" data-edit="${p.id}">Editar</button>
          <button class="admin-link admin-link--danger" data-del="${p.id}">Borrar</button>
        </td>
      </tr>`).join('');
  }

  tableBody.addEventListener('click', async (e)=>{
    const edit = e.target.closest('[data-edit]');
    if(edit){ const p = products.find(x=>x.id===edit.getAttribute('data-edit')); if(p) openForm(p); return; }
    const del = e.target.closest('[data-del]');
    if(del){
      const id = del.getAttribute('data-del');
      const p = products.find(x=>x.id===id);
      if(!confirm(`¿Borrar "${p?.name||'este producto'}"?`)) return;
      await LivoraStore.api('../api/admin/products/'+encodeURIComponent(id), { method:'DELETE' });
      await loadProducts(); loadStats();
    }
  });

  document.getElementById('newProductBtn').addEventListener('click', ()=> openForm(null));
  document.getElementById('cancelProductBtn').addEventListener('click', ()=> { formWrap.style.display='none'; resetForm(); });

  // image upload
  document.getElementById('pImageFile').addEventListener('change', async (e)=>{
    const file = e.target.files && e.target.files[0];
    if(!file) return;
    clearError(formError);
    const fd = new FormData();
    fd.append('image', file);
    try{
      const res = await fetch('../api/admin/upload', { method:'POST', body: fd, credentials:'same-origin' });
      const data = await res.json();
      if(!res.ok) throw new Error(data.error || 'No se pudo subir la imagen');
      const url = data.files[0].url.replace(/^\//,''); // store as assets/images/uploads/...
      document.getElementById('pImage').value = url;
      document.getElementById('pPreview').src = '../' + url;
      document.getElementById('pPreviewWrap').style.display='';
    } catch(err){ showError(formError, err.message); }
  });
  document.getElementById('pImage').addEventListener('input', (e)=>{
    const v = e.target.value.trim();
    if(v){ document.getElementById('pPreview').src = imgSrc(v); document.getElementById('pPreviewWrap').style.display=''; }
  });

  // category -> line auto map
  const catToLine = { 'Lencería':'lenceria','Portacosméticos':'portacosmeticos','Maquillaje':'maquillaje','Accesorios':'accesorios','Otro':'otro' };
  document.getElementById('pCategory').addEventListener('change', (e)=>{ const v=catToLine[e.target.value]; if(v) document.getElementById('pLine').value=v; });

  form.addEventListener('submit', async (e)=>{
    e.preventDefault(); clearError(formError);
    const id = document.getElementById('productId').value.trim();
    const payload = {
      name: document.getElementById('pName').value.trim(),
      category: document.getElementById('pCategory').value,
      line: document.getElementById('pLine').value,
      price: Number(document.getElementById('pPrice').value || 0),
      oldPrice: document.getElementById('pOldPrice').value ? Number(document.getElementById('pOldPrice').value) : null,
      stock: parseInt(document.getElementById('pStock').value || '0', 10),
      badge: document.getElementById('pBadge').value.trim(),
      description: document.getElementById('pDescription').value.trim(),
      image: document.getElementById('pImage').value.trim() || 'assets/images/placeholder-conjunto.svg',
      active: document.getElementById('pActive').checked,
      featured: document.getElementById('pFeatured').checked
    };
    payload.images = [payload.image];
    try{
      if(id){
        await LivoraStore.api('../api/admin/products/'+encodeURIComponent(id), { method:'PUT', body: JSON.stringify(payload) });
      } else {
        await LivoraStore.api('../api/admin/products', { method:'POST', body: JSON.stringify(payload) });
      }
      formWrap.style.display='none'; resetForm();
      await loadProducts(); loadStats();
    } catch(err){ showError(formError, err.message); }
  });

  // Orders
  async function loadOrders(){
    const box = document.getElementById('ordersList');
    try{
      const data = await LivoraStore.api('../api/admin/orders');
      const orders = data.orders || [];
      if(!orders.length){ box.innerHTML = '<p class="products__empty">No hay pedidos todavía.</p>'; return; }
      box.innerHTML = orders.map(o=>`
        <div class="admin-order">
          <div class="admin-order__head">
            <div>
              <p class="admin-order__number">${o.number} <span class="admin-pill ${o.status==='pagado'||o.status==='entregado'?'is-ok':(o.status==='cancelado'?'is-off':'')}">${o.status}</span></p>
              <p class="admin-order__meta">${new Date(o.createdAt).toLocaleString('es-AR')} · ${o.customer?.name||''} · ${o.customer?.email||''} · ${o.customer?.phone||''}</p>
              <p class="admin-order__meta">${o.customer?.address||''}, ${o.customer?.city||''}, ${o.customer?.province||''} ${o.customer?.postalCode||''}</p>
            </div>
            <div class="admin-order__total">${LivoraStore.money(o.total)}</div>
          </div>
          <div class="admin-order__items">${(o.items||[]).map(it=>`<div class="order-card__item"><span>${it.quantity} x ${it.name}</span><span>${LivoraStore.money(it.price*it.quantity)}</span></div>`).join('')}</div>
          <div class="admin-order__actions">
            <label class="admin-inline">Estado:
              <select class="form-input form-input--sm" data-order-status="${o.id}">
                ${['pendiente','pagado','enviado','entregado','cancelado'].map(s=>`<option value="${s}" ${o.status===s?'selected':''}>${s}</option>`).join('')}
              </select>
            </label>
            <button class="admin-link" data-save-status="${o.id}">Guardar estado</button>
          </div>
        </div>`).join('');
    } catch(e){ box.innerHTML = '<p class="products__empty">No se pudieron cargar los pedidos.</p>'; }
  }
  document.getElementById('ordersList').addEventListener('click', async (e)=>{
    const btn = e.target.closest('[data-save-status]');
    if(!btn) return;
    const id = btn.getAttribute('data-save-status');
    const sel = document.querySelector(`[data-order-status="${CSS.escape(id)}"]`);
    await LivoraStore.api('../api/admin/orders/'+encodeURIComponent(id)+'/status', { method:'PUT', body: JSON.stringify({ status: sel.value }) });
    loadOrders(); loadStats();
  });

  // Settings
  async function loadSettings(){
    const data = await LivoraStore.api('../api/admin/settings');
    const s = data.settings || {};
    const map = { sWhatsapp:'whatsapp', sEmail:'email', sInstagram:'instagram', sTiktok:'tiktok', sFacebook:'facebook', sAddress:'address', sFreeShippingMin:'freeShippingMin', sShippingFlat:'shippingFlat', sAnnouncement:'announcement', sMpToken:'mercadoPagoAccessToken' };
    for(const [id,key] of Object.entries(map)){ const el=document.getElementById(id); if(el) el.value = s[key] ?? ''; }
  }
  document.getElementById('settingsForm').addEventListener('submit', async (e)=>{
    e.preventDefault();
    const err = document.getElementById('settingsError'); const ok = document.getElementById('settingsSuccess');
    clearError(err); ok.style.display='none';
    const payload = {
      whatsapp: document.getElementById('sWhatsapp').value.trim(),
      email: document.getElementById('sEmail').value.trim(),
      instagram: document.getElementById('sInstagram').value.trim(),
      tiktok: document.getElementById('sTiktok').value.trim(),
      facebook: document.getElementById('sFacebook').value.trim(),
      address: document.getElementById('sAddress').value.trim(),
      freeShippingMin: Number(document.getElementById('sFreeShippingMin').value||0),
      shippingFlat: Number(document.getElementById('sShippingFlat').value||0),
      announcement: document.getElementById('sAnnouncement').value.trim(),
      mercadoPagoAccessToken: document.getElementById('sMpToken').value.trim()
    };
    try{
      await LivoraStore.api('../api/admin/settings', { method:'PUT', body: JSON.stringify(payload) });
      ok.style.display='block';
      setTimeout(()=>ok.style.display='none', 2500);
    } catch(e2){ showError(err, e2.message); }
  });

  (async ()=>{
    const user = await ensureAdmin();
    if(!user) return;
    await Promise.all([loadStats(), loadProducts()]);
  })();
})();
