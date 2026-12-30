<template>
  <li class="comment-item" :class="{
    'comment-item--author': own,
    'comment-item--can-react': canComment && !historyEntry,
    'comment-item--history': historyEntry,
  }">
    <UserAvatarMenu v-if="comment.actor_detail" class="shrink-0" :user="comment.actor_detail"
      :navigate-to-activity="!!historyEntry || !!context.projectIdentifier" hide-full-name />
    <article ref="message" class="comment-item__message" @pointerenter="showPickerOnHover"
      @pointerleave="hidePickerOnHover" @pointerdown="trackPointer"
      @click="showPickerOnTap">
      <v-btn v-if="(own || canDeleteOthers) && !historyEntry" icon="mdi-close" size="26" variant="text" color="icon" :disabled="busy"
        class="comment-item__remove" :title="t('common.actions.delete')" :aria-label="t('common.actions.delete')"
        @click="emit('remove')" />
      <button v-if="!historyEntry && comment.original_comment?.id" type="button" class="comment-item__quote"
        @click="emit('open', comment.original_comment)">
        <strong>{{ commentAuthor(comment.original_comment.actor_detail, context) }}</strong>
        <span>{{ comment.original_comment.comment_stripped }}</span>
      </button>
      <div v-if="author && !historyEntry" class="text-sm font-semibold">{{ author }}</div>
      <EditorTipTap v-if="comment.comment_html" v-bind="context" :model-value="comment.comment_html"
        :editor-id="editorId" :can-edit="false" plain read-only-editor />
      <p v-else class="comment-item__text whitespace-pre-wrap">{{ comment.comment_stripped }}</p>
      <div v-if="createdAt || !historyEntry" class="mt-1 flex flex-wrap items-center justify-between gap-x-3">
        <span class="text-xs text-medium-emphasis">
          {{ createdAt }}
          <span v-if="edited" :title="updatedAt">{{ t('comments.edited') }}</span>
        </span>
        <div v-if="!historyEntry" class="flex flex-wrap items-center">
          <v-btn icon="mdi-history" size="26" variant="text" color="icon" :title="t('comments.history')"
            :aria-label="t('comments.history')" @click="emit('history')" />
          <v-btn icon="mdi-link-variant" size="26" variant="text" color="icon" :title="t('sidebar.copyLink')"
            :aria-label="t('sidebar.copyLink')" @click="emit('copy')" />
          <v-btn v-if="canComment" icon="mdi-reply-outline" size="26" variant="text" color="icon"
            class="comment-item__reply" :title="t('comments.reply')" :aria-label="t('comments.reply')"
            @click="emit('reply')" />
          <v-btn v-if="own && canEditOwn" icon="mdi-pencil-outline" size="26" variant="text" color="icon" :disabled="busy"
            :title="t('common.actions.edit')" :aria-label="t('common.actions.edit')" @click="emit('edit')" />
        </div>
      </div>
      <CommentReactions v-if="!historyEntry && (comment.reactions?.length || Object.keys(comment.reaction_summary ?? {}).length)"
        :summary="comment.reaction_summary" :reactions="comment.reactions" :context="context" :user-id="userId"
        :can-comment="canComment" :busy="busy" @react="toggleReaction" />
      <CommentReactionPicker v-if="canComment && !historyEntry" :visible="!!reactionPicker" :expanded="reactionPicker === 'touch'"
        :busy="busy" :selected="mine" @react="toggleReaction" />
    </article>
  </li>
</template>

<script setup lang="ts">
import { onClickOutside } from '@vueuse/core';
import { computed, ref, useId, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { EditorTipTap } from '@/modules/editor';
import { formatDateTimeWithDay } from '@/utils/time';
import CommentReactionPicker from './CommentReactionPicker.vue';
import CommentReactions from './CommentReactions.vue';
import { commentAuthor, isCommentAuthor, type CommentEditorContext, type EntityComment } from './comment.types';

const props = withDefaults(defineProps<{
  comment: EntityComment;
  context: CommentEditorContext;
  userId?: string;
  canComment: boolean;
  canEditOwn?: boolean;
  canDeleteOthers?: boolean;
  busy: boolean;
  historyEntry?: { edited: boolean };
}>(), { canEditOwn: true });
const emit = defineEmits<{
  open: [comment: EntityComment];
  history: [];
  copy: [];
  reply: [];
  edit: [];
  remove: [];
  react: [emoji: string, active: boolean];
}>();
const { t } = useI18n();
const editorId = useId();
const message = useTemplateRef('message');
const reactionPicker = ref<'hover' | 'touch'>();
let pressedWithTouch = false;
const author = computed(() => commentAuthor(props.comment.actor_detail, props.context));
const own = computed(() => isCommentAuthor(props.comment, props.userId));
const createdAt = computed(() => props.comment.created_at ? formatDateTimeWithDay(props.comment.created_at) : '');
const edited = computed(() => props.historyEntry?.edited ?? !!props.comment.updated_by_id);
const updatedAt = computed(() => props.comment.updated_at ? formatDateTimeWithDay(props.comment.updated_at) : undefined);
const mine = computed(() => new Set(props.comment.reactions?.flatMap(({ user_id, reaction }) =>
  props.userId && user_id === props.userId && reaction ? [reaction] : [],
)));

watch(reactionPicker, (mode, _, onCleanup) => {
  if (mode === 'touch') {
    onCleanup(onClickOutside(message, () => { reactionPicker.value = undefined; }));
  }
});

function showPickerOnHover(event: PointerEvent) {
  if (props.canComment && event.pointerType === 'mouse') reactionPicker.value = 'hover';
}

function hidePickerOnHover(event: PointerEvent) {
  if (event.pointerType === 'mouse' && reactionPicker.value === 'hover') reactionPicker.value = undefined;
}

function trackPointer(event: PointerEvent) {
  pressedWithTouch = event.pointerType === 'touch';
}

function showPickerOnTap(event: MouseEvent) {
  if (!props.canComment || !pressedWithTouch || event.detail === 0 || !(event.target instanceof Element)) return;
  if (!event.target.closest('button, a, input, [role="button"]')) reactionPicker.value = 'touch';
}

function toggleReaction(emoji: string) {
  if (!props.canComment || props.busy) return;
  reactionPicker.value = undefined;
  emit('react', emoji, !mine.value.has(emoji));
}
</script>

<style scoped>
.comment-item {
  --comment-reaction-width: 30px;
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.comment-item--author {
  flex-direction: row-reverse;
}

.comment-item__message {
  position: relative;
  max-width: min(90%, calc(100% - 40px));
  min-width: 0;
  padding: 8px 12px;
  overflow-wrap: anywhere;
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 8px;
  background-color: rgb(var(--v-theme-surface));
}

.comment-item--history .comment-item__message {
  padding-block: 2px 4px;
}

.comment-item__message :deep(.editor-tiptap--plain .editor-tiptap__content) {
  padding-block: 1px;
}

.comment-item__text {
  padding-block: calc(0.5em + 1px);
}

.comment-item--author:not(.comment-item--history) .comment-item__message {
  padding-inline-end: 34px;
}

.comment-item--can-react .comment-item__message {
  max-width: min(90%, calc(100% - 40px - var(--comment-reaction-width)));
}

.comment-item--author .comment-reaction-picker {
  inset-inline-start: auto;
  inset-inline-end: 100%;
}

.comment-item__remove {
  position: absolute;
  inset-block-start: 4px;
  inset-inline-end: 4px;
}

.comment-item__quote {
  display: grid;
  width: 100%;
  padding: 4px 8px;
  border-inline-start: 2px solid rgb(var(--v-theme-primary));
  text-align: start;
}

.comment-item__quote span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
