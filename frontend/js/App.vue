<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import MassBatchPage from './components/MassBatchPage.vue';
import GateAuthorizationPage from './components/GateAuthorizationPage.vue';
import SidebarNavigation from './components/SidebarNavigation.vue';
import UserMenu from './components/UserMenu.vue';
import { useApiClient } from './composables/use-api-client.js';

const pages = [
  { id: 'example-1', title: 'Example Menu #1', icon: '1', group: 'configuration' },
  { id: 'example-2', title: 'Example Menu #2', icon: '2', group: 'configuration' },
  { id: 'example-3', title: 'Example Menu #3', icon: '3', group: 'configuration' },
  { id: 'mass-batch', title: 'Mass Batch Initialize Tag', icon: '', group: 'main' },
  { id: 'gate-authorization', title: 'Gate Authorization Tag', icon: '', group: 'main' }
];

const activePageId = ref('');
const openPageIds = ref([]);
const visitedPageIds = ref([]);
const connectionId = ref('');
const massBatchConnectionState = ref('disconnected');
const gateConnectionState = ref('disconnected');
const connectionStatus = computed(() => {
  if (connectionId.value || massBatchConnectionState.value === 'connected' || gateConnectionState.value === 'connected') return 'connected';
  if (massBatchConnectionState.value === 'connecting' || gateConnectionState.value === 'connecting') return 'connecting';
  return 'disconnected';
});
const sidebarHidden = ref(false);
const menuTabs = ref(null);
const sidebarToggle = ref(null);
const { entries, log, clearLog, request } = useApiClient();

const openedPages = computed(() => openPageIds.value
  .map((id) => pages.find((page) => page.id === id))
  .filter(Boolean));
const renderedPages = computed(() => visitedPageIds.value
  .map((id) => pages.find((page) => page.id === id))
  .filter(Boolean));

watch(activePageId, (id) => {
  document.title = pages.find((page) => page.id === id)?.title || 'Client Demo';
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
</script>

<template>
  <div class="app-layout" :class="{ 'sidebar-hidden': sidebarHidden }">
    <SidebarNavigation :pages="pages" :active-page-id="activePageId" @open-page="openPage" />

    <main class="shell" id="mainContent">
      <div class="main-content-card card">
        <header class="main-card-header">
          <button
            ref="sidebarToggle"
            class="sidebar-toggle"
            type="button"
            aria-controls="appSidebar"
            :aria-expanded="String(!sidebarHidden)"
            :aria-label="sidebarHidden ? 'Show navigation' : 'Hide navigation'"
            :title="sidebarHidden ? 'Show navigation' : 'Hide navigation'"
            @click="toggleSidebar"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>

          <div ref="menuTabs" class="menu-tabs" role="tablist" aria-label="Open menu pages" @keydown="handleTabKeydown">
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
              >{{ page.title }}</button>
              <button class="menu-tab-close" type="button" :aria-label="`Close ${page.title}`" :title="`Close ${page.title}`" @click="closePage(page.id)">×</button>
            </div>
          </div>

          <div class="connection-state" :data-state="connectionStatus">
            <span class="state-dot"></span>
            <span>{{ connectionStatus === 'connecting' ? 'Connecting…' : connectionStatus === 'connected' ? 'Connected' : 'Disconnected' }}</span>
          </div>
          <UserMenu />
        </header>

        <section v-if="!activePageId" class="menu-empty app-overview" aria-live="polite">
          <div class="menu-empty-content">
            <p class="eyebrow">RFID PLATFORM · CLIENT DEMO</p>
            <h1>RFID Reader Client</h1>
            <p>Connect to a reader and use the RFID API through this application. Authentication is handled by the app server.</p>
            <div class="overview-features">
              <article><span class="overview-icon">01</span><div><h2>Mass batch initialize</h2><p>Automatically find eligible tags and set their EPC to 24 zero characters.</p></div></article>
              <article><span class="overview-icon">02</span><div><h2>Manual tag tools</h2><p>Read inventory, select tags with a memory mask, and write an EPC manually.</p></div></article>
              <article><span class="overview-icon">03</span><div><h2>Reader activity</h2><p>Review connection state, API requests, and operation results in the activity log.</p></div></article>
            </div>
          </div>
        </section>

        <section
          v-for="page in renderedPages"
          :id="`menuPage-${page.id}`"
          :key="page.id"
          class="menu-page"
          :aria-label="`${page.title} page`"
          role="tabpanel"
          :hidden="activePageId !== page.id || !openPageIds.includes(page.id)"
        >
          <template v-if="page.id === 'mass-batch'">
            <MassBatchPage
              v-model:connection-id="connectionId"
              :request="request"
              :entries="entries"
              :log="log"
              :clear-log="clearLog"
              @connection-state="massBatchConnectionState = $event"
            />
          </template>
          <GateAuthorizationPage v-else-if="page.id === 'gate-authorization'" :active="activePageId === page.id && openPageIds.includes(page.id)" :entries="entries" :request="request" :log="log" :clear-log="clearLog" @connection-state="gateConnectionState = $event" />
          <div v-else class="card placeholder-page-card">
            <p class="eyebrow">PLACEHOLDER PAGE</p>
            <h2>{{ page.title }}</h2>
            <p>This page is ready for a future feature.</p>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>
