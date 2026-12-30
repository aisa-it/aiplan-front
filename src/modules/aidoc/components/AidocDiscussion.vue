<template>
  <div ref="discussion" class="aidoc-discussion">
    <EntityActivityPanel v-model="tab">
      <template #comments>
        <EntityComments :source="source" :context="editorContext" :user-id="userStore.user?.id"
          :can-comment="!!userStore.user?.id" :empty-text="t('aidoc.discussion.noComments')" @open="previewComment = $event" />
      </template>
      <template #activity="{ active }">
        <EntityActivityFeed :load="loadActivity" :context="activityContext" :active="active"
          :empty-text="t('aidoc.discussion.noActivity')" />
      </template>
    </EntityActivityPanel>
    <EditorCommentPreviewDialog v-if="preview" :model-value="true" :link="preview"
      :initial-comment="previewComment" :document-title="documentTitle" :quote="!!previewComment"
      @update:model-value="visible => { if (!visible) closePreview(); }" @not-found="handleMissingComment" />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { EntityActivityFeed, EntityActivityPanel, type ActivityRenderContext, type LoadActivityPage } from '@/modules/activities';
import EntityComments from '@/modules/comments/EntityComments.vue';
import type { CommentEditorContext, EntityComment } from '@/modules/comments/comment.types';
import type { EditorSpecialLink } from '@/modules/editor';
import { toast } from '@/modules/toast';
import { docsApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { aidocCommentsSource } from '../aidoc-comments.source';
import type { AidocDocumentTarget } from '../model/aidoc-access';
import { aidocDocumentRoute, parseAidocDocumentPath } from '../model/aidoc-route';

const props = defineProps<{ target: AidocDocumentTarget; documentSlug?: string; documentTitle?: string }>();
const EditorCommentPreviewDialog = defineAsyncComponent(() => import('@/modules/editor/components/EditorCommentPreviewDialog.vue'));
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const tab = ref<'comments' | 'activity' | 'statuses'>('comments');
const discussion = useTemplateRef('discussion');
const previewComment = shallowRef<EntityComment>();
const { workspaceSlug, docId } = props.target;
const docPath = computed(() => parseAidocDocumentPath(route.params.docPath));
const editorContext = computed<CommentEditorContext>(() => ({ workspaceSlug, documentSlug: props.documentSlug || docId }));
const activityContext: ActivityRenderContext = { scope: 'entity', entity: { type: 'doc' } };

const source = aidocCommentsSource(props.target, (id) => {
  const href = router.resolve(aidocDocumentRoute(workspaceSlug, `${props.documentSlug || docId}/${id}`)).href;
  return new URL(href, window.location.origin).href;
});

const loadActivity: LoadActivityPage = async (query, signal) => {
  const { data } = await docsApi.getDocActivityList(workspaceSlug, docId, query, { signal });
  return data;
};

const preview = computed<EditorSpecialLink | undefined>(() => {
  const commentId = previewComment.value?.id || docPath.value.commentId;
  return commentId ? { kind: 'comment', contextType: 'aidoc', workspaceSlug, documentId: docId, commentId } : undefined;
});

function closePreview() {
  previewComment.value = undefined;
  const { ref, commentId } = docPath.value;
  if (!commentId) return;
  void router.replace({ ...aidocDocumentRoute(workspaceSlug, ref), query: route.query, hash: route.hash });
}

function handleMissingComment() {
  closePreview();
  toast.error(t('editor.commentNotFound'));
}

function scrollToComments() {
  tab.value = 'comments';
  void nextTick(() => discussion.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

defineExpose({ scrollToComments });
</script>

<style scoped>
.aidoc-discussion {
  scroll-margin-top: calc(var(--v-layout-top, 50px) + 10px);
}
</style>
