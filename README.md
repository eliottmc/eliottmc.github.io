# davidmace.fr

Site vitrine de David Macé, éducateur canin comportementaliste à Paris.
React + Vite, **prérendu en HTML statique au build**, publié sur GitHub Pages
via `.github/workflows/deploy.yml` à chaque push sur `master`.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | développement, rechargement à chaud (http://localhost:5173) |
| `npm run build` | bundle + prérendu des pages + sitemap/robots + **vérification** |
| `npm run preview` | sert `dist/` **avec les règles de GitHub Pages** (http://localhost:4173) |
| `npm run verify` | rejoue les contrôles sur `dist/` sans rebuilder |
| `npm run check:live` | interroge le site en ligne (codes HTTP, redirections, canonical) |
| `npm run lint` | ESLint sur `src/` et `scripts/` |

`npm run build` échoue — volontairement — si le résultat casserait l'indexation.
Voir la liste des contrôles dans `scripts/verify-build.mjs`.

## Ajouter ou modifier une page

1. Créer le composant dans `src/pages/`.
2. Ajouter une entrée dans **`src/seo/site.config.mjs`** (`path`, `component`,
   `title`, `description`, `priority`).
3. Enregistrer le composant dans la table `PAGES` de `src/App.jsx`.
4. `npm run build` — le fichier HTML, l'entrée du sitemap et les balises du
   `<head>` sont générés à partir de cette seule entrée.

Rien d'autre à toucher : ni sitemap, ni robots.txt, ni balises dans les
composants.

## Les trois règles à ne pas enfreindre

Elles sont la réponse à un an de problèmes d'indexation (404, boucles de
redirection, pages jugées dupliquées). Chacune est vérifiée au build.

**1. Une page = un dossier avec son `index.html`, et l'URL se termine par `/`.**
GitHub Pages n'a qu'une seule redirection : `/tarifs` → 301 → `/tarifs/` quand
`tarifs/index.html` existe. Il ne sait pas faire l'inverse. Des fichiers plats
(`tarifs.html`) font donc répondre `404` à `/tarifs/`, sans recours possible.
Liens internes, `canonical` et sitemap utilisent tous la forme avec slash.

**2. Aucune balise `<head>` dans les composants React.**
React 19 remonte un `<title>` déclaré dans un composant vers le `<head>` sans
supprimer celui déjà présent : la page se retrouve avec deux titres, et le
premier — le mauvais — l'emporte. Titre, description, Open Graph et canonical
sont injectés dans le HTML au build depuis `site.config.mjs` ; `RouteMeta.jsx`
se contente de *mettre à jour* ces balises lors des navigations client.

**3. La page 404 ne redirige pas.**
L'ancienne `404.html` renvoyait vers `/` en JavaScript en mémorisant le chemin,
que l'accueil réécrivait ensuite dans l'URL : Googlebot y voyait une boucle de
redirection. Toutes les pages existant désormais en vrai fichier, `404.html`
n'est plus qu'une page d'erreur statique, en `noindex`, sans redirection.

## Deux compromis assumés

**Les anciennes URL en `.html` renvoient désormais 404.** `davidmace.fr/tarifs.html`
répondait 200 ; avec un dossier par page, ce fichier n'existe plus. C'est
délibéré : conserver `tarifs.html` *à côté* de `tarifs/index.html` ferait
disparaître la redirection 301 de `/tarifs`, donc reviendrait au problème de
départ. Ces URL ne figurent ni dans le sitemap, ni dans les liens du site, ni
dans les rapports Search Console.

**La vignette de partage a une URL fixe.** `og-image.jpg` est servi depuis
`src/public/`, sans empreinte dans le nom, pour que les aperçus déjà mis en
cache par Facebook, LinkedIn ou WhatsApp restent valides. Revers de la médaille :
remplacer la photo ne se propage pas tout seul — ces plateformes gardent
l'ancienne image en cache pendant des semaines. Après un changement, passer
l'URL dans le *Sharing Debugger* de Facebook et le *Post Inspector* de LinkedIn
pour forcer une relecture. Les dimensions annoncées dans les balises sont
comparées au fichier réel au build : une image régénérée à une autre taille
fait échouer la vérification.

**L'adresse postale est publiée deux fois.** Les mentions légales l'exigent, et
les données structurées de l'accueil la reprennent — c'est la condition pour
que Google affiche une fiche d'établissement. Elle y est donc aussi sous forme
lisible par machine : pour la retirer un jour, penser à `site.config.mjs` en
plus de `Legals.jsx`.

**`check:live` est un détecteur, pas un verrou.** Il s'exécute *après*
`deploy-pages` : il ne peut pas empêcher une mauvaise mise en ligne, seulement
la signaler. Le vrai verrou est `verify-build.mjs`, qui tourne avant l'envoi de
l'artefact. Un `check:live` rouge peut aussi venir d'un incident DNS passager :
regarder le détail avant de conclure que le site est cassé.

## Après un déploiement

1. Le workflow interroge le site en ligne et échoue si quelque chose cloche.
   À refaire à la main : `npm run check:live`.
2. Dans la Search Console, travailler sur une **propriété de domaine**
   (`davidmace.fr`, validée par DNS) plutôt que sur des propriétés par préfixe
   d'URL : elle réunit `http`, `https`, `www` et l'apex en une seule vue.
3. Renvoyer `sitemap.xml` pour que les nouvelles dates `lastmod` soient lues,
   puis demander l'indexation des huit URL canoniques (Inspection d'URL).
4. **Attendu, et non un problème :** les anciennes URL sans slash
   (`/education`, `/prestations`) vont apparaître en « Page avec redirection »
   le temps que Google bascule sur la version avec slash. Une 301 transmet la
   totalité des signaux ; il n'y a rien à corriger.
