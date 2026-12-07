export type Theme = 'light' | 'dark';

export const THEME_KEY = 'samvac.theme';

/** Tema atual (o index.html já aplicou o tema salvo antes da primeira pintura). */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/** Aplica na hora e guarda a escolha neste navegador. */
export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'dark' ? '#0b1514' : '#075E59');
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    /* navegador sem armazenamento: o tema vale só nesta visita */
  }
}
