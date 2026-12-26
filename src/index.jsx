import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App'
import './global.css'

const container = document.getElementById('root');

const tree = (
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);

// En production le HTML est déjà complet (prérendu au build) : on l'hydrate au
// lieu de le remplacer, pour éviter un écran vide le temps que le bundle
// s'exécute. En dev, Vite sert le gabarit tel quel et il n'y a rien à hydrater.
//
// Le test porte sur le mode de build, pas sur le contenu du conteneur : en dev
// celui-ci contient le commentaire `<!--app-html-->`, qui est un noeud enfant.
// Un `hasChildNodes()` renverrait donc `true` et tenterait d'hydrater du vide.
// Autre avantage : en production on hydrate TOUJOURS, donc un prérendu qui
// échouerait provoquerait une erreur visible au lieu d'un repli silencieux.
if (import.meta.env.DEV) {
  ReactDOM.createRoot(container).render(tree);
} else {
  ReactDOM.hydrateRoot(container, tree);
}
