<template>
  <section ref="content" class="issue-details min-w-0 px-2 pb-4 pt-3">
    <div class="mb-2 flex min-h-8 items-center gap-1">
      <v-textarea
        v-if="editing" v-model="name" variant="underlined" density="compact"
        rows="1" auto-grow hide-details :disabled="saving"
        :aria-label="t('common.fields.name')"
      />
      <h1 v-else class="min-w-0 flex-1 wrap-break-word text-lg/6 font-bold">{{ issue.name }}</h1>
      <v-btn
        v-if="canEditContent && !editing" icon size="32" variant="text"
        color="icon" :loading="opening && !lockedBy"
        :aria-label="t('editor.clickToEdit')" :title="t('editor.clickToEdit')"
        @click="beginEdit"
      ><EditIcon /></v-btn>
      <slot name="header-actions" />
    </div>

    <IssueTags
      v-if="!project.hide_fields?.includes('labels')"
      :target="target" :tags="issue.label_details ?? []" :ai-generated="issue.llm_content"
      :can-edit="canEditTags && !saving" :can-create="canCreateTags" @updated="updateTags"
    />

    <div v-if="lockedBy" class="mb-3 flex items-center gap-2 rounded-lg border border-border p-2" role="status">
      <v-icon color="error" icon="mdi-lock-outline" />
      <UserAvatarMenu :user="lockedBy" navigate-to-activity />
      <span>{{ t('issues.details.lockedBy', { user: getUserName(lockedBy, false, 'last-name-first') }) }}</span>
      <v-btn v-if="opening" class="ml-auto" variant="text" color="primary" @click="cancel">
        {{ t('editor.cancel') }}
      </v-btn>
    </div>
    <p v-if="lockFailed" class="mb-2 text-error" role="alert">{{ t('issues.details.lockError') }}</p>
    <p v-if="editing && remaining > 0" class="mb-2 text-sm text-icon">
      {{ t('issues.details.autosave', { time: formatRemaining(remaining) }) }}
    </p>

    <EditorTipTap
      v-model="description" :editor-id="`issue-editor-${target.issueId}`"
      :workspace-slug="target.workspaceSlug" :project-identifier="issue.project_detail?.identifier || project.identifier"
      :read-only-editor="!editing" :can-edit="canEditContent"
      :get-mention-items="getMentionItems" :show-actions="false" :loading="saving" :can-resize="editing"
      @enable-editing="beginEdit" @get-editor="editor = $event"
    />
    <p v-if="saveFailed" class="mt-2 text-error" role="alert">{{ t('issues.details.saveError') }}</p>
    <div v-if="editing" class="mt-2 flex justify-end gap-2">
      <v-btn min-width="103" variant="outlined" color="primary" :disabled="saving" @click="cancel">
        {{ t('editor.cancel') }}
      </v-btn>
      <v-btn min-width="103" variant="flat" color="primary" :loading="saving" @click="save">
        {{ t('common.actions.save') }}
      </v-btn>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';
import { onClickOutside } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import type { DtoIssue, DtoLabelLight, DtoProject } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import EditIcon from '@/components/icons/EditIcon.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { EditorTipTap, searchEditorMembers } from '@/modules/editor';
import { useUserStore } from '@/stores/user-store';
import { getUserName } from '@/utils/helpers';
import type { IssueTarget } from '../api/issue-service';
import { useIssueContentEditing } from '../composables/useIssueContentEditing';
import { useIssuePermissions } from '../composables/useIssuePermissions';
import IssueTags from './IssueTags.vue';

const props = defineProps<{
  issue: DtoIssue;
  project: DtoProject;
  target: IssueTarget;
  workspaceRole: string;
  projectRole: string;
}>();
const emit = defineEmits<{ updated: [issue: DtoIssue] }>();
const { t } = useI18n();
const userStore = useUserStore();
const content = useTemplateRef('content');
const can = useIssuePermissions(props);
const canEditContent = computed(() => can('change-issue-primary'));
const canEditTags = computed(() => can('change-issue-secondary'));
const canCreateTags = computed(() => canEditTags.value && can('create-tag'));
const autoSave = () => userStore.user?.view_props?.autoSave === true;

const {
  editor, editing, opening, saving, lockedBy, lockFailed, saveFailed, name, description, remaining,
  resetDraft, beginEdit, cancel, save, beforeLeave, isDirty,
} = useIssueContentEditing(props.target, () => props.issue, autoSave, (updated, saved) => {
  const { name, description_html, description_json, description_stripped, description_type } = updated;
  emit('updated', saved
    ? { ...props.issue, name, description_html, description_json, description_stripped, description_type }
    : updated);
});

watch(() => props.issue, (issue) => {
  if (!editing.value) resetDraft(issue);
});

onClickOutside(content, () => {
  if (editing.value && isDirty() && autoSave()) void save();
}, { ignore: ['.v-overlay__content', '.v-overlay__scrim'] });

function updateTags(tags: DtoLabelLight[]) {
  emit('updated', { ...props.issue, label_details: tags });
}

function formatRemaining(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

function getMentionItems(query: string) {
  return searchEditorMembers(props.target.workspaceSlug, query, props.target.projectId).catch(() => []);
}

async function prepareTransfer() {
  if (saving.value) return save();
  if (!editing.value || !isDirty()) return true;
  return autoSave() ? save() : false;
}

defineExpose({ beforeLeave, prepareTransfer, cancel });
</script>

<style scoped>
.issue-details :deep(.editor-tiptap__editor-content) {
  min-height: min(400px, 60dvh);
}
</style>
