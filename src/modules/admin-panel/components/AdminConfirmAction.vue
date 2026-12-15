<template>
  <v-dialog
    :model-value="open"
    :activator="activator"
    :open-on-click="false"
    :persistent="pending"
    :aria-label="title"
    max-width="520"
    @update:model-value="!$event && emit('cancel')"
  >
    <v-card>
      <v-card-title>{{ title }}</v-card-title>
      <v-card-text>
        <slot />
        <p v-if="error" class="mt-3 text-error" role="alert">{{ error }}</p>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn color="primary" variant="outlined" min-width="100" height="40" :disabled="pending" @click="emit('cancel')">
          {{ cancelText ?? t('common.actions.cancel') }}
        </v-btn>
        <v-btn :color="confirmColor ?? (danger ? 'error' : 'primary')" variant="flat" min-width="100" height="40" :loading="pending" @click="emit('confirm')">
          {{ confirmText ?? t(danger ? 'common.actions.delete' : 'adminPanel.catalog.continue') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

defineProps<{
  open: boolean;
  activator?: HTMLElement;
  title: string;
  pending: boolean;
  danger?: boolean;
  error?: string;
  cancelText?: string;
  confirmText?: string;
  confirmColor?: string;
}>();
const emit = defineEmits<{ cancel: []; confirm: [] }>();
const { t } = useI18n();
</script>
