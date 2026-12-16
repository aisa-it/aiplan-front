<template>
  <div class="pt-4">
    <v-form @submit.prevent="saveScript">
      <div class="grid gap-x-2 gap-y-4 min-[761px]:grid-cols-2">
        <ProjectRulesHelp />
        <section class="min-w-0" :aria-busy="loadingScript || saving">
          <h2 id="project-rules-editor-title" class="my-[0.375em] text-lg font-semibold">
            {{ t('projectSettings.rules.scripts') }}
          </h2>
          <ProjectRulesCodeEditor
            :key="editorRevision"
            v-model="script"
            label-id="project-rules-editor-title"
            :readonly="!scriptReady || loadingScript || saving"
          />
          <div v-if="loadingScript" class="mt-2" role="status" :aria-label="t('common.states.loading')">
            <DefaultLoader />
          </div>
          <div v-else-if="scriptLoadFailed" class="mt-2 flex flex-wrap items-center gap-x-2">
            <span role="status">{{ t('projectSettings.rules.scriptLoadFailed') }}</span>
            <v-btn variant="text" color="primary" @click="loadScript">
              {{ t('activities.ui.retry') }}
            </v-btn>
          </div>
        </section>
      </div>
      <div class="flex justify-end p-2">
        <v-btn type="submit" variant="outlined" color="primary" height="40"
          :disabled="!scriptReady || loadingScript || saving" :loading="saving">
          {{ t('common.actions.save') }}
        </v-btn>
      </div>
    </v-form>

    <section class="min-w-0 min-[761px]:ml-auto min-[761px]:w-1/2" :aria-busy="loadingLogs">
      <div class="flex items-center justify-between gap-2">
        <h2 class="my-[0.375em] text-lg font-semibold">{{ t('projectSettings.rules.logs') }}</h2>
        <v-select
          v-model="selectedTypes"
          :aria-label="t('projectSettings.rules.logTypes')"
          :items="logTypeOptions"
          :loading="loadingLogs"
          class="max-w-5/12"
          density="compact"
          multiple
          hide-details
          @update:model-value="loadLogs"
        >
          <template #item="{ item, props: option }">
            <v-list-item v-bind="option" density="compact">
              <template #prepend>
                <v-checkbox-btn class="pointer-events-none me-2" tabindex="-1"
                  aria-hidden="true" :model-value="selectedTypes.includes(item.value)" />
              </template>
            </v-list-item>
          </template>
        </v-select>
      </div>
      <div
        class="max-h-[200px] min-h-[45px] overflow-y-auto rounded-lg border border-border px-4 py-3
          whitespace-pre-wrap [overflow-wrap:anywhere] [scrollbar-width:none]"
        :aria-label="t('projectSettings.rules.logs')"
        role="region"
        :tabindex="logs.length ? 0 : undefined"
      >
        <div v-for="(entry, index) in logs" :key="entry.id ?? index" class="grid grid-cols-[25%_minmax(0,1fr)] gap-x-2">
          <time v-if="entry.created_at" :datetime="entry.created_at">{{ formatDateTime(entry.created_at) }}</time>
          <span v-else>NO_DATE</span>
          <span>{{ logMessage(entry) }}</span>
        </div>
      </div>
      <div v-if="logsLoadFailed" class="mt-2 text-sm" role="status">
        {{ t('projectSettings.rules.logsLoadFailed') }}
      </div>
      <div class="flex justify-end p-2">
        <v-btn variant="outlined" color="primary" height="40" :loading="loadingLogs" @click="loadLogs">
          {{ t('projectSettings.rules.refresh') }}
        </v-btn>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onActivated, onDeactivated, onScopeDispose, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoProject, DtoRulesLog } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { toast } from '@/modules/toast';
import { projectsApi } from '@/services/clients';
import { useProjectStore } from '@/stores/project-store';
import { useUserStore } from '@/stores/user-store';
import { checkPermissionByProject } from '@/utils/permissions';
import { formatDateTime } from '@/utils/time';
import ProjectRulesCodeEditor from './ProjectRulesCodeEditor.vue';
import ProjectRulesHelp from './ProjectRulesHelp.vue';

const props = defineProps<{ workspaceSlug: string; projectId: string; projectKey: string }>();
const { t } = useI18n();
const projectStore = useProjectStore();
const userStore = useUserStore();
const script = ref('');
const editorRevision = ref(0);
const scriptReady = ref(false);
const loadingScript = ref(false);
const scriptLoadFailed = ref(false);
const saving = ref(false);
const logTypes = ['error', 'print', 'success', 'fail'];
const logTypeOptions = logTypes.map((value) => ({ title: value.toUpperCase(), value }));
const selectedTypes = ref([...logTypes]);
const logs = shallowRef<DtoRulesLog[]>([]);
const loadingLogs = ref(false);
const logsLoadFailed = ref(false);
let active = false;
let saveFailed = false;
let scriptRequest: AbortController | undefined;
let logsRequest: AbortController | undefined;

onActivated(() => {
  active = true;
  if (!saving.value && !saveFailed) {
    if (scriptReady.value) editorRevision.value++;
    scriptReady.value = false;
    script.value = '';
    void loadScript();
  }
  selectedTypes.value = [...logTypes];
  logs.value = [];
  void loadLogs();
});
onDeactivated(stopReading);
onScopeDispose(stopReading);

function stopReading() {
  active = false;
  scriptRequest?.abort();
  logsRequest?.abort();
}

async function loadScript() {
  if (!active || (scriptRequest && !scriptRequest.signal.aborted)) return;
  const request = new AbortController();
  scriptRequest = request;
  const { signal } = request;
  loadingScript.value = true;
  scriptLoadFailed.value = false;
  try {
    const { data } = await projectsApi.getProjectRulesScript(props.workspaceSlug, props.projectId, { signal });
    if (signal.aborted) return;
    script.value = data?.rules_script ?? '';
    scriptReady.value = true;
  } catch {
    if (!signal.aborted) scriptLoadFailed.value = true;
  } finally {
    if (scriptRequest === request) {
      scriptRequest = undefined;
      loadingScript.value = false;
    }
  }
}

async function saveScript() {
  if (!active || !scriptReady.value || loadingScript.value || saving.value ||
    !checkPermissionByProject(userStore.projectRoleName, 'project-settings')) return;
  const { workspaceSlug, projectKey, projectId } = props;
  const requestKey = projectKey === projectStore.project?.identifier ? projectKey : projectId;
  saving.value = true;
  const changes: DtoProject & { rules_script: string } = { rules_script: script.value };
  try {
    // Saving continues when the tab is deactivated.
    await projectsApi.updateProject(workspaceSlug, requestKey, changes);
    saveFailed = false;
    toast.success(t('projectSettings.rules.saved'));
    void loadScript();
    void loadLogs();
  } catch {
    saveFailed = true;
    // The response interceptor surfaces API errors while the editor keeps the script.
  } finally {
    saving.value = false;
  }
}

async function loadLogs() {
  if (!active) return;
  logsRequest?.abort();
  const request = new AbortController();
  logsRequest = request;
  loadingLogs.value = true;
  logsLoadFailed.value = false;
  try {
    const { data } = await projectsApi.getRulesLog(
      props.workspaceSlug, props.projectId, { select: selectedTypes.value }, undefined, { signal: request.signal },
    );
    if (!request.signal.aborted) logs.value = [...(data?.result ?? [])].reverse();
  } catch {
    if (!request.signal.aborted) logsLoadFailed.value = true;
  } finally {
    if (logsRequest === request) {
      logsRequest = undefined;
      loadingLogs.value = false;
    }
  }
}

function logMessage(entry: DtoRulesLog) {
  return '[' + entry.type?.toUpperCase() + '] function="' + entry.function_name +
    '" task="' + entry.issue_detail?.name + '" user="' + entry.user_detail?.email +
    '" message="' + (entry.lua_err || entry.msg) + '"';
}
</script>
