<template>
  <v-dialog
    v-model="open"
    content-class="jira-import-overlay"
    aria-labelledby="jira-import-title"
  >
    <v-card class="jira-import-card">
      <header class="jira-import-header flex items-center justify-between gap-2">
        <h2 id="jira-import-title" class="jira-import-heading">{{ t('importJira.title') }}</h2>
        <v-btn
          icon
          size="x-small"
          variant="text"
          color="text"
          :aria-label="t('common.actions.close')"
          @click="open = false"
        >
          <CloseIcon />
        </v-btn>
      </header>
      <div class="jira-import-body">
        <ol class="jira-import-steps flex items-center justify-between">
          <li
            v-for="(item, index) in jiraImportSteps"
            :key="item"
            class="flex min-w-0 items-center gap-2"
            :aria-current="step === item ? 'step' : undefined"
          >
            <component
              :is="index < stepIndex ? FinishedStepIcon : item === 'result' && step === item ? SuccessImportIcon : stepIcons[item]"
              class="shrink-0"
              :class="{ 'jira-import-current': step === item }"
              aria-hidden="true"
            />
            <span class="jira-import-step-label" :class="{ 'jira-import-current': step === item }">
              {{ t(`importJira.steps.${item}`) }}
            </span>
          </li>
        </ol>

        <template v-if="step === 'auth'">
          <h3 class="jira-import-heading mb-4">{{ t('importJira.steps.auth') }}</h3>
          <v-progress-linear v-if="historyLoading && !history.length" indeterminate color="primary" />
          <form novalidate @submit.prevent="submitCredentials">
            <div class="jira-import-auth-content">
              <div class="jira-import-auth-fields min-w-0 flex-1">
                <v-text-field
                  v-model="credentials.jira_url"
                  name="jira_url"
                  :label="t('importJira.connect.domain')"
                  :hint="t('importJira.connect.domainHint')"
                  :disabled="pending"
                  :error-messages="showCredentialErrors && !isJiraUrl(credentials.jira_url)
                    ? t('importJira.connect.domainError') : undefined"
                  persistent-hint
                  type="url"
                  density="compact"
                  autocomplete="off"
                />
                <v-text-field
                  v-model="credentials.username"
                  name="username"
                  :label="t('importJira.connect.username')"
                  :disabled="pending"
                  :error-messages="showCredentialErrors && !credentials.username.trim()
                    ? t('importJira.connect.usernameError') : undefined"
                  density="compact"
                  autocomplete="off"
                />
                <v-text-field
                  v-model="credentials.token"
                  name="token"
                  :label="t('importJira.connect.token')"
                  :type="showToken ? 'text' : 'password'"
                  :disabled="pending"
                  :error-messages="showCredentialErrors && !credentials.token
                    ? t('importJira.connect.tokenError') : undefined"
                  density="compact"
                  autocomplete="off"
                >
                  <template #append-inner>
                    <v-btn
                      :icon="showToken ? 'mdi-eye' : 'mdi-eye-off'"
                      :aria-label="t(showToken ? 'importJira.connect.hideToken' : 'importJira.connect.showToken')"
                      size="x-small"
                      variant="text"
                      color="text"
                      @click="showToken = !showToken"
                    />
                  </template>
                </v-text-field>
                <p v-if="submitError" class="mb-3 text-error" role="alert">{{ t('importJira.connect.error') }}</p>
              </div>

              <section v-if="history.length || pollError" class="min-w-0 flex-1" :aria-label="t('importJira.history.title')">
                <div v-if="pollError" class="mb-2 flex flex-wrap items-center gap-2" role="status">
                  {{ t('importJira.history.error') }}
                  <v-btn variant="text" color="primary" size="small" @click="retryPolling">
                    {{ t('issues.groups.retry') }}
                  </v-btn>
                </div>
                <div v-if="history.length" class="jira-import-history grid gap-2 overflow-auto">
                  <article v-for="entry in history" :key="entry.id" class="jira-import-history-item">
                    <div class="mb-2 flex items-start justify-between gap-2">
                      <div class="jira-import-history-state flex min-w-0 flex-wrap gap-x-2 gap-y-1" :class="jobState(entry).class">
                        <span class="flex items-center gap-1">
                          <component :is="jobState(entry).icon" aria-hidden="true" />
                          {{ t(jobState(entry).label) }}
                        </span>
                        <span v-if="entry.finished && entry.error" class="wrap-break-word">
                          "{{ entry.error }}"
                        </span>
                        <span v-if="entry.finished ? entry.end_at : entry.start_at">
                          {{ historyDate(entry) }}
                        </span>
                        <span>{{ entry.finished ? (entry.progress ?? 0) : (entry.global_progress ?? 0) }}%</span>
                      </div>
                      <v-btn
                        v-if="!entry.finished"
                        icon
                        variant="text"
                        size="x-small"
                        color="error"
                        :title="t('importJira.history.stop')"
                        :aria-label="t('importJira.history.stop')"
                        :loading="cancellingId === entry.id"
                        :disabled="pending || !!cancellingId || cancellationRequested.has(entry.id)"
                        @click="cancelImport(entry.id)"
                      >
                        <CloseIcon :width="16" :height="16" color="currentColor" />
                      </v-btn>
                    </div>
                    <JiraImportJobDetails view="history" :job="entry" :workspace-name="workspaceName(entry)">
                      <template #project>
                        <button
                          type="button"
                          class="jira-import-history-project wrap-break-word text-start"
                          :title="t('importJira.history.open')"
                          :disabled="pending || !!cancellingId"
                          @click="openJob(entry)"
                        >
                          {{ entry.project_key ?? entry.id }}
                        </button>
                      </template>
                      <template v-if="entry.failed_attachments?.length" #attachments>
                        <v-btn
                          icon variant="outlined" size="x-small" color="error"
                          :title="t('importJira.status.failedAttachments')"
                          :aria-label="t('importJira.status.failedAttachments')"
                          @click="showAttachments(entry.failed_attachments)"
                        >
                          <ClipIcon :width="16" :height="16" color="currentColor" />
                        </v-btn>
                      </template>
                    </JiraImportJobDetails>
                    <p v-if="cancelError === entry.id" class="mt-2 text-error" role="alert">
                      {{ t('importJira.status.cancelError') }}
                    </p>
                    <p v-if="!entry.finished && cancellationRequested.has(entry.id)" class="mt-2" role="status">
                      {{ t('importJira.status.cancelRequested') }}
                    </p>
                  </article>
                </div>
              </section>
            </div>
            <div class="jira-import-auth-actions flex justify-end">
              <v-btn type="submit" class="jira-import-primary" height="40" :loading="pending">{{ t('importJira.next') }}</v-btn>
            </div>
          </form>
        </template>

        <form v-else-if="step === 'project'" class="jira-import-form" @submit.prevent="submitSelection">
          <h3 class="jira-import-heading">{{ t('importJira.selectProject') }}</h3>
          <v-select
            v-model="projectKey"
            v-model:menu="projectMenuOpen"
            class="jira-import-select"
            :items="projects"
            :label="t('importJira.steps.project')"
            :active="projectMenuOpen"
            :error-messages="showSelectionErrors && !sourceProject ? t('importJira.projectError') : undefined"
            :no-data-text="t('importJira.noProjects')"
            :menu-props="selectMenuProps"
            :item-title="(project) => project.name ?? project.key"
            item-value="key"
            density="compact"
            clearable
          >
            <template #item="{ props: itemProps, item }">
              <v-list-item v-bind="itemProps">
                <template #title>
                  <span class="flex min-w-0 items-center gap-2">
                    <JiraProjectAvatar :src="item.avatarUrls?.['24x24']" :size="24" />
                    <span class="truncate">{{ item.name ?? item.key }}</span>
                  </span>
                </template>
              </v-list-item>
            </template>
            <template #selection="{ item }">
              <span class="flex min-w-0 items-center gap-2">
                <JiraProjectAvatar :src="item.avatarUrls?.['24x24']" :size="16" />
                <span class="truncate">{{ item.name ?? item.key }}</span>
              </span>
            </template>
          </v-select>
          <div class="flex justify-between gap-2">
            <v-btn variant="outlined" class="jira-import-back" height="40" @click="goTo('auth')">{{ t('common.actions.back') }}</v-btn>
            <v-btn type="submit" class="jira-import-primary" height="40">{{ t('importJira.next') }}</v-btn>
          </div>
        </form>

        <form v-else-if="step === 'workspace'" class="jira-import-form" @submit.prevent="submitSelection">
          <h3 class="jira-import-heading">{{ t('importJira.selectWorkspace') }}</h3>
          <v-select
            v-model="workspaceId"
            class="jira-import-select"
            :items="workspaces"
            :label="t('importJira.workspace')"
            :error-messages="showSelectionErrors && !destination ? t('importJira.workspaceError') : undefined"
            :no-data-text="t('importJira.noWorkspaces')"
            :loading="workspaceLoading"
            :menu-props="selectMenuProps"
            item-title="name"
            item-value="id"
            density="compact"
            clearable
          />
          <div v-if="workspaceLoadError" class="mb-2 flex flex-wrap items-center gap-2" role="status">
            {{ t('importJira.workspaceLoadError') }}
            <v-btn variant="text" color="primary" size="small" @click="loadWorkspaceRoles">
              {{ t('issues.groups.retry') }}
            </v-btn>
          </div>
          <div class="flex justify-between gap-2">
            <v-btn variant="outlined" class="jira-import-back" height="40" @click="goTo('project')">{{ t('common.actions.back') }}</v-btn>
            <v-btn type="submit" class="jira-import-primary" height="40">{{ t('importJira.next') }}</v-btn>
          </div>
        </form>

        <form v-else-if="step === 'settings'" class="jira-import-form jira-import-settings" @submit.prevent="submitSelection">
          <template v-if="linkTypes.length">
            <h3 class="jira-import-heading">{{ t('importJira.settings.blocking') }}</h3>
            <v-select
              v-model="blockLinkId"
              class="jira-import-select"
              :items="linkTypes"
              :label="t('importJira.settings.blockingField')"
              :error-messages="showSelectionErrors && !blockLinkId ? t('importJira.settings.blockingError') : undefined"
              :disabled="pending"
              :menu-props="selectMenuProps"
              item-title="name"
              item-value="id"
              density="compact"
              clearable
            />
            <h3 class="jira-import-heading">{{ t('importJira.settings.related') }}</h3>
            <v-select
              v-model="relatesLinkIds"
              class="jira-import-select"
              :items="linkTypes"
              :label="t('importJira.settings.relatedField')"
              :disabled="pending"
              :menu-props="selectMenuProps"
              item-title="name"
              item-value="id"
              density="compact"
              multiple
              clearable
            >
              <template #item="{ props: itemProps }">
                <v-list-item v-bind="itemProps" role="option" />
              </template>
            </v-select>
          </template>
          <template v-if="priorities.length">
            <h3 class="jira-import-heading">{{ t('importJira.settings.priorities') }}</h3>
            <div
              v-for="key in jiraPriorityKeys"
              :key="key"
              class="jira-import-priority"
            >
              <span class="jira-import-priority-caption">{{ t(`importJira.settings.priority.${key}`) }}</span>
              <v-select
                v-model="priorityMapping[key]"
                class="jira-import-select"
                :items="priorities"
                :label="t(width <= 480 ? `importJira.settings.priority.${key}` : 'importJira.settings.selectPriority')"
                :aria-label="t(`importJira.settings.priority.${key}`)"
                :error-messages="showSelectionErrors && !priorityMapping[key] ? t('importJira.settings.priorityError') : undefined"
                :disabled="pending"
                :menu-props="selectMenuProps"
                item-title="name"
                item-value="id"
                density="compact"
                clearable
              >
                <template #item="{ props: itemProps, item }">
                  <v-list-item v-bind="itemProps">
                    <template #title>
                      <span class="flex min-w-0 items-center gap-2">
                        <v-avatar v-if="item.iconUrl" :image="item.iconUrl" size="24" />
                        <span class="truncate">{{ item.name }}</span>
                      </span>
                    </template>
                  </v-list-item>
                </template>
                <template #selection="{ item }">
                  <span class="flex min-w-0 items-center gap-2">
                    <v-avatar v-if="item.iconUrl" :image="item.iconUrl" size="16" />
                    <span class="truncate">{{ item.name }}</span>
                  </span>
                </template>
              </v-select>
            </div>
          </template>
          <v-alert v-if="submitError" class="mb-3" type="error" variant="tonal" density="compact">
            {{ t('importJira.settings.error') }}
          </v-alert>
          <div v-if="alreadyRunning" class="mb-3 flex flex-wrap items-center gap-2" role="status">
            {{ t('importJira.settings.alreadyRunning') }}
            <v-btn variant="text" color="primary" @click="goTo('auth')">{{ t('importJira.history.back') }}</v-btn>
          </div>
          <div class="flex justify-between gap-2">
            <v-btn variant="outlined" class="jira-import-back" height="40" :disabled="pending" @click="goTo('workspace')">
              {{ t('common.actions.back') }}
            </v-btn>
            <v-btn type="submit" class="jira-import-primary" height="40" :loading="pending">
              {{ t(width <= 480 ? 'importJira.settings.startShort' : 'importJira.settings.start') }}
            </v-btn>
          </div>
        </form>

        <section v-else-if="job">
          <template v-if="step === 'status'">
            <h3 class="jira-import-heading jira-import-status-heading">{{ t('importJira.status.title') }}</h3>
            <p v-if="jobProjectName" class="wrap-break-word">{{ t('importJira.status.project', { project: jobProjectName }) }}</p>
          </template>
          <p v-else class="mb-1 wrap-break-word" :class="{ 'jira-import-state-error': job.error }" role="status">
            {{ t(job.error ? 'importJira.status.errorMessage' : 'importJira.status.successMessage', {
              project: jobProjectName, error: job.error ?? '',
            }) }}
          </p>
          <JiraImportJobDetails v-if="step === 'status' || !job.error" :view="step === 'status' ? 'status' : 'result'" :job="job" />
          <div v-if="pollError" class="mt-2 flex flex-wrap items-center gap-2" role="status">
            {{ t('importJira.status.loadError') }}
            <v-btn variant="text" size="small" color="primary" @click="retryPolling">
              {{ t('issues.groups.retry') }}
            </v-btn>
          </div>
          <p v-if="cancelError === job.id" class="mt-2 text-error" role="alert">{{ t('importJira.status.cancelError') }}</p>
          <p v-if="!job.finished && cancellationRequested.has(job.id)" class="mt-2" role="status">
            {{ t('importJira.status.cancelRequested') }}
          </p>
          <div v-if="step === 'status'" class="mt-4 flex justify-end">
            <v-btn
              class="jira-import-cancel" height="40"
              :loading="cancellingId === job.id"
              :disabled="!!cancellingId || cancellationRequested.has(job.id)"
              @click="cancelImport(job.id)"
            >
              {{ t('importJira.status.cancel') }}
            </v-btn>
          </div>
          <button
            v-else-if="job.failed_attachments?.length"
            type="button"
            class="jira-import-back text-start"
            @click="showAttachments(job.failed_attachments)"
          >
            {{ t('importJira.status.showFailedAttachments') }}
          </button>
        </section>
      </div>
    </v-card>
  </v-dialog>

  <v-dialog v-model="attachmentsOpen" content-class="jira-attachments-overlay" aria-labelledby="jira-attachments-title">
    <v-card class="jira-import-card">
      <header class="jira-import-header flex items-center justify-between gap-2">
        <h2 id="jira-attachments-title" class="jira-import-heading">{{ t('importJira.status.failedAttachments') }}</h2>
        <v-btn
          icon size="x-small" variant="text" color="text"
          :aria-label="t('common.actions.close')" @click="attachmentsOpen = false"
        >
          <CloseIcon />
        </v-btn>
      </header>
      <div class="jira-attachments-list">
        <ul class="grid gap-2 pb-2">
          <li v-for="(attachment, index) in failedAttachments" :key="attachment.attachment_id ?? index" class="wrap-break-word">
            <strong v-if="attachment.key">{{ attachment.key }}</strong>{{ attachment.key ? ' ' : '' }}{{ attachment.name }}
          </li>
        </ul>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import type { IssuesImportFailedAttachment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useWorkspacesStore } from '@/stores/workspaces-store';
import { formatDateTime } from '@/utils/time';
import ClipIcon from '@/components/icons/ClipIcon.vue';
import type { JiraCredentials, JiraImportJob } from '../api/jira-import.service';
import { useJiraImport } from '../composables/useJiraImport';
import { isJiraUrl, jiraImportSteps, jiraPriorityKeys, type JiraImportStep } from '../model/jira-import';
import AiplanIcon from '../icons/AiplanIcon.vue';
import AlertIcon from '../icons/AlertIcon.vue';
import AuthIcon from '../icons/AuthIcon.vue';
import CloseIcon from '../icons/CloseIcon.vue';
import FinishedStepIcon from '../icons/FinishedStepIcon.vue';
import FinishIcon from '../icons/FinishIcon.vue';
import ImportIcon from '../icons/ImportIcon.vue';
import ImportSettingsIcon from '../icons/ImportSettingsIcon.vue';
import JiraIcon from '../icons/JiraIcon.vue';
import SuccessIcon from '../icons/SuccessIcon.vue';
import SuccessImportIcon from '../icons/SuccessImportIcon.vue';
import WarningIcon from '../icons/WarningIcon.vue';
import JiraImportJobDetails from './JiraImportJobDetails.vue';
import JiraProjectAvatar from './JiraProjectAvatar.vue';

const props = defineProps<{ workspaceSlug: string }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const { width } = useDisplay();
const workspacesStore = useWorkspacesStore();
const {
  step, credentials, projects, projectKey, workspaceId, workspaces, blockLinkId, relatesLinkIds,
  priorityMapping, linkTypes, priorities, sourceProject, destination, workspaceLoading, workspaceLoadError,
  history, job, jobProjectName, pending,
  submitError, alreadyRunning, historyLoading, pollError, cancellingId, cancelError, cancellationRequested,
  canStart, goTo, connect, selectWorkspace, loadWorkspaceRoles, start, openJob, cancelImport, retryPolling,
} = useJiraImport(() => props.workspaceSlug);
const showToken = ref(false);
const projectMenuOpen = ref(false);
const selectMenuProps = { contentClass: 'jira-import-select-menu' };
const showCredentialErrors = ref(false);
const showSelectionErrors = ref(false);
const attachmentsOpen = ref(false);
const failedAttachments = shallowRef<IssuesImportFailedAttachment[]>([]);
const stepIndex = computed(() => jiraImportSteps.indexOf(step.value));
const stepIcons: Record<JiraImportStep, Component> = {
  auth: AuthIcon,
  project: JiraIcon,
  workspace: AiplanIcon,
  settings: ImportSettingsIcon,
  status: ImportIcon,
  result: FinishIcon,
};

watch(step, () => { showSelectionErrors.value = false; });

function submitCredentials(event: SubmitEvent) {
  if (pending.value || !(event.currentTarget instanceof HTMLFormElement)) return;
  const form = new FormData(event.currentTarget);
  for (const key of ['jira_url', 'username', 'token'] satisfies (keyof JiraCredentials)[]) {
    const value = form.get(key);
    if (typeof value === 'string') credentials[key] = value;
  }
  showCredentialErrors.value = true;
  void connect();
}

function submitSelection() {
  showSelectionErrors.value = true;
  if (step.value === 'project' && sourceProject.value) {
    selectWorkspace();
  } else if (step.value === 'workspace' && destination.value) {
    goTo('settings');
  } else if (step.value === 'settings' && canStart.value) {
    void start();
  }
}

function jobState(entry: JiraImportJob) {
  if (!entry.finished) return { class: 'jira-import-state-warning', label: 'importJira.history.active', icon: WarningIcon };
  return entry.error
    ? { class: 'jira-import-state-error', label: 'importJira.history.failed', icon: AlertIcon }
    : { class: 'jira-import-state-success', label: 'importJira.history.success', icon: SuccessIcon };
}

function historyDate(entry: JiraImportJob) {
  const date = entry.finished ? entry.end_at : entry.start_at;
  return date ? formatDateTime(date) : '';
}

function workspaceName(entry: JiraImportJob) {
  return entry.target_workspace_id
    ? workspacesStore.workspaces.find(({ id }) => id === entry.target_workspace_id)?.name
    : undefined;
}

function showAttachments(attachments: IssuesImportFailedAttachment[]) {
  failedAttachments.value = attachments;
  attachmentsOpen.value = true;
}
</script>

<style scoped>
:global(.jira-import-overlay) {
  width: 70vw;
}

:global(.jira-attachments-overlay) {
  width: 40vw;
}

.jira-import-card {
  --jira-import-field-fill: #e4ebf5;
  --jira-import-primary: #3f75ff;
  --jira-import-history-border: #dde2ea;
  padding: 16px;
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(var(--v-theme-on-surface), 0.3);
}

.jira-import-card.v-theme--dark {
  --jira-import-field-fill: #474a52;
  --jira-import-primary: #5685fb;
  --jira-import-history-border: #8b8b98;
}

.jira-import-header {
  min-height: 48px;
}

.jira-import-heading {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.15px;
  line-height: 24px;
}

.jira-import-current,
.jira-import-back {
  color: var(--jira-import-primary);
}

.jira-import-primary.v-btn,
.jira-import-cancel.v-btn,
.jira-import-back.v-btn {
  min-width: 0;
  padding-inline: 12px;
  border-radius: 8px;
  letter-spacing: 0.75px;
}

.jira-import-primary.v-btn {
  color: white;
  background-color: var(--jira-import-primary);
}

.jira-import-cancel.v-btn {
  color: white;
  background-color: #ff5c5c;
}

.jira-import-steps {
  gap: 8px;
  padding-top: 8px;
  margin-bottom: 16px;
}

.jira-import-steps :deep(.import-icons-bg) {
  fill: var(--jira-import-field-fill);
}

.jira-import-steps :deep(.import-icons) {
  fill: rgb(var(--v-theme-surface));
}

.jira-import-card :deep(.v-field--variant-underlined .v-field__outline::before) {
  border-bottom: 1px solid rgb(var(--v-theme-border));
  opacity: 1;
}

.jira-import-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.jira-import-settings > .jira-import-heading,
.jira-import-status-heading {
  margin-block: 15px;
}

.jira-import-select :deep(.v-field) {
  --v-input-control-height: 40px;
}

.jira-import-select :deep(.v-field__input) {
  font-size: 14px;
}

.jira-import-select :deep(.v-input__details) {
  min-height: 20px;
  padding: 4px 0 0;
  font-size: 11px;
}

.jira-import-select :deep(.v-input__details .v-messages__message) {
  letter-spacing: 0.75px;
}

.jira-import-select.v-input--error :deep(.v-field__outline::before),
.jira-import-auth-fields :deep(.v-input--error .v-field__outline::before) {
  border-bottom: 2px solid #dc3e3e;
}

.jira-import-select.v-input--error :deep(.v-input__details),
.jira-import-auth-fields :deep(.v-input--error .v-input__details) {
  color: #dc3e3e;
}

.jira-import-select.v-input--error :deep(.v-field__append-inner::before) {
  content: '\F0028' / '';
  margin-inline-end: 4px;
  color: #dc3e3e;
  font: 16px/1 "Material Design Icons";
}

.jira-import-select.v-select--active-menu :deep(.v-field__outline::before) {
  border-bottom-width: 2px;
}

.jira-import-select.v-select--active-menu:not(.v-input--error) :deep(.v-field__outline::before),
.jira-import-select:not(.v-input--error) :deep(.v-field:hover .v-field__outline::before) {
  border-bottom-color: var(--jira-import-primary);
}

:global(.jira-import-select-menu) {
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(var(--v-theme-on-surface), 0.35);
}

:global(.jira-import-select-menu .v-list) {
  padding-block: 0;
}

:global(.jira-import-select-menu .v-list-item) {
  min-height: 32px;
  padding: 4px 16px;
}

:global(.jira-import-select-menu .v-list-item-title) {
  font-size: 14px;
  line-height: 20px;
  letter-spacing: normal;
}

.jira-import-steps li:not(:last-child) {
  flex: 1;
}

.jira-import-steps li:not(:last-child)::after {
  content: '';
  flex: 1;
  height: 1px;
  margin-inline: 8px;
  background-color: rgba(var(--v-theme-on-surface), 0.08);
}

.jira-import-auth-content {
  display: flex;
  gap: 8px;
}

.jira-import-auth-fields :deep(.v-input) {
  margin-bottom: 8px;
}

.jira-import-auth-fields :deep(.v-field) {
  --v-input-control-height: 40px;
}

.jira-import-auth-fields :deep(.v-input__details) {
  min-height: 20px;
  padding: 4px 0 0;
  font-size: 11px;
}

.jira-import-auth-fields :deep(.v-field__input),
.jira-import-auth-fields :deep(.v-field-label:not(.v-field-label--floating)) {
  font-size: 14px;
}

.jira-import-auth-fields :deep(.v-field__append-inner .v-icon) {
  font-size: 18px;
}

.jira-import-auth-fields :deep(input:-webkit-autofill) {
  box-shadow: 0 0 0 1000px var(--jira-import-field-fill) inset;
  -webkit-text-fill-color: rgb(var(--v-theme-text));
}

.jira-import-auth-actions {
  margin-top: 10px;
}

.jira-import-priority {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
}

.jira-import-priority-caption {
  padding-top: 12px;
}

.jira-import-history-project {
  font-size: 14px;
  line-height: 21px;
}

.jira-import-history-project:disabled {
  opacity: 0.6;
}

.jira-import-history-project:hover:not(:disabled) {
  color: var(--jira-import-primary);
}

.jira-import-history {
  max-height: 360px;
}

.jira-import-history-item {
  padding: 8px 16px;
  border: 1px solid var(--jira-import-history-border);
  border-radius: 8px;
}

.jira-import-history-state {
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  letter-spacing: 2.5px;
}

.jira-import-state-warning {
  color: #f2994a;
}

.jira-import-state-success {
  color: #05bd8d;
}

.jira-import-state-error {
  color: #dc3e3e;
}

.jira-attachments-list {
  max-height: 80vh;
  overflow: auto;
}

@media (max-width: 760px) {
  :global(.jira-attachments-overlay) {
    width: 80vw;
  }
}

@media (max-width: 1400px) {
  :global(.jira-import-overlay) {
    width: 80vw;
  }
}

@media (max-width: 1010px) {
  .jira-import-auth-content {
    flex-direction: column;
  }

  .jira-import-step-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .jira-import-history {
    max-height: 220px;
  }
}

@media (max-width: 720px) {
  :global(.jira-import-overlay) {
    width: 90vw;
    max-width: 90vw;
    margin-inline: 0;
  }

  .jira-import-steps li:not(:last-child)::after {
    margin-inline: 0;
  }
}

@media (max-width: 480px) {
  .jira-import-priority {
    grid-template-columns: minmax(0, 1fr);
  }

  .jira-import-priority-caption {
    display: none;
  }
}
</style>
