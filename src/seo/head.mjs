/**
 * Description déclarative du <head> d'une page, dérivée de site.config.mjs.
 *
 * Un seul endroit décrit les balises : le build les sérialise dans le HTML
 * statique, et RouteMeta applique exactement la même liste au DOM lors d'une
 * navigation client. Impossible, par construction, d'avoir deux <title> ou un
 * canonical qui diverge de l'URL servie.
 */

import { SITE, canonicalUrl } from './site.config.mjs';

/** Marque les balises pilotées par RouteMeta, pour qu'il les retrouve et les réécrive. */
export const MANAGED_ATTRIBUTE = 'data-route-meta';
export const JSON_LD_SELECTOR = `script[type="application/ld+json"][${MANAGED_ATTRIBUTE}]`;

/**
 * @returns {{title: string, tags: Array<{name, attrs, key}>, jsonLd: object|null}}
 *   `key` identifie la balise de façon stable : il sert de sélecteur côté client
 *   pour mettre à jour la balise existante au lieu d'en ajouter une seconde.
 */
export function describeHead(route) {
  const url = canonicalUrl(route.path);
  const ogTitle = route.ogTitle ?? route.title;
  const ogDescription = route.ogDescription ?? route.description;
  const image = SITE.ogImage;
  const imageUrl = SITE.origin + image.path;

  const tags = [
    { name: 'meta', key: 'meta[name="description"]', attrs: { name: 'description', content: route.description } },
    { name: 'link', key: 'link[rel="canonical"]', attrs: { rel: 'canonical', href: url } },
    { name: 'meta', key: 'meta[property="og:title"]', attrs: { property: 'og:title', content: ogTitle } },
    { name: 'meta', key: 'meta[property="og:description"]', attrs: { property: 'og:description', content: ogDescription } },
    { name: 'meta', key: 'meta[property="og:url"]', attrs: { property: 'og:url', content: url } },
    { name: 'meta', key: 'meta[property="og:type"]', attrs: { property: 'og:type', content: 'website' } },
    { name: 'meta', key: 'meta[property="og:locale"]', attrs: { property: 'og:locale', content: SITE.locale } },
    { name: 'meta', key: 'meta[property="og:site_name"]', attrs: { property: 'og:site_name', content: SITE.name } },
    // Sans og:image, tout partage du lien s'affiche en carte grise sans visuel.
    { name: 'meta', key: 'meta[property="og:image"]', attrs: { property: 'og:image', content: imageUrl } },
    { name: 'meta', key: 'meta[property="og:image:alt"]', attrs: { property: 'og:image:alt', content: image.alt } },
    { name: 'meta', key: 'meta[property="og:image:width"]', attrs: { property: 'og:image:width', content: image.width } },
    { name: 'meta', key: 'meta[property="og:image:height"]', attrs: { property: 'og:image:height', content: image.height } },
    { name: 'meta', key: 'meta[name="twitter:card"]', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
  ];

  return { title: route.title, tags, jsonLd: route.jsonLd ?? null };
}

const escapeAttr = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const escapeText = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Sérialise le JSON-LD d'une route. Exporté pour que RouteMeta produise le même texte. */
export const renderJsonLd = (jsonLd) =>
  // `</script>` ne peut pas apparaître tel quel dans un bloc JSON-LD.
  JSON.stringify(jsonLd, null, 2).replace(/</g, '\\u003c');

/** Sérialise le <head> d'une route pour le HTML statique (build only). */
export function renderHead(route, { indent = '    ' } = {}) {
  const { title, tags, jsonLd } = describeHead(route);
  const lines = [`<title>${escapeText(title)}</title>`];

  for (const tag of tags) {
    const attrs = Object.entries(tag.attrs)
      .map(([key, value]) => `${key}="${escapeAttr(value)}"`)
      .join(' ');
    lines.push(`<${tag.name} ${attrs} />`);
  }

  if (jsonLd) {
    lines.push(
      `<script type="application/ld+json" ${MANAGED_ATTRIBUTE}>\n${renderJsonLd(jsonLd)}\n${indent}</script>`
    );
  }

  return lines.join(`\n${indent}`);
}
