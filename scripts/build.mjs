/**
 * Build du site : bundle client → bundle serveur → prérendu → sitemap/robots → vérification.
 *
 * Chaque route de src/seo/site.config.mjs devient un vrai fichier
 * dist/<route>/index.html, complet (contenu + <head>) avant toute exécution de
 * JavaScript. C'est ce que Googlebot reçoit au premier passage, sans dépendre
 * du rendu différé, et c'est la forme de dossier qui fait répondre les deux
 * écritures d'une URL sur GitHub Pages (/tarifs → 301 → /tarifs/ → 200).
 */

import { build } from 'vite';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { renderHead } from '../src/seo/head.mjs';
import { ROUTES, SITE, canonicalUrl, outputFile } from '../src/seo/site.config.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(projectRoot, 'dist');
const ssrDir = join(projectRoot, '.ssr-build');

const run = async () => {
  console.log('→ build client');
  await build({ configFile: join(projectRoot, 'vite.config.js') });

  console.log('→ build serveur (prérendu)');
  rmSync(ssrDir, { recursive: true, force: true });
  await build({
    configFile: join(projectRoot, 'vite.config.js'),
    build: {
      ssr: join(projectRoot, 'src/entry-server.jsx'),
      outDir: ssrDir,
      emptyOutDir: true,
      // Les assets sont déjà émis par le build client, avec les mêmes noms
      // hachés : le bundle serveur n'a qu'à les référencer.
      ssrEmitAssets: false,
      copyPublicDir: false,
    },
  });

  // Vite nomme la sortie .mjs ou .js selon la version : on prend celle qui existe.
  const entry = ['entry-server.mjs', 'entry-server.js']
    .map((name) => join(ssrDir, name))
    .find((file) => existsSync(file));
  if (!entry) throw new Error(`Bundle de prérendu introuvable dans ${ssrDir}`);
  const { render } = await import(pathToFileURL(entry).href);

  // Gabarit produit par Vite : contient les <script>/<link> vers les bundles.
  const template = readFileSync(join(distDir, 'index.html'), 'utf8');
  for (const marker of ['<!--seo-head-->', '<!--app-html-->']) {
    if (!template.includes(marker)) {
      throw new Error(`Gabarit invalide : ${marker} absent de dist/index.html`);
    }
  }

  console.log('→ prérendu des pages');
  for (const route of ROUTES) {
    const markup = render(route.path);

    // Vérifié ici, avant écriture : si un composant lève pendant le rendu
    // serveur ou si l'arbre revient vide, le build s'arrête au point de
    // production. Sans ce contrôle, le seul filet serait le seuil de texte du
    // vérificateur, et le navigateur masquerait le problème en rendant la page
    // côté client comme avant.
    if (!/<h1[\s>]/.test(markup) || markup.length < 1000) {
      throw new Error(
        `Prérendu vide ou tronqué pour ${route.path} : ${markup.length} caractères de HTML, ` +
        `${/<h1[\s>]/.test(markup) ? 'avec' : 'sans'} <h1>.`
      );
    }

    // Remplacement par fonction : une séquence « $& », « $' » ou « $1 » dans le
    // HTML rendu serait interprétée comme un motif de remplacement.
    const html = template
      .replace('<!--seo-head-->', () => renderHead(route))
      .replace('<!--app-html-->', () => markup);

    const file = join(distDir, outputFile(route.path));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html, 'utf8');
    console.log(`   ${route.path} → dist/${outputFile(route.path)}`);
  }

  writeSitemap();
  writeRobots();
  rmSync(ssrDir, { recursive: true, force: true });

  console.log('→ vérification');
  execFileSync(process.execPath, [join(projectRoot, 'scripts/verify-build.mjs')], { stdio: 'inherit' });
};

/** Date du dernier commit touchant l'un des chemins donnés. */
const lastModified = (paths) => {
  try {
    const iso = execFileSync('git', ['log', '-1', '--format=%cI', '--', ...paths], {
      cwd: projectRoot,
      encoding: 'utf8',
    }).trim();
    return iso ? iso.slice(0, 10) : null;
  } catch {
    return null; // pas de git (archive téléchargée) : on omet lastmod
  }
};

/**
 * Fichiers dont une modification change ce que voit le visiteur d'une page :
 * son composant, mais aussi les textes du <head> (site.config.mjs) et les
 * éléments communs. Ne regarder que le composant figerait <lastmod> lors d'une
 * simple réécriture de titre — exactement le cas où Google doit re-explorer.
 */
const pageSources = (route) => [
  `src/pages/${route.component}.jsx`,
  'src/seo/site.config.mjs',
  'src/App.jsx',
  'src/components',
  'src/global.css',
];

function writeSitemap() {
  const urls = ROUTES.map((route) => {
    const lastmod = lastModified(pageSources(route));
    return [
      '  <url>',
      `    <loc>${canonicalUrl(route.path)}</loc>`,
      lastmod ? `    <lastmod>${lastmod}</lastmod>` : null,
      `    <priority>${route.priority}</priority>`,
      '  </url>',
    ]
      .filter(Boolean)
      .join('\n');
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
  writeFileSync(join(distDir, 'sitemap.xml'), xml, 'utf8');
  console.log(`→ sitemap.xml (${ROUTES.length} URL)`);
}

function writeRobots() {
  const robots = `User-agent: *
Allow: /

Sitemap: ${SITE.origin}/sitemap.xml
`;
  writeFileSync(join(distDir, 'robots.txt'), robots, 'utf8');
  console.log('→ robots.txt');
}

await run();
