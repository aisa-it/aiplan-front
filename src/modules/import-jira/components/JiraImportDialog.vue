<template>
  <v-dialog
    v-model="open"
    content-class="jira-import-overlay"
    aria-labelledby="jira-import-title"
  >
    <v-card class="jira-import-card">
      <header
        class="jira-import-header flex items-center justify-between gap-2"
      >
        <h2 id="jira-import-title" class="jira-import-heading">
          {{ t('importJira.title') }}
        </h2>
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
        <JiraImportSteps :step="step" />
        <JiraImportAuth
          v-if="step === 'auth'"
          :state="state"
          v-model:show-token="showToken"
          v-model:show-credential-errors="showCredentialErrors"
          @show-attachments="showAttachments"
        />
        <JiraImportProject
          v-else-if="step === 'project'"
          :state="state"
          :show-selection-errors="showSelectionErrors"
          v-model:project-menu-open="projectMenuOpen"
          @submit="submitSelection"
        />
        <JiraImportWorkspace
          v-else-if="step === 'workspace'"
          :state="state"
          :show-selection-errors="showSelectionErrors"
          @submit="submitSelection"
        />
        <JiraImportSettings
          v-else-if="step === 'settings'"
          :state="state"
          :show-selection-errors="showSelectionErrors"
          @submit="submitSelection"
        />
        <JiraImportStatusResult
          v-else-if="job"
          :state="state"
          @show-attachments="showAttachments"
        />
      </div>
    </v-card>
  </v-dialog>
  <JiraFailedAttachmentsDialog
    v-model="attachmentsOpen"
    :failed-attachments="failedAttachments"
  />
</template>

<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { IssuesImportFailedAttachment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useJiraImport } from '../composables/useJiraImport';
import './jira-import.css';
import CloseIcon from '../icons/CloseIcon.vue';
import JiraFailedAttachmentsDialog from './JiraFailedAttachmentsDialog.vue';
import JiraImportAuth from './JiraImportAuth.vue';
import JiraImportProject from './JiraImportProject.vue';
import JiraImportSettings from './JiraImportSettings.vue';
import JiraImportStatusResult from './JiraImportStatusResult.vue';
import JiraImportSteps from './JiraImportSteps.vue';
import JiraImportWorkspace from './JiraImportWorkspace.vue';

const props = defineProps<{ workspaceSlug: string }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const state = useJiraImport(() => props.workspaceSlug);
const { step, job, sourceProject, destination, canStart, selectWorkspace, goTo, start } = state;
const showToken = ref(false);
const projectMenuOpen = ref(false);
const showCredentialErrors = ref(false);
const showSelectionErrors = ref(false);
const attachmentsOpen = ref(false);
const failedAttachments = shallowRef<IssuesImportFailedAttachment[]>([]);

watch(step, () => {
  showSelectionErrors.value = false;
});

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

function showAttachments(attachments: IssuesImportFailedAttachment[]) {
  failedAttachments.value = attachments;
  attachmentsOpen.value = true;
}
</script>
