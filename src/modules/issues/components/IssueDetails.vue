<template>
  <section class="issue-details flex min-w-0 grow flex-col pt-3">
    <div ref="content" class="issue-details__content px-2">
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
        :upload-dropped-attachment="uploadDroppedAttachment" attach-dropped-images
        :scroll-to-comments="() => discussion?.scrollToComments()"
        @enable-editing="beginEdit" @get-editor="editor = $event"
      />
      <p v-if="saveFailed" class="mt-2 text-error" role="alert">{{ t('issues.details.saveError') }}</p>
      <div v-if="editing" class="mt-2 flex justify-end gap-2">
        <v-btn min-width="103" variant="outlined" color="primary" :disabled="saving || uploadingAttachments > 0" @click="cancel">
          {{ t('editor.cancel') }}
        </v-btn>
        <v-btn min-width="103" variant="flat" color="primary" :loading="saving" :disabled="uploadingAttachments > 0" @click="save">
          {{ t('common.actions.save') }}
        </v-btn>
      </div>
    </div>

    <div class="mt-1 grid gap-2 px-2">
      <IssueRelationsSection
        v-if="!project.hide_fields?.includes('sub_issues_count')" kind="subIssues"
        :issue="issue" :target="target" :project-identifier="project.identifier"
        :workspace-role="workspaceRole" :project-role="projectRole" @changed="emit('changed')"
      />
      <IssueRelationsSection
        kind="linkedIssues" :issue="issue" :target="target" :project-identifier="project.identifier"
        :workspace-role="workspaceRole" :project-role="projectRole" @changed="emit('changed')"
      />
      <EntityAttachments
        ref="attachments" :target="{ type: 'issue', id: target.issueId }" :source="attachmentSource"
        :max-size-gb="attachmentMaxSizeGb" :can-upload="canUploadAttachments" :can-remove="canRemoveAttachments"
        :show-success-notifications="false" @changed="emit('changed')"
      />
    </div>
    <IssueDiscussion ref="discussion" class="mt-4 grow" :target="target"
      :project-identifier="project.identifier || issue.project_detail?.identifier" :sequence-id="issue.sequence_id"
      :can-comment="can('add-comment')" :can-moderate="['admin', 'lead'].includes(projectRole)"
      :sync-comment-route="!preview" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { onClickOutside, useEventBus } from '@vueuse/core';
import { isAxiosError } from 'axios';
import { useI18n } from 'vue-i18n';
import type { DtoIssue, DtoLabelLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import EntityAttachments from '@/components/attachments/EntityAttachments.vue';
import EditIcon from '@/components/icons/EditIcon.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { EditorTipTap, searchEditorMembers } from '@/modules/editor';
import { toast } from '@/modules/toast';
import type { ProjectDetails } from '@/services/project.service';
import { useUserStore } from '@/stores/user-store';
import { getUrlFile, getUserName } from '@/utils/helpers';
import { createIssueAttachmentSource, uploadIssueEditorAttachment } from '../api/issue-attachments.source';
import type { IssueTarget } from '../api/issue-service';
import { useIssueContentEditing } from '../composables/useIssueContentEditing';
import { useIssuePermissions } from '../composables/useIssuePermissions';
import IssueDiscussion from './IssueDiscussion.vue';
import IssueRelationsSection from './IssueRelationsSection.vue';
import IssueTags from './IssueTags.vue';

const props = defineProps<{
  issue: DtoIssue;
  project: ProjectDetails;
  target: IssueTarget;
  workspaceRole: string;
  projectRole: string;
  preview?: boolean;
}>();
const emit = defineEmits<{ updated: [issue: DtoIssue]; changed: [] }>();
const { t } = useI18n();
const userStore = useUserStore();
const content = useTemplateRef('content');
const attachments = useTemplateRef('attachments');
const discussion = useTemplateRef('discussion');
const attachmentUploaded = useEventBus(`issue-attachment-uploaded:${props.target.issueId}`);
attachmentUploaded.on(() => { void attachments.value?.refresh(); });
const attachmentMaxSizeGb = 20;
const uploadingAttachments = ref(0);
const can = useIssuePermissions(props);
const canEditContent = computed(() => can('change-issue-primary'));
const canEditTags = computed(() => can('change-issue-secondary'));
const canCreateTags = computed(() => canEditTags.value && can('create-tag'));
const canRemoveAttachments = computed(() => can('change-issue-secondary'));
const canUploadAttachments = computed(() => canRemoveAttachments.value ||
  (props.project.member_attachments_allowed === true && props.projectRole === 'member'));
const attachmentSource = createIssueAttachmentSource(props.target, () => {
  const identifier = props.project.identifier || props.issue.project_detail?.identifier;
  if (identifier && props.issue.sequence_id != null) return `${identifier}-${props.issue.sequence_id}`;
});
const autoSave = () => userStore.user?.view_props?.autoSave === true;

const {
  editor, editing, opening, saving, lockedBy, lockFailed, saveFailed, name, description, remaining,
  resetDraft, beginEdit, cancel, save, beforeLeave: beforeLeaveEditor, discardRemovedIssue, isDirty,
} = useIssueContentEditing(props.target, () => props.issue, autoSave, (updated, saved) => {
  const { name, description_html, description_json, description_stripped, description_type } = updated;
  emit('updated', saved
    ? { ...props.issue, name, description_html, description_json, description_stripped, description_type }
    : updated);
  if (saved) emit('changed');
});

watch(() => props.issue, (issue) => {
  if (!editing.value) resetDraft(issue);
});

onClickOutside(content, () => {
  if (editing.value && !uploadingAttachments.value && isDirty() && autoSave()) void save();
}, { ignore: ['.v-overlay__content:not([data-autosave-container])', '.v-overlay__scrim'] });

async function uploadDroppedAttachment(file: File) {
  if (!editing.value || saving.value || !canUploadAttachments.value) return;
  if (file.size > attachmentMaxSizeGb * 1024 ** 3) {
    toast.error(t('attachments.tooLarge', { name: file.name, max: attachmentMaxSizeGb }));
    return;
  }

  uploadingAttachments.value++;
  try {
    const asset = await uploadIssueEditorAttachment(props.target, file);
    attachmentUploaded.emit();
    emit('changed');
    if (!asset?.id) throw new Error('The created attachment did not include an asset ID');
    const url = new URL(getUrlFile(encodeURIComponent(asset.id)), window.location.origin).href;
    return { name: asset.name || file.name, url };
  } catch (error) {
    if (!isAxiosError(error)) toast.error(t('attachments.uploadError'));
  } finally {
    uploadingAttachments.value--;
  }
}

function updateTags(tags: DtoLabelLight[]) {
  emit('updated', { ...props.issue, label_details: tags });
  emit('changed');
}

function formatRemaining(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

function getMentionItems(query: string) {
  return searchEditorMembers(props.target.workspaceSlug, query, props.target.projectId).catch(() => []);
}

async function prepareTransfer(moving: boolean) {
  if (uploadingAttachments.value) return false;
  if (!saving.value && editing.value && isDirty() && !autoSave()) return false;
  if (moving) {
    if ((await discussion.value?.beforeLeave()) === false) return false;
    return beforeLeaveEditor(true);
  }
  if (saving.value) return save();
  return editing.value && isDirty() ? save() : true;
}

async function beforeLeave() {
  if (await discussion.value?.beforeLeave() === false) return false;
  return beforeLeaveEditor();
}

defineExpose({ beforeLeave, prepareTransfer, discardRemovedIssue });
</script>

<style scoped>
.issue-details__content :deep(.editor-tiptap__editor-content) {
  min-height: min(400px, 60dvh);
}
</style>
