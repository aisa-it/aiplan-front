<template>
  <v-dialog
    v-model="attachmentsOpen"
    content-class="jira-attachments-overlay"
    aria-labelledby="jira-attachments-title"
  >
    <v-card class="jira-import-card">
      <header
        class="jira-import-header flex items-center justify-between gap-2"
      >
        <h2 id="jira-attachments-title" class="jira-import-heading">
          {{ t('importJira.status.failedAttachments') }}
        </h2>
        <v-btn
          icon
          size="x-small"
          variant="text"
          color="text"
          :aria-label="t('common.actions.close')"
          @click="attachmentsOpen = false"
        >
          <CloseIcon />
        </v-btn>
      </header>
      <div class="jira-attachments-list">
        <ul class="grid gap-2 pb-2">
          <li
            v-for="(attachment, index) in failedAttachments"
            :key="attachment.attachment_id ?? index"
            class="wrap-break-word"
          >
            <strong v-if="attachment.key">{{ attachment.key }}</strong
            >{{ attachment.key ? ' ' : '' }}{{ attachment.name }}
          </li>
        </ul>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { IssuesImportFailedAttachment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import CloseIcon from '../icons/CloseIcon.vue';

defineProps<{ failedAttachments: IssuesImportFailedAttachment[] }>();
const attachmentsOpen = defineModel<boolean>({ required: true });
const { t } = useI18n();
</script>
