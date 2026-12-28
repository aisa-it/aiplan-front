<template>
  <IssueStatusSelect
    v-if="issue.state_detail" v-model:open="isOpen" :state="issue.state_detail" :items="items"
    :disabled="!canEdit" :saving="isSaving" :loading="isLoading" :error="error"
    :menu-min-width="200" class="w-40 max-w-full" @select="selectState"
  />
</template>

<script setup lang="ts">
import { watch } from 'vue';
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useIssueStatusEditor } from '../../composables/useIssueStatusEditor';
import IssueStatusSelect from '../fields/IssueStatusSelect.vue';

const props = defineProps<{ issue: DtoIssueWithCount }>();
const isOpen = defineModel<boolean>('open', { default: false });
const { canEdit, isSaving, save, items, isLoading, error, load } =
  useIssueStatusEditor(() => props.issue);

watch(isOpen, (open) => {
  if (open) void load();
});

async function selectState(id: string) {
  if (id === props.issue.state_detail?.id || (await save(id))) isOpen.value = false;
}
</script>
