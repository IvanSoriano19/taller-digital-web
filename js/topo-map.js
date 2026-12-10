/**
 * TopoMap: la historia de un cliente contada sobre un plano topográfico.
 *
 * Al hacer scroll por #track:
 *   1. Búsqueda    – el cliente busca y un radio de búsqueda descubre a la competencia.
 *   2. Elección    – aparece tu empresa y el cliente se decanta por ti.
 *   3. SEO         – tu alcance crece por la zona y más clientes te encuentran.
 *   4. Final       – vas a la obra, trabajo hecho y nueva reseña.
 *
 * Todo lo ajustable (posiciones, tiempos, textos del mapa) está en OPTS.
 * Los colores salen de las variables CSS (--ink, --muted, --line, --bg).
 *
 * El avance del scroll lo lleva GSAP + ScrollTrigger (scrub suavizado) y el
 * dibujo va en gsap.ticker, que se pausa cuando el mapa sale de pantalla.
 * Si GSAP no carga (sin red, bloqueador…), se usa el cálculo propio de antes.
 */
(function () {
	'use strict';

	const OPTS = {
		world: { w: 1400, h: 1000 },
		font: '500 12px Inter, -apple-system, system-ui, sans-serif',
		fontBold: '600 13px Inter, -apple-system, system-ui, sans-serif',
		hills: [[1060, 330, 260, 1], [600, 260, 190, .55], [320, 520, 170, .4], [880, 720, 220, .5], [180, 200, 150, .35], [1250, 800, 180, .45]],
		gridStep: 20,
		levelStep: .07,

		query: '“fontanero cerca de mí”',
		client: { x: 520, y: 560, label: 'Tu cliente' },
		you: { x: 960, y: 470, label: 'Tu empresa' },
		rivals: [[330, 360], [700, 300], [300, 800], [690, 820], [820, 640]],
		// Otros clientes potenciales de la zona (se encienden con el SEO)
		homes: [[1120, 300], [1180, 560], [1060, 700], [880, 260], [1240, 420], [780, 560], [1010, 840], [1220, 760], [900, 860], [1300, 620], [860, 380], [1150, 160]],

		// Tramos de scroll (0-1) de cada fase
		phases: {
			search: [.04, .28],
			choose: [.3, .52],
			seo: [.55, .78],
			finish: [.8, .97]
		},
		stageNames: ['La búsqueda', 'La competencia', 'Te elige a ti', 'SEO local', 'Obra terminada'],
		readouts: { position: [48, 9, 1], calls: [2, 32] },
		searchRadius: 520,
		seoRadius: 470,
		smoothing: .12, // solo si GSAP no ha cargado
		scrub: .8       // segundos que tarda el mapa en alcanzar al scroll
	};

	const ease = x => x * x * (3 - 2 * x);
	const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
	const lerp = (a, b, k) => a + (b - a) * k;
	const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

	class TopoMap {
		constructor(canvas, ui, opts = OPTS) {
			this.cv = canvas;
			this.cx = canvas.getContext('2d');
			this.ui = ui;
			this.o = opts;
			this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
			this.dpr = Math.min(devicePixelRatio || 1, 2);
			this.cam = { x: opts.client.x, y: opts.client.y };
			this.shown = 0;
			this.time = 0;
			this.lastStage = '';
			this.contours = this.buildContours();
			this.readColors();
			this.resize = this.resize.bind(this);
			this.tick = this.tick.bind(this);
			this.frame = this.frame.bind(this);
		}

		/* light-dark() solo se resuelve al aplicarse a un elemento: leemos colores ya calculados. */
		readColors() {
			const b = getComputedStyle(document.body);
			this.c = { ink: b.color, bg: b.backgroundColor };
			const probe = document.createElement('span');
			probe.style.cssText = 'position:absolute;visibility:hidden;color:var(--muted);border-color:var(--line);border-style:solid';
			document.body.appendChild(probe);
			const ps = getComputedStyle(probe);
			this.c.muted = ps.color; this.c.line = ps.borderTopColor;
			probe.remove();
		}

		height(x, y) {
			let s = 0;
			for (const [a, b, r, k] of this.o.hills) s += k * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * r * r));
			return s + .04 * Math.sin(x / 90) * Math.cos(y / 110);
		}

		/* Marching squares: por cada nivel, una lista de segmentos. */
		buildContours() {
			const { w, h } = this.o.world, G = this.o.gridStep, nx = w / G + 1, ny = h / G + 1, hv = [];
			for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) hv.push(this.height(i * G, j * G));
			const levels = [];
			for (let l = .08; l < 1.05; l += this.o.levelStep) levels.push(l);
			return levels.map(L => {
				const out = [];
				for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
					const a = hv[j * nx + i], b = hv[j * nx + i + 1], c = hv[(j + 1) * nx + i + 1], d = hv[(j + 1) * nx + i];
					const x = i * G, y = j * G, p = [];
					const cut = (v1, v2, x1, y1, x2, y2) => { const t = (L - v1) / (v2 - v1); p.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]); };
					if ((a < L) !== (b < L)) cut(a, b, x, y, x + G, y);
					if ((b < L) !== (c < L)) cut(b, c, x + G, y, x + G, y + G);
					if ((c < L) !== (d < L)) cut(c, d, x + G, y + G, x, y + G);
					if ((d < L) !== (a < L)) cut(d, a, x, y + G, x, y);
					if (p.length >= 2) out.push(p[0], p[1]);
					if (p.length === 4) out.push(p[2], p[3]);
				}
				return out;
			});
		}

		resize() {
			const c = this.cv, W = c.clientWidth, H = c.clientHeight, wide = W > 700, { w, h } = this.o.world;
			Object.assign(this, { W, H, wide });
			this.readColors();
			c.width = W * this.dpr; c.height = H * this.dpr;
			this.cx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
			this.ox = wide ? W * .6 : W * .5;
			this.oy = wide ? H * .5 : H * .27;
			this.fit = Math.min((wide ? W * .7 : W * 1.05) / w, H * (wide ? .8 : .25) / h);
		}

		progress() {
			const max = this.ui.track.offsetHeight - innerHeight;
			return max > 0 ? clamp(scrollY / max) : 0;
		}

		/* Avance 0-1 dentro de una fase */
		phase(t, name) {
			const [a, b] = this.o.phases[name];
			return clamp((t - a) / (b - a));
		}

		/* ---------- Piezas de dibujo ---------- */

		pin(x, y, s, color, alpha = 1) {
			const cx = this.cx;
			cx.save(); cx.translate(x, y); cx.scale(s, s);
			cx.fillStyle = color; cx.globalAlpha = alpha * .15;
			cx.beginPath(); cx.ellipse(0, 2, 9, 3.5, 0, 0, 6.3); cx.fill();
			cx.globalAlpha = alpha; cx.beginPath();
			cx.moveTo(0, 0); cx.bezierCurveTo(-4, -10, -13, -16, -13, -26); cx.arc(0, -26, 13, Math.PI, 0); cx.bezierCurveTo(13, -16, 4, -10, 0, 0); cx.fill();
			cx.fillStyle = this.c.bg; cx.beginPath(); cx.arc(0, -26, 5, 0, 6.3); cx.fill();
			cx.restore();
		}

		house(x, y, s, filled) {
			const cx = this.cx;
			cx.save(); cx.translate(x, y); cx.scale(s, s);
			cx.lineWidth = 2; cx.lineJoin = 'round'; cx.strokeStyle = this.c.ink; cx.fillStyle = filled ? this.c.ink : this.c.bg;
			cx.beginPath(); cx.moveTo(-12, -2); cx.lineTo(0, -14); cx.lineTo(12, -2); cx.lineTo(12, 12); cx.lineTo(-12, 12); cx.closePath();
			cx.fill(); cx.stroke();
			cx.fillStyle = filled ? this.c.bg : this.c.ink; cx.fillRect(-3, 3, 6, 9);
			cx.restore();
		}

		check(x, y, k) {
			const cx = this.cx, r = 13;
			cx.save(); cx.globalAlpha = k; cx.fillStyle = this.c.ink;
			cx.beginPath(); cx.arc(x, y, r, 0, 6.3); cx.fill();
			cx.strokeStyle = this.c.bg; cx.lineWidth = 2.5; cx.lineCap = 'round'; cx.lineJoin = 'round';
			cx.beginPath(); cx.moveTo(x - 5.5, y); cx.lineTo(x - 1.5, y + 4); cx.lineTo(x + 6, y - 4.5); cx.stroke();
			cx.restore();
		}

		label(text, x, y, color, bold, align = 'left') {
			const cx = this.cx;
			cx.font = bold ? this.o.fontBold : this.o.font; cx.textAlign = align; cx.textBaseline = 'middle';
			cx.lineWidth = 4; cx.strokeStyle = this.c.bg; cx.lineJoin = 'round'; cx.strokeText(text, x, y);
			cx.fillStyle = color; cx.fillText(text, x, y);
		}

		/* Línea parcial de a a b (k = 0-1) */
		line(a, b, k, dash) {
			const cx = this.cx;
			cx.setLineDash(dash || []); cx.beginPath(); cx.moveTo(a[0], a[1]);
			cx.lineTo(lerp(a[0], b[0], k), lerp(a[1], b[1], k)); cx.stroke(); cx.setLineDash([]);
		}

		/* ---------- Fotograma ---------- */

		/* Sin GSAP: avance y suavizado propios */
		tick(now) {
			const s = this.progress();
			this.shown += (s - this.shown) * (this.still ? 1 : this.o.smoothing);
			if (Math.abs(s - this.shown) < .0008) this.shown = s;
			this.draw(this.shown, (now || 0) / 1000);
			requestAnimationFrame(this.tick);
		}

		/* Con GSAP: el avance ya llega suavizado por el scrub */
		frame(time) {
			this.draw(this.shown, time);
		}

		/* Etapa nueva: fundido corto del rótulo (solo opacity y transform) */
		setStage(text) {
			if (text === this.lastStage) return;
			const el = this.ui.stage, first = !this.lastStage;
			this.lastStage = el.textContent = text;
			if (window.gsap && !this.still && !first) {
				gsap.fromTo(el, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35, ease: 'power2.out', overwrite: true });
			}
		}

		draw(t, time) {
			const { cx, o, W, H } = this, C = this.c;
			this.time = time;
			const pS = this.phase(t, 'search'), pC = this.phase(t, 'choose'), pO = this.phase(t, 'seo'), pF = this.phase(t, 'finish');
			const client = [o.client.x, o.client.y], you = [o.you.x, o.you.y];

			// Cámara: del cliente, al tramo cliente-empresa, a tu zona y de vuelta al tramo
			const mid = [(client[0] + you[0]) / 2, (client[1] + you[1]) / 2];
			let fx = lerp(client[0], mid[0], ease(pC)), fy = lerp(client[1], mid[1], ease(pC));
			fx = lerp(fx, you[0] + 60, ease(pO) * (1 - ease(pF))); fy = lerp(fy, you[1] + 60, ease(pO) * (1 - ease(pF)));
			const k = this.still ? 1 : .15;
			this.cam.x += (fx - this.cam.x) * k; this.cam.y += (fy - this.cam.y) * k;
			const z = this.fit * (1.25 + .25 * ease(clamp(t / .1)) - .2 * ease(pO) * (1 - ease(pF)));
			const X = x => (x - this.cam.x) * z + this.ox, Y = y => (y - this.cam.y) * z + this.oy;
			const P = p => [X(p[0]), Y(p[1])];
			const u = this.wide ? 1 : .8;     // escala de iconos
			const pulse = this.still ? .5 : (this.time % 1.6) / 1.6;

			cx.clearRect(0, 0, W, H);

			// Cuadrícula y curvas de nivel
			cx.strokeStyle = C.line; cx.globalAlpha = .45; cx.lineWidth = 1;
			for (let g = -400; g <= o.world.w + 400; g += 100) { cx.beginPath(); cx.moveTo(X(g), 0); cx.lineTo(X(g), H); cx.stroke(); }
			for (let g = -400; g <= o.world.h + 400; g += 100) { cx.beginPath(); cx.moveTo(0, Y(g)); cx.lineTo(W, Y(g)); cx.stroke(); }
			cx.strokeStyle = C.muted;
			this.contours.forEach((seg, n) => {
				cx.globalAlpha = .1 + n * .013 + (n % 4 === 3 ? .08 : 0);
				cx.lineWidth = n % 4 === 3 ? 1.1 : .7;
				cx.beginPath();
				for (let m = 0; m < seg.length; m += 2) { cx.moveTo(X(seg[m][0]), Y(seg[m][1])); cx.lineTo(X(seg[m + 1][0]), Y(seg[m + 1][1])); }
				cx.stroke();
			});
			cx.globalAlpha = 1;

			// 3. SEO: tu alcance crece y se encienden más clientes de la zona
			const seoR = o.seoRadius * ease(pO);
			if (pO > 0) {
				const Y0 = P(you);
				cx.fillStyle = C.ink; cx.globalAlpha = .04 * (1 - .5 * pF);
				cx.beginPath(); cx.arc(Y0[0], Y0[1], seoR * z, 0, 6.3); cx.fill();
				cx.globalAlpha = 1; cx.strokeStyle = C.ink; cx.lineWidth = 1;
				for (let r = 0; r < 3; r++) {
					const f = ((pulse + r / 3) % 1);
					cx.globalAlpha = (1 - f) * .35 * (1 - pF); cx.beginPath(); cx.arc(Y0[0], Y0[1], f * seoR * z, 0, 6.3); cx.stroke();
				}
				cx.globalAlpha = 1;
			}
			o.homes.forEach(hm => {
				const on = pO > 0 && dist(hm, you) < seoR, q = P(hm);
				if (on) {
					cx.strokeStyle = C.ink; cx.globalAlpha = .25; cx.lineWidth = 1;
					this.line(q, P(you), 1, [2, 4]); cx.globalAlpha = 1;
				}
				cx.fillStyle = on ? C.ink : C.muted; cx.globalAlpha = on ? 1 : .35 * clamp(pO * 4);
				cx.beginPath(); cx.arc(q[0], q[1], on ? 4 : 3, 0, 6.3); cx.fill(); cx.globalAlpha = 1;
			});

			// 1. Búsqueda: radio que se expande desde el cliente
			const sR = o.searchRadius * ease(pS), C0 = P(client);
			if (pS > 0 && pC < 1) {
				const fade = 1 - ease(pC);
				cx.strokeStyle = C.muted; cx.lineWidth = 1.2; cx.globalAlpha = .7 * fade;
				cx.setLineDash([3, 6]); cx.beginPath(); cx.arc(C0[0], C0[1], sR * z, 0, 6.3); cx.stroke(); cx.setLineDash([]);
				cx.globalAlpha = fade;
				this.label(o.query, C0[0], C0[1] - sR * z - 12, C.muted, false, 'center');
				cx.globalAlpha = 1;
			}

			// 2. Competencia: aparece al alcanzarla la búsqueda y se apaga cuando te eligen
			o.rivals.forEach((r, i) => {
				const seen = clamp((sR - dist(r, client)) / 60);
				if (seen <= 0) return;
				const a = seen * lerp(1, .3, ease(pC)), q = P(r);
				cx.strokeStyle = C.muted; cx.lineWidth = 1; cx.globalAlpha = a * .5 * (1 - ease(pC));
				this.line(C0, q, seen, [2, 5]); cx.globalAlpha = 1;
				this.pin(q[0], q[1], .7 * u * (.6 + .4 * seen), C.muted, a);
				cx.globalAlpha = a; this.label('Competidor ' + String.fromCharCode(65 + i), q[0], q[1] + 12, C.muted, false, 'center'); cx.globalAlpha = 1;
			});

			// Tu empresa: entra en la fase de elección
			const Y0 = P(you), inY = ease(clamp(pC * 2.2));
			if (pC > 0) {
				// Línea de elección cliente → tú
				cx.strokeStyle = C.ink; cx.lineWidth = 2.2; cx.lineCap = 'round';
				this.line(C0, Y0, ease(clamp((pC - .35) / .65)));
				this.pin(Y0[0], Y0[1] - (1 - inY) * 40, (.9 + .25 * ease(pO)) * u, C.ink, inY);
				cx.globalAlpha = inY; this.label(o.you.label, Y0[0], Y0[1] + 20, C.ink, true, 'center'); cx.globalAlpha = 1;
				if (pC > .6 && pO < .05 && !this.still) {
					const f = pulse; cx.strokeStyle = C.ink; cx.globalAlpha = 1 - f; cx.lineWidth = 1.2;
					cx.beginPath(); cx.arc(Y0[0], Y0[1], 8 + f * 30, 0, 6.3); cx.stroke(); cx.globalAlpha = 1;
				}
			}

			// 4. Final: vas a la obra, check y reseña
			if (pF > 0) {
				const go = ease(clamp(pF / .6)), vx = lerp(Y0[0], C0[0], go), vy = lerp(Y0[1], C0[1], go);
				cx.fillStyle = C.ink; cx.beginPath(); cx.arc(vx, vy, 5.5 * u, 0, 6.3); cx.fill();
				cx.strokeStyle = C.bg; cx.lineWidth = 2; cx.beginPath(); cx.arc(vx, vy, 5.5 * u, 0, 6.3); cx.stroke();
			}

			// Cliente (siempre visible)
			const done = clamp((pF - .6) / .3);
			if (!this.still && pS < .2) {
				cx.strokeStyle = C.ink; cx.lineWidth = 1.2; cx.globalAlpha = 1 - pulse;
				cx.beginPath(); cx.arc(C0[0], C0[1], 16 + pulse * 26, 0, 6.3); cx.stroke(); cx.globalAlpha = 1;
			}
			this.house(C0[0], C0[1], 1.1 * u, done > .5);
			this.label(o.client.label, C0[0], C0[1] + 26 * u, C.ink, true, 'center');
			if (done > 0) {
				this.check(C0[0] + 18 * u, C0[1] - 18 * u, ease(done));
				cx.globalAlpha = ease(done);
				this.label('★★★★★  Nueva reseña', C0[0], C0[1] + 44 * u, C.ink, false, 'center');
				cx.globalAlpha = 1;
			}

			// Marcador
			const st = o.stageNames, R = o.readouts;
			const stage = pF > .05 ? st[4] : pO > .05 ? st[3] : pC > .05 ? st[2] : pS > .3 ? st[1] : st[0];
			const pos = pO > 0 ? lerp(R.position[1], R.position[2], ease(pO)) : lerp(R.position[0], R.position[1], ease(pC));
			this.setStage(stage);
			this.ui.position.textContent = '#' + Math.max(1, Math.round(pos));
			this.ui.calls.textContent = Math.round(lerp(R.calls[0], R.calls[1], ease(clamp((t - o.phases.choose[0]) / (o.phases.finish[1] - o.phases.choose[0])))));
			this.ui.bar.style.transform = 'scaleX(' + t.toFixed(4) + ')';
		}

		start() {
			addEventListener('resize', this.resize);
			matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.readColors());
			new MutationObserver(() => this.readColors()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
			this.resize();
			if (window.gsap && window.ScrollTrigger) this.startGsap();
			else requestAnimationFrame(this.tick);
		}

		startGsap() {
			gsap.registerPlugin(ScrollTrigger);
			const track = this.ui.track;

			// Scroll de #track → avance 0-1 del recorrido. Con movimiento reducido, sin retardo.
			gsap.to(this, {
				shown: 1,
				ease: 'none',
				scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: this.still ? true : this.o.scrub }
			});

			// Solo dibujamos mientras el mapa se ve (ahorra batería y CPU en el resto de la página)
			ScrollTrigger.create({
				trigger: track,
				start: 'top bottom',
				end: 'bottom top',
				onToggle: self => self.isActive ? gsap.ticker.add(this.frame) : gsap.ticker.remove(this.frame)
			});
			this.draw(this.shown, 0);
		}
	}

	window.TopoMap = TopoMap;
})();
