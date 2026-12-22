<template>
  <v-menu :location="location ?? 'bottom start'" :offset="4" :close-on-content-click="true">
    <template #activator="{ props: menuProps }">
      <slot name="activator" :props="menuProps" />
    </template>
    <div
      class="action-menu"
      :class="{ 'action-menu--plain': plain }"
    >
      <button
        v-for="item in items"
        :key="item.label"
        type="button"
        class="action-menu-item"
        :class="{ 'text-error': item.danger }"
        :aria-disabled="item.disabledReason ? true : undefined"
        @click="item.disabledReason ? $event.stopPropagation() : item.onClick?.()"
      >
        <span
          v-if="typeof item.icon === 'string'"
          class="material-symbols-rounded action-menu-icon"
          aria-hidden="true"
        >{{ item.icon }}</span>
        <component
          v-else-if="item.icon"
          :is="item.icon"
          :width="16"
          :height="16"
          color="currentColor"
          aria-hidden="true"
        />
        <span>{{ item.label }}</span>
        <v-tooltip
          v-if="item.disabledReason"
          activator="parent"
          location="bottom"
          color="text"
          :text="item.disabledReason"
        />
      </button>
    </div>
  </v-menu>
</template>

<script setup lang="ts">
import type { Component } from 'vue';

defineProps<{
  items: { label: string; icon?: Component | string; onClick?: () => void; disabledReason?: string; danger?: boolean }[];
  plain?: boolean;
  location?: 'bottom start' | 'bottom end';
}>();
</script>

<style scoped>
.action-menu {
  min-width: 225px;
  overflow: hidden;
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 16px;
  background: rgb(var(--v-theme-background));
  color: rgb(var(--v-theme-text));
  box-shadow: 0 3px 6px #0005;
}
.action-menu--plain {
  min-width: 140px;
}
.action-menu-item {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 48px;
  gap: 8px;
  padding: 8px 16px;
  font-size: 12px;
  font-weight: 400;
  line-height: 20px;
  text-align: left;
  white-space: nowrap;
}
.action-menu-icon { font-size: 16px; }
.action-menu--plain .action-menu-item {
  font-size: 14px;
}
.action-menu-item:hover,
.action-menu-item:focus-visible {
  background: rgba(var(--v-theme-on-background), 0.05);
}
.action-menu-item[aria-disabled='true'] {
  opacity: 0.6;
  cursor: default;
}
</style>
