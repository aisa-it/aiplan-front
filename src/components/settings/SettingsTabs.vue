<template>
  <v-tabs
    v-model="activeTab"
    :aria-label="label"
    color="icon"
    hide-slider
    show-arrows
    class="settings-tabs mb-8"
    @wheel="scrollTabs"
  >
    <v-tab
      v-for="tab in tabs"
      :id="`${idPrefix}-tab-${tab.value}`"
      :key="tab.value"
      :value="tab.value"
      :aria-controls="`${idPrefix}-panel-${tab.value}`"
      :data-id="tab.dataId"
    >
      {{ tab.label }}
    </v-tab>
  </v-tabs>
</template>

<script setup lang="ts" generic="Tab extends string">
defineProps<{
  idPrefix: string;
  label: string;
  tabs: readonly { value: Tab; label: string; dataId?: string }[];
}>();
const activeTab = defineModel<Tab>({ required: true });

function scrollTabs(event: WheelEvent) {
  if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;

  const group = event.currentTarget as HTMLElement;
  const viewport = group.querySelector<HTMLElement>('.v-slide-group__container');
  if (!viewport || viewport.scrollWidth <= viewport.clientWidth) return;

  const previous = viewport.scrollLeft;
  const step = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1;
  viewport.scrollLeft += event.deltaY * step;
  if (viewport.scrollLeft !== previous) event.preventDefault();
}
</script>

<style scoped>
.settings-tabs {
  --v-tabs-height: 48px;
  position: relative;
  isolation: isolate;
}

.settings-tabs :deep(.v-slide-group__container) {
  scrollbar-width: none;
}

.settings-tabs :deep(.v-slide-group__container::-webkit-scrollbar) {
  display: none;
}

.settings-tabs :deep(.v-slide-group__prev),
.settings-tabs :deep(.v-slide-group__next) {
  position: absolute;
  z-index: 1;
  top: 50%;
  width: 32px;
  min-width: 32px;
  height: 36px;
  transform: translateY(-50%);
  border-radius: 7px;
  background-color: rgb(var(--v-theme-border));
  visibility: hidden;
}

.settings-tabs :deep(.v-slide-group__prev) {
  inset-inline-start: 8px;
}

.settings-tabs :deep(.v-slide-group__next) {
  inset-inline-end: 8px;
}

@media (hover: hover) {
  .settings-tabs:hover :deep(.v-slide-group__prev:not(.v-slide-group__prev--disabled)),
  .settings-tabs:hover :deep(.v-slide-group__next:not(.v-slide-group__next--disabled)) {
    visibility: visible;
  }
}

.settings-tabs :deep(.v-slide-group__content) {
  align-items: center;
  gap: 20px;
  padding-inline: 4px;
}

.settings-tabs :deep(.v-tab) {
  min-width: 150px;
  height: 36px;
  border-radius: 8px;
  box-shadow: var(--shadow-default);
  letter-spacing: normal;
  text-transform: none;
}

.settings-tabs :deep(.v-tab--selected) {
  background-color: rgb(var(--v-theme-border));
  box-shadow: none;
}

@media (max-width: 600px) {
  .settings-tabs :deep(.v-slide-group__content) {
    gap: 8px;
  }

  .settings-tabs :deep(.v-tab) {
    min-width: max-content;
  }
}
</style>
