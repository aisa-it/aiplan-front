<template>
  <v-autocomplete
    v-model="selected"
    v-model:menu="menu"
    v-model:search="search"
    :items="items"
    :item-title="recipientName"
    :label="t('workspaceNotifications.dialog.recipients')"
    :placeholder="menu ? t('common.actions.search') : undefined"
    :disabled="disabled"
    :loading="isLoading"
    item-value="id"
    density="compact"
    clearable
    hide-details
    multiple
    no-filter
    return-object
  >
    <template #prepend-inner>
      <UserIcon :width="24" :height="24" aria-hidden="true" />
    </template>

    <template #selection="{ index }">
      <span v-if="index === 0" class="truncate" :title="selectedNames">{{ selectedNames }}</span>
    </template>

    <template #item="{ item, props: option }">
      <v-list-item v-bind="option" role="option" density="compact">
        <template #prepend>
          <UserAvatar :user="item" size="small" class="me-2" aria-hidden="true" />
        </template>
        <template #append="{ isSelected }">
          <v-checkbox-btn
            :model-value="isSelected"
            :ripple="false"
            tabindex="-1"
            aria-hidden="true"
            class="pointer-events-none"
          />
        </template>
      </v-list-item>
    </template>

    <template #no-data>
      <div v-if="isLoading" class="flex justify-center p-2" role="status" :aria-label="t('common.states.loading')">
        <DefaultLoader :size="30" />
      </div>
      <v-list-item v-else-if="!hasMore && !loadFailed" :title="t('workspaceNotifications.dialog.userNotFound')" />
    </template>

    <template #append-item>
      <div
        v-if="hasMore && !isLoading && !loadFailed"
        v-intersect="loadVisiblePage"
        class="h-px"
        aria-hidden="true"
      />
    </template>

    <template #menu-footer>
      <div v-if="loadFailed" class="flex flex-wrap items-center justify-between gap-2 px-4 py-1">
        <span role="status">{{ t('adminPanel.catalog.loadError') }}</span>
        <v-btn variant="text" color="primary" @mousedown.prevent @click="retry">
          {{ t('adminPanel.catalog.retry') }}
        </v-btn>
      </div>
    </template>
  </v-autocomplete>
</template>

<script setup lang="ts">
import type { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import UserIcon from '@/components/icons/UserIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import UserAvatar from '@/components/user-avatar/UserAvatar.vue';
import { usePagedOptionSearch } from '@/composables/usePagedOptionSearch';
import { adminPanelApi } from '@/services/clients';
import { adminUserFullName } from '../model/admin-user';

type Recipient = DtoUserLight & { id: string };

const PAGE_SIZE = 10;
const props = defineProps<{ disabled: boolean }>();
const selected = defineModel<Recipient[]>({ required: true });
const { t } = useI18n();
const selectedNames = computed(() => selected.value.map(recipientName).join(', '));

function recipientName(user: Recipient) {
  const name = adminUserFullName(user);
  const blocked = user.is_active === false ? `(${t('common.states.blocked')})` : '';
  return [name, blocked].filter(Boolean).join(' ') || user.email || t('workspaceNotifications.dialog.notSelected');
}

const load = shallowRef(async (query: string, offset: number, signal: AbortSignal) => {
  const { data } = await adminPanelApi.getAllUserList({
    limit: PAGE_SIZE,
    offset,
    search_query: query,
  }, { signal });
  const users: DtoUserLight[] = data.result ?? [];
  const end = offset + users.length;
  const hasNext = users.length > 0 && (
    data.count === undefined ? users.length === PAGE_SIZE : end < data.count
  );
  const selectedIds = new Set(selected.value.map(({ id }) => id));
  return {
    items: users.filter((user): user is Recipient => (
      Boolean(user.id && (user.is_active === true || selectedIds.has(user.id)))
    )),
    nextOffset: hasNext ? end : undefined,
  };
});

const { menu, search, items, isLoading, hasMore, loadMore, loadFailed, retry } = usePagedOptionSearch<Recipient>(load);

function loadVisiblePage(visible: boolean) {
  if (visible && menu.value) loadMore();
}

watch(menu, (open) => {
  if (!open) search.value = '';
});
watch(() => props.disabled, (disabled) => {
  if (disabled) menu.value = false;
});
</script>
