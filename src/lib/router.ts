import { useEffect, useState } from 'react';

export type Route = 'welcome' | 'repository' | 'builder' | 'settings';

export const PATHS: Record<Route, string> = {
  welcome: '/',
  repository: '/repositorio',
  builder: '/montar',
  settings: '/configuracoes',
};

export const TITLES: Record<Route, string> = {
  welcome: 'SAMVAC — Etiquetas de Vacinação',
  repository: 'Repositório · SAMVAC',
  builder: 'Montar folha · SAMVAC',
  settings: 'Configurações de impressão · SAMVAC',
};

function routeFromPath(path: string): Route {
  const clean = path.replace(/\/+$/, '') || '/';
  const found = (Object.keys(PATHS) as Route[]).find((r) => PATHS[r] === clean);
  return found ?? 'welcome';
}

export function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(() => routeFromPath(window.location.pathname));
  useEffect(() => {
    const onPop = () => setRoute(routeFromPath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    document.title = TITLES[route];
  }, [route]);
  const go = (r: Route) => {
    if (window.location.pathname !== PATHS[r]) window.history.pushState(null, '', PATHS[r]);
    setRoute(r);
    window.scrollTo(0, 0);
  };
  return [route, go];
}
