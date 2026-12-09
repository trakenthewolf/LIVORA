/**
 * LEVEECEIA - Main JavaScript
 */
document.addEventListener('DOMContentLoaded', () => {
  const activePage = document.body.dataset.page || '';
  LEVEECEIA_COMPONENTS.init(activePage);

  initHeader();
  initMobileMenu();
  initNewsletter();
  initLazyLoad();
  initCatalogLinks();
  initStoreBanners();
  // config may load async; re-apply a few times so saved admin settings (WhatsApp/redes) win over defaults
  syncStoreLinks();
  [200, 600, 1200, 2500, 5000].forEach(ms => setTimeout(() => { syncStoreLinks(); initCatalogLinks(); }, ms));
  // if config was already loaded before this listener attached, apply it now
  if (window.__LIVORA_CONFIG_LOADED__ && window.LEVEECEIA_CONFIG) { syncStoreLinks(); initCatalogLinks(); }
  window.addEventListener('livora:config', () => {
    syncStoreLinks();
    initCatalogLinks();
    // re-render dynamic product cards so WhatsApp links use saved number
    if (typeof initProducts === 'function') { try { initProducts(); } catch(e){} }
  });

  if (typeof initScrollAnimations === 'function') initScrollAnimations();
  if (typeof initDarkMode === 'function') initDarkMode();
  if (typeof initI18n === 'function') initI18n();
  if (typeof initProducts === 'function') initProducts();
  if (typeof initFAQ === 'function') initFAQ();

  window.addEventListener('livora:localechange', () => {
    if (typeof initProducts === 'function') initProducts();
    if (document.body.dataset.page === 'nueva-coleccion' && typeof renderCategoryProducts === 'function') {
      renderCategoryProducts(document.body.dataset.base || '../');
    }
  });
});

function initHeader() {
  const header = document.getElementById('header');
  if (!header) return;

  let lastScroll = 0;
  window.addEventListener('scroll', () => {
    const currentScroll = window.pageYOffset;
    if (currentScroll > 50) {
      header.classList.add('header--scrolled');
    } else {
      header.classList.remove('header--scrolled');
    }
    lastScroll = currentScroll;
  }, { passive: true });
}

function initMobileMenu() {
  const toggle = document.getElementById('menuToggle');
  const nav = document.getElementById('mainNav');
  const mobileCatalog = nav?.querySelector('.header__mobile-catalog');

  if (!toggle || !nav) return;

  if (window.innerWidth <= 768 && mobileCatalog) {
    mobileCatalog.style.display = 'block';
  }

  toggle.addEventListener('click', () => {
    toggle.classList.toggle('header__menu-toggle--open');
    nav.classList.toggle('header__nav--open');
    document.body.style.overflow = nav.classList.contains('header__nav--open') ? 'hidden' : '';
  });

  nav.querySelectorAll('.header__nav-link').forEach(link => {
    link.addEventListener('click', () => {
      toggle.classList.remove('header__menu-toggle--open');
      nav.classList.remove('header__nav--open');
      document.body.style.overflow = '';
    });
  });
}

function initNewsletter() {
  const form = document.getElementById('newsletterForm');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = form.querySelector('input[type="email"]');
    if (email && email.value) {
      form.closest('.newsletter').classList.add('newsletter--success');
    }
  });
}

function initLazyLoad() {
  const images = document.querySelectorAll('img[loading="lazy"]');
  images.forEach(img => {
    if (img.complete) {
      img.classList.add('loaded');
    } else {
      img.addEventListener('load', () => img.classList.add('loaded'));
    }
  });
}

function initCatalogLinks() {
  const base = (window.LEVEECEIA_COMPONENTS && LEVEECEIA_COMPONENTS.getBasePath && LEVEECEIA_COMPONENTS.getBasePath()) || (window.location.pathname.includes('/pages/') ? '../' : '');
  const raw = (typeof LEVEECEIA_CONFIG !== 'undefined' && (LEVEECEIA_CONFIG.mercadoLibreUrl || LEVEECEIA_CONFIG.catalogUrl)) || 'pages/tienda.html';
  const ml = raw.startsWith('http') ? raw : (base + raw.replace(/^\/+/, ''));
  document.querySelectorAll('[data-catalog]').forEach(el => {
    el.href = ml;
    if (ml.startsWith('http')) { el.target = '_blank'; el.rel = 'noopener'; }
    else { el.removeAttribute('target'); el.removeAttribute('rel'); }
  });
  const waNum = (typeof LEVEECEIA_CONFIG !== 'undefined' && LEVEECEIA_CONFIG.whatsapp) ? String(LEVEECEIA_CONFIG.whatsapp).replace(/[^0-9]/g,'') : '';
  const wa = document.getElementById('categoryWhatsApp');
  if (wa && waNum) {
    wa.href = `https://wa.me/${waNum}?text=${encodeURIComponent('Hola! Quiero consultar por los accesorios de LIVORA')}`;
  }
  const wa2 = document.getElementById('categoryWhatsApp2');
  if (wa2 && waNum) {
    wa2.href = `https://wa.me/${waNum}?text=${encodeURIComponent('Hola! Quiero consultar por los nuevos ingresos de LIVORA')}`;
  }
  const waHome = document.getElementById('homeWhatsApp');
  if (waHome && waNum) {
    waHome.href = `https://wa.me/${waNum}?text=${encodeURIComponent('Hola! Quiero hacer una consulta sobre los productos LIVORA')}`;
  }
  const waAmb = document.getElementById('ambassadorsWhatsApp');
  if (waAmb && waNum) {
    waAmb.href = `https://wa.me/${waNum}?text=${encodeURIComponent('Hola! Quiero ser embajadora de LIVORA')}`;
  }
}

function initFAQ() {
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item => {
    const question = item.querySelector('.faq-item__question');
    if (!question) return;
    question.addEventListener('click', () => {
      const isOpen = item.classList.contains('faq-item--open');
      faqItems.forEach(i => i.classList.remove('faq-item--open'));
      if (!isOpen) item.classList.add('faq-item--open');
    });
  });
}

function renderProductCard(product, basePath = '', options = {}) {
  const { hidePrices = false } = options;
  const imagePath = basePath + product.image;
  const badgeClass = product.badge === 'Oferta' ? 'product-card__badge--sale' : (product.badge === 'Hecho a mano' || product.badge === 'A pedido' || product.badge === 'Pieza única' ? 'product-card__badge--art' : '');
  const badgeHTML = product.badge
    ? `<span class="product-card__badge ${badgeClass}">${product.badge}</span>`
    : '';
  const hasDiscount = product.oldPrice && Number(product.oldPrice) > Number(product.price);
  const discountHTML = (!hidePrices && hasDiscount)
    ? `<span class="product-card__badge product-card__badge--discount">-${Math.round((1 - (Number(product.price)/Number(product.oldPrice))) * 100)}%</span>`
    : '';
  const quickViewLabel = typeof t === 'function' ? t('quickView') : 'Vista rápida';
  const catalogLabel = typeof t === 'function' ? t('viewInCatalog') : 'Ver en la tienda →';
  const consultLabel = typeof t === 'function' ? t('consultWhatsApp') : 'Consultar por WhatsApp →';
  const oldPriceHTML = !hidePrices && product.oldPrice
    ? `<span class="product-card__price--old">${formatPrice(product.oldPrice)}</span>`
    : '';
  const pricesHTML = hidePrices ? '' : `
        <div class="product-card__prices">
          ${oldPriceHTML}
          <span class="product-card__price">${formatPrice(product.price)}</span>
        </div>`;
  const waLink = `https://wa.me/${LEVEECEIA_CONFIG.whatsapp}?text=${encodeURIComponent('Hola! Quiero consultar por: ' + product.name)}`;
  const base = (window.LEVEECEIA_COMPONENTS && LEVEECEIA_COMPONENTS.getBasePath && LEVEECEIA_COMPONENTS.getBasePath()) || (window.location.pathname.includes('/pages/') ? '../' : '');
  const mlRaw = (typeof LEVEECEIA_CONFIG !== 'undefined' && (LEVEECEIA_CONFIG.mercadoLibreUrl || LEVEECEIA_CONFIG.catalogUrl)) || 'pages/tienda.html';
  const mlUrl = mlRaw.startsWith('http') ? mlRaw : (base + mlRaw.replace(/^\/+/, ''));
  const hasCart = typeof window.LivoraStore !== 'undefined';
  const ctaHTML = product.consultWhatsApp
    ? `<a href="${waLink}" class="product-card__catalog-link" target="_blank" rel="noopener">${consultLabel}</a>`
    : (hasCart
        ? `<button class="product-card__catalog-link product-card__add-cart" data-add-cart="${product.id}" type="button">Agregar al carrito</button>`
        : `<a href="${mlUrl}" class="product-card__catalog-link" data-catalog ${mlUrl.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}>${catalogLabel}</a>`);

  return `
    <article class="product-card reveal" data-product-id="${product.id}" data-line="${product.line || ''}">
      <div class="product-card__media">
        ${badgeHTML}
        ${discountHTML}
        <img class="product-card__image" decoding="async" src="${imagePath}" alt="${product.name}" loading="lazy" decoding="async">
        <div class="product-card__overlay">
          <button class="product-card__quick-view" data-quick-view="${product.id}">${quickViewLabel}</button>
        </div>
      </div>
      <div class="product-card__info">
        <p class="product-card__category">${product.category}</p>
        <h3 class="product-card__name">${product.name}</h3>
        ${pricesHTML}
        ${ctaHTML}
      </div>
    </article>
  `;
}

function renderProductGrid(containerId, products, basePath = '', options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (!products || products.length === 0) {
    const emptyMsg = typeof t === 'function' ? t('noProducts') : 'No hay productos en esta categoría por el momento.';
    container.innerHTML = `<p class="products__empty">${emptyMsg}</p>`;
    return;
  }
  container.innerHTML = products.map(p => renderProductCard(p, basePath, options)).join('');
  if (typeof initScrollAnimations === 'function') initScrollAnimations();
}


function applyAdminStoreMode() {
  const user = window.LIVORA_USER;
  const isAdmin = !!(user && user.role === 'admin');
  document.body.classList.toggle('is-admin', isAdmin);
  if (isAdmin) {
    document.querySelectorAll('[data-add-cart], .product-card__add-cart, #addToCartBtn').forEach(el => {
      if (el.tagName === 'BUTTON') { el.disabled = true; el.title = 'Modo administrador: la compra está deshabilitada'; el.style.opacity = '.55'; }
    });
    // cart/checkout pages: show admin notice
    const cartMain = document.querySelector('[data-cart-page], .cart-page, #cartItems');
    const checkoutMain = document.querySelector('[data-checkout-page], .checkout-page, #checkoutForm');
    if (cartMain || checkoutMain) {
      const target = document.querySelector('.page-content .container') || document.querySelector('main');
      if (target && !document.getElementById('adminStoreNotice')) {
        const n = document.createElement('div');
        n.id = 'adminStoreNotice';
        n.className = 'admin-store-notice';
        n.innerHTML = '<p><strong>Modo administrador:</strong> esta cuenta es para gestionar la tienda. La compra está deshabilitada. <a href="' + ((window.LEVEECEIA_COMPONENTS && LEVEECEIA_COMPONENTS.getBasePath && LEVEECEIA_COMPONENTS.getBasePath()) || '') + 'pages/admin.html">Ir al panel de control</a></p>';
        target.insertBefore(n, target.firstChild);
      }
    }
  }
}
window.addEventListener('livora:user', () => { applyAdminStoreMode(); syncStoreLinks(); });
window.addEventListener('livora:config', () => { syncStoreLinks(); initCatalogLinks(); });


function syncStoreLinks() {
  const cfg = window.LEVEECEIA_CONFIG || {};
  const wa = String(cfg.whatsapp || '').replace(/[^0-9]/g,'');
  const waUrl = wa ? `https://wa.me/${wa}` : null;
  const set = (sel, href) => { if(!href) return; document.querySelectorAll(sel).forEach(a => a.setAttribute('href', href)); };

  // Social buttons/icons (footer, contact, anywhere tagged)
  if (waUrl) set('[data-social="whatsapp"]', waUrl);
  if (cfg.instagram) set('[data-social="instagram"]', cfg.instagram);
  if (cfg.tiktok) set('[data-social="tiktok"]', cfg.tiktok);
  if (cfg.facebook) set('[data-social="facebook"]', cfg.facebook);

  // Update ALL WhatsApp links/buttons across the site (preserve ?text= message)
  if (waUrl) {
    document.querySelectorAll('a[href*="wa.me/"], a[href*="api.whatsapp.com"], a[href*="whatsapp.com/send"]').forEach(a => {
      try {
        const url = new URL(a.getAttribute('href'), window.location.origin);
        const text = url.searchParams.get('text');
        a.setAttribute('href', waUrl + (text ? `?text=${encodeURIComponent(text)}` : ''));
      } catch (e) {
        a.setAttribute('href', waUrl);
      }
    });
  }

  // Update Instagram links that may be hardcoded (non-social-tagged)
  if (cfg.instagram) {
    document.querySelectorAll('a[href*="instagram.com/"]').forEach(a => {
      // don't touch post/image links if they point to a specific post; only profile-like links
      const href = a.getAttribute('href') || '';
      if (/instagram\.com\/(livora|leveshop|p\/|reel\/)?[^\/]*\/?$/.test(href) || a.dataset.social === 'instagram' || href.includes('instagram.com/livora')) {
        a.setAttribute('href', cfg.instagram);
      }
    });
  }

  // Contact page info
  const waText = document.querySelector('[data-store-whatsapp-text]');
  if (waText && wa) waText.textContent = '+' + wa.replace(/^54/,'54 ');
  const emailEl = document.querySelector('[data-store-email]');
  if (emailEl && cfg.email) { emailEl.textContent = cfg.email; if(emailEl.tagName==='A') emailEl.href = `mailto:${cfg.email}`; }
  const phoneEl = document.querySelector('[data-store-phone]');
  if (phoneEl && cfg.phone) phoneEl.textContent = cfg.phone;
  const addrEl = document.querySelector('[data-store-address]');
  const addr = [cfg.address, cfg.city, cfg.province].filter(Boolean).join(', ');
  if (addrEl && addr) addrEl.textContent = addr;
  const waVal = document.getElementById('contactWhatsAppValue');
  if (waVal && wa) { waVal.href = waUrl; waVal.textContent = (cfg.phone || ('+' + wa)); }
  const emailVal = document.getElementById('contactEmailValue');
  if (emailVal && cfg.email) { emailVal.textContent = cfg.email; emailVal.href = `mailto:${cfg.email}`; }

  // About page dynamic content
  const aboutText = document.getElementById('aboutTextDisplay');
  if (aboutText && cfg.aboutText) aboutText.textContent = cfg.aboutText;
  const aboutMission = document.getElementById('aboutMissionDisplay');
  if (aboutMission && cfg.aboutMission) aboutMission.textContent = cfg.aboutMission;
}

function initStoreBanners() {
  const apply = () => {
    const cfg = window.LEVEECEIA_CONFIG || {};
    const ann = document.getElementById('announcementBar');
    if (ann && cfg.announcement) ann.textContent = cfg.announcement;

    const promo = document.getElementById('promoBanner');
    const promoText = document.getElementById('promoBannerText');
    const promoLink = document.getElementById('promoBannerLink');
    const promoClose = document.getElementById('promoBannerClose');
    if (promo && promoText && promoLink) {
      const enabled = !!cfg.promoBannerEnabled && !!(cfg.promoBannerText && cfg.promoBannerText.trim());
      const hidden = localStorage.getItem('livora_promo_closed') === (cfg.promoBannerText || '');
      if (enabled && !hidden) {
        promoText.textContent = cfg.promoBannerText;
        const href = cfg.promoBannerLink || (document.body.dataset.base || '') + 'pages/tienda.html';
        promoLink.setAttribute('href', href);
        promo.style.display = '';
      } else {
        promo.style.display = 'none';
      }
      if (promoClose && !promoClose.dataset.bound) {
        promoClose.dataset.bound = '1';
        promoClose.addEventListener('click', () => {
          localStorage.setItem('livora_promo_closed', (window.LEVEECEIA_CONFIG && window.LEVEECEIA_CONFIG.promoBannerText) || '1');
          promo.style.display = 'none';
        });
      }
    }

    renderDynamicBanners(cfg);
    syncStoreLinks();
    applyAdminStoreMode();
  };
  apply();
  window.addEventListener('livora:config', apply);
}

function renderDynamicBanners(cfg) {
  const base = document.body.dataset.base || '';
  const page = document.body.dataset.page || '';
  const placement = page === 'tienda' ? 'shop' : (page === 'inicio' ? 'home' : null);
  if (!placement) return;
  const mount = document.getElementById('dynamicBanners');
  if (!mount) return;
  const banners = (Array.isArray(cfg.banners) ? cfg.banners : [])
    .filter(b => b && b.active !== false && (b.placement === placement || b.placement === 'both'))
    .sort((a,b)=> Number(a.sort||0)-Number(b.sort||0));
  if (!banners.length) { mount.innerHTML = ''; mount.style.display = 'none'; return; }
  mount.style.display = '';
  const resolve = (u) => {
    if (!u) return '';
    if (/^https?:\/\//.test(u) || u.startsWith('/')) return u;
    return base + u.replace(/^\.?\//,'');
  };
  mount.innerHTML = `<div class="store-banners">${banners.map(b => {
    const href = b.link ? resolve(b.link) : '';
    const img = resolve(b.image);
    const inner = `
      ${img ? `<img class="store-banners__img" src="${img}" alt="${(b.title||'Banner LIVORA').replace(/"/g,'&quot;')}" loading="lazy" decoding="async">` : ''}
      <div class="store-banners__overlay"></div>
      <div class="store-banners__content">
        ${b.title ? `<p class="store-banners__eyebrow">LIVORA</p><h3 class="store-banners__title">${b.title}</h3>` : ''}
        ${b.subtitle ? `<p class="store-banners__subtitle">${b.subtitle}</p>` : ''}
        ${b.cta ? `<span class="store-banners__cta">${b.cta}</span>` : ''}
      </div>`;
    return href ? `<a class="store-banners__item" href="${href}">${inner}</a>` : `<div class="store-banners__item">${inner}</div>`;
  }).join('')}</div>`;
}
