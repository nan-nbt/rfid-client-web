<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const PROFILE_FIELDS = [
  ['PCCUID', 'pccuid'],
  ['Username', 'uid'],
  ['Fullname', 'name'],
  ['Email', 'email'],
  ['Employee Type', 'employeetype']
];

defineProps({
  readerConnectionStatus: { type: String, default: 'disconnected' },
  readerConnectionLabel: { type: String, default: 'Disconnected' }
});

const userName = ref('Signed in');
const profile = ref(null);
const menuOpen = ref(false);
const selectedTheme = ref('system');
const dialog = ref(null);
const trigger = ref(null);
const themePreferenceKey = 'rfid-client-theme';
const baseUrl = import.meta.env.BASE_URL;
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const handleSystemThemeChange = () => {
  if (selectedTheme.value === 'system') applyTheme('system');
};

const profileRows = computed(() => {
  const normalized = new Map(Object.entries(profile.value || {})
    .map(([key, value]) => [key.toLowerCase().replace(/[\s_-]/g, ''), value]));

  return PROFILE_FIELDS.map(([label, key]) => {
    const value = normalized.get(key);
    return {
      label,
      value: value === undefined || value === null || value === ''
        ? 'Not provided by IAM'
        : typeof value === 'string' ? value : JSON.stringify(value, null, 2)
    };
  });
});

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
      // The theme still applies for this page when browser storage is disabled.
    }
  }
}

async function loadProfile() {
  try {
    const response = await fetch(`${baseUrl}auth/me`, { headers: { Accept: 'application/json' } });
    if (!response.ok) return;
    const result = await response.json();
    if (result?.user?.name) userName.value = result.user.name;
    profile.value = result?.profile && typeof result.profile === 'object' ? result.profile : null;
  } catch {
    profile.value = null;
  }
}

function closeMenu(returnFocus = false) {
  menuOpen.value = false;
  if (returnFocus) trigger.value?.focus();
}

function closeOnOutsideClick(event) {
  if (!event.target.closest('.user-menu')) closeMenu();
}

function handleKeydown(event) {
  if (event.key === 'Escape' && menuOpen.value) closeMenu(true);
}

function openProfile() {
  closeMenu();
  dialog.value?.showModal();
}

onMounted(() => {
  let savedTheme = 'system';
  try {
    savedTheme = localStorage.getItem(themePreferenceKey) || 'system';
  } catch {
    // Use the system preference when browser storage is disabled.
  }
  applyTheme(savedTheme);
  systemTheme.addEventListener('change', handleSystemThemeChange);
  document.addEventListener('click', closeOnOutsideClick);
  document.addEventListener('keydown', handleKeydown);
  loadProfile();
});

onBeforeUnmount(() => {
  systemTheme.removeEventListener('change', handleSystemThemeChange);
  document.removeEventListener('click', closeOnOutsideClick);
  document.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <div class="user-session">
    <span class="global-reader-status" role="status" aria-live="polite">
      <span class="global-reader-status-dot" :data-state="readerConnectionStatus" aria-hidden="true"></span>
      <span>{{ readerConnectionLabel }}</span>
    </span>
    <div class="user-menu">
      <button
        ref="trigger"
        class="user-menu-trigger"
        type="button"
        :aria-expanded="String(menuOpen)"
        aria-controls="userMenuPanel"
        @click="menuOpen = !menuOpen"
      >
        <span class="user-menu-name">{{ userName }}</span>
        <span class="user-menu-caret" aria-hidden="true">▾</span>
      </button>
      <Transition name="header-popover">
      <div v-if="menuOpen" id="userMenuPanel" class="user-menu-panel">
        <button class="user-menu-item" type="button" aria-haspopup="dialog" @click="openProfile">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.6-3.5 2.8-5.3 6.5-5.3s5.9 1.8 6.5 5.3"/></svg>
          <span>Profile</span>
        </button>
        <label class="theme-control" for="themeSelect">
          <span class="theme-control-label">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.5-3.3 1.7 1.7 0 0 1 1.3-2.8H18a3 3 0 0 0 3-3C21 7 17 3 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/></svg>
            <span>Theme</span>
          </span>
          <select id="themeSelect" :value="selectedTheme" aria-label="Color theme" @change="applyTheme($event.target.value, true)">
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <form method="post" :action="`${baseUrl}auth/logout`">
          <button class="user-menu-item" type="submit">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5H5v14h5M14 8l4 4-4 4M8 12h10"/></svg>
            <span>Sign out</span>
          </button>
        </form>
      </div>
      </Transition>
    </div>
  </div>

  <dialog ref="dialog" class="profile-dialog" aria-labelledby="profileHeading" @click.self="dialog.close()">
    <div class="profile-dialog-content">
      <div class="profile-dialog-header">
        <div><p class="eyebrow">ACCOUNT</p><h2 id="profileHeading">Profile</h2><p class="profile-subtitle">Your account information from IAM</p></div>
        <button class="profile-close" type="button" aria-label="Close profile" @click="dialog.close()">×</button>
      </div>
      <div class="profile-details" aria-live="polite">
        <div v-for="row in profileRows" :key="row.label" class="profile-item">
          <div class="profile-label">{{ row.label }}</div>
          <div class="profile-value" :title="row.value">{{ row.value }}</div>
        </div>
      </div>
    </div>
  </dialog>
</template>
