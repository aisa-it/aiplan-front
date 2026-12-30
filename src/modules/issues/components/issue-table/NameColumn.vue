<template>
  <div class="flex min-w-0 items-center gap-4">
    <div class="relative min-w-0 flex-1 cursor-pointer rounded-sm px-1 py-2 hover:bg-[rgba(var(--v-theme-on-surface),0.18)]">
      <span class="block truncate" :title="issue.name">{{ issue.name }}</span>
      <span
        v-if="issue.draft"
        class="absolute -top-1.5 left-0.5 rounded bg-orange-500 px-1 py-0.5 text-xs leading-3 text-white"
      >
        {{ t('issues.draft') }}
      </span>
    </div>

    <ParentIssueChip
      :issue="issue"
      :hide-parent="hideParent"
      preview
      compact
      class="shrink-0"
    />
  </div>
</template>

<script setup lang="ts">
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useI18n } from 'vue-i18n';
import ParentIssueChip from '../ParentIssueChip.vue';

defineProps<{
  issue: DtoIssueWithCount;
  hideParent?: boolean;
}>();
const { t } = useI18n();
</script>
