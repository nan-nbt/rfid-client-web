<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { language, setLanguage, translate } from '../composables/use-language.js';

const PROFILE_FIELDS = [
  ['PCCUID', 'pccuid'],
  ['Username', 'uid'],
  ['Fullname', 'name'],
  ['Email', 'email'],
  ['Employee Type', 'employeetype']
];

const userName = ref('Signed in');
const profile = ref(null);
const menuOpen = ref(false);
const selectedTheme = ref('system');
const dialog = ref(null);
const contactDialog = ref(null);
const helpDialog = ref(null);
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

function openContact() {
  closeMenu();
  contactDialog.value?.showModal();
}

function openHelp() {
  closeMenu();
  helpDialog.value?.showModal();
}

function closeDialog(dialogElement) {
  if (dialogElement?.open) dialogElement.close();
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
    <div class="user-menu">
      <button
        ref="trigger"
        class="user-menu-trigger"
        type="button"
        :aria-expanded="String(menuOpen)"
        aria-controls="userMenuPanel"
        @click="menuOpen = !menuOpen"
      >
        <svg class="user-menu-avatar-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.6-3.5 2.8-5.3 6.5-5.3s5.9 1.8 6.5 5.3"/></svg>
        <span class="user-menu-name">{{ userName }}</span>
        <span class="user-menu-caret" aria-hidden="true">▾</span>
      </button>
      <Transition name="header-popover">
      <div v-if="menuOpen" id="userMenuPanel" class="user-menu-panel">
        <button class="user-menu-item" type="button" aria-haspopup="dialog" @click="openProfile">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.6-3.5 2.8-5.3 6.5-5.3s5.9 1.8 6.5 5.3"/></svg>
          <span>{{ translate('Account') }}</span>
        </button>
        <label class="theme-control" for="themeSelect">
          <span class="theme-control-label">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.5-3.3 1.7 1.7 0 0 1 1.3-2.8H18a3 3 0 0 0 3-3C21 7 17 3 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/></svg>
            <span>{{ translate('Theme') }}</span>
          </span>
          <select id="themeSelect" :value="selectedTheme" :aria-label="translate('Color theme')" @change="applyTheme($event.target.value, true)">
            <option value="system">{{ translate('System') }}</option>
            <option value="light">{{ translate('Light') }}</option>
            <option value="dark">{{ translate('Dark') }}</option>
          </select>
        </label>
        <label class="theme-control language-control" for="languageSelect">
          <span class="theme-control-label"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg><span>{{ translate('Language') }}</span></span>
          <select id="languageSelect" :value="language" :aria-label="translate('Language')" @change="setLanguage($event.target.value)">
            <option value="en">English</option>
            <option value="id">Bahasa Indonesia</option>
            <option value="zh">简体中文</option>
          </select>
        </label>
        <button class="user-menu-item" type="button" aria-haspopup="dialog" @click="openContact">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13v-2a9 9 0 0 1 18 0v2"/><path d="M5.5 13H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h.5zM18.5 13h.5a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-.5z"/><path d="M18 19a6 6 0 0 1-6 3"/></svg>
          <span>{{ translate('Support contact') }}</span>
        </button>
        <button class="user-menu-item" type="button" aria-haspopup="dialog" @click="openHelp">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1 .9-1.8 1.2-1.8 2.7M12 17h.01"/></svg>
          <span>{{ translate('Help') }}</span>
        </button>
        <form method="post" :action="`${baseUrl}auth/logout`">
          <button class="user-menu-item" type="submit">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5H5v14h5M14 8l4 4-4 4M8 12h10"/></svg>
            <span>{{ translate('Sign out') }}</span>
          </button>
        </form>
      </div>
      </Transition>
    </div>
  </div>

  <dialog ref="dialog" class="profile-dialog" aria-labelledby="profileHeading" @click.self="closeDialog(dialog)">
    <div class="profile-dialog-content">
      <div class="profile-dialog-header">
        <div><p class="eyebrow">{{ translate('Account') }}</p><h2 id="profileHeading">{{ translate('Account') }}</h2><p class="profile-subtitle">{{ translate('Your account information from IAM') }}</p></div>
        <button class="profile-close" type="button" :aria-label="translate('Close profile')" :title="translate('Close')" @click.stop="closeDialog(dialog)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      </div>
      <div class="profile-details" aria-live="polite">
        <div v-for="row in profileRows" :key="row.label" class="profile-item">
          <div class="profile-label">{{ translate(row.label) }}</div>
          <div class="profile-value" :title="translate(row.value)">{{ translate(row.value) }}</div>
        </div>
      </div>
    </div>
  </dialog>

  <dialog ref="contactDialog" class="profile-dialog contact-dialog" aria-labelledby="contactHeading" @click.self="closeDialog(contactDialog)">
    <div class="profile-dialog-content">
      <div class="profile-dialog-header">
        <div><p class="eyebrow">{{ translate('Support contact') }}</p><h2 id="contactHeading">{{ translate('Contact Information') }}</h2><p class="profile-subtitle">{{ translate('RFID Client Web support contact') }}</p></div>
        <button class="profile-close" type="button" :aria-label="translate('Close contact information')" :title="translate('Close')" @click.stop="closeDialog(contactDialog)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      </div>
      <div class="profile-details">
        <div class="profile-item"><div class="profile-label">{{ translate('Name') }}</div><div class="profile-value">Anan IT</div></div>
        <div class="profile-item"><div class="profile-label">{{ translate('Group') }}</div><div class="profile-value">PCM-IT</div></div>
        <div class="profile-item"><div class="profile-label">{{ translate('Email') }}</div><div class="profile-value"><a class="contact-email" href="mailto:anan.it@pci.co.id">anan.it@pci.co.id</a></div></div>
        <div class="profile-item"><div class="profile-label">{{ translate('Extension') }}</div><div class="profile-value">120-3053</div></div>
      </div>
    </div>
  </dialog>

  <dialog ref="helpDialog" class="profile-dialog help-dialog" aria-labelledby="helpHeading" @click.self="closeDialog(helpDialog)">
    <div class="profile-dialog-content">
      <div class="profile-dialog-header">
        <div><p class="eyebrow">{{ translate('Help') }}</p><h2 id="helpHeading">{{ translate('Quick start') }}</h2><p class="profile-subtitle">{{ translate('Connect a reader and choose a workflow') }}</p></div>
        <button class="profile-close" type="button" :aria-label="translate('Close help')" :title="translate('Close')" @click.stop="closeDialog(helpDialog)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      </div>
      <ol class="help-steps">
        <li><strong>{{ translate('Connect a reader.') }}</strong> {{ translate('Use the gear Configuration control at the bottom of the main frame to enter the reader IP and port, then connect.') }}</li>
        <li><strong>{{ translate('Choose a workflow.') }}</strong> {{ translate('Open Mass Batch Initialize Tag to initialize eligible tags, or Gate Authorization Tag to read inventory and manage gate permissions.') }}</li>
        <li><strong>{{ translate('Review activity.') }}</strong> {{ translate('Each workflow has its own activity log. Reader connection activity is shared in the Configuration panel.') }}</li>
      </ol>
    </div>
  </dialog>
</template>
