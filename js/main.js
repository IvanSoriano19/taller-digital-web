/**
 * Arranque de la landing: datos de la empresa, mapa animado y formulario.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const SITE = window.SITE || {};

  // 1. Datos de la empresa en la página
  document.querySelectorAll('[data-k]').forEach(el => {
    const v = SITE[el.dataset.k];
    if (v) el.textContent = v;
  });
  if (SITE.name) document.title = SITE.name + ' · ' + (SITE.tagline || '');
  $('yr').textContent = new Date().getFullYear();

  // 2. Mapa animado
  new window.TopoMap($('c'), {
    track: $('track'), stage: $('rf'), position: $('rp'), calls: $('rl'), bar: $('pb')
  }).start();

  // 3. Formulario (de muestra: aún no envía nada)
  const form = $('f'), ok = $('ok');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = $('fn').value.trim(), phone = $('ft').value.trim();
    ok.style.display = 'block';
    if (!name || !phone) { ok.textContent = 'Pon al menos tu nombre y un teléfono para poder llamarte.'; return; }
    ok.textContent = 'Gracias, ' + name + '. Esto es una versión de muestra, así que el mensaje no se ha enviado todavía.';
  });
})();
