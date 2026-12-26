import React from 'react';
import { renderToString } from 'react-dom/server';
// `react-router-dom` réexporte StaticRouter : importer depuis `react-router`
// fonctionnerait aujourd'hui par hissage, mais ce paquet n'est pas déclaré
// dans package.json — un installeur strict (pnpm, Yarn PnP) casserait le prérendu.
import { StaticRouter } from 'react-router-dom';
import App from './App';
import './global.css';

/**
 * Point d'entrée du prérendu (scripts/build.mjs).
 * Rend l'application pour une URL donnée et renvoie le HTML du <div id="root">.
 */
export function render(url) {
  return renderToString(
    <StaticRouter location={url}>
      <App />
    </StaticRouter>
  );
}
