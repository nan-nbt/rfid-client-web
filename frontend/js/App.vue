<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import TagInitializationPage from './components/TagInitializationPage.vue';
import TagAuthorizationPage from './components/TagAuthorizationPage.vue';
import TagVerificationPage from './components/TagVerificationPage.vue';
import ReaderSession from './components/ReaderSession.vue';
import ActivityLog from './components/ActivityLog.vue';
import SidebarNavigation from './components/SidebarNavigation.vue';
import UserMenu from './components/UserMenu.vue';
import LoginPage from './components/LoginPage.vue';
import SignInErrorPage from './components/SignInErrorPage.vue';
import { useApiClient } from './composables/use-api-client.js';
import { language, translate } from './composables/use-language.js';

const pages = [
  { id: 'example-1', title: 'Example Menu #1', icon: '1', group: 'configuration' },
  { id: 'example-2', title: 'Example Menu #2', icon: '2', group: 'configuration' },
  { id: 'example-3', title: 'Example Menu #3', icon: '3', group: 'configuration' },
  { id: 'mass-batch', title: 'Tag Initialization', icon: '', group: 'main' },
  { id: 'gate-authorization', title: 'Tag Authorization', icon: '', group: 'main' },
  { id: 'verification-tag', title: 'Tag Verification', icon: '', group: 'main' }
];

const isSignInError = ref(new URLSearchParams(window.location.search).has('authError'));
const isAuthenticated = ref(null);
const activePageId = ref('');
const openPageIds = ref([]);
const visitedPageIds = ref([]);
const connectionId = ref('');
const connectionStatus = ref('disconnected');
const readerSessionBusy = ref(false);
const massBatchBusy = ref(false);
const gateBusy = ref(false);
const verificationBusy = ref(false);
const massBatchAutomatic = ref(false);
const massBatchEpcWriteRevision = ref(0);
const gateReading = ref(false);
const readerSettingsOpen = ref(false);
const readerSessionControl = ref(null);
const readerSessionDrawer = ref(null);
const readerSessionTrigger = ref(null);
const sidebarHidden = ref(true);
const menuTabs = ref(null);
const sidebarToggle = ref(null);
const tagInitializationPageRef = ref(null);
const tagAuthorizationPageRef = ref(null);
const tagVerificationPageRef = ref(null);
const { entries: readerEntries, record: readerRecord, clearLog: clearReaderLog, request: readerRequest } = useApiClient();
const { entries: massBatchEntries, record: massBatchRecord, clearLog: clearMassBatchLog, request: massBatchRequest } = useApiClient();
const { entries: gateEntries, record: gateRecord, clearLog: clearGateLog, request: gateRequest } = useApiClient();
const { entries: verificationEntries, record: verificationRecord, clearLog: clearVerificationLog, request: verificationRequest } = useApiClient();

const openedPages = computed(() => openPageIds.value
  .map((id) => pages.find((page) => page.id === id))
  .filter(Boolean));
const renderedPages = computed(() => visitedPageIds.value
  .map((id) => pages.find((page) => page.id === id))
  .filter(Boolean));
const readerConnectionLabel = computed(() => ({
  connected: 'Connected',
  connecting: 'Connecting...',
  disconnecting: 'Disconnecting...'
}[connectionStatus.value] || 'Disconnected'));

watch([activePageId, language], ([id]) => {
  document.title = translate(pages.find((page) => page.id === id)?.title || 'RFID Client Web');
});

onMounted(async () => {
  if (isSignInError.value) return;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}auth/me`, { headers: { Accept: 'application/json' } });
    isAuthenticated.value = response.ok;
  } catch {
    isAuthenticated.value = false;
  }
});

function closeReaderSettings(returnFocus = false) {
  readerSettingsOpen.value = false;
  if (returnFocus) readerSessionTrigger.value?.focus();
}

function closeReaderSettingsOnOutsideClick(event) {
  if (readerSettingsOpen.value
    && !readerSessionControl.value?.contains(event.target)
    && !readerSessionDrawer.value?.contains(event.target)) closeReaderSettings();
}

function closeReaderSettingsOnEscape(event) {
  if (event.key === 'Escape' && readerSettingsOpen.value) closeReaderSettings(true);
}

onMounted(() => {
  document.addEventListener('click', closeReaderSettingsOnOutsideClick);
  document.addEventListener('keydown', closeReaderSettingsOnEscape);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', closeReaderSettingsOnOutsideClick);
  document.removeEventListener('keydown', closeReaderSettingsOnEscape);
});

function openPage(id) {
  if (!pages.some((page) => page.id === id)) return;
  if (!openPageIds.value.includes(id)) openPageIds.value.push(id);
  if (!visitedPageIds.value.includes(id)) visitedPageIds.value.push(id);
  activePageId.value = id;
}

async function closePage(id) {
  const index = openPageIds.value.indexOf(id);
  if (index < 0) return;

  openPageIds.value.splice(index, 1);
  if (activePageId.value === id) {
    activePageId.value = openPageIds.value[Math.max(0, index - 1)] || '';
  }

  await nextTick();
  const activeTab = menuTabs.value?.querySelector('[data-menu-tab][aria-selected="true"]');
  (activeTab || sidebarToggle.value)?.focus();
}

function handleTabKeydown(event) {
  const currentTab = event.target.closest('[data-menu-tab]');
  if (!currentTab) return;

  const tabs = [...menuTabs.value.querySelectorAll('[data-menu-tab]')];
  const currentIndex = tabs.indexOf(currentTab);
  let nextIndex;

  if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
  else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
  else if (event.key === 'Home') nextIndex = 0;
  else if (event.key === 'End') nextIndex = tabs.length - 1;
  else if (event.key === 'Delete') {
    event.preventDefault();
    closePage(currentTab.dataset.menuTab);
    return;
  } else return;

  event.preventDefault();
  tabs[nextIndex]?.focus();
  openPage(tabs[nextIndex]?.dataset.menuTab);
}

function toggleSidebar() {
  sidebarHidden.value = !sidebarHidden.value;
}

async function prepareReaderDisconnect() {
  await Promise.all([
    tagInitializationPageRef.value?.prepareReaderDisconnect?.(),
    tagAuthorizationPageRef.value?.prepareReaderDisconnect?.(),
    tagVerificationPageRef.value?.prepareReaderDisconnect?.()
  ]);
}
</script>

<template>
  <SignInErrorPage v-if="isSignInError" />
  <LoginPage v-else-if="isAuthenticated === false" />
  <div v-else-if="isAuthenticated" class="app-layout" :class="{ 'sidebar-hidden': sidebarHidden }">
    <SidebarNavigation :pages="pages" :active-page-id="activePageId" :inert="sidebarHidden" @open-page="openPage" />

    <main class="shell" id="mainContent">
      <div class="main-content-card card">
        <header class="main-card-header">
          <button
            ref="sidebarToggle"
            class="sidebar-toggle"
            type="button"
            aria-controls="appSidebar"
            :aria-expanded="String(!sidebarHidden)"
            :aria-label="translate(sidebarHidden ? 'Show navigation' : 'Hide navigation')"
            :title="translate(sidebarHidden ? 'Show navigation' : 'Hide navigation')"
            @click="toggleSidebar"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>

          <div ref="menuTabs" class="menu-tabs" role="tablist" :aria-label="translate('Open menu pages')" @keydown="handleTabKeydown">
            <div v-for="page in openedPages" :key="page.id" class="menu-tab" :class="{ active: activePageId === page.id }" role="presentation">
              <button
                class="menu-tab-select"
                type="button"
                role="tab"
                :data-menu-tab="page.id"
                :aria-selected="String(activePageId === page.id)"
                :aria-controls="`menuPage-${page.id}`"
                :tabindex="activePageId === page.id ? 0 : -1"
                @click="openPage(page.id)"
              >{{ translate(page.title) }}</button>
              <button class="menu-tab-close" type="button" :aria-label="`${translate('Close')} ${translate(page.title)}`" :title="`${translate('Close')} ${translate(page.title)}`" @click="closePage(page.id)">×</button>
            </div>
          </div>

          <UserMenu />
        </header>

        <div class="main-frame-content">
        <section v-if="!activePageId" class="menu-empty app-overview" aria-live="polite">
          <div class="menu-empty-content">
            <p class="eyebrow">{{ translate('RFID PLATFORM') }}</p>
            <h1>RFID Client Web</h1>
            <p>{{ translate('Sign in, connect a TCP RFID reader from the Configuration control, then choose a tag workflow. Reader configuration is shared across pages; each page keeps its own activity log.') }}</p>
            <div class="overview-features">
              <article><span class="overview-icon">01</span><div><h2>{{ translate('Shared reader configuration') }}</h2><p>{{ translate('Set the reader IP, port, and RF power once. The same connection is available to both workflows.') }}</p></div></article>
              <article><span class="overview-icon">02</span><div><h2>{{ translate('Tag Initialization') }}</h2><p>{{ translate('Automatically initialize eligible tags with a zero EPC, or manually read, select, and write tags.') }}</p></div></article>
              <article><span class="overview-icon">03</span><div><h2>{{ translate('Tag Authorization') }}</h2><p>{{ translate('Set four gate permissions, read inventory without writing, or write the selected authorization value to each detected tag.') }}</p></div></article>
              <article><span class="overview-icon">04</span><div><h2>{{ translate('Tag Verification') }}</h2><p>{{ translate('Scan a barcode, present one tag, and compare its EPC with Oracle RFID Code + DEM.') }}</p></div></article>
            </div>
          </div>
        </section>

        <section
          v-for="page in renderedPages"
          :id="`menuPage-${page.id}`"
          :key="page.id"
          class="menu-page"
          :class="{ 'menu-page-active': activePageId === page.id && openPageIds.includes(page.id) }"
          :aria-label="`${translate(page.title)} ${translate('page')}`"
          role="tabpanel"
          :hidden="activePageId !== page.id || !openPageIds.includes(page.id)"
        >
          <template v-if="page.id === 'mass-batch'">
            <TagInitializationPage
              ref="tagInitializationPageRef"
              :connection-id="connectionId"
              :reader-session-busy="readerSessionBusy || gateBusy || gateReading || verificationBusy"
              :request="massBatchRequest"
              :entries="massBatchEntries"
              :record-activity="massBatchRecord"
              :clear-log="clearMassBatchLog"
              @reader-busy="massBatchBusy = $event"
              @reader-auto-state="massBatchAutomatic = $event"
              @epc-write="massBatchEpcWriteRevision += 1"
            />
          </template>
          <TagAuthorizationPage v-else-if="page.id === 'gate-authorization'" ref="tagAuthorizationPageRef" :connection-id="connectionId" :reader-session-busy="readerSessionBusy || massBatchBusy || massBatchAutomatic || verificationBusy" :external-epc-write-revision="massBatchEpcWriteRevision" :entries="gateEntries" :request="gateRequest" :record-activity="gateRecord" :clear-log="clearGateLog" @reader-busy="gateBusy = $event" @reader-auto-state="gateReading = $event" />
          <TagVerificationPage v-else-if="page.id === 'verification-tag'" ref="tagVerificationPageRef" :connection-id="connectionId" :reader-session-busy="readerSessionBusy || massBatchBusy || massBatchAutomatic || gateBusy || gateReading" :entries="verificationEntries" :request="verificationRequest" :record-activity="verificationRecord" :clear-log="clearVerificationLog" @reader-busy="verificationBusy = $event" />
          <div v-else class="card placeholder-page-card">
            <p class="eyebrow">{{ translate('PLACEHOLDER PAGE') }}</p>
            <h2>{{ translate(page.title) }}</h2>
            <p>{{ translate('This page is ready for a future feature.') }}</p>
          </div>
        </section>
        </div>

        <Transition name="reader-drawer">
          <section ref="readerSessionDrawer" id="readerSessionPopover" v-show="readerSettingsOpen" class="reader-session-drawer" :aria-label="translate('Reader connection settings')">
            <div class="reader-session-drawer-heading">
              <div class="reader-session-popover-heading">
                <h2>{{ translate('Configurations') }}</h2>
                <p>{{ translate('Manage reader configuration and settings.') }}</p>
              </div>
              <button class="reader-session-drawer-close" type="button" :aria-label="translate('Close reader configuration')" :title="translate('Close configuration')" @click.stop="closeReaderSettings(true)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
              </button>
            </div>
            <ReaderSession
              v-model:connection-id="connectionId"
              :request="readerRequest"
              :operation-busy="readerSessionBusy || massBatchBusy || gateBusy || verificationBusy"
              :automatic-running="massBatchAutomatic || gateReading"
              session-storage-key="gate-authorization-reader-session"
              :before-disconnect="prepareReaderDisconnect"
              @update:connection-state="connectionStatus = $event"
              @operation-change="readerSessionBusy = $event"
              @activity="readerRecord"
            />
            <ActivityLog :entries="readerEntries" @clear="clearReaderLog" />
            <p class="reader-activity-note"><span class="note-icon" aria-hidden="true">i</span><span>{{ translate('Reader connection activity is shared across pages.') }}</span></p>
          </section>
        </Transition>

        <div ref="readerSessionControl" class="reader-session-header-control">
          <span class="global-reader-status" role="status" aria-live="polite">
            <span class="global-reader-status-dot" :data-state="connectionStatus" aria-hidden="true"></span>
            <span>{{ translate(readerConnectionLabel) }}</span>
          </span>
          <button ref="readerSessionTrigger" class="reader-session-trigger" type="button" :aria-expanded="String(readerSettingsOpen)" aria-controls="readerSessionPopover" :aria-label="`${translate('Reader connection settings,')} ${translate(readerConnectionLabel)}`" @click="readerSettingsOpen = !readerSettingsOpen">
            <svg class="reader-session-trigger-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 2.5h4.8l.65 2.15c.5.18.98.38 1.42.62l2.1-.82 2.4 4.15-1.62 1.57c.06.52.06 1.04 0 1.56l1.62 1.57-2.4 4.15-2.1-.82c-.44.24-.92.44-1.42.62l-.65 2.15H9.6l-.65-2.15a7.5 7.5 0 0 1-1.42-.62l-2.1.82-2.4-4.15 1.62-1.57a6.8 6.8 0 0 1 0-1.56L3.03 8.6l2.4-4.15 2.1.82c.44-.24.92-.44 1.42-.62L9.6 2.5Z"/><circle cx="12" cy="10.95" r="2.55"/></svg>
            <span>{{ translate('Configurations') }}</span>
            <span class="reader-session-trigger-caret" aria-hidden="true">{{ readerSettingsOpen ? '▾' : '▴' }}</span>
          </button>
        </div>
      </div>
    </main>
  </div>
</template>
