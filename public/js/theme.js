const THEME_KEY = "imposter:theme";
const THEMES = new Set(["neon-arcade", "retro-poster", "cyber-minimal", "party-pop"]);
const DEFAULT_THEME = "retro-poster";

function validTheme(theme) {
  return THEMES.has(theme) ? theme : DEFAULT_THEME;
}

export function loadTheme() {
  const fromStorage = localStorage.getItem(THEME_KEY);
  return validTheme(fromStorage || DEFAULT_THEME);
}

export function applyTheme(theme) {
  const next = validTheme(theme);
  document.documentElement.dataset.theme = next;
  localStorage.setItem(THEME_KEY, next);
  return next;
}

export function syncThemeSelects(theme, ...selects) {
  for (const select of selects) {
    if (!select) continue;
    select.value = theme;
  }
}
