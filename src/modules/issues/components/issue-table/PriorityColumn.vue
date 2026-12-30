<template>
  <IssuePrioritySelect
    v-model:open="isOpen" :priority="issue.priority" :disabled="!canEdit" :saving="isSaving"
    :menu-min-width="200" class="w-40 max-w-full" @select="selectPriority" @clear="save(null)"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useIssueFieldEditor } from '../../composables/useIssueFieldEditor';
import IssuePrioritySelect from '../fields/IssuePrioritySelect.vue';

const props = defineProps<{ issue: DtoIssueWithCount }>();
const isOpen = ref(false);
const { canEdit, isSaving, save } = useIssueFieldEditor(() => props.issue, 'priority');

async function selectPriority(value: string) {
  if (value === props.issue.priority || (await save(value))) isOpen.value = false;
}
</script>
