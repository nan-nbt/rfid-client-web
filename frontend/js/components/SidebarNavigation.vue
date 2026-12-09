<script setup>
const baseUrl = import.meta.env.BASE_URL;

defineProps({
  pages: { type: Array, required: true },
  activePageId: { type: String, default: '' }
});

defineEmits(['open-page']);
</script>

<template>
  <aside id="appSidebar" class="sidebar" aria-label="Application navigation">
    <a class="sidebar-brand" href="#mainContent" aria-label="Mass Batch Initialize Tag home">
      <img class="sidebar-logo" :src="`${baseUrl}favicon.ico`" alt="" />
      <span><small>RFID PLATFORM</small><strong>Client Demo</strong></span>
    </a>
    <nav class="sidebar-nav" aria-label="Main menu">
      <div class="sidebar-group sidebar-group-configuration">
        <p class="sidebar-section-title">Configuration</p>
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
      <div class="sidebar-group sidebar-group-main">
        <p class="sidebar-section-title">Main Menu</p>
        <a
          v-for="page in pages.filter((item) => item.group === 'main')"
          :key="page.id"
          class="sidebar-link"
          :class="{ active: activePageId === page.id }"
          :href="`#menuPage-${page.id}`"
          :aria-current="activePageId === page.id ? 'page' : undefined"
          @click.prevent="$emit('open-page', page.id)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.6 13.1 11 3.5H4v7l9.6 9.6a2.1 2.1 0 0 0 3 0l4-4a2.1 2.1 0 0 0 0-3Z"/><circle cx="7.5" cy="7.5" r="1.1"/></svg>
          <span>{{ page.title }}</span>
        </a>
      </div>
    </nav>
    <div class="sidebar-footer">
      <span class="sidebar-status-dot"></span>
      <span>RFID API client</span>
      <span class="sidebar-version" aria-label="Version 2.0.0">v2.0.0</span>
    </div>
  </aside>
</template>
