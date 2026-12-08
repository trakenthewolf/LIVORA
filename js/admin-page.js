(function(){
  const gate = document.getElementById('adminGate');
  const app = document.getElementById('adminApp');
  if(!gate || !app) return;

  function showError(el,msg){ el.textContent=msg; el.style.display='block'; }
  function clearError(el){ el.textContent=''; el.style.display='none'; }
  function imgSrc(src){ if(!src) return '../assets/images/placeholder-conjunto.svg'; if(/^https?:\/\//.test(src)||src.startsWith('/')) return src; return '../'+src.replace(/^\.\//,''); }
  function money(n){ return Number(n||0).toLocaleString('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0}); }
  function escapeHtml(str){ return String(str||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

  let categories = [];
  let imageList = [];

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
      document.querySelectorAll('.admin-panel').forEach(p=>p.style.display = p.id === 'adminTab-'+tab ? '' : 'none');
    });
  });

  // ---- Categories (for product form) ----
  const pCategory = document.getElementById('pCategory');
  const pSubcategory = document.getElementById('pSubcategory');
  const pLine = document.getElementById('pLine');

  function lineForCategoryName(name){
    const n = (name||'').toLowerCase();
    if(n.includes('lencer')) return 'lenceria';
    if(n.includes('portacos')) return 'portacosmeticos';
    if(n.includes('maquill')) return 'maquillaje';
    if(n.includes('accesor') || n.includes('bolso') || n.includes('cartera') || n.includes('bille')) return 'accesorios';
    return 'otro';
  }

  function fillCategorySelects(selectedCat, selectedSub){
    if(!pCategory) return;
    pCategory.innerHTML = categories.map(c => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join('') + `<option value="Otro">Otro</option>`;
    if(selectedCat) pCategory.value = selectedCat;
    syncSubcategories(selectedSub);
  }
  function syncSubcategories(selectedSub){
    if(!pCategory || !pSubcategory) return;
    const cat = categories.find(c => c.name === pCategory.value);
    const subs = cat && Array.isArray(cat.subcategories) ? cat.subcategories : [];
    pSubcategory.innerHTML = `<option value="">(Sin subcategoría)</option>` + subs.map(s=>`<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('') + `<option value="__new__">+ Nueva subcategoría...</option>`;
    if(selectedSub && subs.includes(selectedSub)) pSubcategory.value = selectedSub;
    // sync line
    if(pLine) pLine.value = lineForCategoryName(pCategory.value);
  }
  if(pCategory) pCategory.addEventListener('change', ()=> syncSubcategories());
  if(pSubcategory) pSubcategory.addEventListener('change', ()=>{
    if(pSubcategory.value === '__new__'){
      const name = prompt('Nombre de la nueva subcategoría:');
      if(name && name.trim()){
        const cat = categories.find(c=>c.name===pCategory.value);
        if(cat){ cat.subcategories = cat.subcategories || []; if(!cat.subcategories.includes(name.trim())) cat.subcategories.push(name.trim()); }
        syncSubcategories(name.trim());
      } else {
        pSubcategory.value = '';
      }
    }
  });

  async function loadCategories(){
    try {
      const data = await LivoraStore.api('../api/config/public');
      categories = Array.isArray(data.categories) && data.categories.length ? data.categories : [
        {id:'lenceria',name:'Lencería',subcategories:['Conjuntos','Bodies']},
        {id:'portacosmeticos',name:'Portacosméticos',subcategories:['Neceser','Organizadores']},
        {id:'maquillaje',name:'Maquillaje',subcategories:['Labiales','Gloss']},
        {id:'accesorios',name:'Accesorios',subcategories:['Billeteras','Carteras','Bolsos']},
      ];
    } catch(e){
      categories = [
        {id:'lenceria',name:'Lencería',subcategories:['Conjuntos','Bodies']},
        {id:'portacosmeticos',name:'Portacosméticos',subcategories:['Neceser','Organizadores']},
        {id:'maquillaje',name:'Maquillaje',subcategories:['Labiales','Gloss']},
        {id:'accesorios',name:'Accesorios',subcategories:['Billeteras','Carteras','Bolsos']},
      ];
    }
    fillCategorySelects();
  }

  // ---- Images manager ----
  const imagesListEl = document.getElementById('pImagesList');
  const imageUrlInput = document.getElementById('pImageUrlInput');
  const addImageUrlBtn = document.getElementById('pAddImageUrlBtn');
  const imageFilesInput = document.getElementById('pImageFiles');

  function renderImages(){
    if(!imagesListEl) return;
    if(!imageList.length){
      imagesListEl.innerHTML = '<p class="admin-images-empty">No hay fotos cargadas todavía.</p>';
      return;
    }
    imagesListEl.innerHTML = imageList.map((src, idx) => `
      <div class="admin-image-item ${idx===0?'is-main':''}">
        <img src="${imgSrc(src)}" alt="Foto ${idx+1}">
        <div class="admin-image-item__bar">
          <span class="admin-image-item__tag">${idx===0?'Principal':`#${idx+1}`}</span>
          <div class="admin-image-item__actions">
            <button type="button" class="admin-link" data-img-left="${idx}" ${idx===0?'disabled':''}>←</button>
            <button type="button" class="admin-link" data-img-right="${idx}" ${idx===imageList.length-1?'disabled':''}>→</button>
            <button type="button" class="admin-link admin-link--danger" data-img-del="${idx}">Quitar</button>
          </div>
        </div>
      </div>`).join('');
  }
  function addImage(url){
    const u = String(url||'').trim();
    if(!u) return;
    if(!imageList.includes(u)) imageList.push(u);
    imageList = imageList.slice(0,8);
    renderImages();
  }
  if(addImageUrlBtn) addImageUrlBtn.addEventListener('click', ()=>{ addImage(imageUrlInput.value); imageUrlInput.value=''; imageUrlInput.focus(); });
  if(imageUrlInput) imageUrlInput.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); addImage(imageUrlInput.value); imageUrlInput.value=''; } });
  if(imagesListEl) imagesListEl.addEventListener('click', (e)=>{
    const del = e.target.closest('[data-img-del]');
    if(del){ const i=Number(del.getAttribute('data-img-del')); imageList.splice(i,1); renderImages(); return; }
    const left = e.target.closest('[data-img-left]');
    if(left){ const i=Number(left.getAttribute('data-img-left')); if(i>0){ [imageList[i-1],imageList[i]]=[imageList[i],imageList[i-1]]; renderImages(); } return; }
    const right = e.target.closest('[data-img-right]');
    if(right){ const i=Number(right.getAttribute('data-img-right')); if(i<imageList.length-1){ [imageList[i+1],imageList[i]]=[imageList[i],imageList[i+1]]; renderImages(); } return; }
  });

  async function uploadFiles(files){
    for (const file of files){
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('../api/admin/upload', { method:'POST', body: fd, credentials:'same-origin' });
      const data = await res.json().catch(()=> ({}));
      if(!res.ok) throw new Error(data.error || 'No se pudo subir la imagen');
      (data.files || []).forEach(f => addImage(f.url));
    }
  }
  if(imageFilesInput) imageFilesInput.addEventListener('change', async (e)=>{
    const files = Array.from(e.target.files || []);
    if(!files.length) return;
    try {
      await uploadFiles(files);
    } catch(err){ alert(err.message || 'Error al subir imagen'); }
    finally { imageFilesInput.value=''; }
  });

  // ---- Products ----
  const productsBody = document.getElementById('productsTableBody');
  const productFormWrap = document.getElementById('productFormWrap');
  const productForm = document.getElementById('productForm');
  const productFormError = document.getElementById('productFormError');
  let products = [];

  function openProductForm(product){
    productFormWrap.style.display = '';
    clearError(productFormError);
    productForm.reset();
    imageList = [];
    fillCategorySelects(product?.category || categories[0]?.name || 'Lencería', product?.subcategory || '');
    document.getElementById('productId').value = product?.id || '';
    document.getElementById('pName').value = product?.name || '';
    document.getElementById('pCategory').value = product?.category || (categories[0]?.name || 'Lencería');
    syncSubcategories(product?.subcategory || '');
    document.getElementById('pLine').value = product?.line || lineForCategoryName(product?.category || '');
    document.getElementById('pSku').value = product?.sku || '';
    document.getElementById('pPrice').value = product?.price ?? '';
    document.getElementById('pOldPrice').value = product?.oldPrice ?? '';
    document.getElementById('pStock').value = product?.stock ?? 10;
    document.getElementById('pBadge').value = product?.badge || 'Nuevo';
    document.getElementById('pDescription').value = product?.description || '';
    document.getElementById('pSizes').value = Array.isArray(product?.sizes) ? product.sizes.join(', ') : (product?.sizes || '');
    const colors = Array.isArray(product?.colors) ? product.colors.map(c => c.hex ? `${c.name}:${c.hex}` : c.name).join(', ') : '';
    document.getElementById('pColors').value = colors;
    document.getElementById('pActive').checked = product ? product.active !== false : true;
    document.getElementById('pFeatured').checked = !!product?.featured;
    imageList = (product?.images && product.images.length ? [...product.images] : (product?.image ? [product.image] : [])).filter(Boolean);
    renderImages();
    productFormWrap.scrollIntoView({behavior:'smooth', block:'start'});
  }
  function closeProductForm(){ productFormWrap.style.display='none'; clearError(productFormError); productForm.reset(); imageList=[]; renderImages(); }

  function renderProducts(){
    if(!products.length){ productsBody.innerHTML = '<tr><td colspan="6">No hay productos cargados.</td></tr>'; return; }
    productsBody.innerHTML = products.map(p => {
      const img = (p.images && p.images[0]) || p.image;
      const old = (p.oldPrice && Number(p.oldPrice) > Number(p.price)) ? `<span class="admin-price-old">${money(p.oldPrice)}</span>` : '';
      return `
      <tr>
        <td>
          <div class="admin-product-cell">
            <img src="${imgSrc(img)}" alt="" class="admin-product-thumb">
            <div>
              <p class="admin-product-name">${escapeHtml(p.name)}</p>
              <p class="admin-product-id">${escapeHtml(p.subcategory || '')}${p.subcategory && p.sizes?.length ? ' · ' : ''}${(p.sizes&&p.sizes.length)?`Talles: ${escapeHtml(p.sizes.join(', '))}`:''}</p>
            </div>
          </div>
        </td>
        <td>${escapeHtml(p.category || '-')}</td>
        <td>${money(p.price)} ${old}</td>
        <td>${p.stock}</td>
        <td><span class="admin-pill ${p.active!==false?'is-ok':'is-off'}">${p.active!==false?'Activo':'Oculto'}</span></td>
        <td class="admin-actions">
          <button class="admin-link" data-edit-product="${p.id}">Editar</button>
          <button class="admin-link admin-link--danger" data-del-product="${p.id}">Borrar</button>
        </td>
      </tr>`;
    }).join('');
  }

  async function loadProducts(){
    productsBody.innerHTML = '<tr><td colspan="6">Cargando...</td></tr>';
    const data = await LivoraStore.api('../api/admin/products');
    products = data.products || [];
    renderProducts();
  }

  document.getElementById('newProductBtn').addEventListener('click', ()=>openProductForm(null));
  document.getElementById('cancelProductBtn').addEventListener('click', closeProductForm);

  productForm.addEventListener('submit', async (e)=>{
    e.preventDefault();
    clearError(productFormError);
    const id = document.getElementById('productId').value.trim();
    if(!imageList.length){ return showError(productFormError, 'Agregá al menos 1 foto del producto.'); }

    const payload = {
      name: document.getElementById('pName').value.trim(),
      category: document.getElementById('pCategory').value,
      subcategory: document.getElementById('pSubcategory').value === '__new__' ? '' : document.getElementById('pSubcategory').value,
      line: document.getElementById('pLine').value,
      sku: document.getElementById('pSku').value.trim(),
      price: Number(document.getElementById('pPrice').value || 0),
      oldPrice: document.getElementById('pOldPrice').value ? Number(document.getElementById('pOldPrice').value) : null,
      stock: Number(document.getElementById('pStock').value || 0),
      badge: document.getElementById('pBadge').value.trim(),
      description: document.getElementById('pDescription').value.trim(),
      sizes: document.getElementById('pSizes').value,
      colors: document.getElementById('pColors').value,
      images: imageList,
      image: imageList[0],
      active: document.getElementById('pActive').checked,
      featured: document.getElementById('pFeatured').checked,
    };
    if(!payload.name) return showError(productFormError, 'El nombre es obligatorio.');
    if(payload.price < 0) return showError(productFormError, 'El precio no es válido.');

    try {
      if(id){
        await LivoraStore.api('../api/admin/products/' + encodeURIComponent(id), { method:'PUT', body: JSON.stringify(payload) });
      } else {
        await LivoraStore.api('../api/admin/products', { method:'POST', body: JSON.stringify(payload) });
      }
      await loadProducts();
      closeProductForm();
      loadStats();
    } catch(err){ showError(productFormError, err.message || 'No se pudo guardar'); }
  });

  productsBody.addEventListener('click', async (e)=>{
    const edit = e.target.closest('[data-edit-product]');
    if(edit){ const p = products.find(x=>x.id===edit.getAttribute('data-edit-product')); if(p) openProductForm(p); return; }
    const del = e.target.closest('[data-del-product]');
    if(del){
      const id = del.getAttribute('data-del-product');
      const p = products.find(x=>x.id===id);
      if(!p) return;
      if(!confirm(`¿Borrar "${p.name}"?`)) return;
      await LivoraStore.api('../api/admin/products/'+encodeURIComponent(id), { method:'DELETE' });
      await loadProducts();
      loadStats();
    }
  });

  // ---- Orders ----
  const ordersList = document.getElementById('ordersList');
  function statusBadge(s){ return `<span class="order-status order-status--${s}">${s}</span>`; }
  function renderOrders(orders){
    if(!orders.length){ ordersList.innerHTML = '<p class="products__empty">No hay pedidos todavía.</p>'; return; }
    ordersList.innerHTML = orders.map(o => `
      <article class="admin-order">
        <div class="admin-order__head">
          <div>
            <p class="admin-order__number">${escapeHtml(o.number || o.id)} ${statusBadge(o.status)}</p>
            <p class="admin-order__meta">${new Date(o.createdAt).toLocaleString('es-AR')} · ${escapeHtml(o.customer?.name||'')} · ${escapeHtml(o.customer?.email||'')} · ${escapeHtml(o.customer?.phone||'')}</p>
            <p class="admin-order__meta">${escapeHtml([o.customer?.address,o.customer?.city,o.customer?.province].filter(Boolean).join(', '))}</p>
          </div>
          <div class="admin-order__total">${money(o.total)}</div>
        </div>
        <div class="admin-order__items">
          ${(o.items||[]).map(it => `<div class="order-card__item"><span>${it.quantity} x ${escapeHtml(it.name)}${it.size?` (Talle ${escapeHtml(it.size)})`:''}${it.color?` - ${escapeHtml(it.color)}`:''}</span><span>${money(it.price*it.quantity)}</span></div>`).join('')}
        </div>
        <div class="admin-order__actions">
          <label class="admin-inline">Estado
            <select class="form-input form-input--sm" data-order-status="${o.id}">
              ${['pendiente','pagado','enviado','entregado','cancelado'].map(s=>`<option value="${s}" ${o.status===s?'selected':''}>${s}</option>`).join('')}
            </select>
          </label>
          <button class="btn btn--outline btn--sm" data-save-order="${o.id}"><span>Guardar estado</span></button>
          <a class="admin-link" href="https://wa.me/${(o.customer?.phone||'').replace(/[^0-9]/g,'')}" target="_blank" rel="noopener">WhatsApp cliente</a>
        </div>
      </article>`).join('');
  }
  async function loadOrders(){
    ordersList.innerHTML = '<p class="products__empty">Cargando pedidos...</p>';
    const data = await LivoraStore.api('../api/admin/orders');
    renderOrders(data.orders || []);
  }
  ordersList.addEventListener('click', async (e)=>{
    const btn = e.target.closest('[data-save-order]');
    if(!btn) return;
    const id = btn.getAttribute('data-save-order');
    const sel = ordersList.querySelector(`[data-order-status="${CSS.escape(id)}"]`);
    await LivoraStore.api('../api/admin/orders/'+encodeURIComponent(id)+'/status', { method:'PUT', body: JSON.stringify({ status: sel.value }) });
    btn.querySelector('span').textContent = 'Guardado';
    setTimeout(()=>btn.querySelector('span').textContent='Guardar estado', 1200);
    loadStats();
  });

  // ---- Settings ----
  const settingsForm = document.getElementById('settingsForm');
  const settingsError = document.getElementById('settingsError');
  const settingsSuccess = document.getElementById('settingsSuccess');

  // Add extra settings fields dynamically (bank + promo + categories) so we don't have to edit HTML again now
  function ensureExtraSettingsFields(){
    if(document.getElementById('sBankAlias')) return;
    const grid = settingsForm.querySelector('.form-grid');
    const html = `
      <label class="form-field"><span>Alias bancario (Santander)</span><input class="form-input" name="bankAlias" id="sBankAlias" placeholder="tu.alias.santander"></label>
      <label class="form-field"><span>CBU (Santander)</span><input class="form-input" name="bankCbu" id="sBankCbu" placeholder="000000..."></label>
      <label class="form-field"><span>Titular cuenta</span><input class="form-input" name="bankHolder" id="sBankHolder" placeholder="Nombre titular"></label>
      <label class="form-field"><span>Banco</span><input class="form-input" name="bankName" id="sBankName" placeholder="Santander"></label>
      <label class="form-field form-field--full"><span>Banner promo (texto, ej: BLACK FRIDAY -20%)</span><input class="form-input" name="promoBannerText" id="sPromoText" placeholder="Ej: LIQUIDACIÓN / BLACK FRIDAY -20% OFF"></label>
      <label class="form-field"><span>Link banner promo (opcional)</span><input class="form-input" name="promoBannerLink" id="sPromoLink" placeholder="pages/tienda.html"></label>
      <div class="form-field"><label class="admin-check"><input type="checkbox" id="sPromoEnabled"> <span>Mostrar banner promo</span></label></div>
      <label class="form-field form-field--full"><span>Categorías y subcategorías (formato: Categoría: sub1, sub2 | Otra: sub1)</span><textarea class="form-input form-textarea" id="sCategories" rows="3" placeholder="Lencería: Conjuntos, Bodies | Accesorios: Billeteras, Carteras, Bolsos"></textarea></label>`;
    grid.insertAdjacentHTML('beforeend', html);
  }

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

  async function loadSettings(){
    ensureExtraSettingsFields();
    const data = await LivoraStore.api('../api/admin/settings');
    const s = data.settings || {};
    const set = (id,val)=>{ const el=document.getElementById(id); if(el) el.value = val ?? ''; };
    set('sWhatsapp', s.whatsapp); set('sEmail', s.email); set('sInstagram', s.instagram); set('sTiktok', s.tiktok);
    set('sFacebook', s.facebook); set('sAddress', s.address); set('sFreeShippingMin', s.freeShippingMin);
    set('sShippingFlat', s.shippingFlat); set('sAnnouncement', s.announcement); set('sMpToken', s.mercadoPagoAccessToken);
    set('sBankAlias', s.bankAlias); set('sBankCbu', s.bankCbu); set('sBankHolder', s.bankHolder); set('sBankName', s.bankName || 'Santander');
    set('sPromoText', s.promoBannerText); set('sPromoLink', s.promoBannerLink);
    const pe = document.getElementById('sPromoEnabled'); if(pe) pe.checked = !!s.promoBannerEnabled;
    set('sCategories', categoriesToText(s.categories || []));
    categories = s.categories && s.categories.length ? s.categories : categories;
    fillCategorySelects();
  }

  settingsForm.addEventListener('submit', async (e)=>{
    e.preventDefault();
    clearError(settingsError); settingsSuccess.style.display='none';
    const body = {
      whatsapp: document.getElementById('sWhatsapp').value.trim(),
      email: document.getElementById('sEmail').value.trim(),
      instagram: document.getElementById('sInstagram').value.trim(),
      tiktok: document.getElementById('sTiktok').value.trim(),
      facebook: document.getElementById('sFacebook').value.trim(),
      address: document.getElementById('sAddress').value.trim(),
      freeShippingMin: Number(document.getElementById('sFreeShippingMin').value || 0),
      shippingFlat: Number(document.getElementById('sShippingFlat').value || 0),
      announcement: document.getElementById('sAnnouncement').value.trim(),
      mercadoPagoAccessToken: document.getElementById('sMpToken').value.trim(),
      bankAlias: document.getElementById('sBankAlias')?.value.trim() || '',
      bankCbu: document.getElementById('sBankCbu')?.value.trim() || '',
      bankHolder: document.getElementById('sBankHolder')?.value.trim() || '',
      bankName: document.getElementById('sBankName')?.value.trim() || 'Santander',
      promoBannerText: document.getElementById('sPromoText')?.value.trim() || '',
      promoBannerLink: document.getElementById('sPromoLink')?.value.trim() || '',
      promoBannerEnabled: !!document.getElementById('sPromoEnabled')?.checked,
      categories: parseCategoriesText(document.getElementById('sCategories')?.value || '')
    };
    try {
      const data = await LivoraStore.api('../api/admin/settings', { method:'PUT', body: JSON.stringify(body) });
      if(data.settings?.categories) { categories = data.settings.categories; fillCategorySelects(); }
      settingsSuccess.style.display='block';
      setTimeout(()=>settingsSuccess.style.display='none', 2500);
    } catch(err){ showError(settingsError, err.message || 'No se pudo guardar'); }
  });

  // ---- Stats ----
  async function loadStats(){
    try {
      const data = await LivoraStore.api('../api/admin/stats');
      const s = data;
      document.getElementById('adminStats').innerHTML = `
        <div class="admin-stat"><span class="admin-stat__num">${s.activeProducts}/${s.products}</span><span class="admin-stat__label">Productos activos</span></div>
        <div class="admin-stat"><span class="admin-stat__num">${s.orders}</span><span class="admin-stat__label">Pedidos</span></div>
        <div class="admin-stat"><span class="admin-stat__num">${s.pendingOrders}</span><span class="admin-stat__label">Pendientes</span></div>
        <div class="admin-stat"><span class="admin-stat__num">${money(s.revenue)}</span><span class="admin-stat__label">Ventas cobradas</span></div>`;
    } catch(e) {}
  }

  (async ()=>{
    const user = await ensureAdmin();
    if(!user) return;
    await loadCategories();
    loadStats();
    loadProducts();
    loadOrders();
    loadSettings();
  })();
})();
