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

  function imgSrc(src){ if(!src) return '../assets/images/placeholder-conjunto.svg'; if(/^https?:\/\//.test(src)||src.startsWith('/')) return src; return '../'+src.replace(/^\.\//,''); }
  function shippingFor(subtotal){ const min=Number(LEVEECEIA_CONFIG.freeShippingMin||120000); const flat=Number(LEVEECEIA_CONFIG.shippingFlat||6000); if(subtotal<=0) return 0; return subtotal>=min?0:flat; }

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
    const ship = shippingFor(sub);
    subtotalEl.textContent = LivoraStore.money(sub);
    shippingEl.textContent = ship===0 ? 'Gratis' : LivoraStore.money(ship);
    totalEl.textContent = LivoraStore.money(sub+ship);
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
            <p class="checkout-result__text">Tu pedido <strong>${o.number || o.id}</strong> fue confirmado. Te vamos a contactar por email/WhatsApp para coordinar el envío.</p>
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
            <p class="checkout-result__text">El pedido <strong>${o.number || o.id}</strong> quedó registrado pero el pago no se completó. Podés intentar de nuevo o consultarnos por WhatsApp.</p>
            <div class="checkout-result__actions">
              <a class="btn btn--primary" href="carrito.html"><span>Volver al carrito</span></a>
              <a class="btn btn--outline" href="https://wa.me/${LEVEECEIA_CONFIG.whatsapp}?text=${encodeURIComponent('Hola! Tuve un problema con el pago de mi pedido '+(o.number||o.id))}" target="_blank" rel="noopener"><span>Consultar por WhatsApp</span></a>
            </div>
          </div>`);
      }
      return true;
    } catch(e) { return false; }
  }

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    errorEl.style.display='none';
    const cart = LivoraStore.getCart();
    if(!cart.length){ errorEl.textContent='Tu carrito está vacío.'; errorEl.style.display='block'; return; }
    const fd = new FormData(form);
    const customer = Object.fromEntries(fd.entries());
    submitBtn.disabled = true;
    submitBtn.querySelector('span').textContent = 'Procesando...';
    try {
      const data = await LivoraStore.api('../api/orders', {
        method: 'POST',
        body: JSON.stringify({ customer, items: cart.map(i=>({ productId:i.id, quantity:i.quantity })) })
      });
      const order = data.order;
      LivoraStore.clear();
      if (order.payment && order.payment.initPoint) {
        window.location.href = order.payment.initPoint;
        return;
      }
      // No MP configured: show manual confirmation / WhatsApp fallback
      const msg = `Hola! Hice un pedido en LIVORA (${order.number}). Total: ${LivoraStore.money(order.total)}. Quisiera coordinar el pago y envío.`; 
      const bank = (LEVEECEIA_CONFIG.bankAlias || LEVEECEIA_CONFIG.bankCbu) ? `
        <div class="checkout-bank">
          <p class="checkout-bank__title">Datos para transferencia (Santander)</p>
          ${LEVEECEIA_CONFIG.bankHolder ? `<p><strong>Titular:</strong> ${LEVEECEIA_CONFIG.bankHolder}</p>` : ''}
          ${LEVEECEIA_CONFIG.bankAlias ? `<p><strong>Alias:</strong> ${LEVEECEIA_CONFIG.bankAlias}</p>` : ''}
          ${LEVEECEIA_CONFIG.bankCbu ? `<p><strong>CBU:</strong> ${LEVEECEIA_CONFIG.bankCbu}</p>` : ''}
        </div>` : '';
      showResult(`
        <div class="checkout-result__card checkout-result__card--ok">
          <p class="checkout-result__eyebrow">Pedido recibido</p>
          <h2 class="checkout-result__title">¡Recibimos tu pedido!</h2>
          <p class="checkout-result__text">Tu pedido <strong>${order.number}</strong> fue registrado por un total de <strong>${LivoraStore.money(order.total)}</strong>.</p>
          <p class="checkout-result__text">Para completar el pago, escribinos por WhatsApp o transferinos a la cuenta Santander y envianos el comprobante.</p>
          ${bank}
          <div class="checkout-result__actions">
            <a class="btn btn--primary" href="https://wa.me/${LEVEECEIA_CONFIG.whatsapp}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener"><span>Coordinar pago por WhatsApp</span></a>
            <a class="btn btn--outline" href="tienda.html"><span>Seguir comprando</span></a>
          </div>
        </div>`);
    } catch(err){
      const msg = err.message || 'No se pudo crear el pedido';
      errorEl.textContent = msg;
      errorEl.style.display = 'block';
      if(/iniciá sesión|activar tu cuenta|verificar tu email/i.test(msg)){
        setTimeout(()=>{ window.location.href = 'cuenta.html?reason=verify'; }, 900);
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.querySelector('span').textContent = 'Confirmar pedido';
    }
  });

  (async ()=>{
    const handled = await handleReturn();
    if(!handled) {
      const ok = renderSummary();
      if (ok) await prefillUser();
    }
  })();
})();
