<template>
  <v-dialog
    v-model="open"
    :activator="activator"
    :open-on-click="false"
    :aria-label="t('adminPanel.feedbacks.title')"
    max-width="600"
  >
    <v-card rounded="xl" class="p-1.5">
      <v-card-title class="text-lg font-semibold">{{ t('adminPanel.feedbacks.title') }}</v-card-title>
      <v-card-text>
        <p>{{ t('adminPanel.feedbacks.subtitle') }}</p>
        <div
          class="mt-1 flex items-center gap-0.5 text-[#ffc90a]"
          role="img"
          :aria-label="t('adminPanel.feedbacks.ratingValue', { rating })"
        >
          <v-icon
            v-for="star in 5" :key="star" icon="mdi-star" size="clamp(34px, 12vw, 49px)"
            :class="{ 'opacity-40': star > rating }"
            aria-hidden="true"
          />
        </div>
        <p class="mt-6 min-h-6 whitespace-pre-wrap wrap-anywhere" :class="{ 'opacity-60': !feedback?.feedback }">
          {{ feedback?.feedback || t('adminPanel.feedbacks.text') }}
        </p>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn variant="outlined" color="primary" min-width="100" height="40" @click="open = false">
          {{ t('common.actions.close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { DtoUserFeedback } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{ feedback?: DtoUserFeedback; activator?: HTMLElement }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const rating = computed(() => props.feedback?.stars ?? 0);
</script>
