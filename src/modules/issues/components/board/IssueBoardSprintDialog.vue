<template>
  <v-dialog
    :model-value="!!issue"
    :persistent="saving"
    max-width="640"
    @update:model-value="onDialogUpdate"
  >
    <v-card class="rounded-xl">
      <v-card-title class="wrap-break-word whitespace-normal">
        {{ t('issues.board.sprints.title') }}
      </v-card-title>
      <v-card-text>
        <div v-if="loading" class="flex justify-center py-4">
          <v-progress-circular indeterminate color="primary" />
        </div>
        <p v-else-if="loadFailed" role="status">
          {{ t('issues.board.sprints.loadError') }}
        </p>
        <template v-else>
          <p v-if="!folders.length">{{ t('issues.board.sprints.empty') }}</p>
          <template v-else>
            <p>{{ t('issues.board.sprints.description', { issue: issueLabel }) }}</p>
            <div class="max-h-[60dvh] overflow-y-auto">
              <component
                :is="hasFolderHeading(folder.id) ? 'details' : 'div'"
                v-for="folder in folders"
                :key="folder.id"
              >
                <summary v-if="hasFolderHeading(folder.id)" class="cursor-pointer py-2 font-medium">
                  {{ folder.name }}
                </summary>
                <v-checkbox
                  v-for="sprint in folder.sprints"
                  :key="sprint.id"
                  v-model="selected"
                  :value="sprint.id"
                  :label="sprintTitle(sprint)"
                  :disabled="saving"
                  :class="{ 'pl-4': hasFolderHeading(folder.id) }"
                  color="primary"
                  density="compact"
                  hide-details
                />
              </component>
            </div>
          </template>
        </template>
        <p v-if="saveFailed" class="mt-2 text-error" role="alert">{{ t('issues.board.sprints.saveError') }}</p>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn color="primary" variant="outlined" :disabled="saving" @click="issue = null">
          {{ t('common.actions.cancel') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :disabled="loading || loadFailed || !changes.length"
          :loading="saving"
          @click="save"
        >
          {{ t('common.actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type {
  DtoIssueWithCount,
  DtoSprintLight,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { toast } from '@/modules/toast';
import { ROOT_SPRINT_FOLDER_ID } from '@/modules/sprints/model/sprint-folders';
import { issueSprintsService, sprintMembershipMap, type SprintMembershipChange } from '../../api/issue-sprints.service';

type SprintOption = DtoSprintLight & { id: string };
type SprintFolder = { id: string; name?: string; sprints: SprintOption[] };

const props = defineProps<{
  workspaceSlug: string;
  requiredSprint?: DtoSprintLight;
  silentSuccess?: boolean;
}>();
const issue = defineModel<DtoIssueWithCount | null>({ required: true });
const emit = defineEmits<{
  change: [before: DtoIssueWithCount, after: DtoIssueWithCount];
  saveStarted: [result: Promise<boolean>];
}>();
const { t } = useI18n();
const folders = shallowRef<SprintFolder[]>([]);
const confirmed = shallowRef(new Map<string, DtoSprintLight>());
const selected = ref<string[]>([]);
const loading = ref(false);
const saving = ref(false);
const loadFailed = ref(false);
const saveFailed = ref(false);
const available = computed(() =>
  new Map(
    folders.value.flatMap(({ sprints }) =>
      sprints.map((sprint) => [sprint.id, sprint] as const),
    ),
  ),
);

const issueLabel = computed(() => {
  if (!issue.value) return '';
  const { project_detail, sequence_id, name } = issue.value;
  return `${project_detail?.identifier ?? ''}-${sequence_id ?? ''} ${name ?? ''}`;
});
const changes = computed<SprintMembershipChange[]>(() => {
  const checked = new Set(selected.value);
  return [
    ...selected.value.flatMap((id) => {
      const sprint = available.value.get(id);
      return sprint && !confirmed.value.has(id) ? [{ id, sprint }] : [];
    }),
    ...[...confirmed.value.keys()]
      .filter((id) => !checked.has(id))
      .map((id) => ({ id, sprint: null })),
  ];
});

const hasFolderHeading = (id?: string) => !!id && id !== ROOT_SPRINT_FOLDER_ID;

function onDialogUpdate(open: boolean) {
  if (!open) issue.value = null;
}

function sprintTitle(sprint: DtoSprintLight) {
  const { name = '', start_date, end_date } = sprint;
  if (!start_date || !end_date) return name;
  const shortDate = (value: string) => `${value.slice(8, 10)}.${value.slice(5, 7)}`;
  return `${name} (${shortDate(start_date)} - ${shortDate(end_date)})`;
}

watch(issue, async (target, _, onCleanup) => {
  if (!target) return;
  const controller = new AbortController();
  onCleanup(() => controller.abort());
  const memberships = [...(target.sprints ?? []), ...(props.requiredSprint ? [props.requiredSprint] : [])];
  confirmed.value = sprintMembershipMap(memberships);
  selected.value = [...confirmed.value.keys()];
  folders.value = [];
  loadFailed.value = false;
  saveFailed.value = false;
  loading.value = true;
  try {
    const result = await issueSprintsService.list(
      props.workspaceSlug,
      controller.signal,
    );
    if (controller.signal.aborted) return;
    const options = result
      .map(({ id, name, sprints }) => ({
        id: id ?? ROOT_SPRINT_FOLDER_ID,
        name,
        sprints: sprints?.filter((sprint): sprint is SprintOption => !!sprint.id) ?? [],
      }))
      .filter((folder) => folder.sprints.length > 0);
    folders.value = [
      ...options.filter(({ id }) => hasFolderHeading(id)),
      ...options.filter(({ id }) => !hasFolderHeading(id)),
    ];
  } catch {
    if (!controller.signal.aborted) loadFailed.value = true;
  } finally {
    if (!controller.signal.aborted) loading.value = false;
  }
}, { immediate: true });

function save() {
  const target = issue.value;
  const issueId = target?.id;
  if (
    !target ||
    !issueId ||
    loading.value ||
    loadFailed.value ||
    saving.value ||
    !changes.value.length
  ) return;

  emit('saveStarted', persistChanges(target, issueId, changes.value));
}

async function persistChanges(target: DtoIssueWithCount, issueId: string, pending: SprintMembershipChange[]) {
  saving.value = true;
  saveFailed.value = false;
  try {
    const result = await issueSprintsService.updateMemberships(
      props.workspaceSlug, issueId, confirmed.value, pending,
    );
    if (result.changed) {
      confirmed.value = result.sprints;
      emit('change', target, { ...target, sprints: [...result.sprints.values()] });
    }
    if (result.complete) {
      if (!props.silentSuccess) toast.success();
      issue.value = null;
    }
    saveFailed.value = !result.complete;
    return result.complete;
  } catch {
    saveFailed.value = true;
    return false;
  } finally {
    saving.value = false;
  }
}
</script>
