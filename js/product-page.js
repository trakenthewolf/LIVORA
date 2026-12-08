(function(){
  const root = document.getElementById('productDetail');
  if(!root) return;
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const titleEl = document.getElementById('productPageTitle');
  const subEl = document.getElementById('productPageSub');

  function imgSrc(src){ if(!src) return '../assets/images/placeholder-conjunto.svg'; if(/^https?:\/\//.test(src)||src.startsWith('/')) return src; return '../'+src.replace(/^\.\//,''); }

  function render(p){
    document.title = `${p.name} — LIVORA`;
    if(titleEl) titleEl.textContent = p.name;
    if(subEl) subEl.textContent = p.category || 'LIVORA';
    const oos = p.stock <= 0;
    const old = p.oldPrice ? `<span class="product-detail__price-old">${LivoraStore.money(p.oldPrice)}</span>` : '';
    root.innerHTML = `
      <div class="product-detail__grid">
        <div class="product-detail__media">
          <img src="${imgSrc(p.image)}" alt="${p.name}" class="product-detail__image" id="productMainImage">
        </div>
        <div class="product-detail__info">
          <p class="product-detail__category">${p.category || ''}</p>
          <h2 class="product-detail__name">${p.name}</h2>
          <div class="product-detail__price"><span>${LivoraStore.money(p.price)}</span>${old}</div>
          <p class="product-detail__desc">${p.description || ''}</p>
          <p class="product-detail__stock ${oos?'is-out':''}">${oos ? 'Sin stock por el momento' : `Stock disponible: ${p.stock}`}</p>
          <div class="product-detail__qty">
            <label for="qty">Cantidad</label>
            <div class="cart-item__qty">
              <button class="cart-qty__btn" id="qtyDec" type="button">−</button>
              <input class="cart-qty__input" id="qtyInput" type="number" min="1" max="${Math.max(1,p.stock||1)}" value="1">
              <button class="cart-qty__btn" id="qtyInc" type="button">+</button>
            </div>
          </div>
          <div class="product-detail__actions">
            <button class="btn btn--primary" id="addToCartBtn" ${oos?'disabled':''}><span>${oos?'Sin stock':'Agregar al carrito'}</span></button>
            <a class="btn btn--outline" href="carrito.html"><span>Ir al carrito</span></a>
          </div>
          <div class="product-detail__perks">
            <p>Pago seguro con tarjetas</p>
            <p>Envíos a todo el país</p>
            <p>Atención por WhatsApp</p>
          </div>
        </div>
      </div>`;
    const qtyInput = document.getElementById('qtyInput');
    document.getElementById('qtyDec').addEventListener('click', ()=>{ qtyInput.value = Math.max(1,(parseInt(qtyInput.value,10)||1)-1); });
    document.getElementById('qtyInc').addEventListener('click', ()=>{ const max=Math.max(1,p.stock||1); qtyInput.value = Math.min(max,(parseInt(qtyInput.value,10)||1)+1); });
    document.getElementById('addToCartBtn').addEventListener('click', ()=>{
      const qty = Math.max(1, Math.min(Math.max(1,p.stock||1), parseInt(qtyInput.value,10)||1));
      LivoraStore.addItem(p, qty);
    });
  }

  async function load(){
    if(!id){ root.innerHTML = '<p class="products__empty">Producto no encontrado.</p>'; return; }
    try {
      const data = await LivoraStore.api('../api/products/' + encodeURIComponent(id));
      render(data.product);
    } catch(e) {
      // fallback local
      const p = (window.LEVEECEIA_PRODUCTS || window.PRODUCTS || []).find(x=>x.id===id);
      if(p) render({...p, stock:10, active:true, images:[p.image]});
      else root.innerHTML = '<p class="products__empty">No se pudo cargar el producto. Iniciá el servidor para usar la tienda.</p>';
    }
  }
  load();
})();
