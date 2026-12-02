<template>
  <h3 class="jira-import-heading mb-4">
    {{ t('importJira.steps.auth') }}
  </h3>
  <v-progress-linear
    v-if="historyLoading && !history.length"
    indeterminate
    color="primary"
  />
  <form novalidate @submit.prevent="submitCredentials">
    <div class="jira-import-auth-content">
      <div class="jira-import-auth-fields min-w-0 flex-1">
        <v-text-field
          v-model="credentials.jira_url"
          name="jira_url"
          :label="t('importJira.connect.domain')"
          :hint="t('importJira.connect.domainHint')"
          :disabled="pending"
          :error-messages="
            showCredentialErrors && !isJiraUrl(credentials.jira_url)
              ? t('importJira.connect.domainError')
              : undefined
          "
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
          :error-messages="
            showCredentialErrors && !credentials.username.trim()
              ? t('importJira.connect.usernameError')
              : undefined
          "
          density="compact"
          autocomplete="off"
        />
        <v-text-field
          v-model="credentials.token"
          name="token"
          :label="t('importJira.connect.token')"
          :type="showToken ? 'text' : 'password'"
          :disabled="pending"
          :error-messages="
            showCredentialErrors && !credentials.token
              ? t('importJira.connect.tokenError')
              : undefined
          "
          density="compact"
          autocomplete="off"
        >
          <template #append-inner>
            <v-btn
              :icon="showToken ? 'mdi-eye' : 'mdi-eye-off'"
              :aria-label="
                t(
                  showToken
                    ? 'importJira.connect.hideToken'
                    : 'importJira.connect.showToken',
                )
              "
              size="x-small"
              variant="text"
              color="text"
              @click="showToken = !showToken"
            />
          </template>
        </v-text-field>
        <p v-if="submitError" class="mb-3 text-error" role="alert">
          {{ t('importJira.connect.error') }}
        </p>
      </div>

      <JiraImportHistory
        v-if="history.length || pollError"
        :state="state"
        @show-attachments="emit('show-attachments', $event)"
      />
    </div>
    <div class="jira-import-auth-actions flex justify-end">
      <v-btn
        type="submit"
        class="jira-import-primary"
        height="40"
        :loading="pending"
        >{{ t('importJira.next') }}</v-btn
      >
    </div>
  </form>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { IssuesImportFailedAttachment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { JiraCredentials } from '../api/jira-import.service';
import type { useJiraImport } from '../composables/useJiraImport';
import { isJiraUrl } from '../model/jira-import';
import JiraImportHistory from './JiraImportHistory.vue';

const props = defineProps<{ state: ReturnType<typeof useJiraImport> }>();
const emit = defineEmits<{ 'show-attachments': [attachments: IssuesImportFailedAttachment[]] }>();
const showToken = defineModel<boolean>('showToken', { required: true });
const showCredentialErrors = defineModel<boolean>('showCredentialErrors', { required: true });
const { t } = useI18n();
const { credentials, pending, submitError, historyLoading, history, pollError, connect } = props.state;

function submitCredentials(event: SubmitEvent) {
  if (pending.value || !(event.currentTarget instanceof HTMLFormElement))
    return;
  const form = new FormData(event.currentTarget);
  for (const key of [
    'jira_url',
    'username',
    'token',
  ] satisfies (keyof JiraCredentials)[]) {
    const value = form.get(key);
    if (typeof value === 'string') credentials[key] = value;
  }
  showCredentialErrors.value = true;
  void connect();
}
</script>
