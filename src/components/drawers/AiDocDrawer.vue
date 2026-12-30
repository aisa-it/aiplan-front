<template>
  <q-drawer
    :model-value="aidocStore.isMenuOpen"
    @update:model-value="(v) => aidocStore.setMenuOpen(v)"
    bordered
    :width="isMobile ? DEFAULT_WIDTH : adaptiveWidth"
    :breakpoint="760"
    class="issue-side-drawer aidoc-drawer"
    @before-show="updateClientWidth"
  >
    <div ref="menuRef" class="nav-menu-bottom-bar">
      <NavMenuAIDocs
        data-id="favorites"
        class="draggable-item"
        filterBy="favorites"
        @updateFavoriteState="updateFavoriteState"
      />
      <NavMenuAIDocs
        ref="docsMenu"
        data-id="docs"
        class="draggable-item"
        filterBy="docs"
      />
    </div>
    <div
      v-show="!isMobile"
      class="handle-resize"
      @pointerdown="onPointerDown"
    ></div>
  </q-drawer>
</template>

<script setup lang="ts">
// Меню документов АИДока. Живёт в MainLayout рядом с основным меню, а не в
// странице: так оно появляется в одном кадре с шапкой и гирляндой и не
// пересоздаётся при переходе между документами.
import { computed, onMounted, ref, watch } from 'vue';
import { Screen, useQuasar } from 'quasar';
import { useRoute } from 'vue-router';
import { useAiDocStore } from 'src/stores/aidoc-store';
import NavMenuAIDocs from 'src/components/menu/NavMenuAIDocs.vue';
import { useExpansionGroupResize } from 'src/composables/useExpansionGroupResize';
import { useSortable } from 'src/composables/useSortable';
import { useDrawerResize } from 'src/composables/useDrawerResize';

const DEFAULT_WIDTH = 300;

const $q = useQuasar();
const route = useRoute();
const aidocStore = useAiDocStore();

const docsMenu = ref();
const menuRef = ref<HTMLElement | null>(null);
useExpansionGroupResize(menuRef, 'aidocMenuItemsLayout');
const { initSortable } = useSortable(menuRef, {
  draggable: '.draggable-item',
  // тянуть раздел можно только за заголовок, иначе драг перехватывает
  // выделение и клики по дереву документов
  handle: '.menu-item-header',
  filter: '.resizer',
  preventOnFilter: true,
});

// ресайз бокового меню (ручка у правой кромки дровера)
const clientWidth = ref(document.documentElement.clientWidth);
const isMobile = computed(() => $q.platform.is.mobile && Screen.lt.md);
const minWidth = computed(() => DEFAULT_WIDTH);
const maxWidth = computed(() =>
  isMobile.value ? DEFAULT_WIDTH : clientWidth.value / 2,
);
const { adaptiveWidth, onPointerDown, updateClientWidth } = useDrawerResize(
  minWidth,
  maxWidth,
  clientWidth,
  'aidocSidebarWidth',
  'left',
);

// при навигации (выбор документа и т.п.) закрываем меню на мобильных;
// на десктопе меню не должно закрываться само
watch(
  () => route.path,
  () => {
    if (Screen.lt.md) aidocStore.setMenuOpen(false);
  },
);

const updateFavoriteState = (id: string, state: boolean) => {
  docsMenu.value?.setFavoriteState(id, state);
};

onMounted(initSortable);
</script>

<style lang="scss" scoped>
.issue-side-drawer {
  @media screen and (max-width: 760px) {
    width: 90% !important;
  }
}

.handle-resize {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 0;
  width: 6px;
  cursor: col-resize;
  user-select: none;
  touch-action: none;
}

.nav-menu-bottom-bar {
  height: 100% !important;
}

:deep(.q-drawer) {
  position: fixed;
  top: 50px;
  margin-right: 10px !important;
  background: none;

  // на мобильных дровер на всю высоту, без отступа под шапку (как в обычном меню)
  @media screen and (max-width: 1319px) {
    top: 0;
  }
}
</style>
