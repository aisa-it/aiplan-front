<template>
  <article class="aidoc-document">
    <AidocDocumentHeader
      :document="document"
      :workspace="workspace"
      :can-edit="canEdit"
      :can-delete="canManage"
      :rename="renameDocument"
      @access="target && emit('openAccessRights', target.docId)"
      @watchers="target && emit('openWatchers', target.docId)"
      @versions="historyOpen = true"
      @copy="copyLink"
      @delete="deleteOpen = true"
    />
    <div class="aidoc-document-editor">
      <EditorTipTap
        ref="editorView"
        :model-value="document.content ?? ''"
        :workspace-slug="workspace"
        :document-slug="document.slug || document.id"
        :can-edit="canEdit"
        :navigate-to-document-anchor="navigateToDocumentAnchor"
        :scroll-to-comments="scrollToComments"
        editor-id="aidoc-editor"
        read-only-editor
        show-headings
        enable-anchors
      />
    </div>
    <AidocAttachments
      v-if="target"
      :key="target.docId"
      :workspace="target.workspaceSlug"
      :doc-id="target.docId"
      :can-edit="canEdit"
      class="mt-3"
    />
    <v-divider class="mt-3" />
    <AidocDiscussion v-if="target" ref="discussion" :key="`${target.workspaceSlug}:${target.docId}`" :target="target"
      :document-slug="document.slug" :document-title="document.title" class="mt-4" />
    <AidocVersionsDialog
      v-if="historyOpen && target"
      v-model="historyOpen"
      :target="target"
      :can-edit="canEdit"
      @restored="documents.refreshActiveDocument"
    />
    <v-dialog
      v-model="deleteOpen"
      :persistent="deleting"
      max-width="560"
      :aria-labelledby="deleteTitleId"
      :aria-describedby="deleteDescriptionId"
    >
      <v-card rounded="xl">
        <v-card-title :id="deleteTitleId">{{ t('aidoc.document.deleteTitle') }}</v-card-title>
        <v-card-text :id="deleteDescriptionId" class="wrap-break-word">
          <i18n-t keypath="aidoc.document.deleteConfirm" scope="global" tag="p">
            <template #title><strong>{{ document.title }}</strong></template>
          </i18n-t>
          <p>{{ t('aidoc.document.deleteWarning') }}</p>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn variant="outlined" color="primary" :disabled="deleting" @click="deleteOpen = false">
            {{ t('common.actions.cancel') }}
          </v-btn>
          <v-btn variant="flat" color="error" class="text-white" :loading="deleting" :disabled="!canManage" @click="deleteDocument">
            {{ t('common.actions.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </article>
</template>

<script setup lang="ts">
import type { DtoDoc } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, defineAsyncComponent, ref, useId, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { EditorTipTap, type EditorDocumentAnchorTarget } from '@/modules/editor';
import { toast } from '@/modules/toast';
import { docsApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { AidocDocuments } from '../composables/useAidocDocuments';
import { canEditAidocDocument, canManageAidocAccess } from '../model/aidoc-access';
import { aidocDocumentRoute } from '../model/aidoc-route';
import AidocAttachments from './AidocAttachments.vue';
import AidocDiscussion from './AidocDiscussion.vue';
import AidocDocumentHeader from './AidocDocumentHeader.vue';

const props = defineProps<{ workspace: string; document: DtoDoc & { slug?: string }; documents: AidocDocuments }>();
const emit = defineEmits<{ openWatchers: [docId: string]; openAccessRights: [docId: string] }>();
const AidocVersionsDialog = defineAsyncComponent(() => import('./AidocVersionsDialog.vue'));
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();
const editorView = useTemplateRef('editorView');
const discussion = useTemplateRef('discussion');
const historyOpen = ref(false);
const deleteOpen = ref(false);
const deleting = ref(false);
const deleteTitleId = useId();
const deleteDescriptionId = useId();
const target = computed(() => props.document.id && { workspaceSlug: props.workspace, docId: props.document.id });

const canManage = computed(() => canManageAidocAccess(
  props.document, userStore.user?.id, workspaceStore.meInWorkspace.role, workspaceStore.meInWorkspace.is_workspace_owner,
));
const canEdit = computed(() => canEditAidocDocument(
  props.document, userStore.user?.id, workspaceStore.meInWorkspace.role, workspaceStore.meInWorkspace.is_workspace_owner,
));

async function renameDocument(title: string) {
  const selection = target.value;
  if (!selection || !canEdit.value) return false;
  try {
    await docsApi.updateDoc(selection.workspaceSlug, selection.docId, { doc: JSON.stringify({ title }) });
    if (route.params.workspace === selection.workspaceSlug) {
      props.documents.refreshActiveDocument(selection);
      void props.documents.refreshAfterHierarchyChange();
    }
    toast.success(t('aidoc.documentAccess.saved'));
    return true;
  } catch {
    return false;
  }
}

function copyLink() {
  if (target.value) void props.documents.copyLink({ id: target.value.docId, shortUrl: props.document.short_url });
}

async function deleteDocument() {
  const selection = target.value;
  if (!selection || !canManage.value || deleting.value) return;
  if (props.document.has_child_docs) {
    toast.error(t('aidoc.document.deleteHasChildren'));
    deleteOpen.value = false;
    return;
  }
  deleting.value = true;
  try {
    await docsApi.deleteDoc(selection.workspaceSlug, selection.docId);
    toast.success(t('aidoc.document.deleted'));
    deleteOpen.value = false;
    if (route.params.workspace === selection.workspaceSlug) {
      if (props.documents.activeDocument.value?.id === selection.docId) {
        await router.push({ name: 'aidoc', params: { workspace: selection.workspaceSlug } });
      }
      if (route.params.workspace === selection.workspaceSlug) void props.documents.refreshAfterHierarchyChange();
    }
  } catch {
    // Keep the confirmation open after an API error.
  } finally {
    deleting.value = false;
  }
}

function navigateToDocumentAnchor(target: EditorDocumentAnchorTarget) {
  void router.push({
    ...aidocDocumentRoute(target.workspaceSlug, target.documentSlug),
    hash: `#${target.anchorId}`,
  });
}

function scrollToComments() {
  discussion.value?.scrollToComments();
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
