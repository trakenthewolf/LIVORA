/**
 * LIVORA - Transiciones elegantes entre páginas (reveal desde arriba)
 */
(function () {
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  window.scrollTo(0, 0);

  const overlay = document.createElement('div');
  overlay.className = 'page-transition';
  overlay.innerHTML = `
    <div class="page-transition__curtain page-transition__curtain--top"></div>
    <div class="page-transition__brand">
      <span class="page-transition__logo">LIVORA</span>
      <span class="page-transition__line"></span>
    </div>
  `;
  document.documentElement.classList.add('is-transitioning');
  document.body.appendChild(overlay);

  function revealPage() {
    requestAnimationFrame(() => {
      overlay.classList.add('page-transition--revealing');
      document.documentElement.classList.remove('is-transitioning');
      setTimeout(() => {
        overlay.classList.add('page-transition--done');
      }, 1100);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', revealPage);
  } else {
    revealPage();
  }

  function shouldTransition(link) {
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return false;
    if (link.hasAttribute('data-catalog') || link.hasAttribute('data-no-transition')) return false;

    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return false;
    if (href.startsWith('http') && !href.includes(window.location.hostname)) return false;

    return true;
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!shouldTransition(link)) return;

    e.preventDefault();
    window.scrollTo(0, 0);
    document.documentElement.classList.add('is-transitioning');
    overlay.classList.remove('page-transition--done', 'page-transition--revealing');
    overlay.classList.add('page-transition--covering');

    setTimeout(() => {
      window.location.href = link.href;
    }, 750);
  });
})();
