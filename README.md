# Taller Digital · Landing

Web de presentación de **Taller Digital** (nombre provisional): diseño web y SEO local para instaladores, oficios y empresas de servicios.

## Verla en local

Es una web estática, sin dependencias. Basta con abrir `index.html` en el navegador, o servirla:

```bash
npx serve .        # o: python3 -m http.server 8000
```

## Estructura

```
index.html          Contenido y estructura
css/styles.css      Estilos (colores en variables CSS, modo claro y oscuro)
js/config.js        Nombre, lema y datos de contacto  ← cambiar aquí el nombre
js/topo-map.js      Mapa de la historia, avanza con el scroll (OPTS al principio)
js/main.js          Arranque: datos, tema, tamaño del nombre, mapa, botón de acción y formulario
assets/             Logo, favicon e imagen para redes (og.png)
robots.txt          Permite el rastreo y apunta al sitemap
sitemap.xml         Mapa del sitio para Google (añadir cada página nueva)
```

## Diseño

- Portada: el nombre en Inter 900 de lado a lado (main.js ajusta el tamaño al ancho; en móvil, dos líneas), un móvil con una web de ejemplo flotando delante y dos datos reales en mono en las esquinas de abajo.
- Una sola luz de estudio desde arriba y una sombra suave bajo el móvil. Sin degradados de colores ni brillos.
- Una sola acción: la barra de vidrio de abajo. Fuera del contacto lleva al formulario; en el contacto, lo envía.
- Modo claro por defecto. El botón redondo de la barra superior cambia a oscuro y se recuerda (localStorage).
- Movimiento: el móvil flotando (5 s por ciclo) y el mapa de la historia, que avanza con el scroll (búsqueda, competencia, te elige, SEO y reseña). Nada más aparece al bajar. Con "reducir movimiento" el móvil se queda quieto y el mapa sigue al scroll sin suavizado.
- Evitar: etiquetas en mayúsculas sobre los títulos, tarjetas, pastillas, flechas en botones, iconos decorativos, datos inventados y frases de dos palabras.

## SEO

- Title, description, canonical y Open Graph en el `<head>` de `index.html`.
- Datos estructurados JSON-LD: `ProfessionalService`, `WebSite` y `FAQPage` (las preguntas deben coincidir con las de la sección visible).
- El dominio usado es `https://tallerdigital.es/` (provisional): cambiarlo en canonical, Open Graph, JSON-LD, robots.txt y sitemap.xml cuando esté comprado.
- Estrategia completa: documento "Estrategia SEO · Taller Digital".

## Pendiente

- Nombre definitivo, dominio, correo y teléfono reales (`js/config.js`).
- Conectar el formulario (Formspree, Netlify Forms o un endpoint propio).
- Personalizar la animación: colinas, etapas, colores y lecturas están en `OPTS` de `js/topo-map.js`.
