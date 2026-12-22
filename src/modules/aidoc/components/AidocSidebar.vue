<template>
  <v-navigation-drawer
    v-model="open"
    :mobile="temporary"
    :width="temporary ? 300 : sidebarWidth"
    disable-resize-watcher
    disable-route-watcher
    color="background"
    class="aidoc-sidebar"
    :class="{
      'aidoc-sidebar--mobile': temporary,
      'main-sidebar--resizing': isWidthResizing,
      'main-sidebar--resizing-height': isHeightResizing,
    }"
    :aria-label="t('aidoc.title')"
    :inert="!open"
  >
    <div ref="sidebarMain" class="aidoc-sidebar-main">
      <section
        v-for="(section, index) in sections"
        :key="section"
        :data-sidebar-section="section"
        class="sidebar-section"
        :class="{ 'sidebar-section--open': expandedSections[section] }"
        :style="{ '--aidoc-section-grow': expandedSections[section] ? weights[section] : 0 }"
      >
        <div
          v-if="!temporary && index > 0 && expandedSections[section] && expandedSections[sections[index - 1]]"
          class="sidebar-height-handle"
          @pointerdown.stop="startHeightResize($event, section, sections[index - 1])"
        />
        <div class="sidebar-section-header" @click="toggleSection(section)">
          <StarIcon v-if="section === 'favorites'" filled color="#f2994a" aria-hidden="true" />
          <DocumentIcon v-else aria-hidden="true" />
          <span class="sidebar-section-title">{{ t(section === 'favorites' ? 'aidoc.favorites' : 'aidoc.documents') }}</span>
          <AidocActionsMenu
            :kind="section"
            @open-notifications="emit('open-notifications')"
            @open-hierarchy="emit('open-hierarchy')"
          />
          <button
            type="button"
            class="aidoc-section-toggle"
            :aria-label="t(section === 'favorites' ? 'aidoc.favorites' : 'aidoc.documents')"
            :aria-controls="'aidoc-section-' + section"
            :aria-expanded="expandedSections[section]"
          >
            <span
              class="material-symbols-rounded sidebar-chevron"
              :class="{ 'sidebar-chevron--open': expandedSections[section] }"
              aria-hidden="true"
            >expand_more</span>
          </button>
        </div>
        <div
          :id="'aidoc-section-' + section"
          class="sidebar-section-content"
          :class="{ 'sidebar-section-content--closed': !expandedSections[section] }"
          :inert="!expandedSections[section]"
        >
          <div v-if="states[section] === 'loading'" class="aidoc-section-status">
            <DefaultLoader :size="20" :width="2" :aria-label="t('aidoc.loading')" />
          </div>
          <div v-else-if="states[section] === 'error'" class="aidoc-section-status">
            <v-btn size="small" variant="text" @click="reload[section]()">{{ t('aidoc.retry') }}</v-btn>
          </div>
          <AidocDocumentList
            v-else
            :entries="entries[section]"
            :documents="documents"
            :workspace="workspace"
            :flat="section === 'favorites'"
            @navigate="closeOnMobile"
            @open-watchers="emit('open-watchers', $event)"
            @open-access-rights="emit('open-access-rights', $event)"
          />
        </div>
      </section>
    </div>
    <div v-if="!temporary" class="aidoc-sidebar-width-handle" @pointerdown="startWidthResize" />
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useLocalStorage } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import StarIcon from '@/components/icons/StarIcon.vue';
import DocumentIcon from '@/components/icons/DocumentIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { useSidebarResize } from '@/components/sidebar/composables/useSidebarResize';
import { useSidebarSortable } from '@/components/sidebar/composables/useSidebarSortable';
import type { AidocDocuments } from '../composables/useAidocDocuments';
import { useAidocDrawer } from '../composables/useAidocDrawer';
import AidocActionsMenu from './AidocActionsMenu.vue';
import AidocDocumentList from './AidocDocumentList.vue';

const props = defineProps<{ workspace: string; documents: AidocDocuments }>();
const emit = defineEmits<{
  'open-notifications': [];
  'open-hierarchy': [];
  'open-watchers': [docId: string];
  'open-access-rights': [docId: string];
}>();
const { t } = useI18n();
const { open, temporary } = useAidocDrawer();
const { width: viewportWidth } = useDisplay();

const defaultOrder = ['favorites', 'docs'] as const;
type Section = typeof defaultOrder[number];

const savedOrder = useLocalStorage<Section[]>('aidocSidebarOrder', [...defaultOrder]);
const savedWidth = useLocalStorage('aidocSidebarWidth', 300);
const weights = useLocalStorage<Record<Section, number>>('aidocSidebarWeights', { favorites: 1, docs: 1 }, { mergeDefaults: true });
const desktopExpanded = useLocalStorage<Record<Section, boolean>>('aidocSidebarExpanded', { favorites: true, docs: true }, { mergeDefaults: true });
const mobileExpanded = ref<Record<Section, boolean>>({ favorites: true, docs: true });
const expandedSections = computed(() => viewportWidth.value <= 650 ? mobileExpanded.value : desktopExpanded.value);
const sections = computed(() => [...new Set([...(savedOrder.value ?? []).filter((id) => defaultOrder.includes(id)), ...defaultOrder])]);

const { roots, favorites, rootsState, favoritesState, loadRoots, loadFavorites } = props.documents;
const entries = computed(() => ({ favorites: favorites.value, docs: roots.value }));
const states = computed(() => ({ favorites: favoritesState.value, docs: rootsState.value }));
const reload = { favorites: loadFavorites, docs: loadRoots };

const sidebarWidth = ref(savedWidth.value || 300);
watch(viewportWidth, (value) => {
  if (!temporary.value) sidebarWidth.value = Math.max(300, Math.min(sidebarWidth.value, value / 2));
}, { immediate: true });

const { startWidthResize, startHeightResize, isWidthResizing, isHeightResizing } =
  useSidebarResize(sidebarWidth, viewportWidth, weights);
watch(isWidthResizing, (resizing) => {
  if (!resizing) savedWidth.value = Math.round(sidebarWidth.value);
});

const sidebarMain = ref<HTMLElement | null>(null);
const { ignoreNextClick } = useSidebarSortable(sidebarMain, computed(() => !open.value), sections, (order) => {
  savedOrder.value = order;
});

function toggleSection(section: Section) {
  if (ignoreNextClick.value) return;
  const next = !expandedSections.value[section];
  if (viewportWidth.value <= 650 && next) {
    for (const id of defaultOrder) mobileExpanded.value[id] = false;
  }
  expandedSections.value[section] = next;
}

function closeOnMobile() {
  if (temporary.value) open.value = false;
}
</script>

<style scoped src="@/components/sidebar/styles/SidebarExpandedSection.css"></style>

<style scoped>
.aidoc-sidebar { color: rgb(var(--v-theme-text)); overflow: visible; }
.aidoc-sidebar :deep(.v-navigation-drawer__content) { min-height: 0; overflow: hidden; }
.aidoc-sidebar-main { height: 100%; display: flex; flex-direction: column; overflow-y: auto; }
.aidoc-sidebar-width-handle {
  position: absolute;
  inset: 0 0 0 auto;
  width: 6px;
  cursor: col-resize;
  touch-action: none;
}
.aidoc-sidebar .sidebar-section {
  flex-basis: 0;
  border-bottom-color: rgba(var(--v-theme-border), .35);
}
.aidoc-sidebar .sidebar-section--open {
  flex-grow: var(--aidoc-section-grow) !important;
  min-height: 240px;
}
.aidoc-sidebar .sidebar-section-title { margin-inline-start: 16px; }
.aidoc-sidebar .sidebar-section-header { gap: 8px; }
.aidoc-sidebar .sidebar-section-content {
  max-height: none;
  overflow-y: auto;
  padding-inline: 14px 0;
}
.aidoc-section-toggle { display: grid; place-items: center; width: 20px; height: 24px; }
.aidoc-section-status { display: flex; justify-content: center; padding: 8px; }
.aidoc-sidebar--mobile .sidebar-section--open { min-height: 40px; }
</style>
