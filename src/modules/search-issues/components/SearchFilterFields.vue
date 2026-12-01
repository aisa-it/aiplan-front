<template>
  <SearchFilterSelect
    v-model="workspaces"
    :label="t('searchIssues.filterWorkspace')"
    :options="workspaceOptions"
    :unavailable="t('searchIssues.workspaceUnavailable')"
  />
  <SearchFilterSelect
    v-model="projects"
    :label="t('issues.columns.project')"
    :options="projectOptions"
    :load-options="loadProjects"
    :scope-key="workspaceKey"
    :unavailable="t('searchIssues.projectUnavailable')"
  />
  <SearchFilterSelect
    v-for="field in memberFields"
    :key="field.key"
    :model-value="filter[field.key] ?? []"
    :label="t(field.label)"
    :options="memberOptions"
    :load-options="loadMembers"
    :scope-key="scopeKey"
    :unavailable="t('searchIssues.userUnavailable')"
    @update:model-value="(ids) => patch({ [field.key]: ids })"
  />
  <SearchFilterSelect
    :model-value="filter.labels ?? []"
    :label="t('issues.columns.labels')"
    :options="labelOptions"
    :load-options="loadLabels"
    :scope-key="scopeKey"
    :empty="t('searchIssues.noLabels')"
    :unavailable="t('searchIssues.labelUnavailable')"
    @update:model-value="(labels) => patch({ labels })"
  />
  <SearchFilterSelect
    :model-value="filter.states ?? []"
    :label="t('searchIssues.filterStates')"
    :placeholder="filter.only_active ? t('issues.filters.onlyActive') : undefined"
    :options="stateOptions"
    :load-options="loadStates"
    :scope-key="scopeKey"
    :empty="t('searchIssues.noStates')"
    :unavailable="t('searchIssues.stateUnavailable')"
    @update:model-value="updateStates"
  >
    <template #prepend-item>
      <v-checkbox
        v-bind="searchCheckboxIcons"
        :model-value="Boolean(filter.only_active)"
        :label="t('issues.filters.onlyActive')"
        color="primary"
        base-color="icon"
        density="compact"
        hide-details
        class="px-2"
        @update:model-value="updateActive"
      />
    </template>
  </SearchFilterSelect>
  <v-select
    v-bind="searchFieldIcons"
    :model-value="filter.priorities ?? []"
    :label="t('searchIssues.filterPriorities')"
    :items="priorityOptions"
    variant="underlined"
    density="compact"
    hide-details
    multiple
    clearable
    class="mb-2"
    @update:model-value="(priorities) => patch({ priorities })"
  />
  <SearchFilterDateRange
    v-for="field in DATE_FIELDS"
    :key="field"
    :model-value="ranges[field]"
    :label="t(dateLabels[field])"
    @update:model-value="(range) => updateDate(field, range)"
  />
</template>

<script setup lang="ts">
import { computed, onScopeDispose, reactive, ref, toRaw, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AiplanFilterParams, DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { searchCheckboxIcons, searchFieldIcons } from '../icons/quasar-icons';
import { useWorkspacesStore } from '@/stores/workspaces-store';
import { useUserStore } from '@/stores/user-store';
import { getUserName } from '@/utils/helpers';
import { getFilterLabels, getFilterMembers, getFilterProjects, getFilterStates } from '../api/search-filters.service';
import type { SearchIssueFilters } from '../model/search-issue-filters';
import { DATE_FIELDS, readDateRange, writeDateRange, type DateRange } from '../model/search-filter-form';
import SearchFilterSelect, { type SearchOption } from './SearchFilterSelect.vue';
import SearchFilterDateRange from './SearchFilterDateRange.vue';

const filter = defineModel<SearchIssueFilters>({ required: true });
const { t } = useI18n();
const workspaceStore = useWorkspacesStore();
const userStore = useUserStore();
const memberFields = [
  { key: 'authors', label: 'searchIssues.filterAuthors' },
  { key: 'assignees', label: 'searchIssues.filterAssignees' },
  { key: 'watchers', label: 'issues.columns.watchers' },
] as const;
const dateLabels = {
  created_at: 'issues.columns.created_at',
  target_date: 'issues.columns.target_date',
  start_date: 'searchIssues.filterStartDate',
  completed_at: 'searchIssues.filterCompletedDate',
} as const;
const ranges = reactive(Object.fromEntries(DATE_FIELDS.map((field) => [field, readDateRange(filter.value, field)])) as Record<(typeof DATE_FIELDS)[number], DateRange>);
let lastPatch: SearchIssueFilters | undefined;
watch(filter, (next) => {
  if (toRaw(next) === lastPatch) return;
  for (const field of DATE_FIELDS) ranges[field] = readDateRange(next, field);
}, { flush: 'sync' });

const priorityOptions = computed(() => (['low', 'medium', 'high', 'urgent'] as const).map((value) => ({
  value, title: t('issues.create.priorities.' + value),
})));

const patch = (change: Partial<SearchIssueFilters>) => {
  lastPatch = { ...filter.value, ...change };
  filter.value = lastPatch;
};
const updateDate = (field: (typeof DATE_FIELDS)[number], range: DateRange) => {
  ranges[field] = range;
  const next = { ...filter.value };
  writeDateRange(next, field, range);
  patch(next);
};
const updateStates = (states: string[]) => patch({
  states,
  only_active: states.length > 0 ? false : filter.value.only_active,
});
const updateActive = (active: boolean | null) => patch({
  only_active: Boolean(active),
  states: active ? [] : filter.value.states,
});

let pruneProjects = false;
let pruneOptions = false;
const workspaces = computed({
  get: () => filter.value.workspaces ?? [],
  set: (workspaces) => {
    pruneProjects = true;
    patch({ workspaces, workspace_slugs: undefined });
  },
});
const projects = computed({
  get: () => filter.value.projects ?? [],
  set: (projects) => {
    pruneOptions = true;
    patch({ projects });
  },
});
const workspaceKey = computed(() => JSON.stringify([workspaces.value, filter.value.workspace_slugs]));
const scopeKey = computed(() => JSON.stringify([workspaceKey.value, projects.value]));
const workspaceOptions = computed(() => workspaceStore.workspaces.flatMap(({ id, name, slug }) =>
  id ? [{ value: id, title: name ?? slug ?? id }] : [],
));
const workspaceSlugs = () => [
  ...(filter.value.workspace_slugs ?? []),
  ...workspaceStore.workspaces.flatMap(({ id, slug }) => id && slug && workspaces.value.includes(id) ? [slug] : []),
];

const params = (search_query?: string): AiplanFilterParams => ({
  workspace_ids: workspaces.value.length ? workspaces.value : workspaceStore.workspaces.flatMap(({ slug, id }) =>
    slug && id && filter.value.workspace_slugs?.includes(slug) ? [id] : [],
  ),
  project_ids: projects.value,
  search_query,
});

const projectOptions = ref<SearchOption[]>([]);
const memberOptions = ref<SearchOption[]>([]);
const labelOptions = ref<SearchOption[]>([]);
const stateOptions = ref<SearchOption[]>([]);
const loadProjects = async (term?: string, signal?: AbortSignal): Promise<SearchOption[]> =>
  (await getFilterProjects(workspaceSlugs(), term, signal)).flatMap(({ id, name, identifier }) =>
    id ? [{ value: id, title: name ?? identifier ?? id }] : [],
  );
const userOption = (user: DtoUserLight) => ({
  value: user.id!, title: getUserName(user, user.is_active === false) || user.email || user.username || '',
  user,
});
const loadMembers = async (term?: string, signal?: AbortSignal) =>
  (await getFilterMembers(params(term), signal))
    .filter((user) => user.id)
    .sort((a, b) => Number(b.id === userStore.user?.id) - Number(a.id === userStore.user?.id))
    .map(userOption);

const entityOption = ({ id, name, color, project }: { id?: string; name?: string; color?: string; project?: string | null }) =>
  id ? [{ value: id, title: name ?? id, color, subtitle: projectOptions.value.find(({ value }) => value === project)?.title }] : [];
const loadLabels = async (term?: string, signal?: AbortSignal) =>
  (await getFilterLabels(params(term), signal)).flatMap(entityOption);
const loadStates = async (term?: string, signal?: AbortSignal) =>
  (await getFilterStates(params(term), signal)).flatMap(entityOption);

let projectRequest: AbortController | undefined;
let optionRequest: AbortController | undefined;
watch(workspaceKey, async () => {
  projectRequest?.abort();
  const controller = new AbortController();
  projectRequest = controller;
  try {
    const list = await loadProjects(undefined, controller.signal);
    if (controller.signal.aborted) return;
    projectOptions.value = list;
    if (pruneProjects) {
      pruneProjects = false;
      const available = new Set(list.map(({ value }) => value));
      const remaining = projects.value.filter((id) => available.has(id));
      if (remaining.length !== projects.value.length) projects.value = remaining;
      else {
        pruneOptions = true;
        await refreshOptions();
      }
    }
  } catch {
    if (controller.signal.aborted) return;
    projectOptions.value = [];
    if (pruneProjects) {
      pruneProjects = false;
      void refreshOptions();
    }
  }
}, { immediate: true });

const refreshOptions = async () => {
  optionRequest?.abort();
  const controller = new AbortController();
  optionRequest = controller;
  const [members, labels, states] = await Promise.allSettled([
    loadMembers(undefined, controller.signal),
    loadLabels(undefined, controller.signal),
    loadStates(undefined, controller.signal),
  ]);
  if (controller.signal.aborted) return;
  memberOptions.value = members.status === 'fulfilled' ? members.value : [];
  labelOptions.value = labels.status === 'fulfilled' ? labels.value : [];
  stateOptions.value = states.status === 'fulfilled' ? states.value : [];
  if (!pruneOptions || pruneProjects) return;
  pruneOptions = false;
  const keep = (ids: string[], options: SearchOption[]) => {
    const available = new Set(options.map(({ value }) => value));
    return ids.filter((id) => available.has(id));
  };
  const current = filter.value;
  const change: SearchIssueFilters = {};
  if (members.status === 'fulfilled') {
    for (const { key } of memberFields) {
      if (current[key]) change[key] = keep(current[key], members.value);
    }
  }
  if (labels.status === 'fulfilled' && current.labels) {
    change.labels = keep(current.labels, labels.value);
  }
  if (states.status === 'fulfilled' && current.states) change.states = keep(current.states, states.value);
  patch(change);
};
watch(scopeKey, () => {
  if (pruneProjects) optionRequest?.abort();
  else void refreshOptions();
}, { immediate: true });

onScopeDispose(() => {
  projectRequest?.abort();
  optionRequest?.abort();
});
</script>
