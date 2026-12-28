<template>
  <ul class="aidoc-document-list">
    <li v-for="doc in entries" :key="doc.id">
      <div
        class="aidoc-document-row"
        :class="{
          'aidoc-document-row--active': doc.id === selectedId,
          'aidoc-document-row--branch': !flat && doc.hasChildren,
          'aidoc-document-row--leaf': !flat && !doc.hasChildren,
        }"
      >
        <button
          v-if="!flat && doc.hasChildren"
          type="button"
          class="aidoc-row-button aidoc-document-expand"
          :aria-expanded="expanded.has(doc.id)"
          :aria-label="doc.title"
          @click="documents.toggleChildren(doc.id)"
        >
          <span class="material-symbols-rounded" aria-hidden="true">
            {{ expanded.has(doc.id) ? 'expand_more' : 'chevron_right' }}
          </span>
        </button>
        <RouterLink
          class="aidoc-document-link"
          :to="aidocDocumentRoute(workspace, doc.path)"
          :title="doc.title"
          :aria-current="doc.id === selectedId ? 'page' : undefined"
          @click="emit('navigate')"
        >{{ doc.title }}</RouterLink>
        <button
          type="button"
          class="aidoc-row-button aidoc-favorite"
          :class="{ 'aidoc-favorite--selected': favoriteIds.has(doc.id) }"
          :aria-pressed="favoriteIds.has(doc.id)"
          :aria-label="favoriteLabel(doc.id)"
          :disabled="favoritesState !== 'ready' || pendingFavorites.has(doc.id)"
          @click="documents.toggleFavorite(doc)"
        >
          <StarIcon :width="16" :height="16" :filled="favoriteIds.has(doc.id)" color="currentColor" aria-hidden="true" />
          <v-tooltip activator="parent" location="bottom" :open-delay="0" :text="favoriteLabel(doc.id)" />
        </button>
        <AidocActionsMenu
          kind="document"
          @copy-link="documents.copyLink(doc)"
          @open-watchers="emit('open-watchers', doc.id)"
          @open-access-rights="emit('open-access-rights', doc.id)"
        />
      </div>
      <template v-if="!flat && expanded.has(doc.id)">
        <div v-if="loadingChildren.has(doc.id)" class="aidoc-child-status">
          <DefaultLoader :size="16" :width="2" :aria-label="t('aidoc.loading')" />
        </div>
        <div v-else-if="failedChildren.has(doc.id)" class="aidoc-child-status">
          <v-btn variant="text" size="small" @click="documents.loadChildren(doc.id)">
            {{ t('aidoc.retry') }}
          </v-btn>
        </div>
        <AidocDocumentList
          v-else-if="children.get(doc.id)?.length"
          class="aidoc-document-list--nested"
          :entries="children.get(doc.id) ?? []"
          :workspace="workspace"
          :documents="documents"
          @navigate="emit('navigate')"
          @open-watchers="emit('open-watchers', $event)"
          @open-access-rights="emit('open-access-rights', $event)"
        />
      </template>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import StarIcon from '@/components/icons/StarIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { aidocDocumentRoute } from '../model/aidoc-route';
import type { AidocDocuments, AidocEntry } from '../composables/useAidocDocuments';
import AidocActionsMenu from './AidocActionsMenu.vue';

const props = defineProps<{
  entries: AidocEntry[];
  documents: AidocDocuments;
  workspace: string;
  flat?: boolean;
}>();
const emit = defineEmits<{
  navigate: [];
  'open-watchers': [docId: string];
  'open-access-rights': [docId: string];
}>();
const { t } = useI18n();
const {
  favoriteIds, favoritesState, pendingFavorites, expanded, children,
  selectedId, loadingChildren, failedChildren,
} = props.documents;

function favoriteLabel(id: string) {
  return t(favoriteIds.value.has(id) ? 'aidoc.removeFavorite' : 'aidoc.addFavorite');
}
</script>

<style scoped>
.aidoc-document-list { margin: 0; padding: 0; list-style: none; }
.aidoc-document-list--nested { padding-inline-start: 16px; }
.aidoc-document-row {
  display: flex;
  align-items: center;
  min-height: 32px;
  padding-inline: 8px 12px;
}
.aidoc-document-row--branch { padding-inline-start: 4px; }
.aidoc-document-row--leaf { padding-inline-start: 12px; }
.aidoc-document-row:hover { background: rgba(var(--v-theme-primary), .08); }
.aidoc-document-row--active { color: rgb(var(--v-theme-primary)); background: rgba(var(--v-theme-primary), .08); }
.aidoc-document-link {
  flex: 1;
  min-width: 0;
  padding: 6px 2px;
  color: inherit;
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aidoc-row-button {
  display: grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 24px;
  color: inherit;
}
.aidoc-document-expand { width: 16px; }
.aidoc-document-expand .material-symbols-rounded { font-size: 15px; }
.aidoc-favorite--selected { color: #f2994a; }
.aidoc-favorite:disabled { opacity: .48; }
.aidoc-child-status { padding: 4px 16px; }
@media (hover: hover) {
  .aidoc-document-row:not(:hover):not(:focus-within) .aidoc-favorite:not(.aidoc-favorite--selected) {
    opacity: 0;
  }
}
</style>
