/**
 * Contrôle du site réellement en ligne, après déploiement.
 *
 * verify-build.mjs valide ce que l'on publie ; ce script valide ce que Google
 * reçoit : codes HTTP, redirections, canonical, sitemap accessible. Il tourne
 * dans la CI après chaque déploiement, et se lance à la main avec
 * `npm run check:live` (ou `node scripts/check-live.mjs https://autre-domaine`).
 */

import { ROUTES, SITE, canonicalUrl } from '../src/seo/site.config.mjs';

const origin = (process.argv[2] ?? SITE.origin).replace(/\/$/, '');
const host = new URL(origin).host;

const failures = [];
let passed = 0;

const fetchNoRedirect = (url) => fetch(url, { redirect: 'manual', headers: { 'user-agent': 'davidmace-seo-check' } });

/** `message` décrit le problème : il n'est affiché que si le contrôle échoue. */
const check = (ok, message) => {
  if (ok) passed += 1;
  else failures.push(message);
};

for (const route of ROUTES) {
  const url = `${origin}${route.path}`;

  const response = await fetchNoRedirect(url);
  if (response.status !== 200) {
    failures.push(`${url} → ${response.status} (attendu 200${response.headers.get('location') ? `, redirige vers ${response.headers.get('location')}` : ''})`);
    continue;
  }

  const html = await response.text();
  process.stdout.write(`  ${route.path}\n`);

  const titles = [...html.matchAll(/<title>([\s\S]*?)<\/title>/g)];
  check(titles.length === 1, `${url} : ${titles.length} <title> (attendu 1)`);
  if (titles.length === 1) {
    check(titles[0][1].trim() === route.title, `${url} : titre « ${titles[0][1].trim()} » ≠ attendu`);
  }

  const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/)?.[1];
  check(canonical === canonicalUrl(route.path), `${url} : canonical « ${canonical} » ≠ « ${canonicalUrl(route.path)} »`);

  check(/<h1[\s>]/.test(html), `${url} : pas de <h1> dans le HTML servi (contenu dépendant du JS)`);
  check(!/noindex/i.test(html), `${url} : directive noindex présente`);

  // La variante sans slash doit rediriger en 301, pas renvoyer 404.
  if (route.path !== '/') {
    const bare = `${origin}${route.path.replace(/\/$/, '')}`;
    const redirect = await fetchNoRedirect(bare);
    // L'en-tête Location peut être relatif : on le résout avant de comparer.
    const location = redirect.headers.get('location');
    const resolved = location ? new URL(location, bare).href : null;
    check(
      redirect.status === 301 && resolved === url,
      `${bare} → ${redirect.status} vers ${resolved ?? '—'} (attendu 301 vers ${url})`
    );
  }
}

// Variantes d'hôte : elles doivent rediriger vers le domaine canonique.
// (Sans objet quand on teste un aperçu local.)
if (origin === SITE.origin) {
  for (const variant of [`https://www.${host}/`, `http://${host}/`]) {
    const response = await fetchNoRedirect(variant);
    check(
      [301, 302, 307, 308].includes(response.status),
      `${variant} → ${response.status} (attendu une redirection vers ${origin}/)`
    );
  }

  // Une URL www profonde enchaîne deux sauts : www/tarifs → /tarifs → /tarifs/.
  // Deux sauts sont sans conséquence pour Google (il en suit jusqu'à dix), mais
  // la chaîne doit aboutir à l'URL canonique — c'est cela qu'on vérifie, pas le
  // nombre de sauts. Au-delà de trois, quelque chose boucle.
  const deep = ROUTES.find((route) => route.path !== '/') ?? ROUTES[0];
  const expected = canonicalUrl(deep.path);
  let current = `https://www.${host}${deep.path.replace(/\/$/, '')}`;
  const chain = [current];

  for (let hop = 0; hop < 5 && current !== expected; hop += 1) {
    const response = await fetchNoRedirect(current);
    const location = response.headers.get('location');
    if (!location) break;
    current = new URL(location, current).href;
    chain.push(current);
  }

  check(
    current === expected && chain.length <= 3,
    `chaîne www : ${chain.join(' → ')} (attendu une arrivée sur ${expected} en 2 sauts au plus)`
  );
}

const sitemap = await fetch(`${origin}/sitemap.xml`);
check(sitemap.ok, `${origin}/sitemap.xml → ${sitemap.status}`);
if (sitemap.ok) {
  const xml = await sitemap.text();
  for (const route of ROUTES) {
    check(xml.includes(canonicalUrl(route.path)), `sitemap en ligne : ${canonicalUrl(route.path)} manquant`);
  }
}

const robots = await fetch(`${origin}/robots.txt`);
check(robots.ok, `${origin}/robots.txt → ${robots.status}`);

const missing = await fetchNoRedirect(`${origin}/cette-page-nexiste-pas/`);
check(missing.status === 404, `URL inexistante → ${missing.status} (attendu 404, surtout pas une redirection)`);

if (failures.length > 0) {
  console.error(`\n✗ ${failures.length} problème(s) sur ${origin} :\n`);
  for (const message of failures) console.error(`  • ${message}`);
  process.exit(1);
}

console.log(
  `\n✓ ${origin} : ${passed} contrôles passés sur ${ROUTES.length} pages ` +
  `(200 sur l'URL canonique, 301 sur la variante sans slash, titre et canonical conformes, sitemap et robots.txt servis).`
);
