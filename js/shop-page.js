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

  function card(p, index) {
    const price = LivoraStore.money(p.price);
    const old = p.oldPrice ? `<span class="product-card__price--old">${LivoraStore.money(p.oldPrice)}</span>` : '';
    const discount = (p.oldPrice && Number(p.oldPrice) > Number(p.price))
      ? `<span class="product-card__discount">-${Math.round((1 - (Number(p.price) / Number(p.oldPrice))) * 100)}%</span>`
      : '';
    const badgeClass = p.badge === 'Oferta' ? 'product-card__badge--sale' : '';
    const badge = p.badge ? `<span class="product-card__badge ${badgeClass}">${p.badge}</span>` : '';
    const oos = p.stock <= 0 ? `<span class="product-card__badge product-card__badge--oos">Sin stock</span>` : '';
    const img = (p.images && p.images[0]) || p.image;
    const category = [p.category, p.subcategory].filter(Boolean).join(' · ');
    const delay = Math.min(index, 8) * 0.05;

    return `
      <article class="product-card reveal visible" data-product-id="${p.id}" style="transition-delay:${delay}s">
        <div class="product-card__media">
          ${badge}${discount}${oos}
          <a href="producto.html?id=${encodeURIComponent(p.id)}" class="product-card__image-link" aria-label="Ver ${p.name}">
            <img class="product-card__image" decoding="async" src="${imgSrc(img)}" alt="${p.name}" loading="lazy" decoding="async">
          </a>
          <div class="product-card__overlay">
            <a class="product-card__quick-view" href="producto.html?id=${encodeURIComponent(p.id)}">Ver producto</a>
          </div>
        </div>
        <div class="product-card__info">
          <p class="product-card__category">${category || 'LIVORA'}</p>
          <h3 class="product-card__name"><a href="producto.html?id=${encodeURIComponent(p.id)}">${p.name}</a></h3>
          <div class="product-card__prices">
            ${old}
            <span class="product-card__price">${price}</span>
          </div>
          <button class="product-card__catalog-link" data-add-cart="${p.id}" ${p.stock <= 0 ? 'disabled' : ''} type="button">
            ${p.stock <= 0 ? 'Sin stock' : 'Agregar al carrito →'}
          </button>
        </div>
      </article>`;
  }

  function render() {
    let items = all.slice();
    if (activeLine !== 'all') items = items.filter(p => p.line === activeLine);
    if (q) {
      const s = q.toLowerCase();
      items = items.filter(p =>
        (p.name || '').toLowerCase().includes(s) ||
        (p.description || '').toLowerCase().includes(s) ||
        (p.category || '').toLowerCase().includes(s) ||
        (p.subcategory || '').toLowerCase().includes(s)
      );
    }
    if (countEl) countEl.textContent = `${items.length} producto${items.length === 1 ? '' : 's'}`;
    if (!items.length) {
      grid.innerHTML = `
        <div class="shop-empty">
          <p class="shop-empty__eyebrow">Sin resultados</p>
          <p class="shop-empty__title">No encontramos lo que buscás</p>
          <p class="shop-empty__text">Probá con otra palabra o explorá todas las categorías.</p>
          <button class="btn btn--outline" id="shopClearFilters" type="button"><span>Ver todo</span></button>
        </div>`;
      const clear = document.getElementById('shopClearFilters');
      if (clear) clear.addEventListener('click', () => {
        q = '';
        activeLine = 'all';
        if (searchEl) searchEl.value = '';
        if (filters) filters.querySelectorAll('.shop-filter').forEach(b => b.classList.toggle('is-active', b.getAttribute('data-line') === 'all'));
        render();
      });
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
        all = (window.LEVEECEIA_PRODUCTS || window.PRODUCTS).map(p => ({ ...p, image: p.image, images: [p.image], active: true, stock: 10, sizes: [], colors: [], subcategory: '' }));
        window.__LIVORA_PRODUCTS__ = all;
      } else {
        grid.innerHTML = `<div class="shop-empty"><p class="shop-empty__title">No se pudieron cargar los productos</p><p class="shop-empty__text">Iniciá el servidor para usar la tienda.</p></div>`;
        return;
      }
    }
    render();
  }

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
    if (btn) { filters.querySelectorAll('.shop-filter').forEach(b => b.classList.remove('is-active')); btn.classList.add('is-active'); }
  }

  load();
})();
