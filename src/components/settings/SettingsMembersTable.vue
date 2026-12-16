<template>
  <div :class="['min-w-0', { 'settings-members--spacious': spacious }]">
    <p v-if="countLabel" class="settings-members__count mb-6 text-base">
      {{ countLabel }}
    </p>
    <div class="settings-members__toolbar mb-3 flex flex-wrap items-center gap-2">
      <h2 class="text-xl">{{ title }}</h2>
      <v-text-field
        :model-value="search"
        :label="t('common.actions.search')"
        class="settings-members__search max-w-64"
        color="icon"
        density="compact"
        clearable
        hide-details
        @update:model-value="search = $event ?? ''"
      >
        <template #prepend-inner>
          <SearchIcon :width="20" :height="20" />
        </template>
      </v-text-field>
      <div class="ml-auto flex gap-2">
        <slot name="toolbar" />
      </div>
    </div>

    <v-data-table-server
      :headers="headers"
      :items="rows"
      :items-length="filteredCount"
      :items-per-page="pageSize"
      :page="page"
      :sort-by="sortBy"
      :loading="loading"
      :hide-no-data="loadFailed"
      gridlines="horizontal"
      hide-default-footer
      hover
      item-value="id"
      class="settings-members__table"
      @update:sort-by="emit('sort', $event)"
    >
      <template #loading>{{ t('workspaceSettings.members.loading') }}</template>
      <template #no-data>
        <p class="py-2 text-center text-base">{{ t('workspaceSettings.members.empty') }}</p>
      </template>
      <template #item.username="{ item }">
        <div class="settings-members__identity flex items-center gap-4 py-4">
          <UserAvatarMenu
            v-if="item.member"
            :user="item.member"
            :to="isCurrentUser(item) ? profileRoute : undefined"
            :activator-label="isCurrentUser(item) ? t('common.menu.profile') : undefined"
            :is-show-popup-middle="false"
            size="large"
          />
          <div class="flex flex-wrap items-center gap-2">
            <span>{{ memberName(item.member) }}</span>
            <span
              v-for="badge in memberBadges(item)"
              :key="badge.key"
              class="settings-member-badge"
              :class="`settings-member-badge--${badge.color}`"
            >
              {{ t(badge.key) }}
            </span>
          </div>
        </div>
      </template>
      <template #item.email="{ item }">{{ item.member?.email }}</template>
      <template #item.role="{ item }">{{ roleTitle(item.role) }}</template>
      <template #item.actions="{ item }">
        <div v-if="canChangeMember(item)" class="flex justify-end gap-1">
          <v-btn
            icon
            color="icon"
            size="32"
            variant="text"
            :aria-label="t('common.actions.edit')"
            :disabled="actionsDisabled"
            data-id="edit-member-button"
            @click="emit('edit', item)"
          >
            <EditIcon :width="18" :height="18" />
            <v-tooltip activator="parent" :text="t('common.actions.edit')" />
          </v-btn>
          <v-btn
            v-if="canRemoveMember(item)"
            icon
            color="error"
            size="32"
            variant="text"
            :aria-label="t('common.actions.delete')"
            :disabled="actionsDisabled"
            data-id="delete-member-button"
            @click="emit('remove', item)"
          >
            <BinIcon :width="18" :height="18" color="currentColor" />
            <v-tooltip activator="parent" :text="t('common.actions.delete')" />
          </v-btn>
        </div>
      </template>
    </v-data-table-server>
    <div v-if="loadFailed" class="flex justify-center py-3">
      <v-btn variant="text" color="primary" @click="emit('retry')">
        {{ t('workspaceSettings.members.retry') }}
      </v-btn>
    </div>
    <PaginationDefault
      v-else-if="filteredCount"
      v-model:selected-page="page"
      v-model:rows-per-page="pageSize"
      :rows-number="filteredCount"
      :rows-per-page-options="[10, 25, 100]"
    />
  </div>
</template>

<script setup lang="ts" generic="Member extends SettingsMember">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DataTableHeader } from 'vuetify';
import SearchIcon from '@/components/icons/SearchIcon.vue';
import EditIcon from '@/components/icons/EditIcon.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import PaginationDefault from '@/components/pagination/PaginationDefault.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import {
  memberName,
  memberUserId,
  type SettingsMember,
  type SettingsMemberBadge,
  type SettingsMembersSortItem,
} from './settings-members';

const props = defineProps<{
  title: string;
  countLabel?: string;
  workspaceSlug: string;
  currentUserId?: string;
  spacious?: boolean;
  rows: Member[];
  filteredCount: number;
  sortBy: SettingsMembersSortItem[];
  loading: boolean;
  loadFailed: boolean;
  actionsDisabled?: boolean;
  canChangeMember: (member: Member) => boolean;
  canRemoveMember: (member: Member) => boolean;
  memberBadges: (member: Member) => SettingsMemberBadge[];
  roleTitle: (role?: number) => string;
}>();
const search = defineModel<string>('search', { required: true });
const page = defineModel<number>('page', { required: true });
const pageSize = defineModel<number>('pageSize', { required: true });
const emit = defineEmits<{
  edit: [member: Member];
  remove: [member: Member];
  retry: [];
  sort: [sortBy: SettingsMembersSortItem[]];
}>();
const { t } = useI18n();
const profileRoute = computed(() => ({
  name: 'profile',
  params: { workspace: props.workspaceSlug },
}));
const isCurrentUser = (member: Member) =>
  Boolean(props.currentUserId && memberUserId(member) === props.currentUserId);

const headers = computed<DataTableHeader[]>(() => [
  {
    key: 'username',
    title: t('common.fields.username'),
    sortable: false,
    width: props.spacious ? '59%' : '52%',
  },
  { key: 'email', title: t('common.fields.email'), sortable: true },
  { key: 'role', title: t('workspaceSettings.members.role'), sortable: true },
  { key: 'actions', sortable: false, width: 96 },
]);
</script>

<style scoped>
.settings-members__table :deep(table) {
  min-width: 680px;
}

.settings-members--spacious .settings-members__count,
.settings-members--spacious .settings-members__toolbar {
  padding-inline: 16px;
}

.settings-members--spacious .settings-members__search {
  max-width: 360px;
}

.settings-members--spacious .settings-members__identity {
  padding-block: 23px;
}

.settings-member-badge {
  border-radius: 9999px;
  padding: 4px 8px;
  font-size: 12px;
  white-space: nowrap;
  background-color: rgb(var(--member-badge-color) / 0.15);
  color: rgb(var(--member-badge-color));
}

.settings-member-badge--primary {
  --member-badge-color: var(--v-theme-primary);
}

.settings-member-badge--warning {
  --member-badge-color: var(--v-theme-warning);
}

.settings-member-badge--error {
  --member-badge-color: var(--v-theme-error);
}

@media (max-width: 625px) {
  .settings-members__search,
  .settings-members--spacious .settings-members__search {
    order: 1;
    flex-basis: 100%;
    max-width: none;
  }
}
</style>
