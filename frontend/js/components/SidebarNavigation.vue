<script setup>
import { ref } from 'vue';
import { translate } from '../composables/use-language.js';

const appVersion = __APP_VERSION__;
const baseUrl = import.meta.env.BASE_URL;
const expandedSections = ref({ configuration: true, main: true });

function toggleSection(section) {
  expandedSections.value[section] = !expandedSections.value[section];
}

function prepareSectionEnter(element) {
  element.style.height = '0';
  element.style.opacity = '0';
  element.style.overflow = 'hidden';
}

function prepareSectionLeave(element) {
  element.style.height = `${element.scrollHeight}px`;
  element.style.opacity = '1';
  element.style.overflow = 'hidden';
}

function expandSection(element) {
  requestAnimationFrame(() => {
    element.style.height = `${element.scrollHeight}px`;
    element.style.opacity = '1';
  });
}

function collapseSection(element) {
  element.style.height = `${element.scrollHeight}px`;
  element.style.opacity = '1';
  requestAnimationFrame(() => {
    element.style.height = '0';
    element.style.opacity = '0';
  });
}

function resetSectionTransition(element) {
  element.style.height = '';
  element.style.opacity = '';
  element.style.overflow = '';
}

defineProps({
  pages: { type: Array, required: true },
  activePageId: { type: String, default: '' }
});

defineEmits(['open-page']);
</script>

<template>
  <aside id="appSidebar" class="sidebar" :aria-label="translate('Application navigation')">
    <a class="sidebar-brand" href="#mainContent" :aria-label="`${translate('Mass Batch Initialize Tag')} home`">
      <img class="sidebar-logo" :src="`${baseUrl}favicon.ico`" alt="" />
      <span><small>{{ translate('RFID PLATFORM') }}</small><strong>RFID Client Web</strong></span>
    </a>
    <nav class="sidebar-nav" :aria-label="translate('Main menu')">
      <div class="sidebar-group sidebar-group-configuration">
        <button
          class="sidebar-section-title"
          type="button"
          :aria-expanded="expandedSections.configuration"
          aria-controls="sidebar-configuration-links"
          @click="toggleSection('configuration')"
        >{{ translate('Example Sections') }}</button>
        <Transition
          name="sidebar-links"
          @before-enter="prepareSectionEnter"
          @enter="expandSection"
          @after-enter="resetSectionTransition"
          @before-leave="prepareSectionLeave"
          @leave="collapseSection"
          @after-leave="resetSectionTransition"
        >
        <div v-show="expandedSections.configuration" id="sidebar-configuration-links" class="sidebar-section-links">
          <a
          v-for="page in pages.filter((item) => item.group === 'configuration')"
          :key="page.id"
          class="sidebar-link"
          :class="{ active: activePageId === page.id }"
          :href="`#menuPage-${page.id}`"
          :aria-current="activePageId === page.id ? 'page' : undefined"
          @click.prevent="$emit('open-page', page.id)"
        >
          <span class="menu-placeholder-icon" aria-hidden="true">{{ page.icon }}</span>
          <span>{{ page.title }}</span>
          </a>
        </div>
        </Transition>
      </div>
      <div class="sidebar-group sidebar-group-main">
        <button
          class="sidebar-section-title"
          type="button"
          :aria-expanded="expandedSections.main"
          aria-controls="sidebar-main-links"
          @click="toggleSection('main')"
        >{{ translate('Main Menus') }}</button>
        <Transition
          name="sidebar-links"
          @before-enter="prepareSectionEnter"
          @enter="expandSection"
          @after-enter="resetSectionTransition"
          @before-leave="prepareSectionLeave"
          @leave="collapseSection"
          @after-leave="resetSectionTransition"
        >
        <div v-show="expandedSections.main" id="sidebar-main-links" class="sidebar-section-links">
          <a
          v-for="page in pages.filter((item) => item.group === 'main')"
          :key="page.id"
          class="sidebar-link"
          :class="{ active: activePageId === page.id }"
          :href="`#menuPage-${page.id}`"
          :aria-current="activePageId === page.id ? 'page' : undefined"
          @click.prevent="$emit('open-page', page.id)"
        >
          <svg v-if="page.id === 'gate-authorization'" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5.5c0 5-3.4 8.2-8 9.5-4.6-1.3-8-4.5-8-9.5V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-4.8"/></svg>
          <svg v-else-if="page.id === 'verification-tag'" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3"/><path d="M7 9h10M7 12h10M7 15h7"/></svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M20.6 13.1 11 3.5H4v7l9.6 9.6a2.1 2.1 0 0 0 3 0l4-4a2.1 2.1 0 0 0 0-3Z"/><circle cx="7.5" cy="7.5" r="1.1"/></svg>
          <span>{{ page.title }}</span>
          </a>
        </div>
        </Transition>
      </div>
    </nav>
    <div class="sidebar-footer">
      <span class="sidebar-status-dot"></span>
      <span>{{ translate('RFID API client') }}</span>
      <span class="sidebar-version" :aria-label="`Version ${appVersion}`">v{{ appVersion }}</span>
    </div>
  </aside>
</template>
