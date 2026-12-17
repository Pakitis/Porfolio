// Marcamos que hay JavaScript: así las animaciones solo ocultan
// los elementos cuando de verdad se van a poder mostrar.
document.documentElement.classList.add('js');


/* ── 1. ANIMACIÓN AL HACER SCROLL ─────────────────────
   Cuando un elemento .reveal entra en pantalla le añadimos
   la clase .visible (el CSS hace la animación). Los que
   aparecen a la vez se escalonan un poco. */
const revealObserver = new IntersectionObserver((entries) => {
  let stagger = 0;
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.style.setProperty('--delay', `${stagger * 0.08}s`);
    entry.target.classList.add('visible');
    stagger++;
    revealObserver.unobserve(entry.target);
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));


/* ── 2. NAVEGACIÓN ────────────────────────────────────
   - Fondo de la barra al hacer scroll.
   - Resalta el enlace de la sección visible. */
const nav = document.getElementById('nav');
const sections = document.querySelectorAll('main section[id]');
const navLinks = document.querySelectorAll('.nav-links a');

function onScroll() {
  nav.classList.toggle('scrolled', window.scrollY > 20);

  let current = '';
  sections.forEach((section) => {
    if (window.scrollY >= section.offsetTop - 140) current = section.id;
  });
  navLinks.forEach((link) => {
    link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
  });
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();


/* ── 3. MENÚ MÓVIL ─────────────────────────────────── */
const burger = document.getElementById('navBurger');
const navMenu = document.getElementById('navLinks');

function setMenu(open) {
  burger.classList.toggle('open', open);
  navMenu.classList.toggle('open', open);
  nav.classList.toggle('menu-open', open);
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
}

if (burger && navMenu) {
  burger.addEventListener('click', () => setMenu(!navMenu.classList.contains('open')));
  navMenu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
}


/* ── 4. AÑO DEL FOOTER ─────────────────────────────── */
const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();
