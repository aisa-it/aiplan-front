<template>
  <v-dialog v-model="open" :persistent="saving" width="602" max-width="calc(100% - 24px)"
    :aria-labelledby="titleId" scrollable>
    <v-card rounded="xl">
      <v-card-title :id="titleId">{{ t(multiple ? 'issues.selection.multiple' : 'issues.selection.single') }}</v-card-title>
      <v-card-text>
        <v-text-field
          v-model="search" :label="t('common.actions.search')" density="compact"
          :disabled="saving" hide-details
        />
        <div v-if="selected.length" class="mt-2 flex max-h-24 flex-wrap gap-1 overflow-y-auto">
          <v-chip
            v-for="issue in selected" :key="issue.id" variant="outlined" size="small"
            class="issue-selection-chip max-w-full rounded-pill border-border! pe-1!" :title="issue.name"
          >
            <span class="truncate">{{ label(issue) }}</span>
            <template #append>
              <v-btn
                icon="mdi-close-circle" variant="text" color="icon" size="22" :disabled="saving"
                :aria-label="t('issues.selection.remove', { issue: label(issue) })" @click="select(issue, false)"
              />
            </template>
          </v-chip>
        </div>
        <v-progress-linear v-if="loading" class="mt-3" indeterminate color="primary" />
        <div v-else-if="loadFailed" class="mt-3 flex items-center justify-between gap-2">
          <p role="status">{{ t('issues.selection.loadError') }}</p>
          <v-btn variant="text" color="primary" @click="retryCount++">{{ t('issues.create.retry') }}</v-btn>
        </div>
        <div v-else-if="items.length" class="mt-2 divide-y divide-border">
          <div v-for="issue in items" :key="issue.id">
            <v-checkbox
              :model-value="selectedIds.has(issue.id)" :disabled="saving || !selectable(issue)"
              density="compact" color="primary" hide-details class="issue-selection-row"
              @update:model-value="select(issue, $event === true)"
            >
              <template #label>
                <span class="flex min-w-0 flex-1 items-center gap-2 text-sm" :title="issue.name">
                  <span v-if="issue.sequence_id != null" class="shrink-0">{{ label(issue) }}</span>
                  <span class="min-w-0 flex-1 truncate">{{ issue.name ?? (issue.sequence_id == null ? issue.id : '') }}</span>
                  <v-chip v-if="issue.draft" size="x-small" color="warning" class="shrink-0">{{ t('issues.draft') }}</v-chip>
                </span>
              </template>
            </v-checkbox>
            <v-tooltip v-if="!selectable(issue)" activator="parent" location="bottom"
              :text="t('issues.selection.insufficientPermissions')" />
          </div>
        </div>
        <div v-else class="flex flex-col items-center gap-3 py-5 text-icon" role="status">
          <DocumentIcon :width="52" :height="52" aria-hidden="true" />
          <span>{{ t('issues.groups.empty') }}</span>
        </div>
        <p v-if="saveFailed" class="mt-3 text-error" role="alert">{{ t('issues.details.saveError') }}</p>
      </v-card-text>
      <PaginationDefault
        v-if="total > pageSize" v-model:selected-page="page" :rows-number="total" :rows-per-page="pageSize"
        :show-rows-per-page="false" class="[&>div]:justify-center [&>hr]:hidden"
      />
      <v-card-actions class="justify-end">
        <v-btn variant="outlined" color="primary" :disabled="saving" @click="open = false">{{ t('editor.cancel') }}</v-btn>
        <v-btn variant="flat" color="primary" :loading="saving" @click="emit('select', selected)">
          {{ t('editor.select') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoIssue } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import DocumentIcon from '@/components/icons/DocumentIcon.vue';
import PaginationDefault from '@/components/pagination/PaginationDefault.vue';
import { issueSelectionLabel, type IssueSelection } from '../model/issue-selection';

type Candidate = DtoIssue & IssueSelection;
const props = defineProps<{
  initial: IssueSelection[];
  load: (search: string, offset: number, limit: number, signal: AbortSignal) => Promise<{ items: DtoIssue[]; total: number }>;
  canSelect?: (issue: DtoIssue) => boolean;
  projectIdentifier?: string;
  multiple?: boolean;
  saving?: boolean;
  saveFailed?: boolean;
}>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ select: [issues: IssueSelection[]] }>();
const { t } = useI18n();
const titleId = useId();
const pageSize = 10;

const search = ref('');
const query = computed(() => search.value.trim());
const page = ref(1);
const total = ref(0);
const items = shallowRef<Candidate[]>([]);
const selected = shallowRef<IssueSelection[]>([]);
const selectedIds = computed(() => new Set(selected.value.map(({ id }) => id)));
const loading = ref(false);
const loadFailed = ref(false);
const retryCount = ref(0);
const label = (issue: IssueSelection) => issueSelectionLabel(issue, props.projectIdentifier);
const selectable = (issue: Candidate) => props.canSelect?.(issue) ?? true;

watch(open, (isOpen) => {
  if (!isOpen) return;
  search.value = '';
  page.value = 1;
  total.value = 0;
  selected.value = [...props.initial];
}, { immediate: true, flush: 'sync' });

watch(query, () => { page.value = 1; }, { flush: 'sync' });
watch([open, query, page, retryCount, () => props.load], ([isOpen, text, pageNumber, , load], previous, onCleanup) => {
  if (!isOpen) return;
  const controller = new AbortController();
  const { signal } = controller;
  loading.value = true;
  loadFailed.value = false;
  const searchChanged = previous[0] && text !== previous[1];
  if (searchChanged) total.value = 0;

  async function fetchPage() {
    try {
      const result = await load(text, (pageNumber - 1) * pageSize, pageSize, signal);
      if (signal.aborted) return;
      total.value = result.total;
      const lastPage = Math.max(1, Math.ceil(result.total / pageSize));
      if (pageNumber > lastPage) {
        page.value = lastPage;
        return;
      }
      items.value = result.items.filter((issue): issue is Candidate => !!issue.id);
    } catch {
      if (!signal.aborted) loadFailed.value = true;
    } finally {
      if (!signal.aborted) loading.value = false;
    }
  }

  const timer = searchChanged ? setTimeout(() => { void fetchPage(); }, 700) : undefined;
  onCleanup(() => {
    clearTimeout(timer);
    controller.abort();
  });
  if (timer === undefined) void fetchPage();
}, { immediate: true });

function select(issue: IssueSelection, checked: boolean) {
  if (props.saving) return;
  const otherIssues = selected.value.filter(({ id }) => id !== issue.id);
  selected.value = !checked ? otherIssues : props.multiple ? [...otherIssues, issue] : [issue];
}
</script>

<style scoped>
.issue-selection-chip :deep(.v-chip__content),
.issue-selection-row :deep(.v-selection-control) {
  min-width: 0;
}

.issue-selection-row :deep(.v-label) {
  flex: 1;
  min-width: 0;
  opacity: 1;
}
</style>
