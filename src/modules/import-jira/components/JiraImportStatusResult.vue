<template>
  <section v-if="job">
    <template v-if="step === 'status'">
      <h3 class="jira-import-heading jira-import-status-heading">
        {{ t('importJira.status.title') }}
      </h3>
      <p v-if="jobProjectName" class="wrap-break-word">
        {{ t('importJira.status.project', { project: jobProjectName }) }}
      </p>
    </template>
    <p
      v-else
      class="mb-1 wrap-break-word"
      :class="{ 'jira-import-state-error': job.error }"
      role="status"
    >
      {{
        t(
          job.error
            ? 'importJira.status.errorMessage'
            : 'importJira.status.successMessage',
          {
            project: jobProjectName,
            error: job.error ?? '',
          },
        )
      }}
    </p>
    <JiraImportJobDetails
      v-if="step === 'status' || !job.error"
      :view="step === 'status' ? 'status' : 'result'"
      :job="job"
    />
    <div
      v-if="pollError"
      class="mt-2 flex flex-wrap items-center gap-2"
      role="status"
    >
      {{ t('importJira.status.loadError') }}
      <v-btn
        variant="text"
        size="small"
        color="primary"
        @click="retryPolling"
      >
        {{ t('issues.groups.retry') }}
      </v-btn>
    </div>
    <p v-if="cancelError === job.id" class="mt-2 text-error" role="alert">
      {{ t('importJira.status.cancelError') }}
    </p>
    <p
      v-if="!job.finished && cancellationRequested.has(job.id)"
      class="mt-2"
      role="status"
    >
      {{ t('importJira.status.cancelRequested') }}
    </p>
    <div v-if="step === 'status'" class="mt-4 flex justify-end">
      <v-btn
        class="jira-import-cancel"
        height="40"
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
      @click="emit('show-attachments', job.failed_attachments)"
    >
      {{ t('importJira.status.showFailedAttachments') }}
    </button>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { IssuesImportFailedAttachment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { useJiraImport } from '../composables/useJiraImport';
import JiraImportJobDetails from './JiraImportJobDetails.vue';

const props = defineProps<{ state: ReturnType<typeof useJiraImport> }>();
const emit = defineEmits<{ 'show-attachments': [attachments: IssuesImportFailedAttachment[]] }>();
const { t } = useI18n();
const { job, step, jobProjectName, pollError, retryPolling, cancelError, cancellationRequested, cancellingId, cancelImport } = props.state;
</script>
