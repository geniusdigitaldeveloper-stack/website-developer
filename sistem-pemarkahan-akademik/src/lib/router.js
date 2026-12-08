// Penghala hash ringkas (#/kelas/abc) — berfungsi di mana-mana hos statik
import { useEffect, useState } from 'react';

function parse() {
  const raw = (window.location.hash || '#/').replace(/^#/, '') || '/';
  const [pathPart, query = ''] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean).map(decodeURIComponent);
  const params = Object.fromEntries(new URLSearchParams(query));
  return { path: `/${parts.join('/')}`, parts, params };
}

export function navigate(path, { replace = false } = {}) {
  const target = `#${path.startsWith('/') ? path : `/${path}`}`;
  if (replace) window.location.replace(target);
  else window.location.hash = target;
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
