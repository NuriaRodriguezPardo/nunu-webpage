# ✦ Mi web personal

Web personal para el enlace de la bio de Instagram: minimalismo, cristal (glassmorphism) y un toque de fantasía.
HTML, CSS y JavaScript sin frameworks ni dependencias, lista para **GitHub Pages**, con un **panel de edición** para cambiarlo todo sin tocar código.

```
index.html                 ← la web (se rellena sola a partir de /data)
admin/                     ← panel de edición (tuweb/admin/)
data/config.json           ← textos, secciones, redes, canciones, colores
data/books.json            ← libros
data/generated/            ← títulos y portadas de Spotify (se genera al publicar)
assets/css/tokens.css      ← PALETA Y VARIABLES DE DISEÑO
assets/css/main.css        ← base, cristal, navegación
assets/css/sections.css    ← estilos de cada sección (incluido el dragón)
assets/js/sections/        ← un archivo por tipo de sección
scripts/update-data.mjs    ← Spotify + sincronización de Goodreads (lo ejecuta GitHub Actions)
scripts/build.mjs          ← prepara la carpeta publicada y los metadatos para compartir
.github/workflows/deploy.yml ← publicación automática
```

---

## 1. Planificación

### Arquitectura

- **Web estática sin frameworks.** React/Vite no aportaba nada aquí: la web es ligera, carga en un instante desde Instagram y no hay que compilar nada para verla en local.
- **El contenido no está en el HTML.** Todo vive en `data/config.json` y `data/books.json`. `main.js` lee esos archivos y pinta las secciones en el orden en que aparecen.
- **Secciones modulares.** Cada sección tiene un `type` (`hero`, `links`, `reading`, `music`, `text`, `cards`) y se puede añadir, quitar, ocultar (`"visible": false`) o reordenar. Puedes repetir tipos: por ejemplo, dos secciones de tarjetas (“Series” y “Viajes”).
- **GitHub Actions** publica la web en cada cambio y una vez al día (para refrescar portadas y sincronizar Goodreads).

### Goodreads: qué se puede hacer de verdad (comprobado en diciembre de 2026)

| Vía | Estado |
|---|---|
| API oficial | Cerrada a desarrolladores nuevos desde diciembre de 2020. No se puede usar. |
| Feeds RSS de estanterías | **Retirados en octubre de 2026.** Todas las URL `list_rss` devuelven 404. |
| Páginas de estanterías | Ahora exigen iniciar sesión. |
| **Exportar CSV** (My Books → Import and export) | Oficial y estable. Incluye título, autor, ISBN, valoración y **fecha de lectura**. |
| Widget público de estanterías | Sigue funcionando, pero no es una API documentada: no trae fechas de lectura ni progreso y puede cambiar sin aviso. |

**Solución montada (híbrida, sin credenciales en el frontend):**

1. **Importar el CSV desde el panel** (Libros → “Elegir CSV de Goodreads”). Trae tu historial con las fechas reales. Puedes repetirlo cuando quieras: no duplica libros.
2. **Sincronización diaria opcional** (panel → Secciones → Lectura): GitHub Actions lee el widget público y añade a `books.json` los libros nuevos, con la fecha en que los detecta. Si Goodreads cambia el widget, la sincronización deja de añadir libros pero la web sigue funcionando.
3. **Edición manual** de cualquier libro: fecha, valoración, portada y **progreso de lectura** (Goodreads no ofrece el progreso de forma pública).

Las portadas salen del propio libro, del ISBN (Open Library) o, si no hay ninguna, se dibuja un lomo con el título.

### Spotify

- Se usan los **Embeds oficiales y la iFrame API** de Spotify. No hay ningún reproductor “pirata”.
- Si quien visita la web **no tiene sesión de Spotify** en el navegador, oye un **fragmento de 30 s**. Con sesión iniciada, la canción completa. Es una limitación de Spotify y se respeta.
- El script de Spotify **solo se carga al pulsar una canción**: la web va más rápida y no hay cookies de Spotify antes de esa interacción.
- **Título y portada se obtienen solos** con el oEmbed oficial durante la publicación. Si quieres, puedes escribirlos a mano en el panel.

### Sistema de administración: alternativas valoradas

| Opción | Ventajas | Inconvenientes |
|---|---|---|
| Editar los JSON en github.com | Cero configuración | Hay que tocar JSON y es fácil equivocarse |
| CMS externo (Decap, TinaCMS…) | Interfaz completa | Requiere un servidor OAuth u otro servicio y más piezas que mantener |
| Backend propio (Firebase, Supabase…) | Cambios al instante | Servicio externo, costes potenciales y seguridad que mantener |
| **Panel integrado + API de GitHub** ✅ | Sin servidores, gratis, cada cambio queda guardado en el historial | Los cambios tardan 1-2 min en verse; necesitas un token |

**Elegido: panel integrado que guarda en GitHub.**
GitHub Pages no puede guardar nada por sí mismo, así que el panel hace un *commit* en tu repositorio con un **token personal de grano fino** limitado a ese repositorio y al permiso *Contents*. El token **nunca** se guarda en el código: vive solo en tu navegador. Cualquiera puede abrir `/admin`, pero sin tu token no puede guardar nada.

---

## 2. Diseño

- **Paleta** centralizada en `assets/css/tokens.css` (y editable desde el panel → Apariencia). Todos los tonos intermedios se calculan a partir de los cinco colores base, así que si cambias un color se adapta toda la web.
- **Cristal:** fondo translúcido, desenfoque, borde iluminado en degradado, reflejo que sigue al cursor, destello al pasar el ratón y onda al pulsar. La intensidad del desenfoque y la transparencia se ajustan en el panel.
- **Fondo vivo:** manchas de color difuminadas que se mueven despacio (son lo que hace “brillar” el cristal) y pocas estrellas de cuatro puntas.
- **Tipografía:** Cormorant Garamond (títulos, aire literario) y Manrope (texto). Hay otras dos combinaciones en el panel.
- **Navegación:** cápsula de cristal flotante. Arriba en ordenador y abajo en móvil (al alcance del pulgar); se esconde al bajar y reaparece al subir.
- **Lectura:** cursivas, tonos terracota, portadas con lomo, efecto de libro que se abre al pasar el ratón y estanterías por año.
- **El dragón:** tres capas. Detrás del cristal está la silueta del dragón (sus dedos y un ojo encendido que parpadea), que el desenfoque convierte en sombra. Encima, las garras **atraviesan** el panel: agujeros mellados, arañazos, grietas y esquirlas. Al pasar el ratón la garra empuja, las grietas crecen, el cristal tiembla, el ojo se enciende y la pupila sigue al cursor. Es un SVG original y vectorial: pesa muy poco y usa la paleta de la web.
- **Música:** pestañas por artista, tarjetas con portada y un vinilo que asoma y gira mientras suena. El reproductor oficial aparece en una cápsula flotante.
- **Accesibilidad:** contraste alto, enlace “Saltar al contenido”, pestañas manejables con teclado, textos alternativos y respeto a **reducir movimiento** (sin animaciones ni destellos).

---

## 3. Publicar en GitHub Pages

1. **Crea el repositorio** en GitHub con el nombre **`TU-USUARIO.github.io`** (así la web queda en `https://TU-USUARIO.github.io/`). Puede ser público.
2. **Sube los archivos.** La forma más fácil: en el repositorio vacío, *uploading an existing file* → arrastra **todo el contenido** de esta carpeta, incluidas `.github` y `.nojekyll`.
   - En Mac, las carpetas que empiezan por punto están ocultas: pulsa `Cmd + Shift + .` en el Finder para verlas.
   - Con Git: `git init && git add . && git commit -m "Mi web" && git branch -M main && git remote add origin https://github.com/TU-USUARIO/TU-USUARIO.github.io.git && git push -u origin main`
3. **Activa Pages con Actions:** *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
4. Ve a la pestaña **Actions**. Si no se ha lanzado sola, abre “Publicar web” y pulsa **Run workflow**. En 1-2 minutos aparece el enlace verde con tu web.
5. Edita tus datos (siguiente apartado) y pon el enlace en tu bio de Instagram.

> Si usas otro nombre de repositorio, la web queda en `https://TU-USUARIO.github.io/NOMBRE/` y funciona igual (todas las rutas son relativas).

## 4. Primera configuración desde el panel

1. Abre `https://TU-USUARIO.github.io/admin/` (o pulsa el ✦ discreto del pie de página).
2. **Publicación:**
   - Repositorio: `TU-USUARIO/TU-USUARIO.github.io`. Rama: `main`.
   - Crea el token en [GitHub → Fine-grained tokens](https://github.com/settings/personal-access-tokens/new):
     - *Repository access:* Only select repositories → tu repo.
     - *Permissions → Repository → Contents: Read and write*.
     - Una caducidad razonable (90 días, por ejemplo).
   - Pégalo y pulsa **Guardar token y probar**.
3. **Secciones:** tu nombre, descripción, cita, foto, enlaces de LinkedIn y GitHub, y tu perfil de Goodreads.
4. **Libros:** importa el CSV de Goodreads.
5. **Música:** abre cada categoría y pega enlaces de Spotify (en la app: *Compartir → Copiar enlace de la canción*).
6. **Apariencia:** título, descripción y URL pública (para la previsualización al compartir).
7. Pulsa **Publicar**.

El panel guarda un **borrador** en tu navegador mientras editas. “Vista previa” y “Abrir borrador” te enseñan la web con los cambios antes de publicarlos.

## 5. Actualizarla en el día a día

| Quiero… | Dónde |
|---|---|
| Añadir o quitar una canción | Secciones → Música → categoría → pegar enlace / ✕ |
| Reordenar canciones o moverlas de categoría | Flechas ↑↓ / “Mover a otra categoría” |
| Marcar un libro como terminado | Libros → Leyendo ahora → “Marcar como terminado hoy” |
| Actualizar el progreso | Libros → Leyendo ahora → Progreso (%) |
| Nueva red social | Secciones → Redes → Añadir red o enlace |
| Nueva sección (sobre mí, series, viajes…) | Secciones → elegir tipo → Añadir |
| Ocultar, reordenar o borrar secciones | ◉ / ↑ ↓ / ✕ en la lista de secciones |
| Cambiar colores, cristal o tipografía | Apariencia |
| Cambiar una imagen | Botón “Subir…” en cualquier campo de imagen (se reduce sola antes de subirse) |

**Sin panel:** también puedes editar `data/config.json` o `data/books.json` directamente en github.com (icono del lápiz) y guardar. La web se republica sola.

**En local:** desde la carpeta, `python3 -m http.server 8000` y abre `http://localhost:8000` (o `npx serve`). No funciona abriendo `index.html` con doble clic, porque los navegadores bloquean la lectura de los JSON.

## 6. Ampliarla (para cuando quieras tocar código)

- **Tipo de sección nuevo:** crea `assets/js/sections/mitipo.js` con `export function render(section, ctx) { return '<section class="section" id="…">…</section>'; }` (y `mount()` si necesita interacción), regístralo en `sections/index.js` y añade su editor en `assets/js/admin/editors.js`.
- **Red social sin icono:** usa la plataforma “Web / otro enlace” o añade el icono en `assets/js/brands.js` (los trazados vienen de [Simple Icons](https://simpleicons.org), licencia CC0).
- **Imagen al compartir:** sustituye `assets/img/og-image.png` (1200×630) o sube otra desde Apariencia.

## 7. Pruebas realizadas

Probado en Chromium (escritorio 1280 px, tablet 820 px, móvil 390 y 360 px):

- ✅ Carga sin errores de JavaScript en consola. En el entorno de pruebas solo fallaban las peticiones externas bloqueadas por el entorno (Google Fonts, Spotify, Open Library).
- ✅ Navegación: enlace activo según la sección visible, scroll suave y pestañas de años y artistas con ratón y con flechas del teclado.
- ✅ Panel: añadir dos canciones pegando enlaces (`/intl-es/…?si=…` y `spotify:track:…`), crear una sección, ocultar otra, reordenar, cambiar un color e importar un CSV de Goodreads con comas y comillas (ignora los “to-read”).
- ✅ La vista previa del borrador refleja todos esos cambios.
- ✅ Publicar hace un commit por archivo con el `sha` correcto (probado contra una API de GitHub simulada).
- ✅ Al pulsar una canción se abre el reproductor oficial (con el embed normal como respaldo si la iFrame API no carga).
- ✅ Todos los enlaces externos se abren en una pestaña nueva con `rel="noopener noreferrer"`.
- ✅ Sin scroll horizontal en ningún tamaño. Con “reducir movimiento” todo se ve sin animaciones.
- ✅ Scripts: el análisis del widget de Goodreads, la sincronización (sin duplicados) y los metadatos de Spotify, probados con respuestas simuladas. `build.mjs` genera los metadatos Open Graph, `sitemap.xml` y `robots.txt`.

**Pendiente de comprobar en tu GitHub real** (no se puede hacer desde fuera de tu cuenta):

- que la Action termina en verde y la web abre en `https://TU-USUARIO.github.io/`;
- que una canción suena;
- que “Publicar” desde el panel crea el commit;
- la previsualización del enlace (pégalo en WhatsApp o en el [Sharing Debugger de Facebook](https://developers.facebook.com/tools/debug/)).

## 8. Seguridad y privacidad

- No hay contraseñas, tokens ni claves en el código. El token de GitHub solo se guarda en tu navegador (y en `localStorage` únicamente si marcas “recordar”).
- Los enlaces que se escriben en el panel se filtran: solo se aceptan `https://`, `mailto:` y rutas relativas (nada de `javascript:`).
- Los textos se escapan antes de mostrarse.
- `/admin` está marcado como `noindex` y excluido en `robots.txt`.
- Si pierdes el dispositivo o sospechas del token: GitHub → Settings → Developer settings → *Fine-grained tokens* → **Revoke**.
