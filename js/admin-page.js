
(function(){
  const gate = document.getElementById('adminGate');
  const app = document.getElementById('adminApp');
  if(!gate || !app) return;

  function showError(el,msg){ if(!el) return; el.textContent=msg; el.style.display='block'; }
  function clearError(el){ if(!el) return; el.textContent=''; el.style.display='none'; }
  function imgSrc(src){ if(!src) return '../assets/images/placeholder-conjunto.svg'; if(/^https?:\/\//.test(src)||src.startsWith('/')) return src; return '../'+src.replace(/^\.\//,''); }
  function money(n){ return Number(n||0).toLocaleString('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0}); }
  function escapeHtml(str){ return String(str||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
  function fmtDate(iso){ try { return new Date(iso).toLocaleString('es-AR',{dateStyle:'medium', timeStyle:'short'}); } catch { return iso || '-'; } }
  function statusLabel(s){ return ({pendiente:'Pendiente',pagado:'Pagado',empacado:'Empacado',enviado:'Enviado',entregado:'Entregado',cancelado:'Cancelado'})[s]||s||'-'; }
  function statusClass(s){ return ({pendiente:'is-pending',pagado:'is-ok',empacado:'is-info',enviado:'is-info',entregado:'is-ok',cancelado:'is-off'})[s]||''; }

  let categories = [];
  let productsCache = [];
  let ordersCache = [];
  let bannersCache = [];
  let settingsCache = {};

  async function ensureAdmin(){
    if (!window.LivoraStore || !LivoraStore.getMe) {
      gate.innerHTML = `<div class="admin-gate__box"><p class="products__empty">No se pudo cargar el panel (falta el script de la tienda).</p><p class="admin-help" style="text-align:center">Recargá la página. Si estás abriendo el archivo local, usá el servidor (node server/index.js).</p></div>`;
      return null;
    }
    let user = null;
    try {
      user = await LivoraStore.getMe();
    } catch (e) {
      gate.innerHTML = `<div class="admin-gate__box"><p class="products__empty">No se pudo verificar la sesión.</p><p class="admin-help" style="text-align:center">${escapeHtml(e.message || 'Error de conexión.')}</p><a class="btn btn--primary" href="cuenta.html"><span>Iniciar sesión</span></a></div>`;
      return null;
    }
    if(!user){
      gate.innerHTML = `<div class="admin-gate__box"><p class="products__empty">Necesitás iniciar sesión como administrador.</p><a class="btn btn--primary" href="cuenta.html"><span>Iniciar sesión</span></a></div>`;
      return null;
    }
    if(user.role !== 'admin'){
      gate.innerHTML = `<div class="admin-gate__box"><p class="products__empty">Tu cuenta no tiene permisos de administrador.</p><p class="admin-help" style="text-align:center">Iniciaste sesión como <strong>${escapeHtml(user.email)}</strong>.</p><a class="btn btn--outline" href="cuenta.html"><span>Ir a mi cuenta</span></a></div>`;
      return null;
    }
    gate.style.display='none';
    app.style.display='block';
    return user;
  }

  // ---- Tabs ----
  const tabs = Array.from(document.querySelectorAll('[data-admin-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-admin-panel], .admin-panel'));
  function goTab(name, opts = {}){
    const exists = panels.some(p => (p.dataset.adminPanel || p.id.replace('adminTab-','')) === name);
    const target = exists ? name : 'dashboard';
    tabs.forEach(t=>{
      const on = t.dataset.adminTab === target;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    panels.forEach(p=>{
      const key = p.dataset.adminPanel || p.id.replace('adminTab-','');
      const on = key === target;
      p.classList.toggle('is-active', on);
      p.style.display = on ? 'block' : 'none';
    });
    try { localStorage.setItem('livora_admin_tab', target); } catch(e){}
    if(opts.scroll !== false){
      const main = document.querySelector('.admin-main');
      if(main) main.scrollIntoView({behavior:'smooth', block:'start'});
    }
  }
  tabs.forEach(t => t.addEventListener('click', (e) => { e.preventDefault(); const name=t.dataset.adminTab; location.hash = name; goTab(name); }));
  document.querySelectorAll('[data-go-tab]').forEach(b=> b.addEventListener('click', (e)=>{ e.preventDefault(); const name=b.dataset.goTab; location.hash = name; goTab(name); if(name==='products') openProductForm(); }));
  window.addEventListener('hashchange', ()=>{ const h=(location.hash||'').replace('#',''); if(h) goTab(h, {scroll:false}); });
  window.LivoraAdmin = { goTab };
  // apply immediately so sections are separated even before data loads
  goTab(((location.hash||'').replace('#','')) || (function(){ try{return localStorage.getItem('livora_admin_tab')||'dashboard';}catch(e){return 'dashboard';} })(), {scroll:false});

  // ---- Shared upload helper ----
  async function uploadFiles(fileList){
    const files = Array.from(fileList || []).filter(f=>f && f.type && f.type.startsWith('image/'));
    if(!files.length) throw new Error('Seleccioná al menos una imagen válida.');
    const fd = new FormData();
    files.forEach(f=>fd.append('images', f, f.name));
    const res = await fetch('../api/admin/upload', { method:'POST', body: fd, credentials:'same-origin' });
    const data = await res.json().catch(()=> ({}));
    if(!res.ok) throw new Error(data.error || 'No se pudieron subir las imágenes');
    return data.files || [];
  }

  // ---- Categories ----
  async function loadCategories(){
    try {
      const data = await LivoraStore.api('../api/categories');
      categories = data.categories || [];
    } catch(e) { categories = []; }
    fillCategorySelects();
  }
  function fillCategorySelects(){
    const cat = document.getElementById('pCategory');
    const sub = document.getElementById('pSubcategory');
    if(!cat) return;
    const currentCat = cat.value;
    cat.innerHTML = '<option value="">Seleccionar...</option>' + categories.map(c=>`<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join('');
    if(currentCat) cat.value = currentCat;
    syncSubcategories();
    if(sub && sub.dataset.current) sub.value = sub.dataset.current;
  }
  function syncSubcategories(){
    const cat = document.getElementById('pCategory');
    const sub = document.getElementById('pSubcategory');
    if(!cat || !sub) return;
    const c = categories.find(x => x.name === cat.value);
    const subs = c && Array.isArray(c.subcategories) ? c.subcategories : [];
    const current = sub.value || sub.dataset.current || '';
    sub.innerHTML = '<option value="">Seleccionar...</option>' + subs.map(s=>`<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('') + '<option value="__otra__">Otra...</option>';
    if(current && subs.includes(current)) sub.value = current;
  }
  document.getElementById('pCategory')?.addEventListener('change', ()=>{ const sub=document.getElementById('pSubcategory'); if(sub) sub.dataset.current=''; syncSubcategories(); });

  // ---- Products ----
  const productFormWrap = document.getElementById('productFormWrap');
  const productForm = document.getElementById('productForm');
  const productFormError = document.getElementById('productFormError');
  const imagePreviews = document.getElementById('imagePreviews');

  function getImageListFromField(){
    return document.getElementById('pImages').value.split(/\n|,/).map(s=>s.trim()).filter(Boolean);
  }
  function setImageList(list){
    document.getElementById('pImages').value = (list||[]).filter(Boolean).join('\n');
    renderImagePreviews();
  }
  function renderImagePreviews(){
    const imgs = getImageListFromField();
    imagePreviews.innerHTML = imgs.length ? imgs.map((src, idx)=>`
      <div class="admin-preview">
        <img src="${imgSrc(src)}" alt="Imagen ${idx+1}" loading="lazy" decoding="async">
        <div class="admin-preview__bar">
          <span>${idx===0?'Principal':`#${idx+1}`}</span>
          <div class="admin-preview__actions">
            <button type="button" class="admin-link" data-img-act="main" data-img-idx="${idx}">Principal</button>
            <button type="button" class="admin-link admin-link--danger" data-img-act="del" data-img-idx="${idx}">Quitar</button>
          </div>
        </div>
      </div>`).join('') : '<p class="admin-help" style="margin:0">Todavía no hay imágenes para este producto.</p>';
  }
  document.getElementById('pImages')?.addEventListener('input', renderImagePreviews);
  imagePreviews?.addEventListener('click', (e)=>{
    const btn = e.target.closest('[data-img-act]');
    if(!btn) return;
    const idx = Number(btn.dataset.imgIdx);
    const list = getImageListFromField();
    if(btn.dataset.imgAct==='del'){ list.splice(idx,1); setImageList(list); }
    if(btn.dataset.imgAct==='main' && list[idx]){ const [it]=list.splice(idx,1); list.unshift(it); setImageList(list); }
  });

  document.getElementById('uploadImagesBtn')?.addEventListener('click', async ()=>{
    const input = document.getElementById('pImageFiles');
    const help = document.getElementById('uploadHelp');
    const btn = document.getElementById('uploadImagesBtn');
    clearError(productFormError);
    if(!input.files || !input.files.length){ help.textContent = 'Seleccioná una o más imágenes primero.'; return; }
    const original = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span>Subiendo...</span>';
    try{
      const uploaded = await uploadFiles(input.files);
      const list = getImageListFromField();
      uploaded.forEach(f=>{ if(f.url) list.push(f.url); });
      setImageList(list);
      input.value = '';
      help.textContent = `Se subieron ${uploaded.length} imagen(es). La primera de la lista es la principal.`;
    }catch(err){ showError(productFormError, err.message || 'No se pudieron subir las imágenes.'); }
    finally{ btn.disabled=false; btn.innerHTML = original; }
  });

  function openProductForm(product=null){
    productFormWrap.style.display='block';
    clearError(productFormError);
    document.getElementById('productFormTitle').textContent = product ? 'Editar producto' : 'Nuevo producto';
    productForm.reset();
    document.getElementById('pId').value = product?.id || '';
    document.getElementById('pName').value = product?.name || '';
    fillCategorySelects();
    document.getElementById('pCategory').value = product?.category || '';
    syncSubcategories();
    const sub = document.getElementById('pSubcategory'); sub.dataset.current = product?.subcategory || ''; syncSubcategories();
    document.getElementById('pSubcategory').value = product?.subcategory || '';
    document.getElementById('pLine').value = product?.line || 'general';
    document.getElementById('pSku').value = product?.sku || '';
    // price logic: if discount exists, base is oldPrice; else base is price
    const basePrice = (product?.discountType && product?.oldPrice) ? product.oldPrice : (product?.price ?? '');
    document.getElementById('pPrice').value = basePrice;
    document.getElementById('pDiscountType').value = product?.discountType || '';
    document.getElementById('pDiscountValue').value = product?.discountValue || '';
    document.getElementById('pOldPrice').value = (!product?.discountType && product?.oldPrice) ? product.oldPrice : '';
    document.getElementById('pStock').value = product?.stock ?? 0;
    document.getElementById('pSort').value = product?.sort ?? 0;
    document.getElementById('pBadge').value = product?.badge || '';
    document.getElementById('pTags').value = (product?.tags||[]).join(', ');
    document.getElementById('pSizes').value = (product?.sizes||[]).join(', ');
    document.getElementById('pColors').value = (product?.colors||[]).map(c => typeof c === 'string' ? c : (c.hex ? `${c.name}:${c.hex}` : c.name)).join(', ');
    setImageList((product?.images && product.images.length ? product.images : (product?.image ? [product.image] : [])));
    document.getElementById('pDescription').value = product?.description || '';
    document.getElementById('pFeatured').checked = !!product?.featured;
    document.getElementById('pActive').checked = product ? product.active !== false : true;
    productFormWrap.scrollIntoView({behavior:'smooth', block:'start'});
  }
  function closeProductForm(){ productFormWrap.style.display='none'; clearError(productFormError); productForm.reset(); setImageList([]); }
  document.getElementById('newProductBtn').addEventListener('click', ()=>openProductForm());
  document.getElementById('cancelProductBtn').addEventListener('click', closeProductForm);
  document.getElementById('cancelProductBtn2').addEventListener('click', closeProductForm);

  productForm.addEventListener('submit', async (e)=>{
    e.preventDefault();
    clearError(productFormError);
    const id = document.getElementById('pId').value.trim();
    const images = getImageListFromField();
    const discountType = document.getElementById('pDiscountType').value;
    const discountValue = Number(document.getElementById('pDiscountValue').value || 0);
    const basePrice = Number(document.getElementById('pPrice').value || 0);
    const oldPriceManual = document.getElementById('pOldPrice').value;
    const body = {
      name: document.getElementById('pName').value.trim(),
      category: document.getElementById('pCategory').value.trim(),
      subcategory: document.getElementById('pSubcategory').value === '__otra__' ? '' : document.getElementById('pSubcategory').value.trim(),
      line: document.getElementById('pLine').value.trim(),
      sku: document.getElementById('pSku').value.trim(),
      price: basePrice,
      oldPrice: (discountType ? '' : oldPriceManual),
      discountType: discountType,
      discountValue: discountType ? discountValue : 0,
      stock: Number(document.getElementById('pStock').value || 0),
      sort: Number(document.getElementById('pSort').value || 0),
      badge: document.getElementById('pBadge').value.trim(),
      tags: document.getElementById('pTags').value,
      sizes: document.getElementById('pSizes').value,
      colors: document.getElementById('pColors').value,
      images,
      image: images[0] || '',
      description: document.getElementById('pDescription').value.trim(),
      featured: document.getElementById('pFeatured').checked,
      active: document.getElementById('pActive').checked
    };
    if(!body.name) return showError(productFormError, 'El nombre es obligatorio.');
    if(!body.category) return showError(productFormError, 'Seleccioná una categoría.');
    if(body.price < 0) return showError(productFormError, 'El precio no puede ser negativo.');
    if(discountType === 'percent' && (discountValue <= 0 || discountValue >= 100)) return showError(productFormError, 'El descuento en % debe ser mayor a 0 y menor a 100.');
    if(discountType === 'amount' && (discountValue <= 0 || discountValue >= basePrice)) return showError(productFormError, 'El descuento en $ debe ser mayor a 0 y menor al precio base.');

    const saveBtn = document.getElementById('saveProductBtn');
    const original = saveBtn.innerHTML; saveBtn.disabled=true; saveBtn.innerHTML='<span>Guardando...</span>';
    try {
      if(id) await LivoraStore.api(`../api/admin/products/${encodeURIComponent(id)}`, { method:'PUT', body: JSON.stringify(body) });
      else await LivoraStore.api('../api/admin/products', { method:'POST', body: JSON.stringify(body) });
      closeProductForm();
      await loadProducts();
      await loadStats();
    } catch(err){ showError(productFormError, err.message || 'No se pudo guardar el producto.'); }
    finally { saveBtn.disabled=false; saveBtn.innerHTML=original; }
  });

  async function loadProducts(){
    const list = document.getElementById('productsList');
    try {
      const data = await LivoraStore.api('../api/admin/products');
      productsCache = data.products || [];
      if(!productsCache.length){ list.innerHTML = '<p class="products__empty">Todavía no cargaste productos.</p>'; return; }
      list.innerHTML = `
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead><tr><th>Producto</th><th>Categoría</th><th>Precio</th><th>Stock</th><th>Variantes</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              ${productsCache.map(p => {
                const img = (p.images && p.images[0]) || p.image;
                const hasDiscount = p.oldPrice && Number(p.oldPrice) > Number(p.price);
                const discountTag = hasDiscount ? `<span class="admin-discount">-${Math.round((1-(Number(p.price)/Number(p.oldPrice)))*100)}%</span>` : '';
                const variants = [ (p.sizes&&p.sizes.length)?`${p.sizes.length} talles`:null, (p.colors&&p.colors.length)?`${p.colors.length} colores`:null ].filter(Boolean).join(' · ') || '—';
                return `<tr>
                  <td>
                    <div class="admin-product-cell">
                      <img src="${imgSrc(img)}" alt="" class="admin-product-thumb" loading="lazy" decoding="async">
                      <div>
                        <p class="admin-product-name">${escapeHtml(p.name)}</p>
                        <p class="admin-product-id">${escapeHtml(p.sku || p.id)}</p>
                      </div>
                    </div>
                  </td>
                  <td>${escapeHtml(p.category||'-')}${p.subcategory?`<br><small>${escapeHtml(p.subcategory)}</small>`:''}</td>
                  <td>${hasDiscount ? `<span class="admin-oldprice">${money(p.oldPrice)}</span><br>`:''}<strong>${money(p.price)}</strong> ${discountTag}</td>
                  <td>${Number(p.stock||0)}</td>
                  <td>${escapeHtml(variants)}</td>
                  <td>
                    <span class="admin-pill ${p.active!==false?'is-ok':'is-off'}">${p.active!==false?'Activo':'Oculto'}</span>
                    ${p.featured?'<span class="admin-pill">Destacado</span>':''}
                  </td>
                  <td class="admin-actions">
                    <button class="admin-link" data-edit-product="${p.id}" type="button">Editar</button>
                    <button class="admin-link admin-link--danger" data-delete-product="${p.id}" type="button">Eliminar</button>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
      list.querySelectorAll('[data-edit-product]').forEach(btn=>{
        btn.addEventListener('click', ()=>{
          const p = productsCache.find(x=>x.id===btn.dataset.editProduct);
          if(p) openProductForm(p);
        });
      });
      list.querySelectorAll('[data-delete-product]').forEach(btn=>{
        btn.addEventListener('click', async ()=>{
          const p = productsCache.find(x=>x.id===btn.dataset.deleteProduct);
          if(!p) return;
          if(!confirm(`¿Eliminar "${p.name}"? Esta acción no se puede deshacer.`)) return;
          try {
            await LivoraStore.api(`../api/admin/products/${encodeURIComponent(p.id)}`, { method:'DELETE' });
            await loadProducts(); await loadStats();
          } catch(err){ alert(err.message || 'No se pudo eliminar'); }
        });
      });
    } catch(err){
      list.innerHTML = `<p class="form-error" style="display:block">${escapeHtml(err.message || 'No se pudieron cargar los productos.')}</p>`;
    }
  }

  // ---- Orders / sales ----
  const ORDER_STATUSES = ['pendiente','pagado','empacado','enviado','entregado','cancelado'];
  function paymentLabel(o){
    const m = (o.payment && o.payment.method) || '';
    const s = (o.payment && o.payment.status) || '';
    const method = ({mercadopago:'Mercado Pago',transferencia:'Transferencia',transfer:'Transferencia',efectivo:'Efectivo',card:'Tarjeta (débito/crédito)'})[m] || m || '-';
    const extra = (m === 'transfer' && o.payment && o.payment.proofUrl) ? ' · comprobante adjunto' : '';
    return (s ? `${method} · ${s}` : method) + extra;
  }

  function renderOrders(){
    const list = document.getElementById('ordersList');
    const filter = document.getElementById('orderStatusFilter')?.value || 'all';
    const rows = ordersCache.filter(o => filter === 'all' ? true : o.status === filter);
    if(!rows.length){ list.innerHTML = '<p class="products__empty">No hay pedidos para mostrar.</p>'; return; }
    list.innerHTML = `
      <div class="admin-orders-cards">
        ${rows.map(o => {
          const itemsCount = (o.items||[]).reduce((s,i)=>s+Number(i.quantity||0),0);
          return `
          <article class="admin-order-card" id="order-card-${escapeHtml(o.id)}">
            <div class="admin-order-card__top">
              <div>
                <p class="admin-order-card__num">Pedido ${escapeHtml(o.number || o.id)}</p>
                <p class="admin-order-card__meta">${escapeHtml(fmtDate(o.createdAt))} · ${itemsCount} item(s)</p>
              </div>
              <span class="admin-pill ${statusClass(o.status)}">${escapeHtml(statusLabel(o.status))}</span>
            </div>
            <div class="admin-order-card__grid">
              <div><p class="admin-order-card__label">Cliente</p><p class="admin-order-card__value">${escapeHtml(o.customer?.name||'-')}</p><p class="admin-order-card__sub">${escapeHtml(o.customer?.email||'')}</p></div>
              <div><p class="admin-order-card__label">Total</p><p class="admin-order-card__value">${money(o.total)}</p><p class="admin-order-card__sub">${escapeHtml(paymentLabel(o))}</p></div>
              <div><p class="admin-order-card__label">Estado del pedido</p>
                <select class="admin-status-select ${statusClass(o.status)}" data-order-status="${o.id}">
                  ${ORDER_STATUSES.map(s=>`<option value="${s}" ${o.status===s?'selected':''}>${statusLabel(s)}</option>`).join('')}
                </select>
                <p class="admin-order-card__sub admin-status-feedback" id="statusfb-${escapeHtml(o.id)}">Al cambiar el estado se envía un mail al cliente.</p>
              </div>
            </div>
            <div class="admin-order-card__actions">
              <button class="btn btn--outline" data-view-order="${o.id}" type="button"><span>Ver detalle / Remito</span></button>
              <button class="admin-link admin-link--danger" data-delete-order="${escapeHtml(o.id)}" data-order-label="${escapeHtml(o.number || o.id)}" type="button">Eliminar pedido</button>
            </div>
            <div class="admin-order-detail" id="order-detail-${escapeHtml(o.id)}" style="display:none"></div>
          </article>`;
        }).join('')}
      </div>`;
    bindOrderEvents();
  }

  function bindOrderEvents(){
    document.querySelectorAll('[data-order-status]').forEach(sel => {
      sel.addEventListener('change', async ()=>{
        const id = sel.dataset.orderStatus;
        const fb = document.getElementById(`statusfb-${id}`);
        const prev = ordersCache.find(x=>x.id===id)?.status;
        sel.disabled = true;
        if (fb) { fb.textContent = 'Actualizando estado y notificando al cliente...'; fb.className = 'admin-order-card__sub admin-status-feedback'; }
        try {
          const res = await LivoraStore.api(`../api/admin/orders/${encodeURIComponent(id)}/status`, { method:'PUT', body: JSON.stringify({ status: sel.value }) });
          const o = ordersCache.find(x=>x.id===id);
          if(o) { o.status = sel.value; o.statusHistory = (res.order && res.order.statusHistory) || o.statusHistory || []; }
          sel.className = `admin-status-select ${statusClass(sel.value)}`;
          const card = sel.closest('.admin-order-card');
          const pill = card?.querySelector('.admin-pill');
          if (pill) { pill.className = `admin-pill ${statusClass(sel.value)}`; pill.textContent = statusLabel(sel.value); }
          if (fb) {
            if (res.notified) { fb.textContent = 'Estado actualizado. Se notificó al cliente por email.'; fb.classList.add('is-ok'); }
            else if (res.notifyError) { fb.textContent = 'Estado actualizado, pero no se pudo enviar el email: ' + res.notifyError; fb.classList.add('is-warn'); }
            else { fb.textContent = 'Estado actualizado.'; fb.classList.add('is-ok'); }
          }
          // refresh open detail if visible
          const detail = document.getElementById(`order-detail-${id}`);
          if (detail && detail.style.display !== 'none' && o) renderOrderDetail(o, detail);
          await loadStats();
        } catch(err){
          if (fb) { fb.textContent = err.message || 'No se pudo actualizar el estado'; fb.classList.add('is-error'); }
          if (prev) sel.value = prev;
        } finally { sel.disabled = false; }
      });
    });
    document.querySelectorAll('[data-view-order]').forEach(btn => {
      btn.addEventListener('click', ()=>{
        const o = ordersCache.find(x=>x.id===btn.dataset.viewOrder);
        if(!o) return;
        const detail = document.getElementById(`order-detail-${o.id}`);
        if(!detail) return;
        const isOpen = detail.style.display !== 'none';
        // close others
        document.querySelectorAll('.admin-order-detail').forEach(d=>{ d.style.display='none'; d.innerHTML=''; });
        document.querySelectorAll('[data-view-order]').forEach(b=> b.innerHTML = '<span>Ver detalle / Remito</span>');
        if (isOpen) return;
        renderOrderDetail(o, detail);
        detail.style.display = 'block';
        btn.innerHTML = '<span>Cerrar detalle</span>';
        detail.scrollIntoView({behavior:'smooth', block:'nearest'});
      });
    });
    document.querySelectorAll('[data-delete-order]').forEach(btn => {
      btn.addEventListener('click', async ()=>{
        const id = btn.dataset.deleteOrder;
        const label = btn.dataset.orderLabel || id;
        if (!confirm(`¿Eliminar el pedido ${label}? Esta acción no se puede deshacer.\n\nSi el pedido no fue enviado, el stock vuelve al inventario.`)) return;
        btn.disabled = true;
        btn.textContent = 'Eliminando...';
        try {
          await LivoraStore.api(`../api/admin/orders/${encodeURIComponent(id)}`, { method:'DELETE' });
          ordersCache = ordersCache.filter(x => x.id !== id);
          renderOrders();
          await loadStats();
        } catch(err){
          alert(err.message || 'No se pudo eliminar el pedido');
          btn.disabled = false;
          btn.textContent = 'Eliminar pedido';
        }
      });
    });
  }

  function renderOrderDetail(o, box){
    const items = o.items || [];
    const addr = [o.customer?.address, o.customer?.city, o.customer?.province, o.customer?.postalCode].filter(Boolean).join(', ');
    const history = Array.isArray(o.statusHistory) && o.statusHistory.length ? o.statusHistory : [{status:o.status||'pendiente', at:o.createdAt}];
    box.innerHTML = `
      <div class="admin-order-detail__head">
        <div>
          <p class="account-kicker">Detalle del pedido</p>
          <h3 class="admin-card__title" style="margin:.2rem 0">Pedido ${escapeHtml(o.number || o.id)}</h3>
          <p class="admin-help" style="margin:0">${escapeHtml(fmtDate(o.createdAt))} · Estado actual: <strong>${escapeHtml(statusLabel(o.status))}</strong></p>
        </div>
        <div class="admin-inline-actions">
          <button class="btn btn--outline" type="button" data-print-remito="${escapeHtml(o.id)}"><span>Imprimir / Guardar PDF</span></button>
        </div>
      </div>
      <div class="admin-order-detail__grid">
        <div class="admin-order-box">
          <h4>Cliente</h4>
          <p><strong>${escapeHtml(o.customer?.name||'-')}</strong></p>
          <p>${escapeHtml(o.customer?.email||'-')}</p>
          <p>${escapeHtml(o.customer?.phone||'-')}</p>
          <p>${escapeHtml(addr || 'Sin dirección cargada')}</p>
          ${o.customer?.notes ? `<p><em>Nota: ${escapeHtml(o.customer.notes)}</em></p>` : ''}
        </div>
        <div class="admin-order-box">
          <h4>Resumen</h4>
          <p>Subtotal: <strong>${money(o.subtotal)}</strong></p>
          <p>Envío: <strong>${money(o.shippingCost)}</strong></p>
          ${o.shipping ? `<p>Método: ${escapeHtml(o.shipping.carrierName || o.shipping.carrierId || '-')}${o.shipping.pickup ? ' (retiro en local)' : ''}${(o.shipping.etaMin || o.shipping.etaMax) ? ` · ${Number(o.shipping.etaMin||0)}-${Number(o.shipping.etaMax||0)} días hábiles` : ''}</p>` : ''}
          <p>Total: <strong>${money(o.total)}</strong></p>
          <p>Pago: ${escapeHtml(paymentLabel(o))}</p>
          ${o.payment && o.payment.proofUrl ? `<p>Comprobante: <a href=\"${escapeHtml(o.payment.proofUrl)}\" target=\"_blank\" rel=\"noopener\" style=\"text-decoration:underline;\">Ver comprobante</a></p>` : ''}
          ${o.payment?.mpPaymentId ? `<p>ID MP: ${escapeHtml(String(o.payment.mpPaymentId))}</p>` : ''}
        </div>
        <div class="admin-order-box">
          <h4>Seguimiento de estado</h4>
          <div class="admin-status-timeline">
            ${history.slice().reverse().map(h => `
              <div class="admin-status-timeline__item">
                <span class="admin-pill ${statusClass(h.status)}">${escapeHtml(statusLabel(h.status))}</span>
                <span class="admin-status-timeline__date">${escapeHtml(fmtDate(h.at))}</span>
              </div>`).join('')}
          </div>
          <p class="admin-help" style="margin:.75rem 0 0">Al cambiar el estado arriba, el cliente recibe un mail automático.</p>
        </div>
      </div>
      <div class="admin-table-wrap" style="margin-top:1rem">
        <table class="admin-table">
          <thead><tr><th>Producto</th><th>Variante</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr></thead>
          <tbody>
            ${items.map(it => `
              <tr>
                <td>${escapeHtml(it.name || it.productId || '-')}</td>
                <td>${escapeHtml([it.size ? `Talle ${it.size}` : null, it.color ? `Color ${it.color}` : null].filter(Boolean).join(' / ') || '-')}</td>
                <td>${Number(it.quantity||0)}</td>
                <td>${money(it.price)}</td>
                <td>${money(Number(it.price||0)*Number(it.quantity||0))}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
    box.querySelector('[data-print-remito]')?.addEventListener('click', ()=> printRemito(o));
  }

  function printRemito(o){
    const s = settingsCache || {};
    const items = o.items || [];
    const addr = [o.customer?.address, o.customer?.city, o.customer?.province, o.customer?.postalCode].filter(Boolean).join(', ');
    const win = window.open('', '_blank', 'width=900,height=700');
    if(!win) { alert('Permití las ventanas emergentes para generar el remito.'); return; }
    const rows = items.map(it=>`
      <tr>
        <td>${escapeHtml(it.name||'-')}<div class="muted">${escapeHtml(it.sku||'')}</div></td>
        <td>${escapeHtml([it.size?`Talle ${it.size}`:null, it.color?`Color ${it.color}`:null].filter(Boolean).join(' / ') || '-')}</td>
        <td style="text-align:center">${Number(it.quantity||0)}</td>
        <td style="text-align:right">${money(it.price)}</td>
        <td style="text-align:right">${money(Number(it.price||0)*Number(it.quantity||0))}</td>
      </tr>`).join('');
    win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Remito ${escapeHtml(o.number||o.id)}</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;color:#2b2322;margin:24px;}
        .top{display:flex;justify-content:space-between;gap:20px;align-items:flex-start;border-bottom:2px solid #5B1824;padding-bottom:14px;margin-bottom:18px;}
        .brand h1{margin:0;color:#5B1824;font-size:28px;letter-spacing:2px}
        .brand p,.meta p,.box p{margin:3px 0;font-size:12px;color:#5a4f4d}
        .meta{text-align:right}
        .meta h2{margin:0 0 6px 0;font-size:18px;color:#2b2322}
        .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:14px 0 18px}
        .box{border:1px solid #e6deda;padding:12px;border-radius:6px}
        .box h3{margin:0 0 8px 0;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#5B1824}
        table{width:100%;border-collapse:collapse;margin-top:8px}
        th,td{padding:9px 8px;border-bottom:1px solid #eadfd8;font-size:12px;vertical-align:top}
        th{background:#FBF8F5;text-align:left;text-transform:uppercase;letter-spacing:.8px;font-size:10px;color:#6a5f5b}
        .totals{margin-top:16px;margin-left:auto;max-width:280px}
        .totals div{display:flex;justify-content:space-between;padding:4px 0;font-size:13px}
        .totals .grand{font-weight:700;font-size:16px;color:#5B1824;border-top:1px solid #d8c9c2;margin-top:6px;padding-top:8px}
        .foot{margin-top:28px;font-size:11px;color:#7a6f6c;border-top:1px solid #eadfd8;padding-top:10px}
        .muted{color:#7a6f6c;font-size:11px;margin-top:2px}
        @media print{body{margin:10mm}}
      </style></head><body>
      <div class="top">
        <div class="brand">
          <h1>${escapeHtml(s.storeName || 'LIVORA')}</h1>
          <p>${escapeHtml(s.email || '')}</p>
          <p>${escapeHtml(s.phone || '')}</p>
          <p>${escapeHtml(s.address || '')}</p>
        </div>
        <div class="meta">
          <h2>REMITO / PEDIDO</h2>
          <p><strong>Nº:</strong> ${escapeHtml(o.number || o.id)}</p>
          <p><strong>Fecha:</strong> ${escapeHtml(fmtDate(o.createdAt))}</p>
          <p><strong>Estado:</strong> ${escapeHtml(statusLabel(o.status))}</p>
        </div>
      </div>
      <div class="grid">
        <div class="box">
          <h3>Cliente</h3>
          <p><strong>${escapeHtml(o.customer?.name||'-')}</strong></p>
          <p>${escapeHtml(o.customer?.email||'-')}</p>
          <p>${escapeHtml(o.customer?.phone||'-')}</p>
        </div>
        <div class="box">
          <h3>Envío</h3>
          <p>${escapeHtml(addr || '-')}</p>
          ${o.customer?.notes ? `<p><strong>Nota:</strong> ${escapeHtml(o.customer.notes)}</p>` : '<p class="muted">Sin notas</p>'}
        </div>
      </div>
      <table>
        <thead><tr><th>Producto</th><th>Variante</th><th style="text-align:center">Cant.</th><th style="text-align:right">Precio</th><th style="text-align:right">Subtotal</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="5">Sin items</td></tr>'}</tbody>
      </table>
      <div class="totals">
        <div><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
        <div><span>Envío</span><span>${money(o.shippingCost)}</span></div>
        <div class="grand"><span>Total</span><span>${money(o.total)}</span></div>
      </div>
      <div class="foot">Documento interno de pedido/remito (no fiscal). Generado desde el panel de LIVORA.</div>
      <script>window.onload=function(){window.print();};</script>
      </body></html>`);
    win.document.close();
  }

  async function loadOrders(){
    const list = document.getElementById('ordersList');
    try {
      const data = await LivoraStore.api('../api/admin/orders');
      ordersCache = data.orders || [];
      renderOrders();
    } catch(err){
      list.innerHTML = `<p class="form-error" style="display:block">${escapeHtml(err.message || 'No se pudieron cargar los pedidos.')}</p>`;
    }
  }
  document.getElementById('orderStatusFilter')?.addEventListener('change', renderOrders);
  document.getElementById('refreshOrdersBtn')?.addEventListener('click', ()=>{ loadOrders(); loadStats(); });

  // ---- Banners ----
  function renderBanners(){
    const box = document.getElementById('bannersList');
    if(!box) return;
    if(!bannersCache.length){
      box.innerHTML = '<p class="products__empty">No hay banners cargados todavía. Agregá uno para la home o la tienda.</p>';
      return;
    }
    box.innerHTML = bannersCache.map((b, idx) => `
      <div class="admin-banner-item" data-banner-idx="${idx}">
        <div class="admin-banner-item__preview">
          ${b.image ? `<img src="${imgSrc(b.image)}" alt="Banner ${idx+1}" loading="lazy" decoding="async">` : `<div class="admin-banner-item__empty">Sin imagen</div>`}
        </div>
        <div class="admin-banner-item__fields form-grid">
          <label class="form-field form-field--full"><span>Título</span><input class="form-input" data-b="title" value="${escapeHtml(b.title||'')}" placeholder="Nueva colección"></label>
          <label class="form-field form-field--full"><span>Subtítulo / texto</span><input class="form-input" data-b="subtitle" value="${escapeHtml(b.subtitle||'')}" placeholder="Descubrí lo nuevo de LIVORA"></label>
          <label class="form-field form-field--full"><span>Imagen (URL o subí una)</span><input class="form-input" data-b="image" value="${escapeHtml(b.image||'')}" placeholder="/assets/images/uploads/banner.jpg"></label>
          <div class="form-field form-field--full admin-upload-row">
            <input class="form-input" type="file" accept="image/*" data-banner-file="${idx}">
            <button type="button" class="btn btn--outline" data-banner-upload="${idx}"><span>Subir imagen</span></button>
          </div>
          <label class="form-field"><span>Link (al hacer click)</span><input class="form-input" data-b="link" value="${escapeHtml(b.link||'')}" placeholder="pages/tienda.html"></label>
          <label class="form-field"><span>Texto botón</span><input class="form-input" data-b="cta" value="${escapeHtml(b.cta||'')}" placeholder="Ver más"></label>
          <label class="form-field"><span>Ubicación</span>
            <select class="form-input" data-b="placement">
              <option value="home" ${b.placement==='home'?'selected':''}>Página principal</option>
              <option value="shop" ${b.placement==='shop'?'selected':''}>Tienda</option>
              <option value="both" ${b.placement==='both'?'selected':''}>Ambas</option>
            </select>
          </label>
          <label class="form-field"><span>Orden</span><input class="form-input" data-b="sort" type="number" step="1" value="${Number(b.sort||0)}"></label>
          <div class="form-field"><label class="admin-check"><input type="checkbox" data-b="active" ${b.active!==false?'checked':''}> <span>Banner activo</span></label></div>
          <div class="form-field admin-banner-item__remove"><button type="button" class="admin-link admin-link--danger" data-banner-remove="${idx}">Eliminar banner</button></div>
        </div>
      </div>`).join('');

    box.querySelectorAll('[data-b]').forEach(el => {
      el.addEventListener('input', onBannerFieldChange);
      el.addEventListener('change', onBannerFieldChange);
    });
    box.querySelectorAll('[data-banner-remove]').forEach(btn => btn.addEventListener('click', ()=>{
      bannersCache.splice(Number(btn.dataset.bannerRemove),1);
      renderBanners();
    }));
    box.querySelectorAll('[data-banner-upload]').forEach(btn => btn.addEventListener('click', async ()=>{
      const idx = Number(btn.dataset.bannerUpload);
      const fileInput = box.querySelector(`[data-banner-file="${idx}"]`);
      const errEl = document.getElementById('bannersError');
      clearError(errEl);
      if(!fileInput || !fileInput.files || !fileInput.files[0]){ showError(errEl,'Seleccioná una imagen para ese banner.'); return; }
      const original = btn.innerHTML; btn.disabled=true; btn.innerHTML='<span>Subiendo...</span>';
      try{
        const uploaded = await uploadFiles([fileInput.files[0]]);
        if(uploaded[0]?.url){ bannersCache[idx].image = uploaded[0].url; renderBanners(); }
      }catch(err){ showError(errEl, err.message || 'No se pudo subir la imagen.'); }
      finally{ btn.disabled=false; btn.innerHTML=original; }
    }));
  }

  function onBannerFieldChange(e){
    const el = e.target;
    const wrap = el.closest('[data-banner-idx]');
    if(!wrap) return;
    const idx = Number(wrap.dataset.bannerIdx);
    const key = el.dataset.b;
    if(!bannersCache[idx]) return;
    if(key === 'active') bannersCache[idx].active = el.checked;
    else if(key === 'sort') bannersCache[idx].sort = Number(el.value||0);
    else bannersCache[idx][key] = el.value;
    if(key === 'image'){
      const img = wrap.querySelector('.admin-banner-item__preview img');
      if(img) img.src = imgSrc(el.value);
    }
  }

  document.getElementById('addBannerBtn')?.addEventListener('click', ()=>{
    bannersCache.push({ id: 'ban_' + Date.now().toString(36) + Math.random().toString(36).slice(2,6), title:'', subtitle:'', image:'', link:'pages/tienda.html', cta:'Ver más', placement:'home', active:true, sort: bannersCache.length });
    renderBanners();
  });

  document.getElementById('saveBannersBtn')?.addEventListener('click', async ()=>{
    const errEl = document.getElementById('bannersError');
    const okEl = document.getElementById('bannersSuccess');
    clearError(errEl); okEl.style.display='none';
    // sync visible fields
    document.querySelectorAll('.admin-banner-item').forEach(wrap => {
      const idx = Number(wrap.dataset.bannerIdx);
      if(!bannersCache[idx]) return;
      wrap.querySelectorAll('[data-b]').forEach(el => {
        const k = el.dataset.b;
        if(k==='active') bannersCache[idx][k] = el.checked;
        else if(k==='sort') bannersCache[idx][k] = Number(el.value||0);
        else bannersCache[idx][k] = el.value.trim ? el.value.trim() : el.value;
      });
    });
    try{
      const data = await LivoraStore.api('../api/admin/settings', { method:'PUT', body: JSON.stringify({ banners: bannersCache }) });
      bannersCache = (data.settings && data.settings.banners) ? data.settings.banners : bannersCache;
      renderBanners();
      okEl.style.display='block'; setTimeout(()=>okEl.style.display='none', 2500);
    }catch(err){ showError(errEl, err.message || 'No se pudieron guardar los banners.'); }
  });

  // ---- Settings (split into sections) ----
  function parseCategoriesText(text){
    return String(text||'').split('|').map(part=>{
      const [namePart, subsPart] = part.split(':');
      const name = (namePart||'').trim();
      if(!name) return null;
      return { id: name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$|/g,''), name, subcategories: (subsPart||'').split(',').map(s=>s.trim()).filter(Boolean) };
    }).filter(Boolean);
  }
  function categoriesToText(cats){
    return (cats||[]).map(c => `${c.name}: ${(c.subcategories||[]).join(', ')}`).join(' | ');
  }

  function renderShippingEditor(ship){
    const enabledEl = document.getElementById('sShippingEnabled');
    if (enabledEl) enabledEl.checked = !ship || ship.enabled !== false;
    const carriers = (ship && ship.carriers) || [];
    const carriersBox = document.getElementById('shippingCarriersEditor');
    if (carriersBox) {
      carriersBox.innerHTML = `<div class="admin-ship-carriers">${carriers.map(c => `
        <div class="admin-ship-carrier" data-ship-carrier="${escapeHtml(c.id)}">
          <label class="admin-check"><input type="checkbox" data-carrier-enabled ${c.enabled !== false ? 'checked' : ''}> <span>${escapeHtml(c.name)}</span></label>
          <span class="admin-ship-carrier__eta">Días: <input class="form-input" type="number" min="0" max="30" data-carrier-etamin value="${Number(c.etaMin||0)}"> a <input class="form-input" type="number" min="0" max="60" data-carrier-etamax value="${Number(c.etaMax||0)}"></span>
        </div>`).join('')}</div>`;
    }
    const zonesBox = document.getElementById('shippingZonesEditor');
    if (zonesBox) {
      const cols = carriers.filter(c => c.id !== 'pickup');
      const zones = (ship && ship.zones) || [];
      zonesBox.innerHTML = `
        <div class="admin-table-wrap">
          <table class="admin-table admin-ship-zones">
            <thead><tr><th>Zona</th>${cols.map(c => `<th>${escapeHtml(c.name)}</th>`).join('')}<th>Días extra</th></tr></thead>
            <tbody>
              ${zones.map(z => `
                <tr data-ship-zone="${escapeHtml(z.id)}">
                  <td>${escapeHtml(z.name)}</td>
                  ${cols.map(c => `<td><input class="form-input" type="number" min="0" step="50" data-zone-price="${escapeHtml(z.id)}:${escapeHtml(c.id)}" value="${Number((z.prices||{})[c.id]||0)}"></td>`).join('')}
                  <td><input class="form-input" type="number" min="0" max="20" data-zone-eta value="${Number(z.etaAdjust||0)}"></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <p class="admin-help">La fila “Resto del país” se aplica cuando no hay coincidencia por provincia o código postal.</p>`;
    }
  }

  function collectShipping(){
    const base = (settingsCache && settingsCache.shipping) || {};
    const enabled = !!document.getElementById('sShippingEnabled')?.checked;
    const carriers = Array.from(document.querySelectorAll('[data-ship-carrier]')).map(row => {
      const id = row.dataset.shipCarrier;
      const orig = (base.carriers || []).find(c => c.id === id) || {};
      return {
        id,
        name: orig.name || id,
        enabled: row.querySelector('[data-carrier-enabled]') ? row.querySelector('[data-carrier-enabled]').checked : true,
        etaMin: Number(row.querySelector('[data-carrier-etamin]')?.value || 0),
        etaMax: Number(row.querySelector('[data-carrier-etamax]')?.value || 0)
      };
    });
    const zones = Array.from(document.querySelectorAll('[data-ship-zone]')).map(row => {
      const id = row.dataset.shipZone;
      const orig = (base.zones || []).find(z => z.id === id) || { id, name: id };
      const prices = {};
      row.querySelectorAll('[data-zone-price]').forEach(inp => {
        const parts = String(inp.dataset.zonePrice || '').split(':');
        if (parts[1]) prices[parts[1]] = Number(inp.value || 0);
      });
      prices.pickup = 0;
      return {
        id,
        name: orig.name || id,
        provinces: orig.provinces || [],
        cpRanges: orig.cpRanges || [],
        etaAdjust: Number(row.querySelector('[data-zone-eta]')?.value || 0),
        prices
      };
    });
    return { enabled, origin: base.origin || undefined, carriers, zones };
  }

  async function loadSettings(){
    try {
      const data = await LivoraStore.api('../api/admin/settings');
      const s = data.settings || {};
      settingsCache = s;
      const set = (id,val)=>{ const el=document.getElementById(id); if(el) el.value = (val ?? ''); };
      set('sStoreName', s.storeName || 'LIVORA');
      set('sWhatsapp', s.whatsapp); set('sEmail', s.email); set('sPhone', s.phone);
      set('sInstagram', s.instagram); set('sTiktok', s.tiktok); set('sFacebook', s.facebook);
      set('sAddress', s.address); set('sCity', s.city); set('sProvince', s.province);
      set('sAboutText', s.aboutText); set('sAboutMission', s.aboutMission);
      set('sFreeShippingMin', s.freeShippingMin); set('sShippingFlat', s.shippingFlat);
      set('sAnnouncement', s.announcement); set('sMpToken', s.mercadoPagoAccessToken);
      set('sBankAlias', s.bankAlias); set('sBankCbu', s.bankCbu); set('sBankHolder', s.bankHolder); set('sBankName', s.bankName || 'Santander'); set('sBankAccount', s.bankAccount || '');
      set('sPromoText', s.promoBannerText); set('sPromoLink', s.promoBannerLink);
      renderShippingEditor(s.shipping || {});
      const pe = document.getElementById('sPromoEnabled'); if(pe) pe.checked = !!s.promoBannerEnabled;
      set('sCategories', categoriesToText(s.categories || []));
      categories = s.categories && s.categories.length ? s.categories : categories;
      fillCategorySelects();
      bannersCache = Array.isArray(s.banners) ? JSON.parse(JSON.stringify(s.banners)) : [];
      renderBanners();
    } catch(err){ console.error(err); }
  }

  async function saveSettingsPatch(patch, errEl, okEl, btn){
    clearError(errEl); if(okEl) okEl.style.display='none';
    const original = btn ? btn.innerHTML : null;
    if(btn){ btn.disabled=true; btn.innerHTML='<span>Guardando...</span>'; }
    try {
      const data = await LivoraStore.api('../api/admin/settings', { method:'PUT', body: JSON.stringify(patch) });
      settingsCache = { ...(settingsCache||{}), ...(data.settings||{}) };
      if(data.settings?.categories) { categories = data.settings.categories; fillCategorySelects(); }
      if(okEl){ okEl.style.display='block'; setTimeout(()=>okEl.style.display='none', 2500); }
      return data.settings;
    } catch(err){ showError(errEl, err.message || 'No se pudo guardar'); }
    finally { if(btn){ btn.disabled=false; btn.innerHTML = original; } }
  }

  document.getElementById('contactSettingsForm')?.addEventListener('submit', async (e)=>{
    e.preventDefault();
    await saveSettingsPatch({
      storeName: document.getElementById('sStoreName').value.trim(),
      whatsapp: document.getElementById('sWhatsapp').value.trim(),
      email: document.getElementById('sEmail').value.trim(),
      phone: document.getElementById('sPhone').value.trim(),
      instagram: document.getElementById('sInstagram').value.trim(),
      tiktok: document.getElementById('sTiktok').value.trim(),
      facebook: document.getElementById('sFacebook').value.trim(),
      address: document.getElementById('sAddress').value.trim(),
      city: document.getElementById('sCity').value.trim(),
      province: document.getElementById('sProvince').value.trim(),
    }, document.getElementById('contactError'), document.getElementById('contactSuccess'), e.submitter);
  });

  document.getElementById('contentForm')?.addEventListener('submit', async (e)=>{
    e.preventDefault();
    await saveSettingsPatch({
      announcement: document.getElementById('sAnnouncement').value.trim(),
      aboutText: document.getElementById('sAboutText').value.trim(),
      aboutMission: document.getElementById('sAboutMission').value.trim(),
      promoBannerText: document.getElementById('sPromoText').value.trim(),
      promoBannerLink: document.getElementById('sPromoLink').value.trim(),
      promoBannerEnabled: !!document.getElementById('sPromoEnabled').checked,
      categories: parseCategoriesText(document.getElementById('sCategories').value || '')
    }, document.getElementById('contentError'), document.getElementById('contentSuccess'), e.submitter);
  });

  document.getElementById('shippingForm')?.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const saved = await saveSettingsPatch({
      freeShippingMin: Number(document.getElementById('sFreeShippingMin').value || 0),
      shippingFlat: Number(document.getElementById('sShippingFlat').value || 0),
      shipping: collectShipping(),
      mercadoPagoAccessToken: document.getElementById('sMpToken').value.trim(),
      bankAlias: document.getElementById('sBankAlias').value.trim(),
      bankCbu: document.getElementById('sBankCbu').value.trim(),
      bankHolder: document.getElementById('sBankHolder').value.trim(),
      bankName: document.getElementById('sBankName').value.trim() || 'Santander',
      bankAccount: (document.getElementById('sBankAccount')?.value || '').trim(),
    }, document.getElementById('shippingError'), document.getElementById('shippingSuccess'), e.submitter);
    if (saved && saved.shipping) renderShippingEditor(saved.shipping);
  });

  // ---- Stats / dashboard ----
  async function loadStats(){
    try {
      const data = await LivoraStore.api('../api/admin/stats');
      const s = data || {};
      document.getElementById('adminStats').innerHTML = `
        <div class="admin-stat"><span class="admin-stat__num">${s.activeProducts ?? 0}/${s.products ?? 0}</span><span class="admin-stat__label">Productos activos</span></div>
        <div class="admin-stat"><span class="admin-stat__num">${s.orders ?? 0}</span><span class="admin-stat__label">Pedidos totales</span></div>
        <div class="admin-stat"><span class="admin-stat__num">${s.pendingOrders ?? 0}</span><span class="admin-stat__label">Pendientes</span></div>
        <div class="admin-stat"><span class="admin-stat__num">${money(s.revenueMonth || 0)}</span><span class="admin-stat__label">Ventas del mes</span></div>
        <div class="admin-stat"><span class="admin-stat__num">${money(s.revenue || 0)}</span><span class="admin-stat__label">Ventas cobradas (total)</span></div>`;
      renderRecentOrders(s.recentOrders || []);
    } catch(e) { /* ignore */ }
  }

  function renderRecentOrders(items){
    const box = document.getElementById('recentOrders');
    if(!box) return;
    if(!items.length){ box.innerHTML = '<p class="admin-help">Todavía no hay pedidos.</p>'; return; }
    box.innerHTML = items.map(o => `
      <div class="admin-recent__item">
        <div>
          <p class="admin-recent__name">${escapeHtml(o.number || o.id)} · ${escapeHtml(o.customer?.name || 'Cliente')}</p>
          <p class="admin-recent__meta">${escapeHtml(fmtDate(o.createdAt))} · ${o.itemsCount||0} item(s)</p>
        </div>
        <div class="admin-recent__right">
          <span class="admin-pill ${statusClass(o.status)}">${escapeHtml(statusLabel(o.status))}</span>
          <strong>${money(o.total)}</strong>
        </div>
      </div>`).join('');
  }

  document.getElementById('refreshDashboardBtn')?.addEventListener('click', ()=>{ loadStats(); loadOrders(); });

  // ---- Init ----
  (async ()=>{
    const user = await ensureAdmin();
    if(!user) return;
    const initialTab = (()=>{ const h=(location.hash||'').replace('#',''); if(h) return h; try { return localStorage.getItem('livora_admin_tab') || 'dashboard'; } catch(e){ return 'dashboard'; } })();
    goTab(initialTab, { scroll:false });
    await loadCategories();
    await loadSettings();
    loadStats();
    loadProducts();
    loadOrders();
  })();
})();
