<template>
  <v-tooltip :text="t('editor.anchor')" location="bottom">
    <template #activator="{ props: tooltipProps }">
      <v-btn
        v-bind="tooltipProps"
        :aria-label="t('editor.anchor')"
        icon="mdi-bookmark"
        size="small"
        variant="text"
        color="text"
        class="editor-anchor-menu__button"
        @mousedown.prevent
        @click.stop="openAtCaret"
      />
    </template>
  </v-tooltip>

  <v-menu
    v-model="open"
    :target="caretTarget"
    location="bottom start"
    :offset="0"
    :close-on-content-click="false"
  >
    <EditorNameMenuForm v-model="title" :field-label="t('editor.anchorName')"
      :save-label="t('editor.saveAnchor')" :cancel-label="t('editor.cancelCreatingAnchor')"
      @save="insertAnchor" @cancel="open = false" />
  </v-menu>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

import { onBeforeUnmount, ref, watch } from 'vue';
import type { Editor } from '@tiptap/vue-3';

import { collectAnchorIds, makeUniqueSlug } from '../utils/editorAnchorSlug';
import EditorNameMenuForm from './EditorNameMenuForm.vue';

const { t } = useI18n();

const props = defineProps<{ editor: Editor }>();
const open = ref(false);
const title = ref('');
const caretTarget = ref<[number, number]>();

const openAtCaret = () => {
  title.value = '';
  try {
    const { view, state } = props.editor;
    const coords = view.coordsAtPos(state.selection.from);
    caretTarget.value = [coords.left - 32, coords.bottom - 41];
  } catch {
    const coords = props.editor.view.dom.getBoundingClientRect();
    caretTarget.value = [coords.left, coords.top];
  }
  open.value = true;
};

const closeOnScroll = () => {
  open.value = false;
};
watch(open, (value) => {
  if (value) window.addEventListener('scroll', closeOnScroll, true);
  else window.removeEventListener('scroll', closeOnScroll, true);
});
onBeforeUnmount(() =>
  window.removeEventListener('scroll', closeOnScroll, true),
);

const insertAnchor = () => {
  const value = title.value.trim();
  if (!value) return;
  const anchorId = makeUniqueSlug(
    value,
    collectAnchorIds(props.editor.state.doc),
  );
  props.editor.chain().focus().setDocAnchor({ anchorId, title: value }).run();
  open.value = false;
};
</script>

<style scoped>
.editor-anchor-menu__button {
  width: 24px;
  min-width: 24px;
  height: 24px;
  border-radius: 4px;
}
</style>
