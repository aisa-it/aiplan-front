<template>
  <article class="aidoc-document">
    <AidocDocumentHeader
      :document="document"
      :workspace="workspace"
      :can-edit="canEdit"
      :can-delete="canManage"
    />
    <div class="aidoc-document-editor">
      <EditorTipTap
        ref="editorView"
        :model-value="document.content ?? ''"
        :workspace-slug="workspace"
        :document-slug="document.slug || document.id"
        :can-edit="canEdit"
        :navigate-to-document-anchor="navigateToDocumentAnchor"
        editor-id="aidoc-editor"
        read-only-editor
        show-headings
        enable-anchors
      />
    </div>
  </article>
</template>

<script setup lang="ts">
import type { DtoDoc } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { EditorTipTap, type EditorDocumentAnchorTarget } from '@/modules/editor';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByWs } from '@/utils/permissions';
import { aidocDocumentRoute } from '../model/aidoc-route';
import AidocDocumentHeader from './AidocDocumentHeader.vue';

const props = defineProps<{ workspace: string; document: DtoDoc & { slug?: string } }>();
const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();
const editorView = useTemplateRef('editorView');

const canManage = computed(() => {
  const userId = userStore.user?.id;
  return !!userId && (props.document.author?.id === userId ||
    checkPermissionByWs(userStore.workspaceRoleName, 'change-issue-primary'));
});
const canEdit = computed(() => {
  const userId = userStore.user?.id;
  const { editor_role, editor_ids } = props.document;
  return canManage.value || (!!userId && !!editor_ids?.includes(userId)) ||
    (editor_role !== undefined && (workspaceStore.meInWorkspace.role ?? 0) >= editor_role);
});

function navigateToDocumentAnchor(target: EditorDocumentAnchorTarget) {
  void router.push({
    ...aidocDocumentRoute(target.workspaceSlug, target.documentSlug),
    hash: `#${target.anchorId}`,
  });
}

watch([() => editorView.value?.editor, () => route.hash], ([editor, hash], _, onCleanup) => {
  const anchorId = hash.slice(1);
  if (!editor || !anchorId) return;

  const deadline = performance.now() + 3000;
  let frame = requestAnimationFrame(scroll);
  onCleanup(() => cancelAnimationFrame(frame));

  function scroll() {
    if (editorView.value?.scrollToAnchor(anchorId, { behavior: 'instant' })) return;
    if (performance.now() < deadline) frame = requestAnimationFrame(scroll);
  }
}, { flush: 'post' });
</script>

<style scoped>
.aidoc-document {
  flex: 1;
  min-width: 0;
  padding: 8px 12px 16px;
}

.aidoc-document-editor :deep(.editor-tiptap__body) {
  min-height: 38.375rem;
}
</style>
