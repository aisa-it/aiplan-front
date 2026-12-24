<template>
  <v-dialog
    v-model="open"
    class="release-notes-dialog"
    :aria-labelledby="titleId"
    @after-leave="restoreFocus"
  >
    <v-card ref="dialogCard" class="release-notes-card">
      <header class="release-notes-toolbar">
        <v-btn
          icon
          variant="text"
          color="text"
          size="small"
          :disabled="!notes.length"
          :aria-label="t('releaseNotes.versions')"
          :aria-expanded="drawerVisible"
          :aria-controls="drawerVisible ? drawerId : undefined"
          @click="drawerOpen = !drawerOpen"
        >
          <MenuIcon :width="18" :height="18" />
        </v-btn>
        <h2 :id="titleId" class="release-notes-title">{{ t('releaseNotes.title') }}</h2>
        <v-btn icon variant="text" color="text" size="small" :aria-label="t('common.actions.close')" @click="open = false">
          <CloseIcon />
        </v-btn>
      </header>

      <div class="release-notes-layout" :class="{ 'release-notes-layout--narrow': narrow }">
        <button
          v-if="narrow && drawerVisible"
          type="button"
          class="release-notes-scrim"
          tabindex="-1"
          aria-hidden="true"
          @click="drawerOpen = false"
        />
        <nav v-if="drawerVisible" :id="drawerId" class="release-notes-drawer" :aria-label="t('releaseNotes.versions')">
          <button
            v-for="(note, index) in notes"
            :key="note.id ?? index"
            type="button"
            class="release-notes-item"
            :aria-current="index === activeIndex ? 'true' : undefined"
            @click="selectNote(index)"
          >
            {{ versionLabel(note.tag_name) }}
          </button>
        </nav>

        <div ref="readingPane" class="release-notes-reading" :inert="narrow && drawerVisible" tabindex="-1">
          <div v-if="loadState === 'loading'" class="release-notes-state">
            <DefaultLoader :aria-label="t('common.states.loading')" />
          </div>
          <div v-else-if="loadState === 'error'" class="release-notes-state" role="alert">
            <p>{{ t('releaseNotes.loadError') }}</p>
            <v-btn variant="outlined" color="primary" @click="emit('retry')">
              {{ t('releaseNotes.retry') }}
            </v-btn>
          </div>
          <section v-else class="release-notes-article">
            <h3 class="release-notes-heading">
              {{ activeNote ? versionLabel(activeNote.tag_name) : t('releaseNotes.empty') }}
            </h3>
            <EditorTipTap
              v-if="activeNote"
              :model-value="activeNote.body ?? ''"
              editor-id="release-note-preview"
              :can-edit="false"
              :show-actions="false"
              :excluded-tabs="['drawio', 'mermaid']"
              read-only-editor
              disable-images
              plain
            />
          </section>
        </div>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { DtoReleaseNoteLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useElementSize } from '@vueuse/core';
import { computed, nextTick, ref, useId, watch } from 'vue';
import { useDisplay } from 'vuetify';
import { useI18n } from 'vue-i18n';
import MenuIcon from '@/components/icons/MenuIcon.vue';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { EditorTipTap } from '@/modules/editor';
import type { ReleaseNotesLoadState } from '../composables/useReleaseNotes';

const props = defineProps<{
  activator?: HTMLElement;
  notes: DtoReleaseNoteLight[];
  loadState: ReleaseNotesLoadState;
}>();
const emit = defineEmits<{ retry: [] }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const titleId = useId();
const drawerId = useId();
const dialogCard = ref<HTMLElement>();
const readingPane = ref<HTMLElement>();
const { width: dialogWidth } = useElementSize(dialogCard);
const { width: viewportWidth } = useDisplay();
const narrow = computed(() => (dialogWidth.value || viewportWidth.value) <= 780);
const drawerOpen = ref(!narrow.value);
const drawerVisible = computed(() => drawerOpen.value && !!props.notes.length);
const activeIndex = ref(0);
const activeNote = computed(() => props.notes[activeIndex.value]);

watch([open, narrow], ([isOpen, isNarrow]) => {
  if (isOpen) drawerOpen.value = !isNarrow;
});

watch([open, () => props.notes], () => { activeIndex.value = 0; });
watch(activeNote, () => { readingPane.value?.scrollTo(0, 0); });

function versionLabel(tag?: string) {
  return t('releaseNotes.version', { version: tag?.replace(/^v/, '') ?? '' });
}

function restoreFocus() {
  if (!open.value) props.activator?.focus({ preventScroll: true });
}

function selectNote(index: number) {
  activeIndex.value = index;
  if (narrow.value) {
    drawerOpen.value = false;
    void nextTick(() => readingPane.value?.focus({ preventScroll: true }));
  }
}
</script>

<style scoped>
.release-notes-dialog :deep(.v-overlay__content) {
  width: calc(100vw - 425px);
  height: 90dvh;
}

.release-notes-card.v-card {
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 12px;
  overflow: hidden;
}

.release-notes-toolbar {
  display: flex;
  flex: 0 0 50px;
  align-items: center;
  gap: 12px;
  padding-inline: 8px;
  border-bottom: 1px solid rgb(var(--v-theme-border));
}

.release-notes-title {
  flex: 1;
  min-width: 0;
  font-size: 21px;
  font-weight: 500;
}

.release-notes-layout {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
}

.release-notes-drawer {
  flex: 0 0 200px;
  width: 200px;
  overflow: auto;
  border-inline-end: 1px solid rgb(var(--v-theme-border));
  background: rgb(var(--v-theme-surface));
}

.release-notes-layout--narrow .release-notes-drawer {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 2;
}

.release-notes-scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: rgba(0, 0, 0, 0.35);
}

.release-notes-item {
  display: block;
  width: 100%;
  min-height: 48px;
  padding: 8px 16px;
  text-align: start;
  overflow-wrap: anywhere;
}

.release-notes-item:hover,
.release-notes-item[aria-current] {
  color: rgb(var(--v-theme-primary));
}

.release-notes-reading {
  flex: 1;
  min-width: 0;
  overflow: auto;
}

.release-notes-reading:focus {
  outline: none;
}

.release-notes-state {
  display: grid;
  min-height: 100%;
  place-content: center;
  justify-items: center;
  gap: 12px;
  padding: 16px;
}

.release-notes-article {
  padding: 16px;
  overflow-wrap: anywhere;
}

.release-notes-heading {
  margin-bottom: 16px;
  font-size: 34px;
  font-weight: 400;
  line-height: 1.18;
}

@media (max-width: 1000px) {
  .release-notes-dialog :deep(.v-overlay__content) { width: calc(100vw - 125px); }
}

@media (max-width: 600px) {
  .release-notes-dialog :deep(.v-overlay__content) {
    width: calc(100vw - 25px);
    max-width: calc(100vw - 25px);
    margin-inline: 0;
  }

  .release-notes-title { font-size: 18px; }
  .release-notes-heading { font-size: 24px; }
}
</style>
