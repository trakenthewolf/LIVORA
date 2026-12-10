(function(){
  const form = document.getElementById('checkoutForm');
  if(!form) return;
  const itemsEl = document.getElementById('checkoutItems');
  const subtotalEl = document.getElementById('checkoutSubtotal');
  const shippingEl = document.getElementById('checkoutShipping');
  const totalEl = document.getElementById('checkoutTotal');
  const errorEl = document.getElementById('checkoutError');
  const submitBtn = document.getElementById('checkoutSubmit');
  const resultEl = document.getElementById('checkoutResult');
  const layoutEl = document.getElementById('checkoutLayout');
  const provinceEl = document.getElementById('checkoutProvince');
  const postalEl = document.getElementById('checkoutPostalCode');
  const cityEl = document.getElementById('checkoutCity');
  const addressEl = document.getElementById('checkoutAddress');
  const shipOptionsEl = document.getElementById('shippingOptions');
  const shipHintEl = document.getElementById('shippingHint');

  const FALLBACK_PROVINCES = [
    'Buenos Aires','CABA','Catamarca','Chaco','Chubut','Córdoba','Corrientes','Entre Ríos','Formosa','Jujuy','La Pampa','La Rioja','Mendoza','Misiones','Neuquén','Río Negro','Salta','San Juan','San Luis','Santa Cruz','Santa Fe','Santiago del Estero','Tierra del Fuego','Tucumán'
  ];
  const SHIP_KEY = 'livora_shipping_selection';
  const shippingState = { quote: null, selected: null, loading: false, error: null };
  let shippingSeq = 0;

  function imgSrc(src){ if(!src) return '../assets/images/placeholder-conjunto.svg'; if(/^https?:\/\//.test(src)||src.startsWith('/')) return src; return '../'+src.replace(/^\.\//,''); }
  function money(v){ return LivoraStore.money(v); }

  function fillProvinces(){
    if (!provinceEl) return;
    const list = (window.LEVEECEIA_CONFIG && Array.isArray(window.LEVEECEIA_CONFIG.provinces) && window.LEVEECEIA_CONFIG.provinces.length)
      ? window.LEVEECEIA_CONFIG.provinces
      : FALLBACK_PROVINCES;
    const current = provinceEl.value;
    provinceEl.innerHTML = '<option value="">Elegí tu provincia</option>' + list.map(p => `<option value="${p}">${p}</option>`).join('');
    if (current && list.includes(current)) provinceEl.value = current;
  }

  function readStoredShipping(){
    try { return JSON.parse(localStorage.getItem(SHIP_KEY) || 'null'); } catch(e) { return null; }
  }
  function saveStoredShipping(){
    try {
      if (!shippingState.selected) { localStorage.removeItem(SHIP_KEY); return; }
      localStorage.setItem(SHIP_KEY, JSON.stringify({
        carrierId: shippingState.selected.id,
        price: shippingState.selected.price,
        pickup: !!shippingState.selected.pickup,
        province: provinceEl ? provinceEl.value : '',
        postalCode: postalEl ? postalEl.value.trim() : ''
      }));
    } catch(e) { /* ignore */ }
  }

  function shippingPrice(){
    return shippingState.selected ? Number(shippingState.selected.price || 0) : 0;
  }

  function renderShippingOptions(){
    if (!shipOptionsEl) return;
    if (shipHintEl) shipHintEl.style.color = '';
    if (shippingState.loading) {
      if (shipHintEl) shipHintEl.textContent = 'Calculando opciones de envío...';
    }
    if (shippingState.error) {
      if (shipHintEl) { shipHintEl.textContent = shippingState.error; shipHintEl.style.color = '#a33'; }
      shipOptionsEl.innerHTML = '';
      return;
    }
    const q = shippingState.quote;
    if (!q || !q.enabled) {
      if (shipHintEl && !shippingState.loading) shipHintEl.textContent = 'El envío se coordina manualmente. Escribinos desde la página de contacto.';
      shipOptionsEl.innerHTML = '';
      return;
    }
    if (!q.options || !q.options.length) {
      if (shipHintEl) shipHintEl.textContent = 'No hay opciones de envío para esta ubicación.';
      shipOptionsEl.innerHTML = '';
      return;
    }
    if (shipHintEl) {
      shipHintEl.textContent = q.freeShipping
        ? '¡Tenés envío gratis! Elegí cómo querés recibir tu pedido.'
        : `Opciones para ${q.zone.name}. Elegí tu transportista.`;
    }
    shipOptionsEl.innerHTML = q.options.map(o => {
      const eta = (o.etaMin || o.etaMax) ? `${o.etaMin} a ${o.etaMax} días hábiles` : '';
      const priceLabel = o.pickup ? 'Sin costo' : (o.isFree ? 'Gratis' : money(o.price));
      return `
        <label class="shipping-option ${shippingState.selected && shippingState.selected.id === o.id ? 'is-selected' : ''}">
          <input type="radio" name="shippingCarrier" value="${o.id}" ${shippingState.selected && shippingState.selected.id === o.id ? 'checked' : ''}>
          <span class="shipping-option__radio"></span>
          <span class="shipping-option__content">
            <span class="shipping-option__name">${o.name}${o.pickup ? ' · Retiro sin costo' : ''}</span>
            <span class="shipping-option__desc">${eta}${o.pickup ? ' · Retirás en el local de LIVORA' : ''}</span>
          </span>
          <span class="shipping-option__price">${priceLabel}</span>
        </label>`;
    }).join('');
    shipOptionsEl.querySelectorAll('input[name="shippingCarrier"]').forEach(r => {
      r.addEventListener('change', () => {
        const opt = (shippingState.quote.options || []).find(o => o.id === r.value) || null;
        shippingState.selected = opt;
        applySelectedShipping();
        renderShippingOptions();
        renderSummary();
      });
    });
  }

  function applySelectedShipping(){
    const pickup = !!(shippingState.selected && shippingState.selected.pickup);
    if (addressEl) {
      addressEl.required = !pickup;
      addressEl.placeholder = pickup ? 'No hace falta: retirás en el local' : 'Calle, número, piso/depto';
      if (pickup) addressEl.value = '';
    }
    if (cityEl) {
      cityEl.required = !pickup;
      if (pickup) cityEl.value = (window.LEVEECEIA_CONFIG && window.LEVEECEIA_CONFIG.city) || 'Mendoza';
    }
    saveStoredShipping();
  }

  async function fetchShippingQuote(){
    if (!provinceEl || !postalEl) return;
    const province = provinceEl.value;
    const postalCode = postalEl.value.trim();
    if (!province) {
      shippingState.quote = null; shippingState.selected = null; shippingState.error = null;
      renderShippingOptions(); renderSummary();
      return;
    }
    shippingState.loading = true;
    const seq = ++shippingSeq;
    renderShippingOptions();
    try {
      const q = await LivoraStore.api('../api/shipping/quote', {
        method: 'POST',
        body: JSON.stringify({ province, postalCode, subtotal: LivoraStore.subtotal() })
      });
      if (seq !== shippingSeq) return;
      shippingState.quote = q;
      shippingState.error = null;
      const stored = readStoredShipping();
      const prev = shippingState.selected && shippingState.selected.id;
      let pick = null;
      if (q.options && q.options.length) {
        pick = q.options.find(o => o.id === prev)
          || (stored && q.options.find(o => o.id === stored.carrierId))
          || q.options.filter(o => !o.pickup).sort((a,b) => a.price - b.price)[0]
          || q.options[0];
      }
      shippingState.selected = pick || null;
      applySelectedShipping();
    } catch(e) {
      if (seq !== shippingSeq) return;
      shippingState.quote = null;
      shippingState.selected = null;
      shippingState.error = e.message || 'No pudimos calcular el envío. Intentá de nuevo.';
    } finally {
      if (seq !== shippingSeq) return;
      shippingState.loading = false;
      renderShippingOptions();
      renderSummary();
    }
  }

  let shipTimer = null;
  function scheduleShippingQuote(){
    clearTimeout(shipTimer);
    shipTimer = setTimeout(fetchShippingQuote, 400);
  }
  provinceEl?.addEventListener('change', fetchShippingQuote);
  postalEl?.addEventListener('input', scheduleShippingQuote);
  window.addEventListener('livora:config', () => { fillProvinces(); if (provinceEl && provinceEl.value) fetchShippingQuote(); });

  function renderSummary(){
    const cart = LivoraStore.getCart();
    if(!cart.length){
      itemsEl.innerHTML = '<p class="checkout-empty">Tu carrito está vacío. <a href="tienda.html">Ir a la tienda</a></p>';
      subtotalEl.textContent=LivoraStore.money(0); shippingEl.textContent=LivoraStore.money(0); totalEl.textContent=LivoraStore.money(0);
      return false;
    }
    itemsEl.innerHTML = cart.map(it=>{
      const variant = [it.size ? `Talle: ${it.size}` : '', it.color ? `Color: ${it.color}` : ''].filter(Boolean).join(' · ');
      return `
      <div class="checkout-item">
        <img src="${imgSrc(it.image)}" alt="${it.name}" class="checkout-item__img">
        <div class="checkout-item__info">
          <p class="checkout-item__name">${it.name}</p>
          ${variant ? `<p class="checkout-item__variant">${variant}</p>` : ''}
          <p class="checkout-item__meta">${it.quantity} x ${LivoraStore.money(it.price)}</p>
        </div>
        <p class="checkout-item__total">${LivoraStore.money(it.price*it.quantity)}</p>
      </div>`;}).join('');
    const sub = LivoraStore.subtotal();
    const ship = shippingPrice();
    const hasShip = !!shippingState.selected;
    subtotalEl.textContent = LivoraStore.money(sub);
    shippingEl.textContent = hasShip ? (ship === 0 ? 'Gratis' : LivoraStore.money(ship)) : 'A calcular';
    totalEl.textContent = LivoraStore.money(sub + ship);
    return true;
  }

  let currentUser = null;

  async function prefillUser(){
    const user = await LivoraStore.getMe();
    currentUser = user;
    if(!user) {
      const returnTo = encodeURIComponent('checkout.html');
      showResult(`
        <div class="checkout-result__card">
          <p class="checkout-result__eyebrow">Cuenta requerida</p>
          <h2 class="checkout-result__title">Iniciá sesión para comprar</h2>
          <p class="checkout-result__text">Para mayor seguridad, necesitás tener una cuenta activada para realizar compras.</p>
          <div class="checkout-result__actions">
            <a class="btn btn--primary" href="cuenta.html?reason=login&return=${returnTo}"><span>Iniciar sesión / Crear cuenta</span></a>
            <a class="btn btn--outline" href="carrito.html"><span>Volver al carrito</span></a>
          </div>
        </div>`);
      return false;
    }
    if(!user.emailVerified){
      showResult(`
        <div class="checkout-result__card">
          <p class="checkout-result__eyebrow">Activación requerida</p>
          <h2 class="checkout-result__title">Activá tu cuenta para comprar</h2>
          <p class="checkout-result__text">Te enviamos un enlace de activación a tu email. Abrilo para activar tu cuenta y continuar con la compra.</p>
          <div class="checkout-result__actions">
            <a class="btn btn--primary" href="cuenta.html?reason=verify"><span>Ir a mi cuenta</span></a>
            <a class="btn btn--outline" href="carrito.html"><span>Volver al carrito</span></a>
          </div>
        </div>`);
      return false;
    }
    // Prefill with saved shipping/profile data (editable)
    const fullName = user.fullName || user.name || '';
    if(fullName && form.elements.name) form.elements.name.value = fullName;
    if(user.email && form.elements.email) form.elements.email.value = user.email;
    if(user.phone && form.elements.phone) form.elements.phone.value = user.phone;
    if(user.address && form.elements.address) form.elements.address.value = user.address;
    if(user.city && form.elements.city) form.elements.city.value = user.city;
    if(user.province && form.elements.province) form.elements.province.value = user.province;
    if(user.postalCode && form.elements.postalCode) form.elements.postalCode.value = user.postalCode;
    // lock email to account email
    if(form.elements.email){ form.elements.email.readOnly = true; }
    return true;
  }

  function showResult(html){
    resultEl.style.display = 'block';
    resultEl.innerHTML = html;
    layoutEl.style.display = 'none';
    window.scrollTo({top:0, behavior:'smooth'});
  }

  async function handleReturn(){
    const params = new URLSearchParams(location.search);
    const status = params.get('status');
    const orderId = params.get('order');
    if(!status || !orderId) return false;
    try {
      const data = await LivoraStore.api('../api/orders/' + encodeURIComponent(orderId));
      const o = data.order;
      if(status === 'success' || o.status === 'pagado'){
        LivoraStore.clear();
        showResult(`
          <div class="checkout-result__card checkout-result__card--ok">
            <p class="checkout-result__eyebrow">Pago recibido</p>
            <h2 class="checkout-result__title">¡Gracias por tu compra!</h2>
            <p class="checkout-result__text">Tu pedido <strong>${o.number || o.id}</strong> fue confirmado. Te vamos a contactar por email para coordinar el envío.</p>
            <div class="checkout-result__actions">
              <a class="btn btn--primary" href="tienda.html"><span>Seguir comprando</span></a>
              <a class="btn btn--outline" href="cuenta.html"><span>Ver mi cuenta</span></a>
            </div>
          </div>`);
      } else if(status === 'pending'){
        showResult(`
          <div class="checkout-result__card">
            <p class="checkout-result__eyebrow">Pago pendiente</p>
            <h2 class="checkout-result__title">Tu pedido quedó pendiente</h2>
            <p class="checkout-result__text">El pedido <strong>${o.number || o.id}</strong> está pendiente de pago. Si ya pagaste, se actualizará en unos minutos.</p>
            <div class="checkout-result__actions">
              <a class="btn btn--primary" href="cuenta.html"><span>Ver mis pedidos</span></a>
              <a class="btn btn--outline" href="tienda.html"><span>Volver a la tienda</span></a>
            </div>
          </div>`);
      } else {
        showResult(`
          <div class="checkout-result__card">
            <p class="checkout-result__eyebrow">Pago no completado</p>
            <h2 class="checkout-result__title">No se pudo completar el pago</h2>
            <p class="checkout-result__text">El pedido <strong>${o.number || o.id}</strong> quedó registrado pero el pago no se completó. Podés intentar de nuevo o consultarnos desde la página de contacto.</p>
            <div class="checkout-result__actions">
              <a class="btn btn--primary" href="carrito.html"><span>Volver al carrito</span></a>
              <a class="btn btn--outline" href="contacto.html"><span>Contactanos</span></a>
            </div>
          </div>`);
      }
      return true;
    } catch(e) { return false; }
  }

  // Payment method UI
  const methodRadios = () => Array.from(form.querySelectorAll('input[name="paymentMethod"]'));
  const transferBox = document.getElementById('transferBox');
  const paymentNote = document.getElementById('paymentNote');
  function selectedMethod(){ const r = methodRadios().find(x=>x.checked); return r ? r.value : 'card'; }
  function syncPaymentUI(){
    const m = selectedMethod();
    methodRadios().forEach(r => r.closest('.payment-option')?.classList.toggle('is-selected', r.checked));
    if (transferBox) transferBox.style.display = m === 'transfer' ? 'block' : 'none';
    if (paymentNote) {
      if (m === 'transfer') paymentNote.textContent = 'Al confirmar, se registrará tu pedido como pendiente. Adjuntá el comprobante y lo verificamos para aprobarlo.';
      else if (m === 'mercadopago') paymentNote.textContent = 'Al confirmar, te llevamos a Mercado Pago para pagar con tu cuenta, saldo o dinero disponible.';
      else paymentNote.textContent = 'Al confirmar, te llevamos al pago seguro para completar la compra con tarjeta de débito o crédito.';
    }
    const cfg = window.LEVEECEIA_CONFIG || {};
    const setText = (id,val)=>{ const el=document.getElementById(id); if(el) el.textContent = val || '-'; };
    const setRow = (id,show)=>{ const el=document.getElementById(id); if(el) el.style.display = show ? '' : 'none'; };
    setText('bankHolderText', cfg.bankHolder);
    setText('bankNameText', cfg.bankName || 'Santander');
    setText('bankAliasText', cfg.bankAlias);
    setText('bankCbuText', cfg.bankCbu);
    setText('bankAccountText', cfg.bankAccount || '068-049843/8');
    setRow('bankHolderRow', !!cfg.bankHolder);
    setRow('bankNameRow', !!(cfg.bankName || 'Santander'));
    setRow('bankAliasRow', !!cfg.bankAlias);
    setRow('bankCbuRow', !!cfg.bankCbu);
    setRow('bankAccountRow', !!(cfg.bankAccount || '068-049843/8'));
  }
  methodRadios().forEach(r => r.addEventListener('change', syncPaymentUI));
  window.addEventListener('livora:config', syncPaymentUI);
  syncPaymentUI();

  async function uploadProof(orderId, file){
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('No se pudo leer el comprobante'));
      reader.readAsDataURL(file);
    });
    return LivoraStore.api(`../api/orders/${encodeURIComponent(orderId)}/proof`, {
      method:'POST',
      body: JSON.stringify({ dataUrl, name: file.name || 'comprobante' })
    });
  }

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    errorEl.style.display='none';
    const cart = LivoraStore.getCart();
    if(!cart.length){ errorEl.textContent='Tu carrito está vacío.'; errorEl.style.display='block'; return; }

    const fd = new FormData(form);
    const phone = String(fd.get('phone')||'').trim();
    const phoneOk = /^[0-9+()\-\s]{8,20}$/.test(phone);
    const postal = String(fd.get('postalCode')||'').trim();
    const postalOk = /^[A-Za-z0-9\-\s]{3,10}$/.test(postal);
    if(!phoneOk){ errorEl.textContent='Ingresá un teléfono válido (solo números, espacios, +, - o paréntesis).'; errorEl.style.display='block'; return; }
    if(!postalOk){ errorEl.textContent='Ingresá un código postal válido.'; errorEl.style.display='block'; return; }
    if (!shippingState.selected && provinceEl && provinceEl.value) {
      await fetchShippingQuote();
    }
    const shipEnabled = !(shippingState.quote && shippingState.quote.enabled === false);
    if (shipEnabled && !shippingState.selected) {
      errorEl.textContent = shippingState.error || 'Elegí un método de envío para continuar.';
      errorEl.style.display='block';
      return;
    }
    const paymentMethod = selectedMethod();
    const proofInput = document.getElementById('transferProof');
    const proofFile = proofInput && proofInput.files && proofInput.files[0];
    if (paymentMethod === 'transfer' && !proofFile) {
      errorEl.textContent = 'Adjuntá el comprobante de la transferencia para continuar.';
      errorEl.style.display='block'; return;
    }
    if (paymentMethod === 'transfer' && proofFile && proofFile.size > 6 * 1024 * 1024) {
      errorEl.textContent = 'El comprobante es muy pesado (máximo 6 MB).';
      errorEl.style.display='block'; return;
    }

    submitBtn.disabled = true;
    submitBtn.querySelector('span').textContent = 'Procesando...';

    const payload = {
      paymentMethod,
      customer: {
        name: fd.get('name'),
        email: fd.get('email'),
        phone: fd.get('phone'),
        address: fd.get('address'),
        city: fd.get('city'),
        province: fd.get('province'),
        postalCode: fd.get('postalCode'),
        notes: fd.get('notes')
      },
      items: cart.map(i => ({ productId: i.productId || i.id, quantity: i.quantity, size: i.size || '', color: i.color || '' })),
      shippingCarrier: shippingState.selected ? shippingState.selected.id : ''
    };

    try {
      const data = await LivoraStore.api('../api/orders', { method:'POST', body: JSON.stringify(payload) });
      const order = data.order;

      if (paymentMethod === 'transfer' && proofFile) {
        submitBtn.querySelector('span').textContent = 'Subiendo comprobante...';
        try { await uploadProof(order.id, proofFile); } catch (upErr) { console.error('proof upload', upErr); }
      }

      LivoraStore.clear();
      LivoraStore.renderCartBadge();

      if ((paymentMethod === 'mercadopago' || paymentMethod === 'card') && order.payment && order.payment.initPoint) {
        window.location.href = order.payment.initPoint;
        return;
      }

      layoutEl.style.display = 'none';
      const bank = (window.LEVEECEIA_CONFIG && (LEVEECEIA_CONFIG.bankAlias || LEVEECEIA_CONFIG.bankCbu)) ? `
        <div class="checkout-bank">
          <p class="checkout-bank__title">Datos para transferencia</p>
          ${LEVEECEIA_CONFIG.bankHolder ? `<p><strong>Titular:</strong> ${LEVEECEIA_CONFIG.bankHolder}</p>` : ''}
          <p><strong>Banco:</strong> ${LEVEECEIA_CONFIG.bankName || 'Santander'}</p>
          ${LEVEECEIA_CONFIG.bankAccount ? `<p><strong>N° de cuenta:</strong> ${LEVEECEIA_CONFIG.bankAccount}</p>` : ''}
          ${LEVEECEIA_CONFIG.bankAlias ? `<p><strong>Alias:</strong> ${LEVEECEIA_CONFIG.bankAlias}</p>` : ''}
          ${LEVEECEIA_CONFIG.bankCbu ? `<p><strong>CBU:</strong> ${LEVEECEIA_CONFIG.bankCbu}</p>` : ''}
        </div>` : '';
      const isTransfer = paymentMethod === 'transfer';
      resultEl.style.display = 'block';
      resultEl.innerHTML = `
        <div class="checkout-result__card">
          <p class="checkout-result__eyebrow">Pedido recibido</p>
          <h2 class="checkout-result__title">¡Gracias por tu compra!</h2>
          <p class="checkout-result__text">Tu pedido <strong>${order.number}</strong> fue registrado correctamente.</p>
          <p class="checkout-result__text">${isTransfer
            ? 'Recibimos tu comprobante de transferencia. Vamos a verificar el pago y te avisamos por email cuando se confirme.'
            : `En este momento el pago online no está disponible. ${bank ? 'Podés pagar por transferencia con estos datos y enviarnos el comprobante por email.' : 'Escribinos desde la página de contacto para coordinar el pago y el envío.'}`}</p>
          ${(!isTransfer && bank) ? bank : ''}
          <div class="checkout-result__actions">
            <a class="btn btn--primary" href="cuenta.html"><span>Ver mis pedidos</span></a>
            <a class="btn btn--outline" href="contacto.html"><span>Contactanos</span></a>
          </div>
        </div>`;
      window.scrollTo({top:0, behavior:'smooth'});
    } catch(err){
      if (err && err.code === 'ADMIN_CANNOT_BUY') {
        errorEl.textContent = err.message || 'La cuenta administradora no puede realizar compras.';
      } else {
        errorEl.textContent = err.message || 'No se pudo crear el pedido.';
      }
      errorEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.querySelector('span').textContent = 'Confirmar pedido';
    }
  });

  (async ()=>{
    fillProvinces();
    const handled = await handleReturn();
    if(!handled) {
      const ok = renderSummary();
      if (ok) {
        await prefillUser();
        const stored = readStoredShipping();
        if (stored && provinceEl && !provinceEl.value && stored.province) {
          provinceEl.value = stored.province;
          if (postalEl && !postalEl.value && stored.postalCode) postalEl.value = stored.postalCode;
        }
        if (provinceEl && provinceEl.value) await fetchShippingQuote();
      }
    }
  })();
})();
