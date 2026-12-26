/**
 * Serveur local qui reproduit les règles de GitHub Pages, pour voir *avant*
 * de déployer ce que Googlebot recevra réellement.
 *
 * Règles reproduites :
 *   /x/   → dist/x/index.html en 200
 *   /x    → 301 vers /x/ si dist/x/index.html existe
 *   reste → dist/404.html avec un vrai statut 404
 *
 * `npm run preview` puis http://localhost:4173
 * (`vite preview` ne sert pas les mêmes règles : il ne sait pas rediriger.)
 */

import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const distDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const port = Number(process.env.PORT ?? 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
};

const send = (res, status, file) => {
  res.writeHead(status, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
};

const isFile = (path) => existsSync(path) && statSync(path).isFile();

createServer((req, res) => {
  const { pathname, search } = new URL(req.url, `http://localhost:${port}`);
  const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  const target = join(distDir, safe);

  if (safe.endsWith('/') && isFile(join(target, 'index.html'))) {
    return send(res, 200, join(target, 'index.html'));
  }
  if (isFile(target)) {
    return send(res, 200, target);
  }
  // GitHub Pages canonicalise /x en /x/ quand le dossier existe, en conservant
  // la query. L'ordre entre ce cas et le fichier plat `${target}.html` n'a pas
  // été mesuré sur Pages : la situation ne peut pas se produire ici, car
  // verify-build.mjs interdit tout .html en doublon d'un dossier.
  if (isFile(join(target, 'index.html'))) {
    res.writeHead(301, { location: `${pathname}/${search}` });
    return res.end();
  }
  if (isFile(`${target}.html`)) {
    return send(res, 200, `${target}.html`);
  }
  return send(res, 404, join(distDir, '404.html'));
}).listen(port, () => {
  console.log(`Aperçu « GitHub Pages » sur http://localhost:${port}`);
});
