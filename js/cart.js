/**
 * LIVORA - Carrito + helpers de tienda (cliente)
 */
const LivoraStore = (() => {
  const CART_KEY = 'livora_cart';

  function getCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); }
    catch { return []; }
  }
  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    window.dispatchEvent(new CustomEvent('livora:cartchange', { detail: { cart } }));
    renderCartBadge();
  }
  function variantKey(item) {
    return [item.id, item.size || '', item.color || ''].join('||');
  }
  function addItem(product, qty = 1, opts = {}) {
    if (isAdmin()) { notify('Estás en modo administrador. La compra está deshabilitada en esta cuenta.', 'warn'); return false; }
    const cart = getCart();
    const size = (opts.size || '').trim();
    const color = (opts.color || '').trim();
    // enforce variant selection when product has options
    const sizes = Array.isArray(product.sizes) ? product.sizes : [];
    const colors = Array.isArray(product.colors) ? product.colors : [];
    if (sizes.length && !size) { notify('Elegí un talle antes de agregar al carrito.', 'warn'); return false; }
    if (colors.length && !color) { notify('Elegí un color antes de agregar al carrito.', 'warn'); return false; }

    const key = variantKey({ id: product.id, size, color });
    const found = cart.find(i => variantKey(i) === key);
    if (found) found.quantity = Math.min(99, (found.quantity || 1) + qty);
    else cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price||0),
      image: (product.images && product.images[0]) || product.image || '',
      quantity: Math.max(1, qty),
      slug: product.slug,
      size,
      color,
      line: product.line || '',
      category: product.category || ''
    });
    saveCart(cart);
    notify(`${product.name}${size ? ` · Talle ${size}` : ''}${color ? ` · ${color}` : ''} se agregó a tu carrito.`, 'success', product);
    return true;
  }
  function updateQty(keyOrId, qty) {
    let cart = getCart();
    const it = cart.find(i => variantKey(i) === keyOrId || i.id === keyOrId);
    if (!it) return;
    it.quantity = Math.max(1, Math.min(99, qty|0));
    saveCart(cart);
  }
  function removeItem(keyOrId) {
    saveCart(getCart().filter(i => !(variantKey(i) === keyOrId || (keyOrId && !String(keyOrId).includes('||') && i.id === keyOrId))));
  }
  function clear() { saveCart([]); }
  function count() { return getCart().reduce((s,i)=>s + (Number(i.quantity)||0), 0); }
  function subtotal() { return getCart().reduce((s,i)=>s + (Number(i.price)||0) * (Number(i.quantity)||0), 0); }

  function money(n) {
    const num = Number(n || 0);
    return num.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
  }

  function escapeHtml(str) {
    return String(str||'').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  }

  function notify(msg, type = 'success', product = null) {
    let el = document.querySelector('.livora-toast');
    if (!el) { el = document.createElement('div'); el.className = 'livora-toast'; document.body.appendChild(el); }
    const img = product ? ((product.images && product.images[0]) || product.image || '') : '';
    const imgSrc = img ? (img.startsWith('http') || img.startsWith('/') ? img : (location.pathname.includes('/pages/') ? '../'+img.replace(/^\.\//,'') : img)) : '';
    el.innerHTML = `
      <div class="livora-toast__inner ${type === 'warn' ? 'is-warn' : ''}">
        ${imgSrc ? `<img class="livora-toast__img" src="${imgSrc}" alt="">` : `<span class="livora-toast__icon">✓</span>`}
        <div class="livora-toast__copy">
          <p class="livora-toast__title">${type === 'warn' ? 'Falta elegir una opción' : 'Agregado al carrito'}</p>
          <p class="livora-toast__msg">${escapeHtml(msg)}</p>
        </div>
        ${isAdmin() ? '' : `<a class="livora-toast__link" href="${location.pathname.includes('/pages/') ? 'carrito.html' : 'pages/carrito.html'}">Ver carrito</a>`}
      </div>`;
    el.classList.add('livora-toast--show');
    clearTimeout(el._t);
    el._t = setTimeout(()=>el.classList.remove('livora-toast--show'), 2800);
  }

  function renderCartBadge() {
    const badges = [
      document.getElementById('cartBadge'),
      ...document.querySelectorAll('[data-cart-count]')
    ].filter(Boolean);
    const n = count();
    badges.forEach(badge => { badge.textContent = n; badge.style.display = n > 0 ? '' : 'none'; });
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers||{}) },
      credentials: 'same-origin',
      ...opts
    });
    const data = await res.json().catch(()=> ({}));
    if (!res.ok) throw new Error(data.error || 'Error en la solicitud');
    return data;
  }

  let _meCache = undefined;
  async function getMe() {
    if (_meCache !== undefined) return _meCache;
    try { const d = await api((location.pathname.includes('/pages/')?'../':'') + 'api/auth/me'); _meCache = d.user; }
    catch { _meCache = null; }
    window.LIVORA_USER = _meCache;
    window.dispatchEvent(new CustomEvent('livora:user', { detail: { user: _meCache } }));
    return _meCache;
  }
  function getCachedUser(){ return _meCache === undefined ? (window.LIVORA_USER || null) : _meCache; }
  function isAdmin(){ const u = getCachedUser(); return !!(u && u.role === 'admin'); }

  window.LivoraStore = { getCart, saveCart, setCart: saveCart, addItem, updateQty, removeItem, clear, count, subtotal, money, api, getMe, getCachedUser, isAdmin, renderCartBadge, updateCartBadges: renderCartBadge, variantKey, notify };
  document.addEventListener('DOMContentLoaded', () => { renderCartBadge(); getMe().then(applyAdminMode).catch(()=>{}); });
  return window.LivoraStore;
})();

function applyAdminMode(user){
  const isAdmin = !!(user && user.role === 'admin');
  document.body.classList.toggle('is-admin', isAdmin);
  // hide cart icon for admin
  document.querySelectorAll('.header__cart-btn, [data-cart-link]').forEach(el => { el.style.display = isAdmin ? 'none' : ''; });
  // show admin link in header actions
  const actions = document.querySelector('.header__actions-right');
  if (actions && isAdmin && !document.getElementById('adminPanelLink')) {
    const base = (window.LEVEECEIA_COMPONENTS && LEVEECEIA_COMPONENTS.getBasePath && LEVEECEIA_COMPONENTS.getBasePath()) || (location.pathname.includes('/pages/') ? '../' : '');
    const a = document.createElement('a');
    a.id = 'adminPanelLink';
    a.className = 'header__admin-link';
    a.href = base + 'pages/admin.html';
    a.innerHTML = '<span class="header__admin-dot"></span>Panel';
    actions.insertBefore(a, actions.firstChild);
  }
  if (!isAdmin) {
    const l = document.getElementById('adminPanelLink'); if (l) l.remove();
  }
  // disable add-to-cart buttons when admin
  if (isAdmin) {
    document.querySelectorAll('[data-add-cart], #addToCartBtn, .product-card__add-cart').forEach(btn => {
      btn.disabled = true;
      btn.setAttribute('aria-disabled','true');
      if (btn.textContent && btn.textContent.toLowerCase().includes('agregar')) btn.textContent = 'Modo administrador';
    });
  }
}
window.addEventListener('livora:user', (e)=> applyAdminMode(e.detail && e.detail.user));
// also re-apply after dynamic DOM updates
const _obs = new MutationObserver(() => { if (window.LivoraStore && window.LivoraStore.isAdmin && window.LivoraStore.isAdmin()) applyAdminMode(window.LivoraStore.getCachedUser()); });
document.addEventListener('DOMContentLoaded', ()=> _obs.observe(document.body, {childList:true, subtree:true}));

// Global add-to-cart for product cards
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-add-cart]');
  if (!btn || btn.disabled) return;
  if (btn.dataset.livoraBound === '1') return;
  // avoid double-fire: mark briefly
  if (btn._livoraAdding) return;
  btn._livoraAdding = true;
  setTimeout(() => { btn._livoraAdding = false; }, 400);
  const id = btn.getAttribute('data-add-cart');
  // Try to find product in page context
  let product = null;
  if (window.__LIVORA_PRODUCTS__) product = window.__LIVORA_PRODUCTS__.find(p => p.id === id);
  if (!product) {
    try {
      const base = document.body.getAttribute('data-base') || (location.pathname.includes('/pages/') ? '../' : '');
      const data = await window.LivoraStore.api(base + 'api/products/' + encodeURIComponent(id));
      product = data.product;
    } catch (err) {
      // fallback from products-data
      const list = window.LEVEECEIA_PRODUCTS || window.PRODUCTS || [];
      product = list.find(p => p.id === id);
    }
  }
  if (!product) return;
  // If product has variants, send to product page instead of blind add
  const hasVariants = (product.sizes && product.sizes.length) || (product.colors && product.colors.length);
  if (hasVariants) {
    const base = location.pathname.includes('/pages/') ? '' : 'pages/';
    window.location.href = `${base}producto.html?id=${encodeURIComponent(product.id)}&select=1`;
    return;
  }
  window.LivoraStore.addItem(product, 1);
});
