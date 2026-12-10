/**
 * Animaciones de entrada con GSAP + ScrollTrigger.
 *
 * Reglas para no perjudicar SEO ni Core Web Vitals:
 *   - Solo se anima opacity y transform (nada que recoloque la página).
 *   - La portada (h1, titular y botones) no se anima: es el LCP y se ve al instante.
 *   - El texto está siempre en el HTML y visible sin JavaScript. GSAP solo
 *     prepara lo que aún está por debajo de la pantalla al cargar.
 *   - Con "reducir movimiento" activado no se aplica ninguna de estas animaciones.
 *   - Si GSAP no carga, la página se ve igual, solo que sin animaciones.
 */
(function () {
	'use strict';
	if (!window.gsap || !window.ScrollTrigger) return;
	gsap.registerPlugin(ScrollTrigger);

	const below = el => el.getBoundingClientRect().top > innerHeight;

	gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
		// 1. Tarjetas de la historia: suben al entrar, ligadas al scroll
		gsap.utils.toArray('#track .step:not(.hero) .card').forEach(card => {
			gsap.fromTo(card, { opacity: 0, y: 48 }, {
				opacity: 1, y: 0, ease: 'none',
				scrollTrigger: { trigger: card, start: 'top 98%', end: 'top 62%', scrub: .5 }
			});
		});

		// 2. Secciones de abajo: aparecen una vez, en grupo y escalonadas
		const items = gsap.utils.toArray([
			'.band h2', '.band .intro', '.svc', '.trades li', '.facts > div',
			'.proc li', '.faq details', '#contacto form', '#contacto .note'
		].join(',')).filter(below);

		gsap.set(items, { opacity: 0, y: 28 });
		ScrollTrigger.batch(items, {
			start: 'top 96%',
			once: true,
			onEnter: batch => gsap.to(batch, { opacity: 1, y: 0, duration: .7, ease: 'power3.out', stagger: .08, overwrite: true })
		});

		// Al imprimir, que no quede nada oculto
		const showAll = () => gsap.set(items, { opacity: 1, y: 0 });
		addEventListener('beforeprint', showAll);
		return () => removeEventListener('beforeprint', showAll);
	});
})();
