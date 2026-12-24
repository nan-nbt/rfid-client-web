<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { language, setLanguage, translate } from '../composables/use-language.js';

const basePath = import.meta.env.BASE_URL;
const appVersion = __APP_VERSION__;
const faviconUrl = `${basePath}favicon.ico`;
const loginUrl = `${basePath}auth/login`;
const themePreferenceKey = 'rfid-client-theme';
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const selectedTheme = ref('system');

function applyTheme(theme, persist = false) {
  selectedTheme.value = ['system', 'light', 'dark'].includes(theme) ? theme : 'system';
  const resolvedTheme = selectedTheme.value === 'system'
    ? (systemTheme.matches ? 'dark' : 'light')
    : selectedTheme.value;
  const root = document.documentElement;

  root.dataset.theme = selectedTheme.value;
  root.dataset.resolvedTheme = resolvedTheme;
  root.style.colorScheme = resolvedTheme;

  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = resolvedTheme === 'dark' ? '#111923' : '#f5f6f8';

  if (persist) {
    try {
      localStorage.setItem(themePreferenceKey, selectedTheme.value);
    } catch {
      // The selected theme still applies for this page when browser storage is unavailable.
    }
  }
}

function handleSystemThemeChange() {
  if (selectedTheme.value === 'system') applyTheme('system');
}

onMounted(() => {
  let savedTheme = 'system';
  try {
    savedTheme = localStorage.getItem(themePreferenceKey) || 'system';
  } catch {
    // Use the system preference when browser storage is unavailable.
  }
  applyTheme(savedTheme);
  systemTheme.addEventListener('change', handleSystemThemeChange);
});

onBeforeUnmount(() => {
  systemTheme.removeEventListener('change', handleSystemThemeChange);
});
</script>

<template>
  <main class="login-page">
    <div class="login-shell">
      <section class="login-card" aria-labelledby="signInErrorHeading">
        <a class="login-brand" :href="basePath" aria-label="RFID Client Web home">
          <img class="login-logo" :src="faviconUrl" alt="" width="48" height="48" />
          <span><small>{{ translate('RFID PLATFORM') }}</small><strong>RFID Client Web</strong></span>
        </a>

        <div class="login-content">
          <p class="login-eyebrow login-error-eyebrow">{{ translate('Authentication issue') }}</p>
          <h1 id="signInErrorHeading">{{ translate('Sign-in failed') }}</h1>
          <p class="login-description">{{ translate('Keycloak sign-in could not be completed. Please try again to continue securely.') }}</p>
          <div class="login-divider" aria-hidden="true">
            <span></span>
            <span class="login-divider-mark"><span class="login-divider-dot"></span><span class="login-divider-dot"></span><span class="login-divider-dot"></span></span>
            <span></span>
          </div>

          <a class="iam-login-button" :href="loginUrl">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3.5 20 7v5.2c0 4.2-3.1 7.3-8 8.8-4.9-1.5-8-4.6-8-8.8V7l8-3.5Z" />
              <path d="m8.8 12.1 2.1 2.1 4.5-4.6" />
            </svg>
            <span>{{ translate('Try again') }}</span>
            <span class="iam-login-arrow" aria-hidden="true">→</span>
          </a>
          <p class="login-security-note"><span aria-hidden="true">●</span> {{ translate('Your sign-in is securely handled by IAM.') }}</p>
        </div>

        <footer class="login-footer">
          <span>© 2026 RFID Client Web</span>
          <span class="login-version" :aria-label="`Version ${appVersion}`">v{{ appVersion }}</span>
        </footer>
      </section>

      <section class="login-preferences" :aria-label="translate('Login preferences')">
        <label class="login-preference" for="signInErrorThemeSelect">
          <span class="login-preference-label">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.5-3.3 1.7 1.7 0 0 1 1.3-2.8H18a3 3 0 0 0 3-3C21 7 17 3 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/></svg>
            <span>{{ translate('Theme') }}</span>
          </span>
          <select id="signInErrorThemeSelect" :value="selectedTheme" :aria-label="translate('Color theme')" @change="applyTheme($event.target.value, true)">
            <option value="system">{{ translate('System') }}</option>
            <option value="light">{{ translate('Light') }}</option>
            <option value="dark">{{ translate('Dark') }}</option>
          </select>
        </label>
        <label class="login-preference" for="signInErrorLanguageSelect">
          <span class="login-preference-label">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>
            <span>{{ translate('Language') }}</span>
          </span>
          <select id="signInErrorLanguageSelect" :value="language" :aria-label="translate('Language')" @change="setLanguage($event.target.value)">
            <option value="en">English</option>
            <option value="id">Bahasa Indonesia</option>
            <option value="zh">简体中文</option>
          </select>
        </label>
      </section>
    </div>
  </main>
</template>
