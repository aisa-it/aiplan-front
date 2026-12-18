<template>
  <v-autocomplete
    v-model:menu="menu"
    v-model:search="search"
    :model-value="selected"
    :items="options"
    :item-title="title"
    :label="label"
    :placeholder="menu ? t('common.actions.search') : undefined"
    :loading="isLoading || saving"
    :disabled="disabled"
    :readonly="saving"
    item-value="id"
    variant="underlined"
    density="compact"
    hide-details
    multiple
    :clearable="!disabled && !saving"
    no-filter
    return-object
    @update:model-value="selected = $event ?? []"
  >
    <template #selection="{ index }">
      <span v-if="index === 0" class="truncate" :title="selectedLabel">
        <template v-for="(user, position) in sortedSelected" :key="user.id">
          <span v-if="isCurrentUser(user)" class="text-primary font-medium">{{ t('projectSettings.control.you') }}</span>
          <template v-else>{{ title(user) }}</template>
          <template v-if="position < sortedSelected.length - 1">, </template>
        </template>
      </span>
    </template>
    <template #prepend-item>
      <v-list-item
        v-if="pinnedUser"
        class="workspace-watchers-self"
        density="compact"
        role="option"
        :title="title(pinnedUser)"
        :value="pinnedUser.id"
        :aria-selected="pinnedUserSelected"
        :active="pinnedUserSelected"
        :disabled="disabled || saving"
        @click="togglePinnedUser"
      >
        <template #prepend>
          <span class="me-2 inline-flex" @click.stop>
            <UserAvatarMenu :user="pinnedUser" :is-show-popup-middle="false" />
          </span>
        </template>
      </v-list-item>
    </template>
    <template #item="{ item, props: option }">
      <v-list-item v-bind="option" density="compact">
        <template #prepend>
          <span class="me-2 inline-flex" @click.stop>
            <UserAvatarMenu :user="item" :is-show-popup-middle="false" />
          </span>
        </template>
      </v-list-item>
    </template>
    <template #no-data>
      <v-list-item v-if="!pinnedUser && !hasMore && !loadFailed" :title="t(isLoading ? 'common.states.loading' : 'projectSettings.control.noUsers')" />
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

const props = defineProps<{
  workspaceSlug: string;
  label: string;
  currentUser?: DtoUserLight | null;
  nameForUser?: (user: DtoUserLight) => string;
  orderBy?: 'id';
  disabled?: boolean;
  saving?: boolean;
}>();
const selected = defineModel<DtoUserLight[]>({ required: true });
const { t } = useI18n();
const title = (user: DtoUserLight) => props.nameForUser?.(user) ||
  getUserName(user, false) || user.username || user.email || t('projectSettings.control.noMember');
const isCurrentUser = (user: DtoUserLight) => !!props.currentUser?.id && user.id === props.currentUser.id;
const sortedSelected = computed(() => [
  ...selected.value.filter(isCurrentUser),
  ...selected.value.filter((user) => !isCurrentUser(user)),
]);
const selectedLabel = computed(() => sortedSelected.value
  .map((user) => isCurrentUser(user) ? t('projectSettings.control.you') : title(user))
  .join(', '));

const load = computed(() => {
  const { workspaceSlug, orderBy } = props;
  return async (query: string, offset: number, signal: AbortSignal) => {
    const limit = 15;
    const { data } = await workspaceApi.getWorkspaceMemberList(
      workspaceSlug, {
        offset,
        limit,
        search_query: query || undefined,
        order_by: orderBy,
        desc: orderBy ? false : undefined,
      }, { signal },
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
const pinnedUser = computed(() => {
  const user = props.currentUser;
  if (user?.id && user.is_active !== false && !search.value?.trim()) return user;
});
const pinnedUserSelected = computed(() => selected.value.some(isCurrentUser));

const options = computed(() => {
  if (search.value?.trim()) return items.value;
  const pinnedId = pinnedUser.value?.id;
  const users = [...items.value, ...selected.value].filter((user) => !pinnedId || user.id !== pinnedId);
  return [...new Map(users.map((user) => [user.id, user])).values()];
});

function togglePinnedUser() {
  const user = pinnedUser.value;
  if (!user || props.disabled || props.saving) return;
  selected.value = pinnedUserSelected.value
    ? selected.value.filter((option) => option.id !== user.id)
    : [...selected.value, user];
}

function loadVisiblePage(visible: boolean) {
  if (visible && menu.value) loadMore();
}
</script>

<style scoped>
.workspace-watchers-self {
  position: sticky;
  top: 0;
  z-index: 1;
  background-color: rgb(var(--v-theme-surface));
  border-bottom: 1px solid rgb(var(--v-theme-border));
}
</style>
