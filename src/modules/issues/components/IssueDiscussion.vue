<template>
  <div ref="discussion" class="issue-discussion" :class="{ 'flex flex-col': tab === 'statuses' }">
    <EntityActivityPanel v-model="tab" :fill="tab === 'statuses'">
      <template #comments>
        <EntityComments ref="comments" :source="source" :context="context" :user-id="userStore.user?.id"
          :can-comment="canComment" :can-edit-own="canComment" :can-delete-others="canModerate"
          :initial-limit="25" :active="tab === 'comments'" :auto-save="userStore.user?.view_props?.autoSave === true"
          :empty-text="t('issues.discussion.noComments')" poll @open="quote = $event" />
      </template>
      <template #activity="{ active }">
        <EntityActivityFeed :load="loadActivity" :context="activityContext" :active="active"
          :empty-text="t('issues.discussion.noActivity')" />
      </template>
      <template #statuses="{ active }">
        <IssueStatusHistory class="grow" :target="target" :active="active" />
      </template>
    </EntityActivityPanel>
    <EditorCommentPreviewDialog v-if="preview" :model-value="true" :link="preview"
      :initial-comment="quote" :quote="!!quote"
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
import { searchEditorMembers, type EditorSpecialLink } from '@/modules/editor';
import { toast } from '@/modules/toast';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { issueCommentsSource } from '../api/issue-comments.source';
import { issueService, type IssueTarget } from '../api/issue-service';
import { issueRoute } from '../model/issue-route';
import IssueStatusHistory from './IssueStatusHistory.vue';

const props = withDefaults(defineProps<{
  target: IssueTarget;
  projectIdentifier?: string;
  sequenceId?: number;
  canComment: boolean;
  canModerate: boolean;
  syncCommentRoute?: boolean;
}>(), { syncCommentRoute: true });
const EditorCommentPreviewDialog = defineAsyncComponent(() => import('@/modules/editor/components/EditorCommentPreviewDialog.vue'));
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();
const tab = ref<'comments' | 'activity' | 'statuses'>('comments');
const discussion = useTemplateRef('discussion');
const comments = useTemplateRef('comments');
const quote = shallowRef<EntityComment>();
const { workspaceSlug, projectId, issueId } = props.target;
const projectKey = computed(() => props.projectIdentifier || projectId);
const issueKey = computed(() => String(props.sequenceId ?? issueId));
const routeCommentId = computed(() =>
  props.syncCommentRoute && typeof route.params.commentId === 'string' ? route.params.commentId : '',
);
const context = computed<CommentEditorContext>(() => ({
  workspaceSlug,
  projectIdentifier: projectKey.value,
  getMentionItems: (query) => searchEditorMembers(workspaceSlug, query, projectId).catch(() => []),
}));
const activityContext: ActivityRenderContext = {
  scope: 'entity',
  entity: {
    type: 'issue',
    getProjectName: (id) => workspaceStore.currentWorkspaceSlug === workspaceSlug
      ? workspaceStore.workspaceProjects.find((project) => project.id === id)?.name
      : undefined,
  },
};
const loadActivity: LoadActivityPage = (query, signal) => issueService.listActivity(props.target, query, signal);
const source = issueCommentsSource(props.target, (id) => {
  const href = router.resolve(issueRoute(workspaceSlug, projectKey.value, issueKey.value, id)).href;
  return new URL(href, window.location.origin).href;
});

const preview = computed<EditorSpecialLink | undefined>(() => {
  const commentId = quote.value?.id || routeCommentId.value;
  if (!commentId) return;
  return {
    kind: 'comment', contextType: 'issue', workspaceSlug, commentId,
    projectIdentifier: projectKey.value, issueId: issueKey.value,
  };
});

function closePreview() {
  quote.value = undefined;
  if (routeCommentId.value) {
    void router.replace({ name: 'issue', params: { ...route.params, commentId: '' }, query: route.query, hash: route.hash });
  }
}

function handleMissingComment() {
  closePreview();
  toast.error(t('editor.commentNotFound'));
}

function scrollToComments() {
  tab.value = 'comments';
  void nextTick(() => discussion.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

defineExpose({ beforeLeave: () => comments.value?.beforeLeave(), scrollToComments });
</script>

<style scoped>
.issue-discussion {
  min-width: 0;
  scroll-margin-top: calc(var(--v-layout-top, 50px) + 10px);
}
</style>
