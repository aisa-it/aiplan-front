<template>
  <ul
    ref="list"
    class="aidoc-hierarchy-list"
    :class="{ 'aidoc-hierarchy-list--root': !parentId }"
    :data-parent-id="parentId"
  >
    <li v-for="entry in entries" :key="entry.id" class="aidoc-hierarchy-item" :data-doc-id="entry.id">
      <button
        v-if="hierarchy.hasChildren(entry)"
        type="button"
        class="aidoc-hierarchy-row aidoc-hierarchy-toggle"
        :disabled="saving"
        :aria-expanded="expanded.has(entry.id)"
        @click="hierarchy.toggle(entry.id)"
      >
        <span class="material-symbols-rounded aidoc-hierarchy-marker" aria-hidden="true">
          {{ expanded.has(entry.id) ? 'expand_more' : 'chevron_right' }}
        </span>
        <span class="aidoc-hierarchy-title" :title="entry.title">{{ entry.title }}</span>
      </button>
      <div v-else class="aidoc-hierarchy-row">
        <span class="aidoc-hierarchy-marker aidoc-hierarchy-dot" aria-hidden="true" />
        <span class="aidoc-hierarchy-title" :title="entry.title">{{ entry.title }}</span>
      </div>

      <div v-if="expanded.has(entry.id) && loadingChildren.has(entry.id)" class="aidoc-hierarchy-branch-status">
        <DefaultLoader :size="16" :width="2" :aria-label="t('aidoc.loading')" />
      </div>
      <v-btn
        v-else-if="expanded.has(entry.id) && failedChildren.has(entry.id)"
        variant="text"
        color="primary"
        size="small"
        class="aidoc-hierarchy-branch-status"
        :disabled="saving"
        @click="hierarchy.loadChildren(entry.id)"
      >{{ t('aidoc.retry') }}</v-btn>
      <AidocHierarchyList
        v-else-if="!hierarchy.hasChildren(entry) || (expanded.has(entry.id) && children.has(entry.id))"
        :hierarchy="hierarchy"
        :group="group"
        :parent-id="entry.id"
      />
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Sortable, { type SortableEvent } from 'sortablejs';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import type { AidocHierarchy } from '../composables/useAidocHierarchy';

const props = defineProps<{ hierarchy: AidocHierarchy; group: string; parentId?: string }>();
const { t } = useI18n();
const { roots, children, expanded, loadingChildren, failedChildren, saving } = props.hierarchy;
const entries = computed(() => props.parentId ? children.get(props.parentId) ?? [] : roots.value);
const list = ref<HTMLElement | null>(null);

watch(list, (element, _, onCleanup) => {
  if (!element) return;
  const sortable = Sortable.create(element, {
    group: props.group,
    draggable: '.aidoc-hierarchy-item',
    handle: '.aidoc-hierarchy-row',
    animation: 150,
    forceFallback: true,
    fallbackOnBody: true,
    fallbackTolerance: 5,
    delay: 300,
    delayOnTouchOnly: true,
    touchStartThreshold: 5,
    emptyInsertThreshold: 10,
    swapThreshold: 0.65,
    ghostClass: 'aidoc-hierarchy-ghost',
    fallbackClass: 'aidoc-hierarchy-fallback',
    disabled: saving.value,
    onMove: ({ dragged, to }) => !dragged.contains(to),
    onEnd,
  });
  const stop = watch(saving, (disabled) => sortable.option('disabled', disabled));
  onCleanup(() => {
    stop();
    sortable.destroy();
  });
}, { flush: 'post', immediate: true });

function onEnd(event: SortableEvent) {
  const { item, from, to, oldIndex, newIndex } = event;
  if (oldIndex === undefined || newIndex === undefined || (from === to && oldIndex === newIndex)) return;
  // Restore the original DOM before Vue reconciles the updated lists.
  item.remove();
  from.insertBefore(item, from.children[oldIndex] ?? null);

  const id = item.dataset.docId;
  if (id) props.hierarchy.move(id, from.dataset.parentId, to.dataset.parentId, newIndex);
}
</script>

<style scoped>
.aidoc-hierarchy-list {
  min-height: 4px;
  margin: 0 0 0 16px;
  padding: 0;
  list-style: none;
}

.aidoc-hierarchy-list--root {
  max-height: 50vh;
  margin: 0;
  padding-bottom: 24px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}

.aidoc-hierarchy-row {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 28px;
  padding: 0 8px;
  gap: 12px;
  text-align: start;
  user-select: none;
  cursor: grab;
}

.aidoc-hierarchy-row:hover,
.aidoc-hierarchy-row:focus-visible {
  background: rgba(var(--v-theme-on-background), var(--v-hover-opacity));
}

.aidoc-hierarchy-row:active { cursor: grabbing; }
.aidoc-hierarchy-row:disabled { cursor: default; }

.aidoc-hierarchy-marker {
  display: grid;
  place-items: center;
  flex: 0 0 24px;
  font-size: 18px;
  color: rgb(var(--v-theme-icon));
}

.aidoc-hierarchy-dot::after {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  opacity: .5;
  content: '';
}

.aidoc-hierarchy-title {
  min-width: 0;
  max-width: 480px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.aidoc-hierarchy-branch-status { margin-inline-start: 24px; }
.aidoc-hierarchy-ghost { opacity: .5; border-top: 2px solid rgb(var(--v-theme-primary)); }
.aidoc-hierarchy-fallback { z-index: 9999 !important; }
</style>
