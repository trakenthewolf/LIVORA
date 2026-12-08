/**
 * LEVEECEIA - Search
 */
function initSearch() {
  const toggle = document.getElementById('searchToggle');
  const overlay = document.getElementById('searchOverlay');
  const close = document.getElementById('searchClose');
  const input = document.getElementById('searchInput');
  const results = document.getElementById('searchResults');

  if (!toggle || !overlay) return;

  toggle.addEventListener('click', () => {
    overlay.classList.add('search-overlay--open');
    setTimeout(() => input?.focus(), 300);
  });

  close?.addEventListener('click', closeSearch);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeSearch();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('search-overlay--open')) {
      closeSearch();
    }
  });

  input?.addEventListener('input', debounce((e) => {
    const query = e.target.value;
    if (query.length < 2) {
      results.innerHTML = '';
      return;
    }

    const found = searchProducts(query);
    if (found.length === 0) {
      results.innerHTML = '<p class="search-overlay__result-item">No se encontraron productos</p>';
      return;
    }

    results.innerHTML = found.map(p => `
      <div class="search-overlay__result-item" data-search-result="${p.id}">
        <strong>${p.name}</strong> — ${p.category} · ${formatPrice(p.price)}
      </div>
    `).join('');

    results.querySelectorAll('[data-search-result]').forEach(el => {
      el.addEventListener('click', () => {
        const product = getProductById(el.dataset.searchResult);
        if (product) {
          closeSearch();
          openQuickView(product);
        }
      });
    });
  }, 300));

  function closeSearch() {
    overlay.classList.remove('search-overlay--open');
    if (input) input.value = '';
    if (results) results.innerHTML = '';
  }
}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}
