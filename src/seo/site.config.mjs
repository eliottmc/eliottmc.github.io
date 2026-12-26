/**
 * Source unique de vérité des URL et des métadonnées du site.
 *
 * Consommée par :
 *   - scripts/build.mjs        → génère dist/<route>/index.html, sitemap.xml, robots.txt
 *   - scripts/verify-build.mjs → refuse de livrer si le HTML produit s'en écarte
 *   - scripts/check-live.mjs   → vérifie le site en ligne après déploiement
 *   - src/App.jsx              → table de routage React Router
 *   - src/seo/RouteMeta.jsx    → mise à jour du <head> lors des navigations client
 *
 * Règle d'or : `path` se termine TOUJOURS par « / ».
 * GitHub Pages ne sait faire qu'une seule redirection : /x → 301 → /x/ (quand
 * x/index.html existe). La forme avec slash est donc la seule qui permette aux
 * deux écritures d'une URL de répondre, l'une en 200, l'autre en 301.
 * Ajouter une page = ajouter une entrée ici + le composant dans src/App.jsx.
 */

export const SITE = {
  origin: 'https://davidmace.fr',
  name: 'David Macé — Éducateur canin',
  locale: 'fr_FR',
  lang: 'fr',
  // Vignette des partages (Facebook, WhatsApp, LinkedIn, iMessage…).
  // Fichier servi depuis src/public/, donc à URL stable : pas de hachage Vite,
  // les aperçus déjà mis en cache par les réseaux restent valides.
  ogImage: {
    path: '/og-image.jpg',
    alt: "David Macé et un chien en balade éducative le long d'un canal parisien",
    width: '1200',
    height: '630',
  },
};

export const ROUTES = [
  {
    path: '/',
    component: 'HomePage', // src/pages/HomePage.jsx
    title: 'Éducateur et comportementaliste canin à Paris — David Macé',
    description:
      "Éducateur canin et comportementaliste à Paris. Éducation positive pour chiens citadins, à domicile ou en extérieur. Premier appel téléphonique gratuit.",
    priority: '1.0',
    // Google exige `name` + `address` (et recommande `image`) pour afficher un
    // résultat enrichi LocalBusiness. L'adresse est celle de l'éditeur, déjà
    // publiée dans les mentions légales.
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': ['LocalBusiness', 'ProfessionalService'],
      '@id': 'https://davidmace.fr/#business',
      name: 'David Macé — Éducateur canin comportementaliste',
      description: 'Éducation positive pour chiens citadins à Paris.',
      url: 'https://davidmace.fr/',
      image: 'https://davidmace.fr/og-image.jpg',
      telephone: '+33684242829',
      email: 'contact@davidmace.fr',
      address: {
        '@type': 'PostalAddress',
        streetAddress: '122 avenue Parmentier',
        postalCode: '75011',
        addressLocality: 'Paris',
        addressCountry: 'FR',
      },
      areaServed: [
        { '@type': 'City', name: 'Paris' },
        { '@type': 'AdministrativeArea', name: 'Île-de-France' },
      ],
      priceRange: '60–150 €',
      founder: {
        '@type': 'Person',
        name: 'David Macé',
        jobTitle: 'Éducateur canin comportementaliste',
        hasCredential: [
          {
            '@type': 'EducationalOccupationalCredential',
            name: 'ACACED',
            credentialCategory: 'Certification',
          },
          {
            '@type': 'EducationalOccupationalCredential',
            name: 'RSCH n°6621',
            credentialCategory: 'Certification',
          },
        ],
      },
    },
  },
  {
    path: '/approche/',
    component: 'Approche', // src/pages/Approche.jsx
    title: "Mon approche de l'éducation canine — David Macé, Paris",
    description:
      "Une éducation canine individualisée, non coercitive, adaptée à votre chien et à la vie urbaine parisienne. Découvrez ma méthode et mon parcours de formation.",
    priority: '0.8',
  },
  {
    path: '/prestations/',
    component: 'Presta', // src/pages/Presta.jsx
    title: 'Prestations : séances éducatives et comportementales à Paris',
    description:
      "Séance éducative, comportementale, préparation à l'adoption, visioconférence. Compte rendu écrit après chaque séance. Paris et proche banlieue.",
    priority: '0.8',
  },
  {
    path: '/bilan/',
    component: 'Bilan', // src/pages/Bilan.jsx
    title: 'Bilan éducatif et comportemental du chien — David Macé, Paris',
    description:
      "Bilan comportemental complet à domicile, environ 2 heures. Comprendre votre chien, ses besoins, son histoire — pour poser des bases solides ensemble.",
    ogTitle: 'Bilan éducatif et comportemental du chien — Paris',
    priority: '0.7',
  },
  {
    path: '/tarifs/',
    component: 'Tarifs', // src/pages/Tarifs.jsx
    title: 'Tarifs éducateur canin à Paris — David Macé',
    description:
      'Séance individuelle 60 €. Bilan comportemental complet 150 €. Frais de déplacement inclus à Paris et proche banlieue. Remise refuge/association.',
    priority: '0.7',
  },
  {
    path: '/education/',
    component: 'Educ', // src/pages/Educ.jsx
    title: "Éducation positive pour les chiens en ville — David Macé, Paris",
    description:
      "L'éducation positive expliquée : méthodes non coercitives, motivation, lien renforcé. Pourquoi elle est particulièrement adaptée aux chiens citadins parisiens.",
    ogTitle: "L'éducation positive du chien en ville — méthode expliquée",
    priority: '0.6',
  },
  {
    path: '/contact/',
    component: 'Contact', // src/pages/Contact.jsx
    title: 'Contact — David Macé, éducateur canin à Paris',
    description:
      'Contactez David Macé pour un premier échange téléphonique gratuit. Email, téléphone, formulaire en ligne. Réponse rapide. Paris et proche banlieue.',
    priority: '0.8',
  },
  {
    path: '/legals/',
    component: 'Legals', // src/pages/Legals.jsx
    title: 'Mentions légales — David Macé, éducateur canin à Paris',
    description:
      "Mentions légales du site davidmace.fr : éditeur, hébergeur, propriété intellectuelle et traitement des données personnelles.",
    priority: '0.2',
  },
];

/** URL absolue canonique d'une route : '/tarifs/' → 'https://davidmace.fr/tarifs/'. */
export const canonicalUrl = (path) => SITE.origin + path;

/** Chemin tel que React Router le déclare (sans slash final, hors racine). */
export const routerPath = (path) => (path === '/' ? '/' : path.replace(/\/$/, ''));

/** Fichier produit pour une route : '/' → 'index.html', '/tarifs/' → 'tarifs/index.html'. */
export const outputFile = (path) => `${path.slice(1)}index.html`;

/** Retrouve une route depuis une URL courante, avec ou sans slash final. */
export function findRoute(pathname) {
  const withSlash = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return ROUTES.find((route) => route.path === withSlash);
}
