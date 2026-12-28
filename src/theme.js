// The script in index.html sets the theme before first paint. This handles the button and system changes.
const root = document.documentElement;
const saved = () => { try { return localStorage.getItem('theme'); } catch { return null; } };

export function mountTheme() {
  const button = document.getElementById('theme');
  const apply = (theme) => {
    root.dataset.theme = theme;
    document.querySelector('meta[name=theme-color]').content = theme === 'light' ? '#f6f8fa' : '#010409';
    button.setAttribute('aria-label', `Switch to ${theme === 'light' ? 'dark' : 'light'} theme`);
  };
  apply(root.dataset.theme);
  button.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('theme', next); } catch { /* storage is blocked: the choice lasts for this visit */ }
    apply(next);
  });
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => { if (!saved()) apply(e.matches ? 'light' : 'dark'); });
}
