<template>
  <v-btn
    ref="trigger"
    icon
    variant="text"
    color="icon"
    :ripple="false"
    class="header-icon-btn"
    data-tour="search"
    :aria-label="t('searchIssues.search')"
    aria-haspopup="dialog"
    @click="open = true"
  ><SearchIcon /></v-btn>
  <SearchIssuesDialog
    v-if="open"
    :workspace-slug="workspaceSlug"
    :workspace-id="workspaceId"
    :entry="entry"
    @close="close"
    @entry-consumed="finishEntry"
  />
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, shallowRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import SearchIcon from '@/components/icons/SearchIcon.vue';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { getStringParam } from '@/utils/object';
import { setAqlInAddress } from '@/modules/search-issues/model/search-links';
import { SEARCH_FILTER_QUERY, readSearchEntry, type SearchEntry } from '@/modules/search-issues/model/search-entry';

const SearchIssuesDialog = defineAsyncComponent(
  () => import('@/modules/search-issues/components/SearchIssuesDialog.vue'),
);
const { t } = useI18n();
const route = useRoute();
const { workspaceInfo } = storeToRefs(useWorkspaceStore());
const workspaceSlug = computed(() => getStringParam(route.params.workspace) || undefined);
const workspaceId = computed(() => workspaceInfo.value?.slug === workspaceSlug.value ? workspaceInfo.value?.id : undefined);
const open = ref(false);
const trigger = ref<{ $el: HTMLElement }>();
const entry = shallowRef<SearchEntry>();

const finishEntry = () => {
  if (entry.value?.kind === 'filter') {
    const url = new URL(window.location.href);
    if (url.searchParams.get(SEARCH_FILTER_QUERY) === entry.value.id) {
      url.searchParams.delete(SEARCH_FILTER_QUERY);
      window.history.replaceState(window.history.state, '', url);
    }
  }
  entry.value = undefined;
};
const close = () => {
  finishEntry();
  setAqlInAddress();
  open.value = false;
  void nextTick(() => trigger.value?.$el.focus());
};
watch(() => route.fullPath, () => {
  entry.value = readSearchEntry(route.query);
  if (entry.value) open.value = true;
}, { immediate: true });
</script>
