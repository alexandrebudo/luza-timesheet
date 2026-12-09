import React from 'react';
import { createRoot } from 'react-dom/client';
import { buildScreen, setHrefResolver } from './dc-runtime.js';
import admin from './screens/Main.dc.html?raw';
import pmo from './screens/PMO.dc.html?raw';
import gp from './screens/GerenteProjeto.dc.html?raw';
import team from './screens/TeamMember.dc.html?raw';
import recursos from './screens/GerenteRecursos.dc.html?raw';

// Rotas por perfil. O arquivo de cada tela é o mesmo do canvas de design.
const ROUTES = {
  admin: { file: 'Main.dc.html', src: admin },
  pmo: { file: 'PMO.dc.html', src: pmo },
  'gerente-projeto': { file: 'GerenteProjeto.dc.html', src: gp },
  'team-member': { file: 'TeamMember.dc.html', src: team },
  'gerente-recursos': { file: 'GerenteRecursos.dc.html', src: recursos },
};
const BY_FILE = Object.fromEntries(Object.entries(ROUTES).map(([r, v]) => [v.file, r]));
setHrefResolver((href) => `#/${BY_FILE[href.split('/').pop()] || 'admin'}`);

const cache = {};
function screen(route) {
  if (!cache[route]) cache[route] = buildScreen(ROUTES[route].src);
  return cache[route];
}

function currentRoute() {
  const r = location.hash.replace(/^#\/?/, '');
  return ROUTES[r] ? r : 'admin';
}

function applyHelmet(helmet) {
  let el = document.getElementById('dc-helmet');
  if (!el) { el = document.createElement('div'); el.id = 'dc-helmet'; document.head.appendChild(el); }
  if (el.dataset.src !== helmet) { el.innerHTML = helmet; el.dataset.src = helmet; }
}

function App() {
  const [route, setRoute] = React.useState(currentRoute());
  React.useEffect(() => {
    const on = () => { setRoute(currentRoute()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const s = screen(route);
  applyHelmet(s.helmet);
  document.title = `${s.title} · LUZA Timesheet (protótipo)`;
  // key força estado limpo ao trocar de perfil, como no canvas.
  return React.createElement(s.Component, { key: route });
}

createRoot(document.getElementById('root')).render(React.createElement(App));
