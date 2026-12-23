<template>
  <form class="editor-name-menu" :class="{ 'editor-name-menu--compact': compact }"
    @click.stop @submit.prevent="emit('save')">
    <div class="editor-name-menu__actions">
      <v-btn type="submit" icon="mdi-content-save" :aria-label="saveLabel"
        size="x-small" color="primary" class="editor-name-menu__action" />
      <v-btn type="button" icon="mdi-close" :aria-label="cancelLabel"
        size="x-small" class="editor-name-menu__action editor-name-menu__cancel"
        @click="emit('cancel')" />
    </div>
    <div class="editor-name-menu__input">
      <v-text-field v-model="title" :label="fieldLabel" density="compact"
        variant="underlined" hide-details autofocus />
    </div>
  </form>
</template>

<script setup lang="ts">
defineProps<{
  fieldLabel: string;
  saveLabel: string;
  cancelLabel: string;
  compact?: boolean;
}>();
const title = defineModel<string>({ required: true });
const emit = defineEmits<{ save: []; cancel: [] }>();
</script>

<style scoped>
.editor-name-menu {
  width: min(300px, calc(100vw - 24px));
}

.editor-name-menu--compact {
  width: min(284px, calc(100vw - 24px));
}

.editor-name-menu__actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  margin-bottom: 4px;
}

.editor-name-menu__action {
  width: 28px;
  min-width: 28px;
  height: 28px;
  border-radius: 50%;
  color: white;
}

.editor-name-menu__cancel {
  background-color: #a34b4b;
}

.editor-name-menu__input {
  padding: 7px 8px 28px;
  border: 1px solid #808080;
  border-radius: 8px;
  background-color: rgb(var(--v-theme-background));
}

.editor-name-menu--compact .editor-name-menu__input {
  padding-block: 12px 8px;
}
</style>
