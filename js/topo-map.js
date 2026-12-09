/**
 * TopoMap: mapa topográfico animado con el scroll.
 *
 * Dibuja curvas de nivel (marching squares sobre un relieve de colinas
 * gaussianas), una ruta discontinua entre etapas y un pin que avanza
 * según el progreso de scroll de #track. Todo lo ajustable está en OPTS.
 */
(function () {
  'use strict';

  const OPTS = {
    world: { w: 1400, h: 1000 },
    // Los colores salen de las variables CSS (--ink, --muted, --line, --bg),
    // así el mapa sigue al tema claro/oscuro sin tocar este archivo.
    font: '500 12px Inter, -apple-system, system-ui, sans-serif',
    // Colinas: [x, y, radio, altura]. La más alta es la "cima".
    hills: [[1060, 330, 260, 1], [600, 260, 190, .55], [320, 520, 170, .4], [880, 720, 220, .5], [180, 200, 150, .35], [1250, 800, 180, .45]],
    gridStep: 20,         // resolución de las curvas (menor = más fino y más lento)
    levelStep: .07,       // separación entre curvas de nivel
    // Etapas de la ruta: [etiqueta en el mapa, x, y, nombre en el marcador, progreso 0-1]
    stops: [
      ['Inicio', 150, 880, 'Punto de partida', 0],
      ['Diagnóstico', 360, 760, 'Diagnóstico', .2],
      ['Diseño', 600, 640, 'Diseño y web', .45],
      ['SEO local', 840, 500, 'SEO local', .7],
      ['Primera página', 1060, 330, 'Primera página', .94]
    ],
    // Lecturas del marcador (ilustrativas): de -> a
    readouts: { position: [48, 1], calls: [2, 32] },
    smoothing: .12,       // suavizado del scroll (1 = sin suavizar)
    zoom: 1.3             // acercamiento extra al seguir el pin
  };

  const ease = x => x * x * (3 - 2 * x);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  class TopoMap {
    constructor(canvas, ui, opts = OPTS) {
      this.cv = canvas;
      this.cx = canvas.getContext('2d');
      this.ui = ui;
      this.o = opts;
      this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      this.cam = { x: opts.world.w / 2, y: opts.world.h / 2 };
      this.shown = 0;
      this.contours = this.buildContours();
      this.readColors();
      this.resize = this.resize.bind(this);
      this.tick = this.tick.bind(this);
    }

    readColors() {
      // light-dark() solo se resuelve al aplicarse a un elemento: leemos colores ya calculados.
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

    /* Marching squares: devuelve, por cada nivel, una lista de segmentos. */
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

    /* Posición del pin en la ruta para un progreso t (0-1). */
    along(t) {
      const S = this.o.stops;
      let i = 0;
      while (i < S.length - 2 && t > S[i + 1][4]) i++;
      const f = ease(clamp((t - S[i][4]) / (S[i + 1][4] - S[i][4])));
      return { x: S[i][1] + (S[i + 1][1] - S[i][1]) * f, y: S[i][2] + (S[i + 1][2] - S[i][2]) * f, i };
    }

    resize() {
      const c = this.cv, W = c.clientWidth, H = c.clientHeight, wide = W > 700, { w, h } = this.o.world;
      Object.assign(this, { W, H, wide });
      this.readColors();
      c.width = W * this.dpr; c.height = H * this.dpr;
      this.cx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ox = wide ? W * .6 : W * .5;
      this.oy = wide ? H * .5 : H * .3;
      this.fit = Math.min((wide ? W * .7 : W * 1.05) / w, H * (wide ? .8 : .3) / h);
    }

    progress() {
      const max = this.ui.track.offsetHeight - innerHeight;
      return max > 0 ? clamp(scrollY / max) : 0;
    }

    drawPin(x, y, s) {
      const cx = this.cx, A = this.c.ink;
      cx.save(); cx.translate(x, y); cx.scale(s, s);
      cx.globalAlpha = .15; cx.fillStyle = A; cx.beginPath(); cx.ellipse(0, 2, 9, 3.5, 0, 0, 6.3); cx.fill(); cx.globalAlpha = 1;
      cx.fillStyle = A; cx.beginPath();
      cx.moveTo(0, 0); cx.bezierCurveTo(-4, -10, -13, -16, -13, -26); cx.arc(0, -26, 13, Math.PI, 0); cx.bezierCurveTo(13, -16, 4, -10, 0, 0); cx.fill();
      cx.fillStyle = this.c.bg; cx.beginPath(); cx.arc(0, -26, 5, 0, 6.3); cx.fill();
      cx.restore();
    }

    tick() {
      const { cx, o, W, H } = this, C = this.c, S = o.stops, s = this.progress();
      this.shown += (s - this.shown) * (this.still ? 1 : o.smoothing);
      if (Math.abs(s - this.shown) < .0008) this.shown = s;
      const t = this.shown, q = this.along(t), zoom = ease(Math.min(1, t / .08)), z = this.fit * (1 + o.zoom * zoom);
      const k = this.still ? 1 : .2, cw = o.world.w / 2, ch = o.world.h / 2;
      this.cam.x += (cw + (q.x - cw) * zoom - this.cam.x) * k;
      this.cam.y += (ch + (q.y - ch) * zoom - this.cam.y) * k;
      const X = x => (x - this.cam.x) * z + this.ox, Y = y => (y - this.cam.y) * z + this.oy;

      cx.clearRect(0, 0, W, H);

      // Cuadrícula
      cx.strokeStyle = C.line; cx.globalAlpha = .45; cx.lineWidth = 1;
      for (let g = -400; g <= o.world.w + 400; g += 100) { cx.beginPath(); cx.moveTo(X(g), 0); cx.lineTo(X(g), H); cx.stroke(); }
      for (let g = -400; g <= o.world.h + 400; g += 100) { cx.beginPath(); cx.moveTo(0, Y(g)); cx.lineTo(W, Y(g)); cx.stroke(); }

      // Curvas de nivel (cada cuarta, más marcada)
      cx.strokeStyle = C.muted;
      this.contours.forEach((seg, n) => {
        cx.globalAlpha = .12 + n * .016 + (n % 4 === 3 ? .1 : 0);
        cx.lineWidth = n % 4 === 3 ? 1.2 : .8;
        cx.beginPath();
        for (let m = 0; m < seg.length; m += 2) { cx.moveTo(X(seg[m][0]), Y(seg[m][1])); cx.lineTo(X(seg[m + 1][0]), Y(seg[m + 1][1])); }
        cx.stroke();
      });

      cx.globalAlpha = 1;

      // Ruta prevista
      cx.setLineDash([4, 7]); cx.strokeStyle = C.muted; cx.lineWidth = 1.5; cx.beginPath();
      S.forEach((p, i) => i ? cx.lineTo(X(p[1]), Y(p[2])) : cx.moveTo(X(p[1]), Y(p[2])));
      cx.stroke(); cx.setLineDash([]);

      // Ruta recorrida
      cx.strokeStyle = C.ink; cx.lineWidth = 2.5; cx.lineJoin = 'round'; cx.beginPath();
      cx.moveTo(X(S[0][1]), Y(S[0][2]));
      for (let i = 1; i <= q.i; i++) cx.lineTo(X(S[i][1]), Y(S[i][2]));
      cx.lineTo(X(q.x), Y(q.y)); cx.stroke();

      // Etapas
      cx.font = o.font; cx.textBaseline = 'middle';
      let reached = 0;
      S.forEach((p, i) => {
        const px = X(p[1]), py = Y(p[2]), pass = t >= p[4] - .02;
        if (pass) reached = i;
        cx.fillStyle = pass ? C.ink : C.bg; cx.strokeStyle = pass ? C.ink : C.muted; cx.lineWidth = 1.5;
        cx.beginPath(); cx.arc(px, py, 5, 0, 6.3); cx.fill(); cx.stroke();
        const d = Math.abs(t - p[4]);
        if (d < .03 && !this.still) { cx.globalAlpha = 1 - d / .03; cx.strokeStyle = C.ink; cx.lineWidth = 1; cx.beginPath(); cx.arc(px, py, 7 + d * 700, 0, 6.3); cx.stroke(); cx.globalAlpha = 1; }
        cx.fillStyle = pass ? C.ink : C.muted; cx.fillText(p[0], px + 12, py + 14);
      });

      this.drawPin(X(q.x), Y(q.y), this.wide ? .9 : .75);

      // Marcador
      const r = o.readouts, e = ease(Math.min(1, t / S[S.length - 1][4]));
      const lerp = ([a, b]) => Math.round(a + (b - a) * e);
      this.ui.stage.textContent = S[reached][3];
      this.ui.position.textContent = '#' + Math.max(1, lerp(r.position));
      this.ui.calls.textContent = lerp(r.calls);
      this.ui.bar.style.width = (s * 100) + '%';

      requestAnimationFrame(this.tick);
    }

    start() {
      addEventListener('resize', this.resize);
      // Si cambia el tema (sistema o data-theme), se vuelven a leer los colores
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.readColors());
      new MutationObserver(() => this.readColors()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      this.resize();
      requestAnimationFrame(this.tick);
    }
  }

  window.TopoMap = TopoMap;
})();
