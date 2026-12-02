<template>
  <v-btn
    icon
    variant="text"
    color="icon"
    density="compact"
    :class="{ 'mt-1.5': aql }"
    :aria-label="t('searchIssues.menu')"
    :aria-controls="sidebarId"
    :aria-expanded="sidebar"
    @click="emit('sidebar')"
  ><MenuIcon /></v-btn>
  <v-btn
    color="primary"
    :variant="aql ? 'flat' : 'outlined'"
    :aria-pressed="aql"
    :min-width="aql ? 52 : 46"
    :height="aql ? 40 : 34"
    class="px-2!"
    :class="{ 'aql-toggle--glow': !aql }"
    @click="emit('mode')"
  >AQL</v-btn>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import MenuIcon from '@/components/icons/MenuIcon.vue';

defineProps<{ sidebar: boolean; aql: boolean; sidebarId: string }>();
const emit = defineEmits<{ sidebar: []; mode: [] }>();
const { t } = useI18n();
</script>

<style scoped>
.aql-toggle--glow { animation: aql-glow 2s linear infinite; }
@keyframes aql-glow {
  0%, 100% { box-shadow: 0 0 0 1px hsl(0 100% 55% / 50%), 0 0 12px 3px hsl(0 100% 55% / 65%); }
  16.667% { box-shadow: 0 0 0 1px hsl(60 100% 55% / 50%), 0 0 26px 8px hsl(60 100% 55% / 70%); }
  33.333% { box-shadow: 0 0 0 1px hsl(120 100% 50% / 50%), 0 0 12px 3px hsl(120 100% 50% / 65%); }
  50% { box-shadow: 0 0 0 1px hsl(180 100% 55% / 50%), 0 0 26px 8px hsl(180 100% 55% / 70%); }
  66.667% { box-shadow: 0 0 0 1px hsl(240 100% 65% / 50%), 0 0 12px 3px hsl(240 100% 65% / 65%); }
  83.333% { box-shadow: 0 0 0 1px hsl(300 100% 55% / 50%), 0 0 26px 8px hsl(300 100% 55% / 70%); }
}
@media (prefers-reduced-motion: reduce) {
  .aql-toggle--glow { animation: none; box-shadow: 0 0 0 1px rgba(var(--v-theme-primary), 0.45), 0 0 14px rgba(var(--v-theme-primary), 0.55); }
}
</style>
