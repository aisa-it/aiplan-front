<template>
  <button
    type="button"
    class="aidoc-actions-placeholder"
    :aria-label="t('aidoc.actions')"
    aria-disabled="true"
    tabindex="-1"
    @click.stop
  >
    <span class="material-symbols-rounded" aria-hidden="true">more_horiz</span>
  </button>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
</script>

<style scoped>
.aidoc-actions-placeholder {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  color: rgba(var(--v-theme-text), .7);
}
.aidoc-actions-placeholder .material-symbols-rounded { font-size: 16px; }
</style>
