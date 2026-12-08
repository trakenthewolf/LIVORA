/**
 * LIVORA - Dark Mode
 * Default: light (brand). Dark only if user explicitly selected it.
 */
function initDarkMode() {
  const toggle = document.getElementById('themeToggle');
  if (!toggle) {
    // still respect explicit saved choice
    const savedTheme = localStorage.getItem('leveeceia_theme');
    if (savedTheme) document.documentElement.setAttribute('data-theme', savedTheme);
    return;
  }

  const savedTheme = localStorage.getItem('leveeceia_theme');

  // Only apply dark when the user explicitly chose it.
  if (savedTheme === 'dark' || savedTheme === 'light') {
    document.documentElement.setAttribute('data-theme', savedTheme);
  } else {
    document.documentElement.setAttribute('data-theme', 'light');
  }

  toggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('leveeceia_theme', next);
  });
}
