(function () {
  const itemsEl = document.getElementById('cartItems');
  if (!itemsEl) return;
  const subtotalEl = document.getElementById('cartSubtotal');
  const shippingEl = document.getElementById('cartShipping');
  const totalEl = document.getElementById('cartTotal');
  const noteEl = document.getElementById('cartShippingNote');
  const checkoutBtn = document.getElementById('cartCheckoutBtn');
  const clearBtn = document.getElementById('cartClear');
  const provinceEl = document.getElementById('cartProvince');
  const postalEl = document.getElementById('cartPostal');
  const shipCalcBtn = document.getElementById('cartShipCalc');
  const shipOptionsEl = document.getElementById('cartShipOptions');

  const FALLBACK_PROVINCES = [
    'Buenos Aires','CABA','Catamarca','Chaco','Chubut','Córdoba','Corrientes','Entre Ríos','Formosa','Jujuy','La Pampa','La Rioja','Mendoza','Misiones','Neuquén','Río Negro','Salta','San Juan','San Luis','Santa Cruz','Santa Fe','Santiago del Estero','Tierra del Fuego','Tucumán'
  ];
  const SHIP_KEY = 'livora_shipping_selection';
  const state = { quote: null, selected: null, loading: false, error: null };
  let quoteSeq = 0;

  function imgSrc(src) {
    if (!src) return '../assets/images/placeholder-conjunto.svg';
    if (/^https?:\/\//.test(src) || src.startsWith('/')) return src;
    return '../' + src.replace(/^\.\//, '');
  }
  function money(v) { return LivoraStore.money(v); }

  function fillProvinces() {
    if (!provinceEl) return;
    const cfg = window.LEVEECEIA_CONFIG || {};
    const list = (Array.isArray(cfg.provinces) && cfg.provinces.length) ? cfg.provinces : FALLBACK_PROVINCES;
    const current = provinceEl.value;
    provinceEl.innerHTML = '<option value="">Provincia</option>' + list.map(p => `<option value="${p}">${p}</option>`).join('');
    if (current && list.includes(current)) provinceEl.value = current;
  }

  function readStored() {
    try { return JSON.parse(localStorage.getItem(SHIP_KEY) || 'null'); } catch (e) { return null; }
  }
  function saveStored() {
    try {
      if (!state.selected) { localStorage.removeItem(SHIP_KEY); return; }
      localStorage.setItem(SHIP_KEY, JSON.stringify({
        carrierId: state.selected.id,
        price: state.selected.price,
        pickup: !!state.selected.pickup,
        province: provinceEl ? provinceEl.value : '',
        postalCode: postalEl ? postalEl.value.trim() : ''
      }));
    } catch (e) { /* ignore */ }
  }

  function shippingFor() { return state.selected ? Number(state.selected.price || 0) : 0; }

  function renderShippingOptions() {
    if (!shipOptionsEl) return;
    if (state.loading) {
      shipOptionsEl.innerHTML = '<p class="shipping-options__hint">Calculando opciones...</p>';
      return;
    }
    if (state.error) {
      shipOptionsEl.innerHTML = `<p class="shipping-options__hint is-error">${state.error}</p>`;
      return;
    }
    const q = state.quote;
    if (!q || !q.enabled) { shipOptionsEl.innerHTML = ''; return; }
    if (!q.options || !q.options.length) {
      shipOptionsEl.innerHTML = '<p class="shipping-options__hint">No hay envíos disponibles para esa ubicación.</p>';
      return;
    }
    shipOptionsEl.innerHTML = q.options.map(o => {
      const eta = (o.etaMin || o.etaMax) ? `${o.etaMin} a ${o.etaMax} días hábiles` : '';
      const priceLabel = o.pickup ? 'Sin costo' : (o.isFree ? 'Gratis' : money(o.price));
      return `
        <label class="shipping-option shipping-option--compact ${state.selected && state.selected.id === o.id ? 'is-selected' : ''}">
          <input type="radio" name="cartShippingCarrier" value="${o.id}" ${state.selected && state.selected.id === o.id ? 'checked' : ''}>
          <span class="shipping-option__radio"></span>
          <span class="shipping-option__content">
            <span class="shipping-option__name">${o.name}</span>
            <span class="shipping-option__desc">${eta}</span>
          </span>
          <span class="shipping-option__price">${priceLabel}</span>
        </label>`;
    }).join('');
    shipOptionsEl.querySelectorAll('input[name="cartShippingCarrier"]').forEach(r => {
      r.addEventListener('change', () => {
        state.selected = (state.quote.options || []).find(o => o.id === r.value) || null;
        saveStored();
        renderShippingOptions();
        render();
      });
    });
  }

  async function fetchQuote() {
    if (!provinceEl) return;
    const province = provinceEl.value;
    const postalCode = postalEl ? postalEl.value.trim() : '';
    if (!province) {
      state.quote = null; state.selected = null; state.error = null;
      renderShippingOptions(); render();
      return;
    }
    state.loading = true;
    state.error = null;
    const seq = ++quoteSeq;
    renderShippingOptions();
    try {
      const q = await LivoraStore.api('../api/shipping/quote', {
        method: 'POST',
        body: JSON.stringify({ province, postalCode, subtotal: LivoraStore.subtotal() })
      });
      if (seq !== quoteSeq) return;
      state.quote = q;
      const stored = readStored();
      const prev = state.selected && state.selected.id;
      let pick = null;
      if (q.options && q.options.length) {
        pick = q.options.find(o => o.id === prev)
          || (stored && q.options.find(o => o.id === stored.carrierId))
          || q.options.filter(o => !o.pickup).sort((a,b) => a.price - b.price)[0]
          || q.options[0];
      }
      state.selected = pick || null;
      saveStored();
    } catch (e) {
      if (seq !== quoteSeq) return;
      state.quote = null;
      state.selected = null;
      state.error = e.message || 'No pudimos calcular el envío.';
    } finally {
      if (seq !== quoteSeq) return;
      state.loading = false;
      renderShippingOptions();
      render();
    }
  }

  function lineKey(item){ return LivoraStore.variantKey(item); }

  function render() {
    const cart = LivoraStore.getCart();
    if (!cart.length) {
      itemsEl.innerHTML = `
        <div class="cart-empty">
          <p class="cart-empty__title">Tu carrito está vacío</p>
          <p class="cart-empty__text">Descubrí los nuevos ingresos y encontrá algo que te encante.</p>
          <a href="tienda.html" class="btn btn--primary"><span>Ir a la tienda</span></a>
        </div>`;
      subtotalEl.textContent = money(0);
      shippingEl.textContent = money(0);
      totalEl.textContent = money(0);
      checkoutBtn.classList.add('is-disabled');
      checkoutBtn.setAttribute('aria-disabled', 'true');
      return;
    }
    checkoutBtn.classList.remove('is-disabled');
    checkoutBtn.removeAttribute('aria-disabled');

    itemsEl.innerHTML = cart.map(item => {
      const key = lineKey(item);
      const variant = [item.size ? `Talle: ${item.size}` : '', item.color ? `Color: ${item.color}` : ''].filter(Boolean).join(' · ');
      return `
      <div class="cart-item" data-key="${key}">
        <a class="cart-item__image" href="producto.html?id=${encodeURIComponent(item.id)}">
          <img src="${imgSrc(item.image)}" alt="${item.name}">
        </a>
        <div class="cart-item__info">
          <p class="cart-item__name"><a href="producto.html?id=${encodeURIComponent(item.id)}">${item.name}</a></p>
          ${variant ? `<p class="cart-item__variant">${variant}</p>` : ''}
          <p class="cart-item__price">${money(item.price)}</p>
          <button class="cart-item__remove" data-remove="${key}" type="button">Quitar</button>
        </div>
        <div class="cart-item__qty">
          <button class="cart-qty__btn" data-qty-dec="${key}" type="button" aria-label="Menos">−</button>
          <input class="cart-qty__input" data-qty-input="${key}" type="number" min="1" max="99" value="${item.quantity}">
          <button class="cart-qty__btn" data-qty-inc="${key}" type="button" aria-label="Más">+</button>
        </div>
        <div class="cart-item__total">${money(item.price * item.quantity)}</div>
      </div>`;
    }).join('');

    const subtotal = LivoraStore.subtotal();
    const ship = shippingFor();
    const hasShip = !!state.selected;
    const min = Number((window.LEVEECEIA_CONFIG || {}).freeShippingMin || 120000);
    subtotalEl.textContent = money(subtotal);
    shippingEl.textContent = hasShip ? (ship === 0 ? 'Gratis' : money(ship)) : 'A calcular';
    totalEl.textContent = money(subtotal + ship);
    if (noteEl) {
      if (hasShip && ship === 0) noteEl.textContent = '¡Tenés envío gratis en esta compra!';
      else if (hasShip && min > 0) noteEl.textContent = `Envío gratis desde ${money(min)}.`;
      else noteEl.textContent = 'Elegí provincia y código postal para calcular el envío.';
    }
  }

  function findByKey(key){ return LivoraStore.getCart().find(x => lineKey(x) === key); }

  itemsEl.addEventListener('click', (e) => {
    const rem = e.target.closest('[data-remove]');
    if (rem) { LivoraStore.removeItem(rem.getAttribute('data-remove')); render(); return; }
    const dec = e.target.closest('[data-qty-dec]');
    if (dec) {
      const key = dec.getAttribute('data-qty-dec');
      const it = findByKey(key); if(!it) return;
      LivoraStore.updateQty(key, Math.max(1, (it.quantity||1)-1)); render(); return;
    }
    const inc = e.target.closest('[data-qty-inc]');
    if (inc) {
      const key = inc.getAttribute('data-qty-inc');
      const it = findByKey(key); if(!it) return;
      LivoraStore.updateQty(key, (it.quantity||1)+1); render(); return;
    }
  });
  itemsEl.addEventListener('change', (e) => {
    const input = e.target.closest('[data-qty-input]');
    if (!input) return;
    LivoraStore.updateQty(input.getAttribute('data-qty-input'), parseInt(input.value,10)||1);
    render();
  });
  if (clearBtn) clearBtn.addEventListener('click', () => { LivoraStore.clear(); state.quote = null; state.selected = null; render(); });
  if (shipCalcBtn) shipCalcBtn.addEventListener('click', fetchQuote);
  if (provinceEl) provinceEl.addEventListener('change', fetchQuote);
  if (postalEl) postalEl.addEventListener('input', () => { clearTimeout(render._t); render._t = setTimeout(fetchQuote, 500); });

  window.addEventListener('livora:cartchange', () => {
    render();
    // Mantener el costo de envío sincronizado con el nuevo subtotal (envío gratis)
    if (state.quote && provinceEl && provinceEl.value) fetchQuote();
  });
  window.addEventListener('livora:config', () => {
    fillProvinces();
    if (provinceEl && provinceEl.value) fetchQuote();
  });

  fillProvinces();
  const stored = readStored();
  if (stored) {
    if (provinceEl && stored.province) provinceEl.value = stored.province;
    if (postalEl && stored.postalCode) postalEl.value = stored.postalCode;
  }
  render();
  if (provinceEl && provinceEl.value) fetchQuote();
})();
