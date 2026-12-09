<script setup>
defineProps({
  entries: { type: Array, required: true }
});
defineEmits(['clear']);

</script>

<template>
  <section class="log-card card" :class="{ empty: !entries.length }" aria-label="Log activity">
    <div class="log-heading">
      <p class="eyebrow">ACTIVITY LOG</p>
      <div class="log-heading-actions">
        <span>{{ entries.length }} {{ entries.length === 1 ? 'entry' : 'entries' }}</span>
        <button class="button button-quiet" type="button" :disabled="!entries.length" @click="$emit('clear')">Clear log</button>
      </div>
    </div>
    <div class="log-list" :class="{ empty: !entries.length }" aria-live="polite">
      <div v-if="!entries.length" class="log-empty">Requests and reader events will appear here.</div>
      <div v-for="entry in entries" :key="entry.id" class="log-entry">
        <span class="log-time">{{ entry.time }}</span>
        <span class="log-kind" :class="{ error: entry.success === false, success: entry.success === true }">{{ entry.kind }}</span>
        <span class="log-detail" :title="entry.detail">{{ entry.detail }}</span>
        <span class="log-duration">{{ entry.duration }}</span>
      </div>
    </div>
  </section>
</template>
