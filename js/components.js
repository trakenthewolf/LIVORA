/**
 * LEVEECEIA - Componentes reutilizables (Header & Footer)
 */

const LEVEECEIA_COMPONENTS = {
  getBasePath() {
    const path = window.location.pathname;
    if (path.includes('/pages/')) return '../';
    return '';
  },

  getHeader(activePage = '') {
    const base = this.getBasePath();
    const navItems = [
      { href: `${base}index.html`, label: 'Inicio', id: 'inicio' },
      { href: `${base}pages/tienda.html`, label: 'Tienda', id: 'tienda' },
      { href: `${base}pages/nueva-coleccion.html`, label: 'Nuevos ingresos', id: 'nueva-coleccion' },
      { href: `${base}pages/nosotros.html`, label: 'Nosotros', id: 'nosotros' },
      { href: `${base}pages/contacto.html`, label: 'Contacto', id: 'contacto' }
    ];

    const navLinks = navItems.map(item => `
      <li class="header__nav-item">
        <a href="${item.href}" class="header__nav-link${activePage === item.id ? ' header__nav-link--active' : ''}" data-i18n="nav.${item.id}">${item.label}</a>
      </li>
    `).join('');

    return `
      <div class="promo-banner" id="promoBanner" style="display:none" aria-live="polite">
        <a class="promo-banner__link" id="promoBannerLink" href="#">
          <span class="promo-banner__text" id="promoBannerText"></span>
        </a>
        <button class="promo-banner__close" id="promoBannerClose" type="button" aria-label="Cerrar">×</button>
      </div>
      <div class="announcement-bar" id="announcementBar" data-i18n="announcement">
        Envío gratis en compras superiores a $120.000
      </div>
      <header class="header" id="header">
        <div class="header__top">
          <div class="header__actions-left">
            <div class="header__locale-wrap">
              <button class="header__locale" id="localeToggle" aria-label="Región">
                <span id="localeCurrent">AR</span>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5"/>
                </svg>
              </button>
              <div class="header__locale-menu" id="localeMenu">
                <button class="header__locale-option header__locale-option--active" data-set-locale="es" data-i18n="localeEs">AR — Español</button>
                <button class="header__locale-option" data-set-locale="en" data-i18n="localeEn">US — English</button>
              </div>
            </div>
            <button class="header__menu-toggle" id="menuToggle" aria-label="Menú">
              <span></span><span></span><span></span>
            </button>
          </div>

          <div class="header__logo">
            <a href="${base}index.html" class="header__logo-link">
              <div class="header__logo-name">LIVORA</div>
              <div class="header__logo-tagline" data-i18n="tagline">Sentite Única</div>
            </a>
          </div>

          <div class="header__actions-right">
            <button class="header__theme-toggle" id="themeToggle" aria-label="Cambiar tema">
              <svg class="icon-sun" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"/>
              </svg>
              <svg class="icon-moon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z"/>
              </svg>
            </button>
            <a href="${base}pages/cuenta.html" class="header__icon-btn" aria-label="Mi cuenta" title="Mi cuenta">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"/></svg>
            </a>
            <a href="${base}pages/carrito.html" class="header__icon-btn header__cart-btn" aria-label="Carrito" title="Carrito">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"/></svg>
              <span class="header__cart-count" data-cart-count style="display:none">0</span>
            </a>
          </div>
        </div>

        <nav class="header__nav" id="mainNav">
          <ul class="header__nav-list">
            ${navLinks}
          </ul>
          <div class="header__mobile-catalog" style="display:none">
            <a href="${base}pages/tienda.html" class="btn btn--primary"><span>Ver tienda</span></a>
          </div>
        </nav>
      </header>
    `;
  },

  getFooter() {
    const base = this.getBasePath();
    return `
      <footer class="footer">
        <div class="container">
          <div class="footer__top">
            <div class="footer__brand">
              <div class="footer__logo">LIVORA</div>
              <div class="footer__tagline">Sentite Única</div>
              <p class="footer__desc">Lencería premium diseñada para que te sientas única. Elegancia, comodidad y calidad en cada prenda.</p>
              <div class="footer__social">
                <a href="https://wa.me/${LEVEECEIA_CONFIG.whatsapp}" class="footer__social-link" data-social="whatsapp" target="_blank" rel="noopener" aria-label="WhatsApp">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.881 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                </a>
                <a href="${LEVEECEIA_CONFIG.instagram}" class="footer__social-link" data-social="instagram" target="_blank" rel="noopener" aria-label="Instagram">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>
                </a>
                <a href="${LEVEECEIA_CONFIG.tiktok}" class="footer__social-link" data-social="tiktok" target="_blank" rel="noopener" aria-label="TikTok">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>
                </a>
                <a href="${LEVEECEIA_CONFIG.facebook}" class="footer__social-link" data-social="facebook" target="_blank" rel="noopener" aria-label="Facebook">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                </a>
              </div>
              <a href="https://wa.me/${LEVEECEIA_CONFIG.whatsapp}" class="footer__whatsapp" data-social="whatsapp" target="_blank" rel="noopener">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.881 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                Escribinos
              </a>
            </div>

            <div>
              <h4 class="footer__heading">Ayuda</h4>
              <ul class="footer__links">
                <li><a href="${base}pages/cambios.html" class="footer__link">Cambios y devoluciones</a></li>
                <li><a href="${base}pages/envios.html" class="footer__link">Envíos</a></li>
                <li><a href="${base}pages/faq.html" class="footer__link">Preguntas frecuentes</a></li>
                <li><a href="${base}pages/embajadores.html" class="footer__link">Embajadores</a></li>
                <li><a href="${base}pages/contacto.html" class="footer__link">Contacto</a></li>
              </ul>
            </div>

            <div>
              <h4 class="footer__heading">Legal</h4>
              <ul class="footer__links">
                <li><a href="${base}pages/terminos.html" class="footer__link">Términos y condiciones</a></li>
                <li><a href="${base}pages/privacidad.html" class="footer__link">Política de privacidad</a></li>
              </ul>
            </div>

            <div>
              <h4 class="footer__heading">Medios de pago</h4>
              <div class="footer__payments">
                <span class="footer__payment-icon">Visa</span>
                <span class="footer__payment-icon">Mastercard</span>
                <span class="footer__payment-icon">Mercado Pago</span>
                <span class="footer__payment-icon">Transferencia</span>
              </div>
            </div>
          </div>

          <div class="footer__bottom">
            <p>&copy; ${new Date().getFullYear()} LIVORA. Todos los derechos reservados.</p>
            <p>Diseñado con amor en Argentina</p>
          </div>
        </div>
      </footer>
    `;
  },

  init(activePage = '') {
    const headerEl = document.getElementById('site-header');
    const footerEl = document.getElementById('site-footer');

    if (headerEl) {
      headerEl.innerHTML = this.getHeader(activePage);
    }
    if (footerEl) {
      footerEl.innerHTML = this.getFooter();
    }
  }
};
