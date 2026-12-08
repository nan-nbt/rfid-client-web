const THEME_STORAGE_KEY = 'rfid-client-theme';
const AVAILABLE_THEMES = new Set(['system', 'light', 'dark']);

export class ThemeManager {
  constructor(selectElement) {
    this.selectElement = selectElement;
    this.systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    this.selectedTheme = 'system';
  }

  initialize() {
    let savedTheme = 'system';
    try {
      savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || 'system';
    } catch {
      // The system preference remains available when browser storage is disabled.
    }

    this.apply(savedTheme);
    this.selectElement.addEventListener('change', () => {
      this.apply(this.selectElement.value, true);
    });
    this.systemTheme.addEventListener('change', () => {
      if (this.selectedTheme === 'system') this.apply('system');
    });
  }

  apply(theme, persist = false) {
    this.selectedTheme = AVAILABLE_THEMES.has(theme) ? theme : 'system';
    const resolvedTheme = this.resolve(this.selectedTheme);
    const root = document.documentElement;

    root.dataset.theme = this.selectedTheme;
    root.dataset.resolvedTheme = resolvedTheme;
    root.style.colorScheme = resolvedTheme;

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = resolvedTheme === 'dark' ? '#111923' : '#f5f6f8';
    this.selectElement.value = this.selectedTheme;

    if (persist) this.persist(this.selectedTheme);
  }

  resolve(theme) {
    if (theme !== 'system') return theme;
    return this.systemTheme.matches ? 'dark' : 'light';
  }

  persist(theme) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // The selected theme remains applied for the current page.
    }
  }
}
