/**
 * Arranque de la landing: datos de la empresa, tema, nombre a todo el ancho,
 * viñetas del mapa, botón de acción y formulario.
 * Aquí no hay animaciones: el único movimiento de la página es el móvil
 * flotando, y va en CSS.
 */
(function () {
	'use strict';
	const $ = id => document.getElementById(id);
	const SITE = window.SITE || {};
	const root = document.documentElement;

	// 1. Datos de la empresa en la página
	document.querySelectorAll('[data-k]').forEach(el => {
		const v = SITE[el.dataset.k];
		if (v) el.textContent = v;
	});
	$('yr').textContent = new Date().getFullYear();

	// 2. Tema claro / oscuro (claro por defecto; se recuerda la elección)
	const tema = $('tema'), themeColor = document.querySelector('meta[name="theme-color"]');
	const pintaTema = () => {
		const oscuro = root.dataset.theme === 'dark';
		tema.setAttribute('aria-pressed', oscuro);
		tema.setAttribute('aria-label', oscuro ? 'Modo claro' : 'Modo oscuro');
		themeColor.content = oscuro ? '#0a0a0b' : '#ffffff';
	};
	tema.addEventListener('click', () => {
		const oscuro = root.dataset.theme !== 'dark';
		if (oscuro) root.dataset.theme = 'dark'; else delete root.dataset.theme;
		try { localStorage.setItem('tema', oscuro ? 'oscuro' : 'claro'); } catch (e) { }
		pintaTema();
	});
	pintaTema();

	// 3. "Taller Digital" de lado a lado: ajusta el tamaño de letra al ancho
	const marca = document.querySelector('.marca');
	const ajustaMarca = () => {
		marca.style.fontSize = '100px';
		// .marca es inline-block: mide lo que ocupa su línea más larga
		const ancha = marca.getBoundingClientRect().width;
		const h1 = getComputedStyle(marca.parentElement);
		const sitio = marca.parentElement.clientWidth - parseFloat(h1.paddingLeft) - parseFloat(h1.paddingRight);
		marca.style.fontSize = (100 * sitio / ancha).toFixed(2) + 'px';
		// El móvil se coloca tapando la parte de arriba de las letras
		root.style.setProperty('--marca-h', marca.offsetHeight + 'px');
	};
	ajustaMarca();
	addEventListener('resize', ajustaMarca);
	if (document.fonts) document.fonts.ready.then(ajustaMarca);

	// 4. Mapa: cada paso de la historia enseña su viñeta, sin transiciones
	const mapa = new window.TopoMap($('c'), {}).start();
	const pasos = document.querySelectorAll('#track .step');
	const obs = new IntersectionObserver(entradas => {
		entradas.forEach(e => { if (e.isIntersecting) mapa.show(+e.target.dataset.paso); });
	}, { rootMargin: '-50% 0px -50% 0px' });
	pasos.forEach(p => obs.observe(p));

	// 5. Formulario (de muestra: aún no envía nada)
	const form = $('f'), ok = $('ok');
	const enviar = () => {
		const name = $('fn').value.trim(), phone = $('ft').value.trim();
		ok.style.display = 'block';
		if (!name || !phone) { ok.textContent = 'Pon al menos tu nombre y un teléfono para poder llamarte.'; $(name ? 'ft' : 'fn').focus(); return; }
		ok.textContent = 'Gracias, ' + name + '. Esto es una versión de muestra, así que el mensaje no se ha enviado todavía.';
	};
	form.addEventListener('submit', e => { e.preventDefault(); enviar(); });

	// 6. Botón único de la barra: fuera del contacto lleva al formulario; dentro, lo envía
	const accion = $('accion');
	let enContacto = false;
	new IntersectionObserver(([e]) => {
		enContacto = e.isIntersecting;
		accion.textContent = enContacto ? 'Enviar solicitud' : 'Pedir presupuesto';
	}, { threshold: .35 }).observe($('contacto'));
	accion.addEventListener('click', e => {
		if (!enContacto) return; // el enlace #contacto hace el resto
		e.preventDefault();
		enviar();
	});
})();
