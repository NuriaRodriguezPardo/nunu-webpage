// Registro de tipos de sección.
// Para crear un tipo nuevo: añade un archivo con render(section, ctx) (y opcionalmente mount(el, section, ctx))
// y regístralo aquí. Las secciones de data/config.json eligen su tipo con "type".
import * as hero from './hero.js';
import * as links from './links.js';
import * as reading from './reading.js';
import * as music from './music.js';
import * as text from './text.js';
import * as cards from './cards.js';

export const SECTION_TYPES = { hero, links, reading, music, text, cards };
