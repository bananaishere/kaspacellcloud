const KEY = 'cellcloud-viewer-theme';

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  try { localStorage.setItem(KEY, theme); } catch {}
  const button = document.getElementById('viewer-theme');
  if (button) {
    button.dataset.theme = theme;
    button.setAttribute('aria-label', theme === 'light' ? 'Usar tema escuro' : 'Usar tema claro');
  }
}

export function initViewerTheme() {
  let stored = '';
  try { stored = localStorage.getItem(KEY) || ''; } catch {}
  const preferred = stored || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  applyTheme(preferred);
  document.addEventListener('click', event => {
    if (!event.target.closest?.('#viewer-theme')) return;
    applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  });
}
