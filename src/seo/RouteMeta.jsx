import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import { describeHead, renderJsonLd, JSON_LD_SELECTOR, MANAGED_ATTRIBUTE } from './head.mjs';
import { findRoute } from './site.config.mjs';

/**
 * Aligne le <head> sur la route courante lors des navigations côté client.
 *
 * Les balises sont déjà présentes et correctes dans le HTML statique servi par
 * GitHub Pages : au premier rendu ce composant ne fait que réécrire les mêmes
 * valeurs. Il met à jour les balises existantes (jamais d'ajout en double), ce
 * qui exclut le cas « deux <title> dans la page » que React 19 provoquait en
 * hissant les balises déclarées dans les composants.
 */
const RouteMeta = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const route = findRoute(pathname);
    if (!route) return;

    const { title, tags, jsonLd } = describeHead(route);
    document.title = title;

    for (const tag of tags) {
      let element = document.head.querySelector(tag.key);
      if (!element) {
        element = document.createElement(tag.name);
        document.head.appendChild(element);
      }
      for (const [attribute, value] of Object.entries(tag.attrs)) {
        element.setAttribute(attribute, value);
      }
    }

    // Les données structurées suivent la route elles aussi : sans ce retrait,
    // le bloc LocalBusiness de l'accueil resterait dans le <head> après une
    // navigation client vers /tarifs/, où il ne décrit plus la page.
    const existing = document.head.querySelector(JSON_LD_SELECTOR);
    if (jsonLd) {
      const script = existing ?? document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute(MANAGED_ATTRIBUTE, '');
      script.textContent = renderJsonLd(jsonLd);
      if (!existing) document.head.appendChild(script);
    } else if (existing) {
      existing.remove();
    }
  }, [pathname]);

  return null;
};

export default RouteMeta;
