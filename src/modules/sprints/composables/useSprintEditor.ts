import { computed, onScopeDispose, ref, shallowRef } from 'vue';
import type { DtoIssueWithCount, DtoRequestSprint, DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { SprintIssueListScope } from '@/modules/issues/model/issue-list.types';
import { sprintService } from '../api/sprint.service';
import { listAllSprintIssues } from '../api/sprint-issue-list.source';
import { ROOT_SPRINT_FOLDER_ID } from '../model/sprint-folders';
import { parseSprintDate, sprintDateRange, type SprintEditorTarget } from '../model/sprint-editor';

const idsOf = (items: { id?: string }[]) => new Set(items.flatMap(({ id }) => id ? [id] : []));

interface Membership {
  saved: Set<string>;
  attempted: string[];
}

async function saveMembership(
  membership: Membership,
  desired: Set<string>,
  read: () => Promise<Set<string>>,
  write: (add: string[], remove: string[]) => Promise<void>,
) {
  let changed = false;
  if (membership.attempted.length) {
    const persisted = await read();
    // Reconcile only the IDs from the failed request. Other members may have changed concurrently.
    for (const id of membership.attempted) {
      if (membership.saved.has(id) === persisted.has(id)) continue;
      if (persisted.has(id)) membership.saved.add(id);
      else membership.saved.delete(id);
      changed = true;
    }
  }
  const add = [...desired].filter((id) => !membership.saved.has(id));
  const remove = [...membership.saved].filter((id) => !desired.has(id));
  membership.attempted = [...add, ...remove];
  if (membership.attempted.length) {
    await write(add, remove);
    changed = true;
  }
  membership.saved = desired;
  membership.attempted = [];
  return changed;
}

export function useSprintEditor(target: SprintEditorTarget, onChanged: (id: string) => void) {
  const { workspaceSlug } = target;
  const sprintId = ref(target.sprintId);
  const loading = ref(false);
  const loadFailed = ref(false);
  const saving = ref(false);
  const saveErrors = ref<string[]>([]);
  const name = ref('');
  const dateRange = ref(sprintDateRange());
  const folderId = ref<string | null>(null);
  const description = ref('');
  const selectedIssues = shallowRef<DtoIssueWithCount[]>([]);
  const sortedSelectedIssues = computed(() => [...selectedIssues.value].sort((left, right) =>
    (left.sequence_id ?? Number.MAX_SAFE_INTEGER) - (right.sequence_id ?? Number.MAX_SAFE_INTEGER)
    || (left.id ?? '').localeCompare(right.id ?? ''),
  ));
  const selectedWatchers = shallowRef<DtoUserLight[]>([]);
  const issueMembership: Membership = { saved: new Set(), attempted: [] };
  const watcherMembership: Membership = { saved: new Set(), attempted: [] };
  let savedFields: string | undefined;
  let loadController: AbortController | undefined;
  const lifetime = new AbortController();
  onScopeDispose(() => {
    loadController?.abort();
    lifetime.abort();
  });

  const start = computed(() => parseSprintDate(dateRange.value.from));
  const end = computed(() => parseSprintDate(dateRange.value.to));
  const dateError = computed(() => {
    if (!dateRange.value.from && !dateRange.value.to) return;
    if (!start.value || !end.value) return 'sprints.editor.invalidDates';
    if (start.value >= end.value) return 'sprints.editor.dateOrder';
  });

  function scope(id: string): SprintIssueListScope {
    return { type: 'sprint', workspaceSlug, sprintId: id };
  }

  async function load() {
    if (!target.sprintId) return;
    loadController?.abort();
    const controller = new AbortController();
    loadController = controller;
    const { signal } = controller;
    const currentScope = scope(target.sprintId);
    loading.value = true;
    loadFailed.value = false;
    try {
      const [sprint, issues] = await Promise.all([
        sprintService.get(currentScope, signal),
        listAllSprintIssues(currentScope, signal),
      ]);
      if (signal.aborted) return;
      name.value = sprint.name ?? '';
      description.value = sprint.description ?? '';
      dateRange.value = sprintDateRange(sprint);
      folderId.value = sprint.sprint_folder?.id === ROOT_SPRINT_FOLDER_ID ? null : sprint.sprint_folder?.id ?? null;
      selectedIssues.value = issues;
      selectedWatchers.value = (sprint.watchers ?? []).filter(({ id }) => Boolean(id));
      issueMembership.saved = idsOf(issues);
      watcherMembership.saved = idsOf(selectedWatchers.value);
    } catch {
      if (!signal.aborted) loadFailed.value = true;
    } finally {
      if (!signal.aborted) loading.value = false;
    }
  }

  async function save() {
    if (loading.value || loadFailed.value || saving.value || dateError.value || !name.value.trim()) return false;
    saving.value = true;
    saveErrors.value = [];
    let changed = false;
    const values: DtoRequestSprint = {
      name: name.value.trim(),
      description: description.value,
      start_date: start.value ?? (sprintId.value ? null : undefined),
      end_date: end.value ?? (sprintId.value ? null : undefined),
      sprint_folder_id: folderId.value ?? ROOT_SPRINT_FOLDER_ID,
    };
    const isNew = !sprintId.value;
    const fields = JSON.stringify({ ...values, start_date: start.value, end_date: end.value });
    const issues = idsOf(selectedIssues.value);
    const watchers = idsOf(selectedWatchers.value);

    try {
      try {
        if (!sprintId.value) {
          sprintId.value = await sprintService.create(workspaceSlug, values);
          changed = true;
        } else if (fields !== savedFields) {
          await sprintService.update(scope(sprintId.value), values);
          changed = true;
        }
        savedFields = fields;
      } catch {
        saveErrors.value = [isNew ? 'sprints.editor.createError' : 'sprints.editor.updateError'];
        return false;
      }

      const currentScope = scope(sprintId.value);
      const [issueResult, watcherResult] = await Promise.allSettled([
        saveMembership(
          issueMembership, issues,
          async () => idsOf(await listAllSprintIssues(currentScope, lifetime.signal)),
          (add, remove) => sprintService.updateIssues(currentScope, add, remove),
        ),
        saveMembership(
          watcherMembership, watchers,
          async () => idsOf((await sprintService.get(currentScope, lifetime.signal)).watchers ?? []),
          (add, remove) => sprintService.updateWatchers(currentScope, add, remove),
        ),
      ]);
      if ([issueResult, watcherResult].some((result) => result.status === 'fulfilled' && result.value)) changed = true;
      saveErrors.value = [
        ...(issueResult.status === 'rejected' ? ['sprints.editor.issuesError'] : []),
        ...(watcherResult.status === 'rejected' ? ['sprints.editor.watchersError'] : []),
      ];
      return !saveErrors.value.length;
    } finally {
      saving.value = false;
      if (changed && sprintId.value) onChanged(sprintId.value);
    }
  }

  void load();
  return {
    sprintId, name, dateRange, dateError, folderId, description, selectedIssues, sortedSelectedIssues, selectedWatchers,
    loading, loadFailed, saving, saveErrors, load, save,
  };
}
