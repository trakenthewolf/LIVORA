/**
 * LEVEECEIA - Scroll Animations (estilo Framer Motion)
 */
function initScrollAnimations() {
  document.documentElement.classList.add('js-animations');
  const reveals = document.querySelectorAll('.reveal:not(.reveal--visible)');
  const staggers = document.querySelectorAll('.stagger-children:not(.stagger-children--visible)');

  if (!reveals.length && !staggers.length) return;

  const observerOptions = {
    root: null,
    rootMargin: '0px 0px -60px 0px',
    threshold: 0.1
  };

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('reveal--visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, observerOptions);

  reveals.forEach(el => revealObserver.observe(el));

  const staggerObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('stagger-children--visible');
        staggerObserver.unobserve(entry.target);
      }
    });
  }, observerOptions);

  staggers.forEach(el => staggerObserver.observe(el));

  initParallax();
}

function initParallax() {
  const parallaxElements = document.querySelectorAll('.parallax');
  if (!parallaxElements.length) return;

  window.addEventListener('scroll', () => {
    const scrolled = window.pageYOffset;
    parallaxElements.forEach(el => {
      const speed = parseFloat(el.dataset.speed) || 0.3;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        el.style.transform = `translateY(${scrolled * speed * 0.1}px)`;
      }
    });
  }, { passive: true });
}

function animateElement(element, animation, duration = 600) {
  return new Promise(resolve => {
    element.style.animation = `${animation} ${duration}ms cubic-bezier(0.4, 0, 0.2, 1) forwards`;
    setTimeout(resolve, duration);
  });
}

function fadeIn(element, duration = 400) {
  element.style.opacity = '0';
  element.style.transition = `opacity ${duration}ms ease`;
  requestAnimationFrame(() => {
    element.style.opacity = '1';
  });
}

function slideUp(element, duration = 600) {
  element.style.opacity = '0';
  element.style.transform = 'translateY(30px)';
  element.style.transition = `opacity ${duration}ms ease, transform ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
  requestAnimationFrame(() => {
    element.style.opacity = '1';
    element.style.transform = 'translateY(0)';
  });
}

function scaleIn(element, duration = 500) {
  element.style.opacity = '0';
  element.style.transform = 'scale(0.95)';
  element.style.transition = `opacity ${duration}ms ease, transform ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
  requestAnimationFrame(() => {
    element.style.opacity = '1';
    element.style.transform = 'scale(1)';
  });
}
