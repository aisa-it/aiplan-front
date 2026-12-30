<template>
  <div class="px-2 pt-3" :class="{ 'discussion-pattern': comments.length }">
    <DefaultLoader v-if="loading && !comments.length" :aria-label="t('common.states.loading')" />
    <p v-else-if="!failed && !comments.length" class="mt-3 mb-4 text-medium-emphasis">{{ emptyText }}</p>
    <div v-if="failed" class="flex flex-wrap items-center gap-2" role="status">
      {{ t('comments.loadFailed') }}
      <v-btn variant="text" color="primary" @click="load()">{{ t('activities.ui.retry') }}</v-btn>
    </div>

    <div v-if="canComment" ref="composerRegion" class="my-2">
      <v-btn v-if="!composing" variant="outlined" color="primary" class="comments-add-button" @click="startComment()">
        {{ t('comments.addComment') }}
      </v-btn>
      <template v-else>
        <div v-if="replyTo" class="comment-reply-target">
          <v-icon icon="mdi-reply" size="18" aria-hidden="true" />
          <button type="button" class="comment-reply-target__preview" :disabled="!replyTo.id"
            @click="emit('open', replyTo)">
            <strong>{{ t('comments.replyTo', { author: commentAuthor(replyTo.actor_detail, context) }) }}</strong>
            <span class="truncate">{{ replyTo.comment_stripped }}</span>
          </button>
          <v-btn type="button" icon="mdi-close" size="24" variant="text" color="icon"
            :aria-label="t('comments.clearReply')" :title="t('comments.clearReply')" :disabled="busy"
            @click="replyTo = undefined" />
        </div>
        <CommentComposer ref="composer" v-model="draft" :context="context" :busy="busy" :submit-label="t('common.actions.add')" allow-fullscreen
          @cancel="closeComposer" @submit="submitComment" />
      </template>
    </div>

    <ul v-if="comments.length" class="comments-list space-y-2 py-2" :class="{ 'pe-4': utilsStore.ny }">
      <CommentItem v-for="(comment, index) in comments" :key="comment.id ?? index" :comment="comment"
        :context="context" :user-id="userId" :can-comment="canComment" :can-edit-own="canEditOwn"
        :can-delete-others="canDeleteOthers" :busy="busy"
        @open="emit('open', $event)" @copy="copyLink(comment)" @reply="startComment(comment)"
        @history="historyId = comment.id" @edit="startEdit(comment)"
        @remove="selected = { kind: 'remove', comment }" @react="(emoji, active) => react(comment, emoji, active)" />
    </ul>
    <div v-if="!failed && count > comments.length" class="flex justify-center py-2">
      <v-btn variant="outlined" color="primary" :loading="loading" @click="loadMore">
        {{ t('activities.ui.loadMore') }}
      </v-btn>
    </div>

    <v-dialog v-if="selected?.kind === 'edit'" :model-value="true" :persistent="busy || !autoSave" max-width="880"
      :aria-labelledby="editTitleId" @update:model-value="onEditVisibility">
      <v-card rounded="xl">
        <v-card-title :id="editTitleId">{{ t('comments.editTitle') }}</v-card-title>
        <v-card-text>
          <CommentComposer ref="editComposer" v-model="editDraft" :context="context" :busy="busy"
            :submit-label="t('common.actions.save')" @cancel="closeDialog(false)" @submit="submitComment" />
        </v-card-text>
      </v-card>
    </v-dialog>
    <v-dialog v-if="selected?.kind === 'remove'" :model-value="true" :persistent="busy" max-width="560"
      :aria-labelledby="deleteTitleId" @update:model-value="closeDialog">
      <v-card rounded="xl">
        <v-card-title :id="deleteTitleId">{{ t('comments.deleteTitle') }}</v-card-title>
        <v-card-text>
          <i18n-t keypath="comments.deleteQuestion" scope="global" tag="p">
            <template #author><strong>{{ commentAuthor(selected.comment.actor_detail, context) }}</strong></template>
            <template #date><strong>{{ selected.comment.created_at ? formatDateTime(selected.comment.created_at) : '—' }}</strong></template>
          </i18n-t>
          <p>{{ t('comments.deleteWarning') }}</p>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn variant="outlined" color="primary" :disabled="busy" @click="closeDialog(false)">{{ t('common.actions.cancel') }}</v-btn>
          <v-btn variant="flat" color="error" :loading="busy" @click="deleteComment">{{ t('common.actions.delete') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <CommentHistoryDialog v-if="historyId" :key="historyId" :comment-id="historyId" :history="source.history"
      :context="context" :user-id="userId" @close="historyId = undefined" />
  </div>
</template>

<script setup lang="ts">
import { onClickOutside, useDocumentVisibility, useEventListener, useIntervalFn } from '@vueuse/core';
import { isAxiosError } from 'axios';
import { nextTick, onMounted, onScopeDispose, ref, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { prepareEditorContentForSave } from '@/modules/editor';
import { toast } from '@/modules/toast';
import { useUtilsStore } from '@/stores/utils-store';
import { formatDateTime } from '@/utils/time';
import CommentComposer from './CommentComposer.vue';
import CommentHistoryDialog from './CommentHistoryDialog.vue';
import CommentItem from './CommentItem.vue';
import { commentAuthor, isCommentAuthor, type CommentEditorContext, type CommentSource, type EntityComment } from './comment.types';

const props = withDefaults(defineProps<{
  source: CommentSource;
  context: CommentEditorContext;
  emptyText: string;
  userId?: string;
  canComment: boolean;
  canEditOwn?: boolean;
  canDeleteOthers?: boolean;
  initialLimit?: number;
  autoSave?: boolean;
  poll?: boolean;
  active?: boolean;
}>(), { canEditOwn: true, initialLimit: 100, active: true });
const emit = defineEmits<{ open: [comment: EntityComment] }>();
const { t } = useI18n();
const utilsStore = useUtilsStore();
const comments = shallowRef<EntityComment[]>([]);
const count = ref(0);
const limit = ref(props.initialLimit);
const loading = ref(true);
const failed = ref(false);
const busy = ref(false);
const composing = ref(false);
const draft = ref('');
const editDraft = ref('');
const replyTo = shallowRef<EntityComment>();
const selected = shallowRef<{ kind: 'edit' | 'remove'; comment: EntityComment }>();
const historyId = ref<string>();
const composerRegion = useTemplateRef('composerRegion');
const composer = useTemplateRef('composer');
const editComposer = useTemplateRef('editComposer');
const editTitleId = useId();
const deleteTitleId = useId();
const lifetime = new AbortController();
const visibility = useDocumentVisibility();
let pendingList: AbortController | undefined;
let pendingWrite: Promise<boolean> | undefined;

onMounted(() => { void load(); });
onScopeDispose(() => {
  lifetime.abort();
  pendingList?.abort();
});

function pollComments() {
  if (props.poll && props.active && visibility.value === 'visible' && !pendingList && !busy.value) void load(true);
}

useIntervalFn(pollComments, 5000);
watch([() => props.active, visibility], pollComments);

onClickOutside(composerRegion, () => {
  if (props.autoSave && props.active && !composer.value?.fullscreen && !selected.value) void saveDraft();
}, { ignore: [
  '.comment-item__reply', '.v-overlay__content:not([data-autosave-container])', '.v-overlay__scrim',
  '.editor-tiptap-shell--fullscreen',
] });

useEventListener('beforeunload', (event) => {
  if (props.autoSave && (pendingWrite || getDraft())) event.preventDefault();
});

async function load(quiet = false) {
  if (lifetime.signal.aborted) return;
  pendingList?.abort();
  const controller = new AbortController();
  pendingList = controller;
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
  if (!quiet) {
    loading.value = true;
    failed.value = false;
  }
  try {
    const data = await props.source.list(limit.value, signal);
    if (signal.aborted) return;
    comments.value = data.result ?? [];
    count.value = data.count ?? comments.value.length;
    failed.value = false;
  } catch {
    if (!controller.signal.aborted && !quiet) failed.value = true;
  } finally {
    if (pendingList === controller) {
      pendingList = undefined;
      loading.value = false;
    }
  }
}

function loadMore() {
  if (loading.value) return;
  limit.value += 100;
  void load();
}

function startComment(comment?: EntityComment) {
  if (!props.canComment || busy.value) return;
  replyTo.value = comment;
  composing.value = true;
  void nextTick(() => composerRegion.value?.scrollIntoView({ block: 'nearest' }));
}

function closeComposer() {
  composing.value = false;
  if (props.context.projectIdentifier) draft.value = '';
  replyTo.value = undefined;
}

function startEdit(comment: EntityComment) {
  if (!comment.id || !props.canEditOwn || !isCommentAuthor(comment, props.userId) || busy.value) return;
  editDraft.value = comment.comment_html ?? '';
  selected.value = { kind: 'edit', comment };
}

function closeDialog(open: boolean) {
  if (!open && !busy.value) selected.value = undefined;
}

function onEditVisibility(open: boolean) {
  if (open || busy.value || !props.autoSave) return;
  if (getDraft()) void saveDraft();
  else closeDialog(false);
}

function getDraft() {
  if (selected.value?.kind === 'edit') {
    if (editDraft.value === (selected.value.comment.comment_html ?? '')) return;
    return editComposer.value?.getDraft();
  }
  if (!selected.value && composing.value) return composer.value?.getDraft();
}

function saveDraft() {
  if (pendingWrite) return pendingWrite;
  const draft = getDraft();
  return draft ? submitComment(draft.html, draft.text) : Promise.resolve(true);
}

function beforeLeave() {
  return pendingWrite ?? (props.autoSave ? saveDraft() : true);
}

defineExpose({ beforeLeave });

function submitComment(html: string, text: string) {
  const editing = selected.value?.kind === 'edit' ? selected.value.comment : undefined;
  if (editing ? !editing.id || !props.canEditOwn || !isCommentAuthor(editing, props.userId) : !props.canComment) {
    return Promise.resolve(false);
  }
  const savedReplyId = editing && 'reply_to_comment_id' in editing ? editing.reply_to_comment_id : undefined;
  const replyId = editing
    ? editing.original_comment?.id ?? (typeof savedReplyId === 'string' ? savedReplyId : savedReplyId?.uuid)
    : replyTo.value?.id;
  return mutate(async (signal) => {
    const prepared = await prepareEditorContentForSave(html);
    if (signal.aborted || !prepared.html) return false;
    const payload = { ...prepared, text, replyTo: replyId ?? null };
    if (editing?.id) {
      await props.source.update(editing.id, payload, signal);
      selected.value = undefined;
      if (!signal.aborted) toast.success(t('comments.editedSuccess'));
    } else {
      await props.source.create(payload, signal);
      draft.value = '';
      closeComposer();
      if (!signal.aborted) toast.success(t('comments.created'));
    }
    return true;
  }, 'saveFailed');
}

async function deleteComment() {
  const comment = selected.value?.comment;
  if (selected.value?.kind !== 'remove' || !comment?.id ||
    (!props.canDeleteOthers && !isCommentAuthor(comment, props.userId))) return;
  const id = comment.id;
  await mutate(async (signal) => {
    await props.source.remove(id, signal);
    selected.value = undefined;
    if (!signal.aborted) toast.success(t('comments.deleted'));
    return true;
  }, 'deleteFailed');
}

function react(comment: EntityComment, emoji: string, active: boolean) {
  const id = comment.id;
  if (!id || !props.canComment) return;
  void mutate(async (signal) => {
    await props.source.react(id, emoji, active, signal);
    return true;
  }, 'reactionFailed');
}

function mutate(action: (signal: AbortSignal) => Promise<boolean>, error: 'saveFailed' | 'deleteFailed' | 'reactionFailed') {
  const { signal } = lifetime;
  if (pendingWrite || signal.aborted) return Promise.resolve(false);
  busy.value = true;
  pendingWrite = action(signal).then((written) => {
    if (written && !signal.aborted) void load();
    return written;
  }).catch((reason) => {
    if (!signal.aborted && !isAxiosError(reason)) toast.error(t(`comments.${error}`));
    return false;
  }).finally(() => {
    pendingWrite = undefined;
    if (!signal.aborted) busy.value = false;
  });
  return pendingWrite;
}

async function copyLink(comment: EntityComment) {
  if (!comment.id) return;
  try {
    await navigator.clipboard.writeText(props.source.link(comment.id));
    toast.success(t('comments.copied'));
  } catch {
    toast.error(t('comments.copyFailed'));
  }
}
</script>

<style scoped>
.comments-add-button {
  background-color: rgb(var(--v-theme-surface));
}

.comment-reply-target {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
  padding: 8px;
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 4px;
  background-color: rgb(var(--v-theme-surface));
}

.comment-reply-target__preview {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 5px;
  padding: 8px 6px;
  border-inline-start: 4px solid var(--color-primary-light);
  border-radius: 3px;
  cursor: pointer;
  text-align: start;
  overflow-wrap: anywhere;
}

.comment-reply-target__preview:not(:disabled):hover,
.comment-reply-target__preview:focus-visible {
  background-color: rgba(var(--v-theme-on-surface), 0.16);
}

.comments-list {
  max-height: 654px;
  overflow-x: hidden;
  overflow-y: auto;
}
</style>
