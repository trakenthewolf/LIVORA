(function () {
  const itemsEl = document.getElementById('cartItems');
  if (!itemsEl) return;
  const subtotalEl = document.getElementById('cartSubtotal');
  const shippingEl = document.getElementById('cartShipping');
  const totalEl = document.getElementById('cartTotal');
  const noteEl = document.getElementById('cartShippingNote');
  const checkoutBtn = document.getElementById('cartCheckoutBtn');
  const clearBtn = document.getElementById('cartClear');

  function imgSrc(src) {
    if (!src) return '../assets/images/placeholder-conjunto.svg';
    if (/^https?:\/\//.test(src) || src.startsWith('/')) return src;
    return '../' + src.replace(/^\.\//, '');
  }

  function shippingFor(subtotal) {
    const min = Number(LEVEECEIA_CONFIG.freeShippingMin || 120000);
    const flat = Number(LEVEECEIA_CONFIG.shippingFlat || 6000);
    if (subtotal <= 0) return 0;
    if (subtotal >= min) return 0;
    return flat;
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
      subtotalEl.textContent = LivoraStore.money(0);
      shippingEl.textContent = LivoraStore.money(0);
      totalEl.textContent = LivoraStore.money(0);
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
          <p class="cart-item__price">${LivoraStore.money(item.price)}</p>
          <button class="cart-item__remove" data-remove="${key}" type="button">Quitar</button>
        </div>
        <div class="cart-item__qty">
          <button class="cart-qty__btn" data-qty-dec="${key}" type="button" aria-label="Menos">−</button>
          <input class="cart-qty__input" data-qty-input="${key}" type="number" min="1" max="99" value="${item.quantity}">
          <button class="cart-qty__btn" data-qty-inc="${key}" type="button" aria-label="Más">+</button>
        </div>
        <div class="cart-item__total">${LivoraStore.money(item.price * item.quantity)}</div>
      </div>`;
    }).join('');

    const subtotal = LivoraStore.subtotal();
    const ship = shippingFor(subtotal);
    const min = Number(LEVEECEIA_CONFIG.freeShippingMin || 120000);
    subtotalEl.textContent = LivoraStore.money(subtotal);
    shippingEl.textContent = ship === 0 ? 'Gratis' : LivoraStore.money(ship);
    totalEl.textContent = LivoraStore.money(subtotal + ship);
    if (noteEl) {
      if (ship === 0) noteEl.textContent = '¡Tenés envío gratis en esta compra!';
      else noteEl.textContent = `Te faltan ${LivoraStore.money(Math.max(0, min - subtotal))} para envío gratis.`;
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
  if (clearBtn) clearBtn.addEventListener('click', () => { LivoraStore.clear(); render(); });
  window.addEventListener('livora:cartchange', render);
  render();
})();
