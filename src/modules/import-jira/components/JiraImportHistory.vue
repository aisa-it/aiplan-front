<template>
  <section
    class="min-w-0 flex-1"
    :aria-label="t('importJira.history.title')"
  >
    <div
      v-if="pollError"
      class="mb-2 flex flex-wrap items-center gap-2"
      role="status"
    >
      {{ t('importJira.history.error') }}
      <v-btn
        variant="text"
        color="primary"
        size="small"
        @click="retryPolling"
      >
        {{ t('issues.groups.retry') }}
      </v-btn>
    </div>
    <div
      v-if="history.length"
      class="jira-import-history grid gap-2 overflow-auto"
    >
      <article
        v-for="entry in history"
        :key="entry.id"
        class="jira-import-history-item"
      >
        <div class="mb-2 flex items-start justify-between gap-2">
          <div
            class="jira-import-history-state flex min-w-0 flex-wrap gap-x-2 gap-y-1"
            :class="jobState(entry).class"
          >
            <span class="flex items-center gap-1">
              <component
                :is="jobState(entry).icon"
                aria-hidden="true"
              />
              {{ t(jobState(entry).label) }}
            </span>
            <span
              v-if="entry.finished && entry.error"
              class="wrap-break-word"
            >
              "{{ entry.error }}"
            </span>
            <span
              v-if="entry.finished ? entry.end_at : entry.start_at"
            >
              {{ historyDate(entry) }}
            </span>
            <span
              >{{
                entry.finished
                  ? (entry.progress ?? 0)
                  : (entry.global_progress ?? 0)
              }}%</span
            >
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
            :disabled="
              pending ||
              !!cancellingId ||
              cancellationRequested.has(entry.id)
            "
            @click="cancelImport(entry.id)"
          >
            <CloseIcon
              :width="16"
              :height="16"
              color="currentColor"
            />
          </v-btn>
        </div>
        <JiraImportJobDetails
          view="history"
          :job="entry"
          :workspace-name="workspaceName(entry)"
        >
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
          <template
            v-if="entry.failed_attachments?.length"
            #attachments
          >
            <v-btn
              icon
              variant="outlined"
              size="x-small"
              color="error"
              :title="t('importJira.status.failedAttachments')"
              :aria-label="t('importJira.status.failedAttachments')"
              @click="emit('show-attachments', entry.failed_attachments)"
            >
              <ClipIcon
                :width="16"
                :height="16"
                color="currentColor"
              />
            </v-btn>
          </template>
        </JiraImportJobDetails>
        <p
          v-if="cancelError === entry.id"
          class="mt-2 text-error"
          role="alert"
        >
          {{ t('importJira.status.cancelError') }}
        </p>
        <p
          v-if="
            !entry.finished && cancellationRequested.has(entry.id)
          "
          class="mt-2"
          role="status"
        >
          {{ t('importJira.status.cancelRequested') }}
        </p>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { IssuesImportFailedAttachment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useWorkspacesStore } from '@/stores/workspaces-store';
import { formatDateTime } from '@/utils/time';
import ClipIcon from '@/components/icons/ClipIcon.vue';
import type { JiraImportJob } from '../api/jira-import.service';
import type { useJiraImport } from '../composables/useJiraImport';
import AlertIcon from '../icons/AlertIcon.vue';
import CloseIcon from '../icons/CloseIcon.vue';
import SuccessIcon from '../icons/SuccessIcon.vue';
import WarningIcon from '../icons/WarningIcon.vue';
import JiraImportJobDetails from './JiraImportJobDetails.vue';

const props = defineProps<{ state: ReturnType<typeof useJiraImport> }>();
const emit = defineEmits<{ 'show-attachments': [attachments: IssuesImportFailedAttachment[]] }>();
const { t } = useI18n();
const workspacesStore = useWorkspacesStore();
const { history, pollError, retryPolling, cancellingId, pending, cancellationRequested, cancelImport, openJob, cancelError } = props.state;

function jobState(entry: JiraImportJob) {
  if (!entry.finished)
    return {
      class: 'jira-import-state-warning',
      label: 'importJira.history.active',
      icon: WarningIcon,
    };
  return entry.error
    ? {
        class: 'jira-import-state-error',
        label: 'importJira.history.failed',
        icon: AlertIcon,
      }
    : {
        class: 'jira-import-state-success',
        label: 'importJira.history.success',
        icon: SuccessIcon,
      };
}

function historyDate(entry: JiraImportJob) {
  const date = entry.finished ? entry.end_at : entry.start_at;
  return date ? formatDateTime(date) : '';
}

function workspaceName(entry: JiraImportJob) {
  return entry.target_workspace_id
    ? workspacesStore.workspaces.find(
        ({ id }) => id === entry.target_workspace_id,
      )?.name
    : undefined;
}
</script>
