<template>
  <q-dialog
    no-refocus
    class="reply-preview-dialog"
    @before-show="loadParentComment"
  >
    <q-card
      v-if="commentPreview.comment_html"
      class="reply-preview-dialog__card"
    >
      <q-card-section>
        <ReplyCard
          v-if="parentComment"
          :reply-comment="parentComment"
          :members="members"
          :prevent-class="preventClass"
        />
        <EditorTipTapV2
          :editor-id="`reply-editor-${commentPreview.id ?? ''}`"
          :model-value="commentPreview.comment_html"
          is-mention
          :members="members"
          :can-edit="false"
          read-only-editor
        />
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { defineAsyncComponent, inject, ref } from 'vue';
import EditorTipTapV2 from 'src/components/editorV2/EditorTipTapV2.vue';
import {
  LOAD_REPLY_COMMENT_KEY,
  LoadReplyComment,
} from 'components/issue-panels/reply/loadReplyComment';

// ReplyCard и этот диалог вкладываются друг в друга: импорт по кругу
const ReplyCard = defineAsyncComponent(
  () => import('components/issue-panels/reply/ReplyCard.vue'),
);

const props = defineProps<{
  commentPreview: any;
  members?: any[];
  preventClass?: string;
}>();

const loadReplyComment = inject<LoadReplyComment | undefined>(
  LOAD_REPLY_COMMENT_KEY,
  undefined,
);

const parentComment = ref<any>();

// В списке комментарий-ответ приходит без собственного original_comment,
// поэтому родителя дочитываем при открытии
const loadParentComment = async () => {
  const comment = props.commentPreview;
  parentComment.value = comment?.original_comment ?? undefined;

  if (parentComment.value || !loadReplyComment || !comment?.id) return;
  // null — комментарий точно не ответ; undefined — поле не пришло, проверяем
  if (comment.reply_to_comment_id === null) return;

  try {
    const full = await loadReplyComment(comment.id);
    if (props.commentPreview?.id !== comment.id) return;
    parentComment.value = full?.original_comment ?? undefined;
  } catch {
    parentComment.value = undefined;
  }
};
</script>

<style scoped lang="scss">
.reply-preview-dialog {
  &__card {
    min-width: calc(66vw - 25px);

    ::-webkit-scrollbar {
      display: block;
    }
  }
}
</style>
