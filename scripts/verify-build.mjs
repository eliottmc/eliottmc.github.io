/**
 * Garde-fou d'indexation : refuse de livrer un dist/ qui casserait le SEO.
 *
 * Chaque règle correspond à un problème réellement constaté dans la Search
 * Console (404 sur les URL en /x/, chaînes de redirection, pages dupliquées,
 * `<title>` en double, canonical qui ne pointe pas sur la page servie).
 * Le build échoue avant le déploiement plutôt que six semaines plus tard dans
 * un rapport Google.
 *
 * Usage : node scripts/verify-build.mjs   (appelé automatiquement par npm run build)
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ROUTES, SITE, canonicalUrl, outputFile } from '../src/seo/site.config.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(projectRoot, 'dist');

const failures = [];
const fail = (message) => failures.push(message);

const all = (html, pattern) => [...html.matchAll(pattern)];

/** Valeur d'un attribut dans une balise déjà isolée, quel que soit l'ordre des attributs. */
const attr = (tag, name) => tag?.match(new RegExp(`${name}="([^"]*)"`))?.[1];

/**
 * Dimensions réelles d'un JPEG, lues dans son marqueur SOF.
 * Les balises og:image:width/height viennent de la config : sans relecture du
 * fichier, régénérer l'image à une autre taille ferait mentir les balises et
 * les réseaux sociaux recadreraient de travers.
 */
const jpegSize = (buffer) => {
  let offset = 2; // on saute le marqueur SOI
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) { offset += 1; continue; }
    const marker = buffer[offset + 1];
    const isStartOfFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isStartOfFrame) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + buffer.readUInt16BE(offset + 2);
  }
  return null;
};

/** Chemins de tous les fichiers d'une arborescence, relatifs à sa racine. */
const walkAll = (dir, prefix = '') =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    const relative = prefix ? `${prefix}/${entry}` : entry;
    return statSync(full).isDirectory() ? walkAll(full, relative) : [relative];
  });

// ---------------------------------------------------------------------------
// 1. Une page = un fichier, un seul <title>, un seul canonical, du vrai contenu
// ---------------------------------------------------------------------------
const seenTitles = new Map();
const seenDescriptions = new Map();
let checkedOgImage = false; // l'image est la même partout : une lecture suffit

for (const route of ROUTES) {
  const relative = outputFile(route.path);
  const file = join(distDir, relative);

  if (!existsSync(file)) {
    fail(`${route.path} : dist/${relative} absent — l'URL renverrait un 404.`);
    continue;
  }

  const raw = readFileSync(file, 'utf8');
  // Les commentaires HTML peuvent contenir le texte d'une balise : on analyse
  // le document sans eux pour ne pas compter de fausses occurrences.
  const html = raw.replace(/<!--[\s\S]*?-->/g, '');

  const titles = all(html, /<title>([\s\S]*?)<\/title>/g);
  if (titles.length !== 1) {
    fail(`${route.path} : ${titles.length} balises <title> (il en faut exactement une).`);
  } else {
    const title = titles[0][1].trim();
    if (title !== route.title) {
      fail(`${route.path} : <title> « ${title} » ≠ config « ${route.title} ».`);
    }
    if (seenTitles.has(title)) {
      fail(`${route.path} : <title> identique à ${seenTitles.get(title)} — Google y verra des doublons.`);
    }
    seenTitles.set(title, route.path);
  }

  const canonicals = all(html, /<link[^>]+rel="canonical"[^>]*>/g);
  if (canonicals.length !== 1) {
    fail(`${route.path} : ${canonicals.length} balises canonical (il en faut exactement une).`);
  } else {
    const href = attr(canonicals[0][0], 'href');
    const expected = canonicalUrl(route.path);
    if (href !== expected) {
      fail(`${route.path} : canonical « ${href} » au lieu de « ${expected} ».`);
    }
  }

  const descriptions = all(html, /<meta[^>]+name="description"[^>]*>/g);
  if (descriptions.length !== 1) {
    fail(`${route.path} : ${descriptions.length} meta description (il en faut exactement une).`);
  } else {
    const content = attr(descriptions[0][0], 'content');
    if (content !== route.description) {
      fail(`${route.path} : meta description différente de la config.`);
    }
    if (seenDescriptions.has(content)) {
      fail(`${route.path} : meta description identique à ${seenDescriptions.get(content)}.`);
    }
    seenDescriptions.set(content, route.path);
  }

  // Contenu réellement présent dans le HTML servi, sans exécution de JS.
  const body = (html.split('</head>')[1] ?? '').replace(/<script[\s\S]*?<\/script>/g, '');
  const text = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (text.length < 400) {
    fail(`${route.path} : seulement ${text.length} caractères de texte prérendu — la page dépend du JS.`);
  }
  if (!/<h1[\s>]/.test(body)) {
    fail(`${route.path} : pas de <h1> dans le HTML prérendu.`);
  }

  // Restreint à la balise robots : chercher « noindex » dans tout le document
  // ferait échouer le build dès qu'une page emploie le mot dans son texte.
  const robotsMeta = html.match(/<meta[^>]+name="robots"[^>]*>/i)?.[0];
  if (robotsMeta && /noindex/i.test(attr(robotsMeta, 'content') ?? '')) {
    fail(`${route.path} : balise robots en noindex.`);
  }

  // Vignette de partage : son absence passe inaperçue jusqu'au premier partage.
  const ogImage = all(html, /<meta[^>]+property="og:image"[^>]*>/g);
  if (ogImage.length !== 1) {
    fail(`${route.path} : ${ogImage.length} balises og:image (il en faut exactement une).`);
  } else {
    const src = attr(ogImage[0][0], 'content');
    if (!src?.startsWith(SITE.origin)) {
      fail(`${route.path} : og:image « ${src} » doit être une URL absolue sur ${SITE.origin}.`);
    } else {
      const imageFile = join(distDir, src.slice(SITE.origin.length + 1));
      if (!existsSync(imageFile)) {
        fail(`${route.path} : og:image introuvable dans dist (${src}).`);
      } else if (/\.jpe?g$/i.test(imageFile) && !checkedOgImage) {
        checkedOgImage = true;
        const size = jpegSize(readFileSync(imageFile));
        const declared = `${attr(html.match(/<meta[^>]+property="og:image:width"[^>]*>/)?.[0] ?? '', 'content')}x${attr(html.match(/<meta[^>]+property="og:image:height"[^>]*>/)?.[0] ?? '', 'content')}`;
        if (!size) {
          fail(`og:image : impossible de lire les dimensions de ${src}.`);
        } else if (`${size.width}x${size.height}` !== declared) {
          fail(`og:image : le fichier fait ${size.width}x${size.height} mais les balises annoncent ${declared}.`);
        } else if (size.width < 1200 || size.height < 630) {
          fail(`og:image : ${size.width}x${size.height} est sous le minimum recommandé de 1200x630.`);
        }
      }
    }
  }

  // Un lien interne sans slash final déclencherait une redirection évitable.
  // L'ancre et la query sont retirées avant le test, et non exclues de la
  // recherche : « /contact#form » doit être contrôlé, pas ignoré.
  for (const [, href] of all(html, /href="(\/[^"]*)"/g)) {
    const path = href.split(/[#?]/)[0];
    const isFile = /\.[a-z0-9]+$/i.test(path);
    if (path && !isFile && !path.endsWith('/')) {
      fail(`${route.path} : lien interne « ${href} » sans slash final (301 évitable).`);
    }
  }

  // Les assets référencés doivent exister : un build serveur désynchronisé du
  // build client produirait des images mortes dans le HTML prérendu.
  for (const [, url] of all(html, /(?:src|href)="(\/assets\/[^"]+)"/g)) {
    if (!existsSync(join(distDir, url.slice(1)))) {
      fail(`${route.path} : asset manquant ${url}.`);
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Aucun fichier .html parasite : il créerait une URL dupliquée de plus
// ---------------------------------------------------------------------------
const expectedFiles = new Set([...ROUTES.map((route) => outputFile(route.path)), '404.html']);

const htmlFiles = walkAll(distDir).filter((file) => file.endsWith('.html'));
for (const file of htmlFiles) {
  if (!expectedFiles.has(file)) {
    fail(`dist/${file} : fichier HTML inattendu — URL dupliquée potentielle.`);
  }
}

// ---------------------------------------------------------------------------
// 3. 404 : une vraie page d'erreur, non indexable, sans redirection JS
// ---------------------------------------------------------------------------
const notFound = join(distDir, '404.html');
if (!existsSync(notFound)) {
  fail('dist/404.html absent.');
} else {
  const html = readFileSync(notFound, 'utf8');
  if (!/<meta[^>]+name="robots"[^>]+noindex/i.test(html)) {
    fail('dist/404.html : il manque <meta name="robots" content="noindex">.');
  }
  if (/location\s*\.\s*(replace|assign|href)|http-equiv="refresh"/i.test(html)) {
    fail('dist/404.html : redirection automatique — c’est ce qui produisait les « erreurs de redirection ».');
  }
}

// ---------------------------------------------------------------------------
// 4. sitemap.xml et robots.txt cohérents avec les fichiers réellement produits
// ---------------------------------------------------------------------------
const sitemapFile = join(distDir, 'sitemap.xml');
if (!existsSync(sitemapFile)) {
  fail('dist/sitemap.xml absent.');
} else {
  const sitemap = readFileSync(sitemapFile, 'utf8');
  const locs = all(sitemap, /<loc>([^<]+)<\/loc>/g).map(([, loc]) => loc);
  const expectedLocs = ROUTES.map((route) => canonicalUrl(route.path));

  for (const loc of locs) {
    if (!expectedLocs.includes(loc)) {
      fail(`sitemap : ${loc} ne correspond à aucune route (URL morte ou mal formée).`);
    }
    if (!loc.startsWith(`${SITE.origin}/`)) {
      fail(`sitemap : ${loc} n'est pas sur ${SITE.origin} (variante www/http = redirection).`);
    }
    if (!loc.endsWith('/')) {
      fail(`sitemap : ${loc} sans slash final — Google suivrait une redirection 301.`);
    }
  }
  for (const loc of expectedLocs) {
    if (!locs.includes(loc)) fail(`sitemap : ${loc} manquant.`);
  }
}

const robotsFile = join(distDir, 'robots.txt');
if (!existsSync(robotsFile)) {
  fail('dist/robots.txt absent.');
} else {
  const robots = readFileSync(robotsFile, 'utf8');
  if (!robots.includes(`Sitemap: ${SITE.origin}/sitemap.xml`)) {
    fail('robots.txt : ligne Sitemap absente ou pointant ailleurs.');
  }
  if (/^\s*Disallow:\s*\/\s*$/m.test(robots)) {
    fail('robots.txt : « Disallow: / » bloquerait tout le site.');
  }
}

// ---------------------------------------------------------------------------
// 5. Navigations écrites en JavaScript : invisibles dans le HTML produit
// ---------------------------------------------------------------------------
// `window.location.href = '/contact'` n'apparaît pas sous forme de <a href>,
// donc le contrôle des liens ci-dessus ne le voit pas. On relit les sources.
const sourceDir = join(projectRoot, 'src');
for (const file of walkAll(sourceDir)) {
  if (!/\.(jsx?|mjs)$/.test(file)) continue;
  const source = readFileSync(join(sourceDir, file), 'utf8');
  for (const [, , path] of source.matchAll(/location\.href\s*=\s*(['"])(\/[^'"]*)\1/g)) {
    const clean = path.split(/[#?]/)[0];
    if (clean && !/\.[a-z0-9]+$/i.test(clean) && !clean.endsWith('/')) {
      fail(`src/${file} : navigation JS vers « ${path} » sans slash final (301 évitable).`);
    }
  }
}

// ---------------------------------------------------------------------------
// 6. CNAME : sans lui dans l'artefact, GitHub Pages peut perdre le domaine
// ---------------------------------------------------------------------------
const cname = join(distDir, 'CNAME');
if (!existsSync(cname)) {
  fail('dist/CNAME absent — le domaine personnalisé n’est plus garanti.');
} else {
  const host = readFileSync(cname, 'utf8').trim();
  if (host !== new URL(SITE.origin).host) {
    fail(`dist/CNAME contient « ${host} » au lieu de « ${new URL(SITE.origin).host} ».`);
  }
}

// ---------------------------------------------------------------------------
if (failures.length > 0) {
  console.error(`\n✗ ${failures.length} problème(s) d'indexation détecté(s) :\n`);
  for (const message of failures) console.error(`  • ${message}`);
  console.error('\nBuild refusé : corrigez avant de déployer.\n');
  process.exit(1);
}

console.log(`✓ ${ROUTES.length} pages vérifiées : titres uniques, canonical exact, contenu prérendu, sitemap cohérent.`);
