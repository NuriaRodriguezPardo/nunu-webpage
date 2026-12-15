#!/usr/bin/env node
// Prepara la carpeta _site que se publica en GitHub Pages:
// copia solo los archivos públicos y rellena título, descripción y Open Graph desde data/config.json
// (Instagram y WhatsApp no ejecutan JavaScript al generar la previsualización del enlace).
import { readFile, writeFile, cp, rm, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url);
const OUT = new URL('_site/', ROOT);
const PUBLIC = ['index.html', '404.html', 'site.webmanifest', 'robots.txt', '.nojekyll', 'admin', 'assets', 'data'];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
for (const p of PUBLIC) {
  const src = new URL(p, ROOT);
  if (existsSync(src)) await cp(src, new URL(p, OUT), { recursive: true });
}

const config = JSON.parse(await readFile(new URL('data/config.json', ROOT), 'utf8'));
const site = config.site || {};
let base = String(site.url || '').trim();
if (base && !base.endsWith('/')) base += '/';
const abs = (p) => (!p ? '' : /^https?:\/\//.test(p) ? p : base ? base + p.replace(/^\//, '') : p);
const title = site.title || 'Mi web';
const description = site.description || '';
const image = abs(site.ogImage || 'assets/img/og-image.png');

const meta = `<!-- META:START (generado por scripts/build.mjs) -->
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(title)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${esc(image)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:url" content="${esc(base)}">
  <meta property="og:locale" content="es_ES">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(image)}">
  ${base ? `<link rel="canonical" href="${esc(base)}">` : ''}
  <!-- META:END -->`;

const indexUrl = new URL('index.html', OUT);
let html = await readFile(indexUrl, 'utf8');
html = html.replace(/<!-- META:START[\s\S]*?<!-- META:END -->/, meta);
html = html.replace('<html lang="es">', `<html lang="${esc(site.language || 'es')}">`);
await writeFile(indexUrl, html);

if (base) {
  await writeFile(new URL('sitemap.xml', OUT), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${esc(base)}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url></urlset>
`);
  await writeFile(new URL('robots.txt', OUT), `User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: ${base}sitemap.xml\n`);
}
console.log(`✓ _site preparado (${title})`);
