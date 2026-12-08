/**
 * Tienda LIVORA - lista productos desde API y permite agregar al carrito
 */
(function () {
  const grid = document.getElementById('shopGrid');
  if (!grid) return;

  const countEl = document.getElementById('shopCount');
  const searchEl = document.getElementById('shopSearch');
  const filters = document.getElementById('shopFilters');
  let all = [];
  let activeLine = 'all';
  let q = '';

  function imgSrc(src) {
    if (!src) return '../assets/images/placeholder-conjunto.svg';
    if (/^https?:\/\//.test(src) || src.startsWith('/')) return src;
    return '../' + src.replace(/^\.\//, '');
  }

  function card(p) {
    const price = LivoraStore.money(p.price);
    const old = p.oldPrice ? `<span class="product-card__price-old">${LivoraStore.money(p.oldPrice)}</span>` : '';
    const discount = (p.oldPrice && Number(p.oldPrice) > Number(p.price)) ? `<span class="product-card__discount">-${Math.round((1 - (Number(p.price)/Number(p.oldPrice)))*100)}%</span>` : '';
    const badge = p.badge ? `<span class="product-card__badge">${p.badge}</span>` : '';
    const oos = p.stock <= 0 ? `<span class="product-card__badge product-card__badge--oos">Sin stock</span>` : '';
    const img = (p.images && p.images[0]) || p.image;
    return `
      <article class="product-card reveal visible">
        <div class="product-card__image">
          <a href="producto.html?id=${encodeURIComponent(p.id)}" class="product-card__image-link">
            <img src="${imgSrc(img)}" alt="${p.name}" loading="lazy">
          </a>
          ${badge}${discount}${oos}
          <div class="product-card__actions">
            <button class="product-card__action-btn" data-add-cart="${p.id}" ${p.stock<=0?'disabled':''} aria-label="Agregar al carrito">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"/></svg>
            </button>
          </div>
        </div>
        <div class="product-card__info">
          <p class="product-card__category">${[p.category, p.subcategory].filter(Boolean).join(' · ')}</p>
          <h3 class="product-card__name"><a href="producto.html?id=${encodeURIComponent(p.id)}">${p.name}</a></h3>
          <div class="product-card__price"><span>${price}</span>${old}</div>
          <div class="product-card__buy">
            <button class="btn btn--primary btn--sm" data-add-cart="${p.id}" ${p.stock<=0?'disabled':''}><span>${p.stock<=0?'Sin stock':'Agregar al carrito'}</span></button>
          </div>
        </div>
      </article>`;
  }

  function render() {
    let items = all.slice();
    if (activeLine !== 'all') items = items.filter(p => p.line === activeLine);
    if (q) {
      const s = q.toLowerCase();
      items = items.filter(p => (p.name||'').toLowerCase().includes(s) || (p.description||'').toLowerCase().includes(s) || (p.category||'').toLowerCase().includes(s) || (p.subcategory||'').toLowerCase().includes(s));
    }
    if (countEl) countEl.textContent = `${items.length} producto${items.length === 1 ? '' : 's'}`;
    if (!items.length) {
      grid.innerHTML = `<p class="products__empty">No encontramos productos para esta búsqueda.</p>`;
      return;
    }
    grid.innerHTML = items.map(card).join('');
  }

  async function load() {
    try {
      const data = await LivoraStore.api('../api/products');
      all = data.products || [];
      window.__LIVORA_PRODUCTS__ = all;
    } catch (e) {
      // fallback to local PRODUCTS if server not running
      if (window.LEVEECEIA_PRODUCTS || window.PRODUCTS) {
        all = (window.LEVEECEIA_PRODUCTS || window.PRODUCTS).map(p => ({ ...p, image: p.image, images:[p.image], active:true, stock: 10, sizes:[], colors:[], subcategory:'' }));
        window.__LIVORA_PRODUCTS__ = all;
      } else {
        grid.innerHTML = `<p class="products__empty">No se pudieron cargar los productos. Iniciá el servidor para usar la tienda.</p>`;
        return;
      }
    }
    render();
  }

  // add-to-cart is handled globally by js/cart.js (supports variants/redirect).
  // Keep local product cache for it.
  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add-cart]');
    if (!btn) return;
    // let global handler run once; prevent this from also running if other listeners exist
    btn.dataset.livoraHandled = 'shop';
  }, { capture: true });

  if (filters) {
    filters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-line]');
      if (!btn) return;
      filters.querySelectorAll('.shop-filter').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeLine = btn.getAttribute('data-line');
      render();
    });
  }
  if (searchEl) {
    searchEl.addEventListener('input', (e) => { q = e.target.value.trim(); render(); });
  }

  // URL prefilter ?line=lenceria
  const params = new URLSearchParams(window.location.search);
  const line = params.get('line');
  if (line) {
    activeLine = line;
    const btn = filters && filters.querySelector(`[data-line="${CSS.escape(line)}"]`);
    if (btn) { filters.querySelectorAll('.shop-filter').forEach(b=>b.classList.remove('is-active')); btn.classList.add('is-active'); }
  }

  load();
})();
