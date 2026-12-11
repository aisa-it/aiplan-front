<template>
  <v-dialog :model-value="true" :aria-label="title" persistent max-width="520">
    <v-card rounded="xl">
      <v-card-title class="whitespace-normal text-lg font-semibold">{{ title }}</v-card-title>
      <v-card-text class="[overflow-wrap:anywhere]">
        {{ message }}
        <p v-if="error" class="mt-2 text-sm text-error" role="status">{{ error }}</p>
      </v-card-text>
      <v-card-actions class="flex-wrap justify-end gap-y-2">
        <v-btn variant="outlined" color="primary" height="40" min-width="100" :disabled="pending" @click="emit('close')">
          {{ t('projectSettings.properties.cancel') }}
        </v-btn>
        <v-btn variant="flat" :color="color" class="text-white!" height="40" min-width="100"
          :disabled="pending" :loading="pending" @click="emit('confirm')">
          {{ action }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

defineProps<{ title: string; message: string; action: string; color: 'error' | 'primary'; pending: boolean; error?: string }>();
const emit = defineEmits<{ close: []; confirm: [] }>();
const { t } = useI18n();
</script>
