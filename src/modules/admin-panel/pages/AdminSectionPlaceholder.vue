<template>
  <section class="px-4 py-4">
    <h1 class="text-xl font-semibold">{{ t(`adminPanel.sections.${title}`) }}</h1>
    <p class="mt-3 text-sm text-medium-emphasis">{{ t('adminPanel.placeholder') }}</p>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { AdminPanelSectionTitle } from '../navigation';

defineProps<{ title: AdminPanelSectionTitle }>();
const { t } = useI18n();
</script>
