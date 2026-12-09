/**
 * LIVORA - Products & Quick View
 */
function initProducts() {
  if (!window._livoraQuickViewInit) {
    initQuickView();
    window._livoraQuickViewInit = true;
  }
  initHomeProducts();
  initCategoryFilters();
}

function initHomeProducts() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  const basePath = document.body.dataset.base || '';
  const products = LEVEECEIA_PRODUCTS.slice(0, 4);
  grid.innerHTML = products.map(p => renderProductCard(p, basePath, { hidePrices: true })).join('');
}

function initQuickView() {
  let modal = document.getElementById('quickViewModal');

  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'quickViewModal';
    modal.className = 'quick-view-modal';
    modal.innerHTML = `
      <div class="quick-view-modal__backdrop" id="quickViewBackdrop"></div>
      <div class="quick-view-modal__content" id="quickViewContent"></div>
    `;
    document.body.appendChild(modal);
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-quick-view]');
    if (btn) {
      e.preventDefault();
      const product = getProductById(btn.dataset.quickView);
      if (product) openQuickView(product);
    }
  });

  modal.querySelector('#quickViewBackdrop')?.addEventListener('click', closeQuickView);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeQuickView();
  });
}

function openQuickView(product) {
  const modal = document.getElementById('quickViewModal');
  const content = document.getElementById('quickViewContent');
  if (!modal || !content) return;

  const basePath = document.body.dataset.base || '';
  const oldPriceHTML = product.oldPrice
    ? `<span class="quick-view-modal__price quick-view-modal__price--old">${formatPrice(product.oldPrice)}</span>`
    : '';
  const priceHTML = `<span class="quick-view-modal__price">${formatPrice(product.price)}</span>`;
  const discountHTML = (product.oldPrice && Number(product.oldPrice) > Number(product.price)) ? `<span class="product-detail__discount" style="position:static;margin-left:.5rem;">-${Math.round((1-(Number(product.price)/Number(product.oldPrice)))*100)}%</span>` : '';
  const consultLabel = typeof t === 'function' ? t('consultWhatsAppBtn') : 'Consultar por WhatsApp';
  const catalogLabel = typeof t === 'function' ? t('viewInCatalogBtn') : 'Ver en la tienda';
  const waNum = (LEVEECEIA_CONFIG && LEVEECEIA_CONFIG.whatsapp ? String(LEVEECEIA_CONFIG.whatsapp).replace(/[^0-9]/g,'') : '5492617581821');
  const waLink = `https://wa.me/${waNum}?text=${encodeURIComponent('Hola! Quiero consultar por: ' + product.name)}`;
  const base = (window.LEVEECEIA_COMPONENTS && LEVEECEIA_COMPONENTS.getBasePath && LEVEECEIA_COMPONENTS.getBasePath()) || (window.location.pathname.includes('/pages/') ? '../' : '');
  const mlRaw = (typeof LEVEECEIA_CONFIG !== 'undefined' && (LEVEECEIA_CONFIG.mercadoLibreUrl || LEVEECEIA_CONFIG.catalogUrl)) || 'pages/tienda.html';
  const mlUrl = mlRaw.startsWith('http') ? mlRaw : (base + mlRaw.replace(/^\/+/, ''));
  const hasCart = typeof window.LivoraStore !== 'undefined';
  const ctaHTML = product.consultWhatsApp
    ? `<a href="${waLink}" class="btn btn--primary" target="_blank" rel="noopener"><span>${consultLabel}</span></a>`
    : (hasCart
        ? `<button class="btn btn--primary" id="qvAddCartBtn" type="button"><span>Agregar al carrito</span></button>`
        : `<a href="${mlUrl}" class="btn btn--primary" ${mlUrl.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}><span>${catalogLabel}</span></a>`);

  content.innerHTML = `
    <button class="quick-view-modal__close" id="quickViewClose" aria-label="Cerrar">
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
      </svg>
    </button>
    <div class="quick-view-modal__image">
      <img src="${basePath}${product.image}" alt="${product.name}">
    </div>
    <div class="quick-view-modal__details">
      <p class="quick-view-modal__category">${product.category}</p>
      <h2 class="quick-view-modal__title">${product.name}</h2>
      <div class="quick-view-modal__prices">
        ${oldPriceHTML}
        ${priceHTML}
        ${discountHTML}
      </div>
      <p class="quick-view-modal__desc">${product.description}</p>
      <div class="quick-view-modal__actions">
        ${ctaHTML}
      </div>
    </div>
  `;

  document.getElementById('quickViewClose')?.addEventListener('click', closeQuickView);
  const qvAdd = document.getElementById('qvAddCartBtn');
  if (qvAdd && typeof window.LivoraStore !== 'undefined') {
    qvAdd.addEventListener('click', () => {
      const hasVariants = (product.sizes && product.sizes.length) || (product.colors && product.colors.length);
      if (hasVariants) {
        const base = window.location.pathname.includes('/pages/') ? '' : 'pages/';
        window.location.href = `${base}producto.html?id=${encodeURIComponent(product.id)}&select=1`;
        return;
      }
      window.LivoraStore.addItem(product, 1);
    });
  }
  modal.classList.add('quick-view-modal--open');
  document.body.style.overflow = 'hidden';
}

function closeQuickView() {
  const modal = document.getElementById('quickViewModal');
  if (!modal) return;
  modal.classList.remove('quick-view-modal--open');
  document.body.style.overflow = '';
}

let _currentLineFilter = 'all';

function initCategoryPage(category) {
  const basePath = document.body.dataset.base || '../';
  const urlLine = new URLSearchParams(window.location.search).get('line');
  _currentLineFilter = urlLine || 'all';
  renderCategoryProducts(basePath);
  syncFilterUI();
}

function renderCategoryProducts(basePath) {
  const products = getProductsByLine(_currentLineFilter);
  const hidePrices = false; // show prices for new arrivals across categories
  renderProductGrid('categoryProductsGrid', products, basePath, { hidePrices });
  const countEl = document.getElementById('categoryCount');
  if (countEl) {
    const label = typeof t === 'function' ? t('productsCount') : 'productos';
    countEl.textContent = `${products.length} ${label}`;
  }
}

function initCategoryFilters() {
  const bar = document.getElementById('categoryFilters');
  if (!bar || bar.dataset.bound) return;
  bar.dataset.bound = '1';
  bar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter-line]');
    if (!btn) return;
    _currentLineFilter = btn.dataset.filterLine;
    const url = new URL(window.location.href);
    if (_currentLineFilter === 'all') url.searchParams.delete('line');
    else url.searchParams.set('line', _currentLineFilter);
    window.history.replaceState({}, '', url);
    syncFilterUI();
    renderCategoryProducts(document.body.dataset.base || '../');
  });
}

function syncFilterUI() {
  const bar = document.getElementById('categoryFilters');
  if (!bar) return;
  bar.querySelectorAll('[data-filter-line]').forEach(btn => {
    const active = btn.dataset.filterLine === _currentLineFilter;
    btn.classList.toggle('category-filters__btn--active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}
