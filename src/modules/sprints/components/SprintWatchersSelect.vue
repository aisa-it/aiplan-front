<template>
  <v-autocomplete
    v-model:menu="menu"
    v-model:search="search"
    :model-value="selected"
    :items="options"
    :item-title="title"
    :label="t('sprints.editor.selectWatcher')"
    :placeholder="menu ? t('common.actions.search') : undefined"
    :loading="isLoading"
    item-value="id"
    variant="underlined"
    density="compact"
    hide-details
    multiple
    clearable
    no-filter
    return-object
    @update:model-value="selected = $event ?? []"
  >
    <template #selection="{ index }">
      <span v-if="index === 0" class="truncate" :title="selectedLabel">{{ selectedLabel }}</span>
    </template>
    <template #item="{ item, props: option }">
      <v-list-item v-bind="option" density="compact">
        <template #prepend>
          <span class="pointer-events-none me-2 inline-flex">
            <UserAvatarMenu :user="item" size="small" :is-show-popup-middle="false" />
          </span>
        </template>
      </v-list-item>
    </template>
    <template #no-data>
      <v-list-item v-if="!hasMore && !loadFailed" :title="t(isLoading ? 'common.states.loading' : 'projectSettings.control.noUsers')" />
    </template>
    <template #append-item>
      <div v-if="hasMore && !isLoading && !loadFailed" v-intersect="loadVisiblePage" class="h-px" aria-hidden="true" />
    </template>
    <template #menu-footer>
      <div v-if="loadFailed" class="flex flex-wrap items-center justify-between gap-2 px-4 py-1">
        <span role="status">{{ t('projectSettings.control.loadFailed') }}</span>
        <v-btn variant="text" color="primary" :loading="isLoading" @mousedown.prevent @click="retry">
          {{ t('issues.groups.retry') }}
        </v-btn>
      </div>
    </template>
  </v-autocomplete>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoUserLight, DtoWorkspaceMemberLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { usePagedOptionSearch } from '@/composables/usePagedOptionSearch';
import { workspaceApi } from '@/services/clients';
import { getUserName } from '@/utils/helpers';

const props = defineProps<{ workspaceSlug: string }>();
const selected = defineModel<DtoUserLight[]>({ required: true });
const { t } = useI18n();
const title = (user: DtoUserLight) => getUserName(user, false) || user.username || user.email || t('sprints.editor.noWatcher');
const selectedLabel = computed(() => selected.value.map(title).join(', '));

const load = computed(() => {
  const { workspaceSlug } = props;
  return async (query: string, offset: number, signal: AbortSignal) => {
    const limit = 15;
    const { data } = await workspaceApi.getWorkspaceMemberList(
      workspaceSlug, { offset, limit, search_query: query || undefined }, { signal },
    );
    const members: DtoWorkspaceMemberLight[] = data.result ?? [];
    const self: DtoUserLight | undefined = offset === 0 && !query ? data.my_entity?.member : undefined;
    const users = [self, ...members.map(({ member }) => member)];
    const next = offset + members.length;
    return {
      items: users.filter((user): user is DtoUserLight => Boolean(user?.id && user.is_active)),
      nextOffset: members.length && (data.count === undefined ? members.length === limit : next < data.count) ? next : undefined,
    };
  };
});

const { menu, search, items, isLoading, hasMore, loadMore, loadFailed, retry } = usePagedOptionSearch(load);
const options = computed(() => {
  if (search.value?.trim()) return items.value;
  return [...new Map([...items.value, ...selected.value].map((user) => [user.id, user])).values()];
});

function loadVisiblePage(visible: boolean) {
  if (visible && menu.value) loadMore();
}
</script>
