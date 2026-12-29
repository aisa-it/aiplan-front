<template>
  <div>
    <EditorTipTap v-model="html" v-model:fullscreen="fullscreen" v-bind="context" :editor-id="editorId"
      :show-actions="false" :loading="busy" :placeholder="t('comments.placeholder')" :allow-fullscreen="allowFullscreen"
      @get-editor="editor = $event" @updateEditorDOM="hasContent = !isEmptyComment($event)" />
    <div class="mt-2 flex justify-end gap-2">
      <v-btn variant="outlined" color="primary" class="comment-composer__cancel" :disabled="busy" @click="emit('cancel')">
        {{ t('editor.cancel') }}
      </v-btn>
      <v-btn variant="flat" color="primary" :disabled="!hasContent" :loading="busy" @click="submit">
        {{ submitLabel }}
      </v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { useEventListener } from '@vueuse/core';
import { computed, ref, shallowRef, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Editor } from '@tiptap/vue-3';
import { EditorTipTap } from '@/modules/editor';
import type { CommentEditorContext } from './comment.types';

const props = defineProps<{
  context: CommentEditorContext;
  busy: boolean;
  submitLabel: string;
  allowFullscreen?: boolean;
}>();
const emit = defineEmits<{ submit: [html: string, text: string]; cancel: [] }>();
const { t } = useI18n();
const html = defineModel<string>({ required: true });
const editorId = useId();
const fullscreen = ref(false);
const hasContent = ref(false);
const editor = shallowRef<Editor | null>(null);

function getDraft() {
  const instance = editor.value;
  if (!instance || isEmptyComment(instance.state.doc)) return;
  return { html: html.value, text: instance.getText() };
}

function submit() {
  const draft = getDraft();
  if (!props.busy && draft) emit('submit', draft.html, draft.text);
}

useEventListener(computed(() => editor.value?.view.dom), 'keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    event.stopPropagation();
    submit();
  }
});

defineExpose({ getDraft, fullscreen });

watch(editor, (instance) => {
  if (!instance) return;
  hasContent.value = !isEmptyComment(instance.state.doc);
  instance.commands.focus('end');
});

function isEmptyComment(doc: ProseMirrorNode) {
  let hasContent = false;
  doc.descendants((node, _, parent) => {
    if (parent === doc && node.type.name !== 'paragraph') hasContent = true;
    else if (node.isText && node.textContent.replace(/\u200B/g, '').trim()) hasContent = true;
    else if (node.isAtom && !node.isText && node.type.name !== 'hardBreak') hasContent = true;
    return !hasContent;
  });
  return !hasContent;
}
</script>

<style scoped>
.comment-composer__cancel {
  background-color: rgb(var(--v-theme-surface));
}
</style>
