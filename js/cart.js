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
  function addItem(product, qty = 1) {
    const cart = getCart();
    const found = cart.find(i => i.id === product.id);
    if (found) found.quantity = Math.min(99, (found.quantity || 1) + qty);
    else cart.push({ id: product.id, name: product.name, price: Number(product.price||0), image: product.image, quantity: Math.max(1, qty), slug: product.slug });
    saveCart(cart);
    notify(`${product.name} se agregó al carrito`);
  }
  function updateQty(id, qty) {
    let cart = getCart();
    const it = cart.find(i => i.id === id);
    if (!it) return;
    it.quantity = Math.max(1, Math.min(99, qty|0));
    saveCart(cart);
  }
  function removeItem(id) {
    saveCart(getCart().filter(i => i.id !== id));
  }
  function clear() { saveCart([]); }
  function count() { return getCart().reduce((s,i)=>s + (Number(i.quantity)||0), 0); }
  function subtotal() { return getCart().reduce((s,i)=>s + (Number(i.price)||0) * (Number(i.quantity)||0), 0); }

  function formatARS(n) {
    const num = Number(n || 0);
    return '$' + num.toLocaleString('es-AR');
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers||{}) },
      credentials: 'same-origin',
      ...opts
    });
    const data = await res.json().catch(()=> ({}));
    if (!res.ok) throw new Error(data.error || 'Error en la solicitud');
    return data;
  }

  async function getMe() {
    try { return (await api('/api/auth/me', { method: 'GET' })).user; }
    catch { return null; }
  }

  function notify(msg) {
    let el = document.querySelector('.livora-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'livora-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('livora-toast--show');
    clearTimeout(el._t);
    el._t = setTimeout(()=> el.classList.remove('livora-toast--show'), 2200);
  }

  function renderCartBadge() {
    const n = count();
    document.querySelectorAll('[data-cart-count]').forEach(el => {
      el.textContent = n;
      el.style.display = n > 0 ? '' : 'none';
    });
  }

  function money(n) { return formatARS(n); }

  return { getCart, saveCart, addItem, updateQty, removeItem, clear, count, subtotal, formatARS, money, api, getMe, notify, renderCartBadge };
})();
window.LivoraStore = LivoraStore;
document.addEventListener('DOMContentLoaded', () => {
  LivoraStore.renderCartBadge();
  // Global add-to-cart buttons (product cards)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add-product]');
    if (!btn) return;
    e.preventDefault();
    const id = btn.getAttribute('data-add-product');
    // try local products, then fetch
    const local = (window.LEVEECEIA_PRODUCTS || window.PRODUCTS || []).find(p => p.id === id);
    if (local) { LivoraStore.addItem({ ...local, stock: local.stock ?? 99 }, 1); return; }
    fetch((window.location.pathname.includes('/pages/') ? '../' : '') + 'api/products/' + encodeURIComponent(id), {credentials:'same-origin'})
      .then(r=>r.json()).then(d=>{ if(d.product) LivoraStore.addItem(d.product, 1); })
      .catch(()=>{});
  });
});
