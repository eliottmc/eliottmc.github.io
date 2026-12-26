import React from 'react';
import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import Approche from './pages/Approche';
import Presta from './pages/Presta';
import Bilan from './pages/Bilan';
import Tarifs from './pages/Tarifs';
import Educ from './pages/Educ';
import Contact from './pages/Contact';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Legals from './pages/Legals';
import RouteMeta from './seo/RouteMeta';
import { ROUTES, routerPath } from './seo/site.config.mjs';
import 'bootstrap/dist/css/bootstrap.min.css';

// Le routeur (BrowserRouter côté client, StaticRouter au prérendu) est fourni
// par src/index.jsx et src/entry-server.jsx : App doit rendre le même arbre des
// deux côtés pour que l'hydratation se greffe sur le HTML prérendu.

// Chaque entrée de ROUTES référence son composant par nom. Une page déclarée
// dans la config sans composant ici fait échouer le build au prérendu — jamais
// en production.
const PAGES = { HomePage, Approche, Presta, Bilan, Tarifs, Educ, Contact, Legals };

const missing = ROUTES.filter((route) => !PAGES[route.component]);
if (missing.length > 0) {
    const details = missing.map((route) => `${route.path} → ${route.component}`).join(', ');
    throw new Error(`Routes de site.config.mjs sans composant dans App.jsx : ${details}`);
}

const App = () => {
    return (
        <>
        <div style={{ paddingTop: '56px', backgroundColor: '#F5F3EE'}}>
            <div className="fixed-top">
                <Navbar />
            </div>
            <RouteMeta />
            <Routes>
                {ROUTES.map(({ path, component }) => {
                    const Page = PAGES[component];
                    return <Route key={path} path={routerPath(path)} element={<Page />} />;
                })}
            </Routes>
        </div>
        <Footer />
        </>
    );
};

export default App;
