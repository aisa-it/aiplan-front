<template>
  <v-dialog
    :model-value="true"
    :activator="activator"
    :open-on-click="false"
    :persistent="!readOnly"
    :aria-label="title"
    width="max(600px, calc(66vw - 25px))"
    @update:model-value="!$event && emit('cancel')"
  >
    <v-card rounded="xl">
      <v-card-text class="release-note-body">
        <EditorTipTap
          v-model="content"
          editor-id="release-note"
          :can-edit="!readOnly"
          :read-only-editor="readOnly"
          :loading="pending"
          :show-actions="false"
          :excluded-tabs="['drawio', 'mermaid']"
          disable-images
          @updateEditorDOM="onEditorDocumentUpdate"
        />
        <p v-if="error" class="mt-3 text-error" role="alert">{{ error }}</p>
      </v-card-text>

      <v-card-actions v-if="!readOnly" class="justify-end px-4">
        <v-btn variant="outlined" color="primary" min-width="100" height="40" :disabled="pending" @click="emit('cancel')">
          {{ t('adminPanel.releaseNotes.cancel') }}
        </v-btn>
        <v-btn
          variant="flat" color="primary" min-width="100" height="40"
          :disabled="!hasContent || pending" :loading="pending" @click="emit('save', content)"
        >
          {{ t('common.actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { EditorTipTap } from '@/modules/editor';

const props = defineProps<{
  title: string;
  body?: string;
  activator?: HTMLElement;
  readOnly: boolean;
  pending: boolean;
  error?: string;
}>();
const emit = defineEmits<{ cancel: []; save: [body: string] }>();
const { t } = useI18n();
const content = ref(props.body ?? '');
const hasContent = ref(false);

function onEditorDocumentUpdate(doc: ProseMirrorNode) {
  hasContent.value = doc.content.content.some((node) =>
    node.type.name !== 'paragraph' || node.content.content.some((child) =>
      !child.isText || Boolean(child.textContent.replace(/\u200B/g, '').trim()),
    ),
  );
}
</script>

<style scoped>
.release-note-body {
  overflow: auto;
}

.release-note-body :deep(#release-note .editor-tiptap__content) {
  min-height: 25rem;
}

@media (min-width: 1024px) {
  .release-note-body :deep(.editor-toolbar) {
    position: sticky;
    top: 0;
    z-index: 1;
    background-color: rgb(var(--v-theme-background));
  }
}
</style>
