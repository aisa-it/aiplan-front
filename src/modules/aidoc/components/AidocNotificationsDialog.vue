<template>
  <WorkspaceMemberNotificationsDialog
    v-model="workspaceSlug"
    :title="t('aidoc.notificationSettings.title')"
    :member-label="t('projects.notificationSettings.member')"
    :fields="fields"
    compact
    respect-global-mute
  />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TypesWorkspaceMemberNS } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import WorkspaceMemberNotificationsDialog from '@/modules/workspace-notifications/components/WorkspaceMemberNotificationsDialog.vue';

const fieldKeys = [
  'disable_doc_create',
  'disable_doc_delete',
  'disable_doc_move',
  'disable_doc_title',
  'disable_doc_desc',
  'disable_doc_attachment',
  'disable_doc_comment',
  'disable_doc_watchers',
  'disable_doc_role',
] as const satisfies readonly (keyof TypesWorkspaceMemberNS)[];

const workspaceSlug = defineModel<string | null>({ required: true });
const { t } = useI18n();
const fields = computed(() => fieldKeys.map((key) => ({
  key,
  label: t(`aidoc.notificationSettings.fields.${key}`),
})));
</script>
