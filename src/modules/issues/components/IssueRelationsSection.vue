<template>
  <section :aria-labelledby="headingId">
    <div class="flex min-h-12 items-center gap-2">
      <v-btn v-if="rows?.length" icon variant="text" color="icon" size="28"
        :aria-expanded="expanded" :aria-controls="listId"
        :aria-label="t(expanded ? 'issues.relations.collapse' : 'issues.relations.expand')"
        @click="expanded = !expanded">
        <v-icon :icon="expanded ? 'mdi-chevron-down' : 'mdi-chevron-up'" size="18" />
      </v-btn>
      <h2 :id="headingId" class="flex shrink-0 items-center gap-3 text-lg/6 font-bold">
        {{ t(isSubIssues ? 'issues.columns.sub_issues_count' : 'issues.columns.linked_issues_count') }}
        <span class="issue-relation-count rounded-full px-2 text-xs/5 font-normal">{{ count }}</span>
      </h2>
      <SprintProgress v-if="stats" :stats="stats" class="mx-1 flex-1" />
      <div v-if="canAdd" class="ms-auto shrink-0">
        <v-menu v-if="isSubIssues" location="bottom end">
          <template #activator="{ props: activatorProps }">
            <v-btn v-bind="activatorProps" icon variant="text" color="icon" size="28"
              :aria-label="t('common.actions.add')" :disabled="saving"><AddIcon /></v-btn>
          </template>
          <v-list density="compact">
            <v-list-item :title="t('issues.relations.create')" @click="creating = true" />
            <v-list-item :title="t('issues.relations.addExisting')" @click="openSelection" />
          </v-list>
        </v-menu>
        <v-btn v-else icon variant="text" color="icon" size="28"
          :aria-label="t('common.actions.add')" :disabled="saving || !rows" @click="openSelection">
          <AddIcon />
        </v-btn>
      </div>
    </div>
    <v-progress-linear v-if="loading && !rows" indeterminate color="primary" />
    <div v-else-if="loadFailed" class="flex flex-wrap items-center justify-between gap-2">
      <p role="status" class="text-error">{{ t('issues.selection.loadError') }}</p>
      <v-btn variant="text" color="primary" @click="refresh()">{{ t('issues.create.retry') }}</v-btn>
    </div>
    <p v-if="saveFailed && !selecting" class="mb-1 text-error" role="alert">{{ t('issues.details.saveError') }}</p>
    <div v-if="rows?.length" v-show="expanded" :id="listId" class="mb-2">
      <v-switch v-if="isSubIssues && rows.length > 1 && canSort"
        v-model="manualSort" density="compact" color="primary" hide-details class="ps-4"
        :label="t('issues.relations.manualSort')" :disabled="saving" />
      <ul class="grid gap-2">
        <li v-for="(row, index) in rows" :key="row.id"
          class="flex min-h-9 items-center rounded-lg border border-border hover:bg-icon/10">
          <RouterLink :to="rowRoute(row)" :target="openInNew ? '_blank' : undefined"
            :rel="openInNew ? 'noopener' : undefined"
            class="flex min-w-0 flex-1 items-baseline gap-1 py-2 ps-4 text-icon no-underline">
            <span v-if="row.state_detail?.color" class="inline-block size-3 shrink-0 self-center rounded-full"
              :style="{ backgroundColor: row.state_detail.color }" :title="row.state_detail.name" />
            <span v-if="row.sequence_id != null" class="shrink-0">{{ rowLabel(row) }}</span>
            <span v-if="isSubIssues" class="min-w-0 wrap-anywhere">{{ row.name }}</span>
            <span v-else class="min-w-0 truncate" :title="row.name">{{ row.name }}</span>
          </RouterLink>
          <div class="flex shrink-0 items-center pe-2">
            <template v-if="isSubIssues && manualSort && canSort && rows.length > 1">
              <v-btn icon="mdi-chevron-up" size="26" variant="text" color="icon"
                :aria-label="t('issues.relations.moveUp')"
                :disabled="saving || loading || loadFailed || index === 0" @click="move(row.id, 'up')" />
              <v-btn icon="mdi-chevron-down" size="26" variant="text" color="icon"
                :aria-label="t('issues.relations.moveDown')"
                :disabled="saving || loading || loadFailed || index === rows.length - 1" @click="move(row.id, 'down')" />
            </template>
            <v-btn v-if="canRemove(row)" icon="mdi-close" size="26" variant="text" color="icon"
              :aria-label="t('issues.selection.remove', { issue: rowLabel(row) })" :disabled="saving"
              @click="remove(row.id)" />
          </div>
        </li>
      </ul>
    </div>

    <IssueSelectionDialog v-model="selecting" :initial="initialSelection" :load="loadCandidates"
      :project-identifier="projectIdentifier" :can-select="canSelectCandidate"
      :saving="saving" :save-failed="saveFailed" multiple @select="saveSelection" />
    <IssueCreationDialog v-if="creating" :workspace-slug="target.workspaceSlug"
      :initial-project="target.projectId" :initial-parent="initialParent"
      @created="refresh()" @close="creating = false" />
  </section>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onScopeDispose, ref, shallowRef, useId, watch } from 'vue';
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import type { DtoIssue, TypesSprintStats } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import AddIcon from '@/components/icons/AddIcon.vue';
import SprintProgress from '@/modules/sprints/components/SprintProgress.vue';
import { useUserStore } from '@/stores/user-store';
import { issueService, type IssueRelationList, type IssueTarget } from '../api/issue-service';
import { useIssuePermissions } from '../composables/useIssuePermissions';
import { issueRoute } from '../model/issue-route';
import { issueSelectionLabel, type IssueSelection } from '../model/issue-selection';
import IssueSelectionDialog from './IssueSelectionDialog.vue';

type RelationRow = DtoIssue & IssueSelection;

const props = defineProps<{
  kind: IssueRelationList;
  issue: DtoIssue;
  projectIdentifier?: string;
  target: IssueTarget;
  workspaceRole: string;
  projectRole: string;
}>();

const IssueCreationDialog = defineAsyncComponent(() => import('./create-issue/IssueCreationDialog.vue'));
const { t } = useI18n();
const userStore = useUserStore();
const can = useIssuePermissions(props);
const headingId = useId();
const listId = useId();
const lifetime = new AbortController();
const visibility = useDocumentVisibility();
const lookupTimeoutMs = 5000;
const isSubIssues = computed(() => props.kind === 'subIssues');
const canAdd = computed(() => can(isSubIssues.value ? 'add-sub-issue' : 'add-linked-issue'));
const canSort = computed(() => can('change-issue-relations'));
const openInNew = computed(() => userStore.user?.theme?.open_in_new === true);
const initialParent = computed(() => ({ ...props.issue, id: props.target.issueId }));

const rows = shallowRef<RelationRow[]>();
const count = computed(() => rows.value?.length ??
  (isSubIssues.value ? props.issue.sub_issues_count : props.issue.linked_issues_count) ?? 0);
const stats = computed(() => {
  if (!isSubIssues.value || !rows.value?.length) return;
  const result = { all_issues: rows.value.length, completed: 0, cancelled: 0, in_progress: 0 } satisfies TypesSprintStats;
  for (const row of rows.value) {
    const group = row.state_detail?.group;
    if (group === 'completed' || group === 'cancelled') result[group]++;
    if (group === 'started') result.in_progress++;
  }
  return result;
});

const expanded = ref(true);
const manualSort = ref(false);
const selecting = ref(false);
const creating = ref(false);
const initialSelection = shallowRef<IssueSelection[]>([]);
const loading = ref(false);
const loadFailed = ref(false);
const saving = ref(false);
const saveFailed = ref(false);
let lookup: AbortController | undefined;

const canSelectCandidate = (issue: DtoIssue) =>
  !isSubIssues.value || can('change-issue-relations', issue);
const canRemove = (row: RelationRow) =>
  isSubIssues.value ? can('change-issue-relations', row) : canAdd.value;
const rowLabel = (row: RelationRow) =>
  issueSelectionLabel(row, row.project_detail?.identifier || props.projectIdentifier);
const rowRoute = (row: RelationRow) => issueRoute(
  row.workspace_detail?.slug || props.target.workspaceSlug,
  row.project_detail?.identifier || row.project || props.projectIdentifier || props.target.projectId,
  row.sequence_id ?? row.id,
);
const loadCandidates = (search: string, offset: number, limit: number, signal: AbortSignal) =>
  issueService.searchRelationCandidates(props.target, props.kind, search, offset, limit, signal);

async function refresh(background = false) {
  if (lifetime.signal.aborted) return;
  lookup?.abort();
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(lookupTimeoutMs)]);
  lookup = controller;
  if (!background) {
    loading.value = true;
    loadFailed.value = false;
  }
  try {
    const items = isSubIssues.value
      ? await issueService.getSubIssues(props.target, manualSort.value, signal)
      : await issueService.getLinkedIssues(props.target, signal);
    if (signal.aborted) return;
    rows.value = items.filter((row): row is RelationRow => !!row.id);
  } catch {
    if (!controller.signal.aborted && !background) loadFailed.value = true;
  } finally {
    if (lookup === controller) {
      lookup = undefined;
      loading.value = false;
    }
  }
}

function openSelection() {
  initialSelection.value = isSubIssues.value ? [] : [...(rows.value ?? [])];
  saveFailed.value = false;
  selecting.value = true;
}

const emit = defineEmits<{ changed: [] }>();

async function update(write: () => Promise<unknown>) {
  if (saving.value) return false;
  saveFailed.value = false;
  saving.value = true;
  try {
    await write();
    void refresh();
    if (!lifetime.signal.aborted) emit('changed');
    return true;
  } catch {
    saveFailed.value = true;
    return false;
  } finally {
    saving.value = false;
  }
}

async function updateLinks(add: string[], remove: Set<string>) {
  // The endpoint replaces the full list. Apply the selection changes to the latest list.
  const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(lookupTimeoutMs)]);
  const current = await issueService.getLinkedIssues(props.target, signal);
  const next = new Set(current.flatMap(({ id }) => id && !remove.has(id) ? [id] : []));
  add.forEach((id) => next.add(id));
  await issueService.setLinkedIssues(props.target, [...next]);
}

async function saveSelection(selection: IssueSelection[]) {
  if (!canAdd.value || saving.value) return;
  const before = new Set(initialSelection.value.map(({ id }) => id));
  const after = new Set(selection.map(({ id }) => id));
  const added = [...after].filter((id) => !before.has(id));
  const removed = new Set([...before].filter((id) => !after.has(id)));
  if ((!added.length && !removed.size) || await update(() => isSubIssues.value
    ? issueService.addSubIssues(props.target, added)
    : updateLinks(added, removed))) {
    selecting.value = false;
  }
}

function remove(id: string) {
  const { workspaceSlug, projectId } = props.target;
  void update(() => isSubIssues.value
    ? issueService.update(workspaceSlug, projectId, id, { parent: null })
    : updateLinks([], new Set([id])));
}

function move(id: string, direction: 'up' | 'down') {
  void update(() => issueService.moveSubIssue(props.target, id, direction));
}

watch(manualSort, () => { void refresh(); }, { immediate: true, flush: 'sync' });
useIntervalFn(() => {
  if (visibility.value === 'visible' && !lookup && !saving.value && !loadFailed.value) void refresh(true);
}, 5000);
onScopeDispose(() => {
  lifetime.abort();
  lookup?.abort();
});
</script>

<style scoped>
.issue-relation-count {
  background-color: #bac4d5;
  color: #474a52;
}
</style>
