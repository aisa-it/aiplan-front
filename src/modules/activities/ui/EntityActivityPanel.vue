<template>
  <section :aria-labelledby="titleId" :class="{ 'flex grow flex-col': fill }">
    <h2 :id="titleId" class="px-2 text-lg font-semibold">{{ t('activities.ui.title') }}</h2>
    <v-tabs v-model="tab" density="compact" color="primary" :aria-labelledby="titleId">
      <v-tab value="comments" class="text-uppercase">{{ t('activities.ui.comments') }}</v-tab>
      <v-tab value="activity" class="text-uppercase">{{ t('activities.ui.title') }}</v-tab>
      <v-tab v-if="$slots.statuses" value="statuses" class="text-uppercase">{{ t('activities.ui.statuses') }}</v-tab>
    </v-tabs>
    <v-tabs-window v-model="tab" :class="{ 'activity-panel__window--fill flex grow flex-col': fill }">
      <v-tabs-window-item value="comments"><slot name="comments" /></v-tabs-window-item>
      <v-tabs-window-item value="activity"><slot name="activity" :active="tab === 'activity'" /></v-tabs-window-item>
      <v-tabs-window-item v-if="$slots.statuses" value="statuses" :class="{ 'flex grow flex-col': fill }">
        <slot name="statuses" :active="tab === 'statuses'" />
      </v-tabs-window-item>
    </v-tabs-window>
  </section>
</template>

<script setup lang="ts">
import { useId } from 'vue';
import { useI18n } from 'vue-i18n';

defineProps<{ fill?: boolean }>();
const tab = defineModel<'comments' | 'activity' | 'statuses'>({ default: 'comments' });
const titleId = useId();
const { t } = useI18n();
</script>

<style scoped>
.activity-panel__window--fill :deep(.v-window__container) {
  flex-grow: 1;
}
</style>
