<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { translate } from '../composables/use-language.js';

const basePath = import.meta.env.BASE_URL;
const appVersion = __APP_VERSION__;
const faviconUrl = `${basePath}favicon.ico`;
const loginUrl = `${basePath}auth/login`;
const themePreferenceKey = 'rfid-client-theme';
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const selectedTheme = ref('system');

function applyTheme(theme) {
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
    </div>
  </main>
</template>
