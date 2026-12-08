<template>
  <EditorContent class="rules-code" :class="{ 'rules-code--example': example }" :editor="editor" />
</template>

<script setup lang="ts">
import { Node, type JSONContent } from '@tiptap/core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorContent, useEditor } from '@tiptap/vue-3';
import { watch } from 'vue';
import { EditorCodeBlock } from '@/modules/editor/extensions/EditorCodeBlock';
import { EditorKeyboard } from '@/modules/editor/extensions/EditorKeyboard';

const props = defineProps<{ labelId?: string; example?: boolean; readonly?: boolean }>();
const source = defineModel<string>({ required: true });

const CodeDocument = Node.create({ name: 'doc', topNode: true, content: 'codeBlock' });
const CodeText = Node.create({ name: 'text', group: 'inline' });
const LuaCodeBlock = EditorCodeBlock.extend({
  addProseMirrorPlugins() {
    return [...(this.parent?.() ?? []), history()];
  },
  addKeyboardShortcuts() {
    return {
      Tab: () => this.editor.commands.insertContent('\t'),
      'Shift-Tab': () => this.editor.commands.command(({ tr }) => {
        const { empty, $from, from } = tr.selection;
        if (!empty || !$from.parentOffset || tr.doc.textBetween(from - 1, from) !== '\t') return false;
        tr.delete(from - 1, from);
        return true;
      }),
      Home: () => this.editor.commands.selectTextblockStart(),
      End: () => this.editor.commands.selectTextblockEnd(),
      'Mod-Enter': () => true,
      'Mod-z': () => undo(this.editor.state, this.editor.view.dispatch),
      'Shift-Mod-z': () => redo(this.editor.state, this.editor.view.dispatch),
      'Mod-y': () => redo(this.editor.state, this.editor.view.dispatch),
    };
  },
}).configure({ defaultLanguage: 'lua', exitOnTripleEnter: false, exitOnArrowDown: false });

function documentFrom(text: string): JSONContent {
  return {
    type: 'doc',
    content: [{
      type: 'codeBlock',
      attrs: { language: 'lua' },
      content: text ? [{ type: 'text', text }] : [],
    }],
  };
}

const editor = useEditor({
  extensions: [CodeDocument, CodeText, LuaCodeBlock, EditorKeyboard.configure({ scrollOnPageNavigation: true })],
  editable: !props.example && !props.readonly,
  editorProps: props.example ? {} : {
    attributes: {
      role: 'textbox',
      'aria-multiline': 'true',
      'aria-labelledby': props.labelId ?? '',
      spellcheck: 'false',
      autocapitalize: 'off',
      translate: 'no',
    },
  },
  content: documentFrom(source.value),
  onUpdate: ({ editor }) => { source.value = editor.state.doc.textContent; },
});

watch(source, (value) => {
  const instance = editor.value;
  if (instance && instance.state.doc.textContent !== value) {
    instance.chain()
      .setMeta('addToHistory', false)
      .setContent(documentFrom(value), { emitUpdate: false })
      .run();
  }
});
watch(() => props.readonly, (readonly) => editor.value?.setEditable(!props.example && !readonly, false));
</script>

<style scoped>
.rules-code {
  --editor-code-block-bg: transparent;
  --editor-code-text-color: rgb(var(--v-theme-text));
  --editor-code-keyword-color: rgb(var(--v-theme-primary));
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 8px;
}
.rules-code--example {
  --editor-code-block-bg: #efeff6;
}
.v-theme--dark .rules-code--example {
  --editor-code-block-bg: #333842;
}
.rules-code:focus-within {
  border-color: rgb(var(--v-theme-primary));
}
.rules-code :deep(.tiptap) {
  outline: none;
}
.rules-code :deep(.editor-code-block) {
  margin: 0;
}
.rules-code :deep(pre) {
  padding: 0.75rem 1rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: 0.8rem/1.5 monospace;
  color: var(--editor-code-text-color);
}
</style>
