<template>
  <IssueTargetDateSelect
    v-model:open="isOpen" :date="issue.target_date" :label="dateLabel"
    :disabled="!canEdit" :saving="isSaving" @select="saveDate"
  />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { formatDateTime } from '@/utils/time';
import { useIssueFieldEditor } from '../../composables/useIssueFieldEditor';
import IssueTargetDateSelect from '../fields/IssueTargetDateSelect.vue';

const props = defineProps<{ issue: DtoIssueWithCount; compact?: boolean }>();
const { t } = useI18n();
const dateLabel = computed(() => {
  const date = props.issue.target_date;
  if (!date) return t(props.compact ? 'issues.board.dueDate' : 'issues.noDueDate');

  return props.compact
    ? date.split('T')[0].split('-').reverse().join('.')
    : formatDateTime(date);
});
const isOpen = ref(false);
const { canEdit, isSaving, save } = useIssueFieldEditor(() => props.issue, 'target_date');

async function saveDate(value: string | null) {
  if (await save(value)) isOpen.value = false;
}
</script>
