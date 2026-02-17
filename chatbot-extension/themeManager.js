const THEME_KEY = "tabmcp-theme";

export function getPreferredTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved) return saved;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const btn = document.getElementById("theme-btn");
  if (!btn) return;
  const icon = btn.querySelector("i");
  if (icon) {
    icon.setAttribute("data-lucide", theme === "light" ? "moon" : "sun");
    if (window.lucide) lucide.createIcons({ nodes: [btn] });
  }
}

export function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
}
