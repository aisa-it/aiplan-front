<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="flex shrink-0 items-center justify-between px-2">
      <span class="text-sm font-semibold">{{ t('searchIssues.aql.history') }}</span>
      <v-menu v-if="history.history.length" location="bottom end">
        <template #activator="{ props: activator }">
          <v-btn v-bind="activator" icon variant="text" color="error" size="small" :aria-label="t('searchIssues.aql.clearHistory')">
            <BinIcon color="currentColor" :width="16" :height="16" />
            <v-tooltip activator="parent" location="top">{{ t('searchIssues.aql.clearHistory') }}</v-tooltip>
          </v-btn>
        </template>
        <v-card class="flex items-center gap-2 p-2 text-sm">
          {{ t('searchIssues.aql.confirmClearHistory') }}
          <v-btn color="error" variant="text" size="small" @click="history.clearHistory()">{{ t('searchIssues.aql.clear') }}</v-btn>
        </v-card>
      </v-menu>
    </div>
    <div v-if="history.history.length" class="min-h-0 overflow-y-auto">
      <v-list-item
        v-for="query in history.history"
        :key="query"
        density="compact"
        rounded="lg"
        @click="emit('select', query)"
      >
        <span class="line-clamp-3 text-xs wrap-anywhere">{{ query }}</span>
        <v-tooltip activator="parent" location="end" max-width="480">
          <span class="whitespace-pre-wrap wrap-anywhere">{{ query }}</span>
        </v-tooltip>
      </v-list-item>
    </div>
    <p v-else class="px-2 pt-2 text-xs text-medium-emphasis">{{ t('searchIssues.aql.emptyHistory') }}</p>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { useAqlHistoryStore } from '../stores/aql-history.store';

const emit = defineEmits<{ select: [query: string] }>();
const { t } = useI18n();
const history = useAqlHistoryStore();
</script>
