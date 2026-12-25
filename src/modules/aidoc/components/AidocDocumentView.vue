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
        :key="editorRevision"
        ref="editorView"
        :model-value="editingContent ? contentDraft : document.content ?? ''"
        :workspace-slug="workspace"
        :document-slug="document.slug || document.id"
        :can-edit="canEdit"
        :navigate-to-document-anchor="navigateToDocumentAnchor"
        :scroll-to-comments="scrollToComments"
        :upload-dropped-attachment="uploadDroppedAttachment"
        editor-id="aidoc-editor"
        :read-only-editor="!editingContent"
        :saving="contentBusy"
        show-headings
        enable-anchors
        @enable-editing="startContentEdit"
        @update:model-value="updateContentDraft"
        @cancel="cancelContentEdit"
        @save="saveContent"
      />
    </div>
    <AidocAttachments
      v-if="target"
      :key="target.docId"
      ref="attachments"
      :workspace="target.workspaceSlug"
      :doc-id="target.docId"
      :can-edit="canEdit"
      :max-size-gb="attachmentMaxSizeGb"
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
      :restore-disabled="contentBusy"
      :restore="restoreDocumentVersion"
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
import { isAxiosError } from 'axios';
import { computed, defineAsyncComponent, onScopeDispose, ref, useId, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { EditorTipTap, prepareEditorContentForSave, type EditorDocumentAnchorTarget } from '@/modules/editor';
import { toast } from '@/modules/toast';
import { docsApi, httpClient } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { getUrlFile } from '@/utils/helpers';
import type { AidocDocument, AidocDocuments } from '../composables/useAidocDocuments';
import { canEditAidocDocument, canManageAidocAccess } from '../model/aidoc-access';
import { aidocDocumentRoute } from '../model/aidoc-route';
import AidocAttachments from './AidocAttachments.vue';
import AidocDiscussion from './AidocDiscussion.vue';
import AidocDocumentHeader from './AidocDocumentHeader.vue';

const props = defineProps<{ workspace: string; document: AidocDocument; documents: AidocDocuments }>();
const emit = defineEmits<{ openWatchers: [docId: string]; openAccessRights: [docId: string] }>();
const AidocVersionsDialog = defineAsyncComponent(() => import('./AidocVersionsDialog.vue'));
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();
const editorView = useTemplateRef('editorView');
const discussion = useTemplateRef('discussion');
const attachments = useTemplateRef('attachments');
const attachmentMaxSizeGb = 20;
const editingContent = ref(false);
const contentDraft = ref('');
const editorRevision = ref(0);
const savingDocument = ref(false);
const uploadingAttachments = ref(0);
const contentBusy = computed(() => savingDocument.value || uploadingAttachments.value > 0);
const lifetime = new AbortController();
const { signal } = lifetime;
onScopeDispose(() => lifetime.abort());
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
  if (!selection || !canEdit.value || savingDocument.value) return false;
  savingDocument.value = true;
  try {
    const { data } = await docsApi.updateDoc(selection.workspaceSlug, selection.docId,
      { doc: JSON.stringify({ title }) }, undefined, { signal });
    if (signal.aborted) return false;
    props.documents.applyDocumentUpdate(selection, { ...data, title: data?.title ?? title });
    void props.documents.refreshAfterHierarchyChange();
    toast.success(t('aidoc.documentAccess.saved'));
    return true;
  } catch {
    return false;
  } finally {
    savingDocument.value = false;
  }
}

function startContentEdit() {
  if (!canEdit.value || savingDocument.value) return;
  contentDraft.value = props.document.content ?? '';
  editingContent.value = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateContentDraft(html: string) {
  if (editingContent.value) contentDraft.value = html;
}

function cancelContentEdit() {
  if (!contentBusy.value) editingContent.value = false;
}

async function uploadDroppedAttachment(file: File) {
  const selection = target.value;
  if (!selection || !canEdit.value || !editingContent.value || savingDocument.value) return;
  if (file.size > attachmentMaxSizeGb * 1024 ** 3) {
    toast.error(t('attachments.tooLarge', { name: file.name, max: attachmentMaxSizeGb }));
    return;
  }

  uploadingAttachments.value++;
  try {
    const { data } = await docsApi.createDocAttachments(selection.workspaceSlug, selection.docId, { asset: file }, { signal });
    if (signal.aborted) return;
    void attachments.value?.refresh();
    const asset = data?.asset;
    if (!asset?.id) throw new Error('The created attachment did not include an asset ID');
    const name = asset.name || file.name;
    toast.success(t('attachments.addedForFile', { name }));
    return { name, url: new URL(getUrlFile(encodeURIComponent(asset.id)), window.location.origin).href };
  } catch (error) {
    if (!signal.aborted && !isAxiosError(error)) toast.error(t('attachments.uploadError'));
  } finally {
    uploadingAttachments.value--;
  }
}

async function saveContent() {
  const selection = target.value;
  if (!selection || !canEdit.value || !editingContent.value || contentBusy.value) return;
  const draft = contentDraft.value;
  savingDocument.value = true;
  try {
    const { html, files } = await prepareEditorContentForSave(draft);
    if (signal.aborted) return;
    const form = new FormData();
    form.append('doc', JSON.stringify({ content: html }));
    for (const file of files) form.append('files', file);

    const workspace = encodeURIComponent(selection.workspaceSlug);
    const id = encodeURIComponent(selection.docId);
    const { data } = await httpClient.patch<AidocDocument>(`/api/auth/workspaces/${workspace}/doc/${id}/`, form, { signal });
    if (signal.aborted) return;
    props.documents.applyDocumentUpdate(selection, { ...data, content: data?.content ?? html });
    if (draft === contentDraft.value) editingContent.value = false;
    toast.success(t('aidoc.documentAccess.saved'));
  } catch (error) {
    if (!signal.aborted && !isAxiosError(error)) toast.error(t('editor.couldNotSaveTheDocument'));
  } finally {
    savingDocument.value = false;
  }
}

async function restoreDocumentVersion(versionId: string, content: string) {
  const selection = target.value;
  if (!selection || !canEdit.value || contentBusy.value) return false;
  savingDocument.value = true;
  try {
    await docsApi.updateDocFromHistory(selection.workspaceSlug, selection.docId, versionId, { signal });
    if (signal.aborted) return false;
    props.documents.applyDocumentUpdate(selection, { content });
    contentDraft.value = content;
    // Drop the previous edit session's undo history along with its draft.
    editorRevision.value++;
    props.documents.refreshActiveDocument(selection);
    return true;
  } finally {
    savingDocument.value = false;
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
  if (!editor || !anchorId || editingContent.value) return;

  const tracking = new AbortController();
  let deadline = performance.now() + 3000;
  let reached = false;
  let timer: number | undefined;

  onCleanup(stop);
  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(event, stop, { passive: true, capture: true, signal: tracking.signal });
  }
  scroll();

  function stop() {
    tracking.abort();
    window.clearTimeout(timer);
  }

  function scroll() {
    if (editingContent.value) return stop();
    const now = performance.now();
    const found = editorView.value?.scrollToAnchor(anchorId, { behavior: 'instant', highlight: !reached });
    if (found && !reached) {
      reached = true;
      deadline = now + 2000;
    }
    if (now < deadline) timer = window.setTimeout(scroll, 100);
    else stop();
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
