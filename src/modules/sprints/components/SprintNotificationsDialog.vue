<template>
  <WorkspaceMemberNotificationsDialog
    v-model="workspaceSlug"
    :title="t('sprints.notificationSettings.title')"
    :member-label="t('sprints.notificationSettings.watcher')"
    :fields="fields"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TypesWorkspaceMemberNS } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import WorkspaceMemberNotificationsDialog from '@/modules/workspace-notifications/components/WorkspaceMemberNotificationsDialog.vue';

const fieldKeys = [
  'disable_sprint_name',
  'disable_sprint_description',
  'disable_sprint_date',
  'disable_sprint_watcher_list',
  'disable_sprint_issue_list',
] as const satisfies readonly (keyof TypesWorkspaceMemberNS)[];

const workspaceSlug = defineModel<string | null>({ required: true });
const { t } = useI18n();
const fields = computed(() => fieldKeys.map((key) => ({
  key,
  label: t(`sprints.notificationSettings.fields.${key}`),
})));
</script>
