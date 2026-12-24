<template>
  <v-btn
    ref="trigger"
    :icon="!label"
    variant="text"
    color="icon"
    :ripple="false"
    :class="label ? 'header-menu-action' : 'header-icon-btn'"
    data-tour="search"
    :aria-label="label || t('searchIssues.search')"
    aria-haspopup="dialog"
    @click.stop="open = true"
  >
    <SearchIcon />
    {{ label }}
  </v-btn>
  <SearchIssuesDialog
    v-if="open"
    :workspace-slug="workspaceSlug"
    :workspace-id="workspaceId"
    :entry="entry"
    @close="close"
    @entry-consumed="finishEntry"
    @aql-address="setAqlInAddress"
  />
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, shallowRef, watch } from 'vue';
import { useEventListener } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter, type LocationQueryRaw, type RouteLocationNormalizedLoaded } from 'vue-router';
import { useI18n } from 'vue-i18n';
import SearchIcon from '@/components/icons/SearchIcon.vue';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { getPendingProgrammaticNavigation, getPendingRouteLoad } from '@/router/guards/route-load';
import { getStringParam } from '@/utils/object';
import { SEARCH_FILTER_QUERY, readSearchEntry, type SearchEntry } from '@/modules/search-issues/model/search-entry';

defineProps<{ label?: string }>();

const SearchIssuesDialog = defineAsyncComponent(
  () => import('@/modules/search-issues/components/SearchIssuesDialog.vue'),
);
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { workspaceInfo } = storeToRefs(useWorkspaceStore());
const workspaceSlug = computed(() => getStringParam(route.params.workspace) || undefined);
const workspaceId = computed(() => workspaceInfo.value?.slug === workspaceSlug.value ? workspaceInfo.value?.id : undefined);
const open = ref(false);
const trigger = ref<{ $el: HTMLElement }>();
const entry = shallowRef<SearchEntry>();

interface SearchAddressUpdate {
  fullPath: string;
  consumingFilter: boolean;
  navigation?: symbol;
}

let addressUpdate: SearchAddressUpdate | undefined;
let deferredAql: { route: RouteLocationNormalizedLoaded; aql?: string } | undefined;

const replaceSearchQuery = async (query: LocationQueryRaw, consumingFilter = false) => {
  const location = { path: route.path, query, hash: route.hash };
  const update: SearchAddressUpdate = { fullPath: router.resolve(location).fullPath, consumingFilter };
  if (!addressUpdate && update.fullPath === route.fullPath) return true;

  addressUpdate = update;
  try {
    const navigation = router.replace(location);
    update.navigation = getPendingProgrammaticNavigation();
    const failure = await navigation;
    return !failure && addressUpdate === update && route.fullPath === update.fullPath;
  } catch {
    // The router reports navigation errors through onError.
    return false;
  } finally {
    if (addressUpdate === update) addressUpdate = undefined;
  }
};

const setAqlInAddress = (aql?: string) => {
  if (aql !== undefined && !open.value) return;
  if (route.query[SEARCH_FILTER_QUERY] || addressUpdate?.consumingFilter || entry.value?.kind === 'filter') return;

  const currentRoute = router.currentRoute.value;
  const pendingNavigation = getPendingProgrammaticNavigation();
  const pendingRoute = getPendingRouteLoad();
  if (
    (pendingNavigation && pendingNavigation !== addressUpdate?.navigation) ||
    (pendingRoute && pendingRoute.fullPath !== addressUpdate?.fullPath) ||
    router.options.history.location !== currentRoute.fullPath
  ) {
    deferredAql = { route: currentRoute, aql };
    return;
  }

  deferredAql = undefined;
  const query = { ...route.query };
  if (aql === undefined) delete query.aql;
  else query.aql = aql;
  return replaceSearchQuery(query);
};

const flushDeferredAql = () => {
  const update = deferredAql;
  if (!update) return;
  if (update.route !== router.currentRoute.value) {
    deferredAql = undefined;
    return;
  }
  return setAqlInAddress(update.aql);
};

watch([getPendingProgrammaticNavigation, getPendingRouteLoad], ([navigation, routeLoad]) => {
  if (!navigation && !routeLoad) return flushDeferredAql();
});
// After a rejected Back/Forward, the browser restores the history entry asynchronously.
useEventListener(window, 'popstate', flushDeferredAql);

const finishEntry = () => {
  entry.value = undefined;
};
const close = async () => {
  finishEntry();
  open.value = false;
  void nextTick(() => trigger.value?.$el.focus());
  await setAqlInAddress();
};
watch(() => route.fullPath, async (fullPath) => {
  // Only external navigation should feed an entry back into the dialog.
  if (addressUpdate?.fullPath === fullPath) return;
  addressUpdate = undefined;

  const incoming = readSearchEntry(route.query);
  if (incoming?.kind === 'filter') {
    const query = { ...route.query };
    delete query[SEARCH_FILTER_QUERY];
    if (!await replaceSearchQuery(query, true)) return;
  }

  entry.value = incoming;
  if (incoming) open.value = true;
}, { immediate: true, flush: 'sync' });
</script>
