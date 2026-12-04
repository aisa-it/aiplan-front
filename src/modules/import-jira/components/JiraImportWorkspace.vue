<template>
  <form
    class="jira-import-form"
    @submit.prevent="emit('submit')"
  >
    <h3 class="jira-import-heading">
      {{ t('importJira.selectWorkspace') }}
    </h3>
    <v-select
      v-model="workspaceId"
      class="jira-import-select"
      :items="workspaces"
      :label="t('importJira.workspace')"
      :error-messages="
        showSelectionErrors && !destination
          ? t('importJira.workspaceError')
          : undefined
      "
      :no-data-text="t('importJira.noWorkspaces')"
      :loading="workspaceLoading"
      :menu-props="selectMenuProps"
      item-title="name"
      item-value="id"
      density="compact"
      clearable
    />
    <div
      v-if="workspaceLoadError"
      class="mb-2 flex flex-wrap items-center gap-2"
      role="status"
    >
      {{ t('importJira.workspaceLoadError') }}
      <v-btn
        variant="text"
        color="primary"
        size="small"
        @click="loadWorkspaceRoles"
      >
        {{ t('issues.groups.retry') }}
      </v-btn>
    </div>
    <div class="flex justify-between gap-2">
      <v-btn
        variant="outlined"
        class="jira-import-back"
        height="40"
        @click="goTo('project')"
        >{{ t('common.actions.back') }}</v-btn
      >
      <v-btn type="submit" class="jira-import-primary" height="40">{{
        t('importJira.next')
      }}</v-btn>
    </div>
  </form>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { useJiraImport } from '../composables/useJiraImport';

const props = defineProps<{ state: ReturnType<typeof useJiraImport>; showSelectionErrors: boolean }>();
const emit = defineEmits<{ submit: [] }>();
const { t } = useI18n();
const { workspaceId, workspaces, destination, workspaceLoading, workspaceLoadError, loadWorkspaceRoles, goTo } = props.state;
const selectMenuProps = { contentClass: 'jira-import-select-menu' };
</script>
