<template>
  <v-menu v-model="open" :close-on-content-click="false" location="bottom end">
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        :icon="!aql"
        :aria-label="t(aql ? 'searchIssues.export' : 'searchIssues.zip')"
        :disabled="disabled"
        :variant="aql ? 'outlined' : 'text'"
        color="icon"
        density="compact"
      >
        <FileZIPIcon :width="aql ? 18 : 24" :height="aql ? 18 : 24" />
        <span v-if="aql" class="ms-1">{{ t('searchIssues.export') }}</span>
        <v-tooltip v-else activator="parent" location="bottom">{{ t('searchIssues.zip') }}</v-tooltip>
      </v-btn>
    </template>
    <v-card min-width="300" class="px-3 py-2">
      <v-checkbox v-bind="searchCheckboxIcons" v-model="includeProperties" color="primary" base-color="icon" :label="t('searchIssues.exportProperties')" density="compact" hide-details />
      <div class="flex justify-end">
        <v-btn variant="text" color="primary" :loading="loading" @click="download">
          {{ t('searchIssues.download') }}
        </v-btn>
      </div>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import FileZIPIcon from '@/components/icons/FileZIPIcon.vue';
import { searchCheckboxIcons } from '../icons/quasar-icons';

const props = defineProps<{ run: (includeProperties: boolean) => Promise<boolean>; disabled?: boolean; aql?: boolean }>();
const { t } = useI18n();
const open = ref(false);
const loading = ref(false);
const includeProperties = ref(false);

const download = async () => {
  if (loading.value) return;
  loading.value = true;
  try {
    if (await props.run(includeProperties.value)) open.value = false;
  } finally {
    loading.value = false;
  }
};
</script>
