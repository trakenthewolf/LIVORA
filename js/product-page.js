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
    if(subEl) subEl.textContent = [p.category, p.subcategory].filter(Boolean).join(' · ') || 'LIVORA';
    const images = (p.images && p.images.length ? p.images : [p.image]).filter(Boolean);
    const oos = Number(p.stock) <= 0;
    const old = p.oldPrice ? `<span class="product-detail__price-old">${LivoraStore.money(p.oldPrice)}</span>` : '';
    const discount = (p.oldPrice && Number(p.oldPrice) > Number(p.price)) ? `<span class="product-detail__discount">-${Math.round((1 - (Number(p.price)/Number(p.oldPrice))) * 100)}%</span>` : '';
    const sizes = Array.isArray(p.sizes) ? p.sizes : [];
    const colors = Array.isArray(p.colors) ? p.colors : [];

    root.innerHTML = `
      <div class="product-detail__grid">
        <div class="product-detail__media">
          <div class="product-detail__gallery">
            <div class="product-detail__mainimg">
              ${p.badge ? `<span class="product-detail__badge">${p.badge}</span>` : ''}
              ${discount}
              <img src="${imgSrc(images[0])}" alt="${p.name}" class="product-detail__image" id="productMainImage" decoding="async" fetchpriority="high">
            </div>
            ${images.length > 1 ? `
            <div class="product-detail__thumbs" id="productThumbs">
              ${images.map((src, i) => `
                <button class="product-detail__thumb ${i===0?'is-active':''}" data-img="${imgSrc(src)}" aria-label="Ver foto ${i+1}">
                  <img src="${imgSrc(src)}" alt="${p.name} ${i+1}" loading="lazy" decoding="async">
                </button>`).join('')}
            </div>` : ''}
          </div>
        </div>
        <div class="product-detail__info">
          <p class="product-detail__category">${[p.category, p.subcategory].filter(Boolean).join(' · ')}</p>
          <h2 class="product-detail__name">${p.name}</h2>
          <div class="product-detail__price"><span>${LivoraStore.money(p.price)}</span>${old}</div>
          <p class="product-detail__desc">${p.description || ''}</p>

          ${sizes.length ? `
          <div class="product-option">
            <p class="product-option__label">Talle <span id="selectedSizeLabel" class="product-option__value"></span></p>
            <div class="product-option__choices" id="sizeChoices">
              ${sizes.map(s => `<button type="button" class="option-pill" data-size="${s}">${s}</button>`).join('')}
            </div>
          </div>` : ''}

          ${colors.length ? `
          <div class="product-option">
            <p class="product-option__label">Color <span id="selectedColorLabel" class="product-option__value"></span></p>
            <div class="product-option__choices product-option__choices--colors" id="colorChoices">
              ${colors.map(c => `
                <button type="button" class="color-pill ${c.hex ? '' : 'color-pill--text'}" data-color="${c.name}" title="${c.name}">
                  ${c.hex ? `<span class="color-pill__dot" style="background:${c.hex}"></span>` : ''}
                  <span class="color-pill__name">${c.name}</span>
                </button>`).join('')}
            </div>
          </div>` : ''}

          ${oos ? '<p class="product-detail__stock is-out">Sin stock por el momento</p>' : ''}

          <div class="product-detail__qty">
            <label for="qty">Cantidad</label>
            <div class="cart-item__qty">
              <button class="cart-qty__btn" id="qtyDec" type="button" aria-label="Menos">−</button>
              <input class="cart-qty__input" id="qtyInput" type="number" min="1" max="${Math.max(1,p.stock||1)}" value="1">
              <button class="cart-qty__btn" id="qtyInc" type="button" aria-label="Más">+</button>
            </div>
          </div>

          <p class="form-error" id="variantError" style="display:none"></p>

          <div class="product-detail__actions">
            <button class="btn btn--primary" id="addToCartBtn" ${oos?'disabled':''}><span>${oos?'Sin stock':'Agregar al carrito'}</span></button>
            <a class="btn btn--outline" href="carrito.html"><span>Ir al carrito</span></a>
          </div>
          <div class="product-detail__perks">
            <p>Pago seguro con tarjetas (Mercado Pago)</p>
            <p>Envíos a todo el país</p>
            <p>Atención personalizada por WhatsApp</p>
          </div>
        </div>
      </div>`;

    // gallery
    const mainImg = document.getElementById('productMainImage');
    root.querySelectorAll('[data-img]').forEach(btn => {
      btn.addEventListener('click', () => {
        root.querySelectorAll('.product-detail__thumb').forEach(b=>b.classList.remove('is-active'));
        btn.classList.add('is-active');
        mainImg.src = btn.getAttribute('data-img');
      });
    });

    // variants
    let selectedSize = '';
    let selectedColor = '';
    const errEl = document.getElementById('variantError');
    const showErr = (m)=>{ errEl.textContent=m; errEl.style.display='block'; };
    const clearErr = ()=>{ errEl.textContent=''; errEl.style.display='none'; };

    root.querySelectorAll('[data-size]').forEach(btn => {
      btn.addEventListener('click', () => {
        root.querySelectorAll('[data-size]').forEach(b=>b.classList.remove('is-active'));
        btn.classList.add('is-active');
        selectedSize = btn.getAttribute('data-size');
        const lab = document.getElementById('selectedSizeLabel'); if(lab) lab.textContent = selectedSize;
        clearErr();
      });
    });
    root.querySelectorAll('[data-color]').forEach(btn => {
      btn.addEventListener('click', () => {
        root.querySelectorAll('[data-color]').forEach(b=>b.classList.remove('is-active'));
        btn.classList.add('is-active');
        selectedColor = btn.getAttribute('data-color');
        const lab = document.getElementById('selectedColorLabel'); if(lab) lab.textContent = selectedColor;
        clearErr();
      });
    });

    // qty
    const qtyInput = document.getElementById('qtyInput');
    document.getElementById('qtyDec').addEventListener('click', ()=>{ qtyInput.value = Math.max(1,(parseInt(qtyInput.value,10)||1)-1); });
    document.getElementById('qtyInc').addEventListener('click', ()=>{ const max=Math.max(1,p.stock||1); qtyInput.value = Math.min(max,(parseInt(qtyInput.value,10)||1)+1); });

    document.getElementById('addToCartBtn').addEventListener('click', ()=>{
      if (sizes.length && !selectedSize) return showErr('Por favor elegí un talle.');
      if (colors.length && !selectedColor) return showErr('Por favor elegí un color.');
      const qty = Math.max(1, Math.min(Math.max(1,p.stock||1), parseInt(qtyInput.value,10)||1));
      LivoraStore.addItem(p, qty, { size: selectedSize, color: selectedColor });
    });

    // If came from "add to cart" and needs selection, scroll to options
    if (params.get('select') === '1' && (sizes.length || colors.length)) {
      const opt = root.querySelector('.product-option');
      if (opt) opt.scrollIntoView({behavior:'smooth', block:'center'});
    }
  }

  async function load(){
    if(!id){ root.innerHTML = '<p class="products__empty">Producto no encontrado.</p>'; return; }
    try {
      const data = await LivoraStore.api('../api/products/' + encodeURIComponent(id));
      render(data.product);
    } catch(e) {
      const p = (window.LEVEECEIA_PRODUCTS || window.PRODUCTS || []).find(x=>x.id===id);
      if(p) render({...p, stock:10, active:true, images:[p.image], sizes:[], colors:[], subcategory:''});
      else root.innerHTML = '<p class="products__empty">No se pudo cargar el producto. Iniciá el servidor para usar la tienda.</p>';
    }
  }
  load();
})();
