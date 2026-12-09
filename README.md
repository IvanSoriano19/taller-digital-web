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
css/styles.css      Estilos (colores en variables CSS, tema claro y oscuro)
js/config.js        Nombre, lema y datos de contacto  ← cambiar aquí el nombre
js/topo-map.js      Animación del mapa: búsqueda, competencia, elección, SEO y final (OPTS al principio)
js/main.js          Arranque: datos, mapa y formulario
assets/             Logo, favicon e imagen para redes (og.png)
robots.txt          Permite el rastreo y apunta al sitemap
sitemap.xml         Mapa del sitio para Google (añadir cada página nueva)
```

## SEO

- Title, description, canonical y Open Graph en el `<head>` de `index.html`.
- Datos estructurados JSON-LD: `ProfessionalService`, `WebSite` y `FAQPage` (las preguntas deben coincidir con las de la sección visible).
- El dominio usado es `https://tallerdigital.es/` (provisional): cambiarlo en canonical, Open Graph, JSON-LD, robots.txt y sitemap.xml cuando esté comprado.
- Estrategia completa: documento "Estrategia SEO · Taller Digital".

## Pendiente

- Nombre definitivo, dominio, correo y teléfono reales (`js/config.js`).
- Conectar el formulario (Formspree, Netlify Forms o un endpoint propio).
- Personalizar la animación: colinas, etapas, colores y lecturas están en `OPTS` de `js/topo-map.js`.
