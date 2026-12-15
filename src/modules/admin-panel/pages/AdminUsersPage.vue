<template>
  <p v-if="updateError" class="mx-3 mt-3 text-error" role="alert">{{ updateError }}</p>
  <AdminCatalogTable
    ref="table"
    :title="t('adminPanel.sections.users')"
    :empty-text="t('adminPanel.users.empty')"
    :headers="headers"
    :load="loadUsers"
    :open-row="openUser"
  >
    <template #empty-icon><UserIcon :width="56" :height="56" aria-hidden="true" /></template>
    <template #cell-last_name="{ row }">
      <RouterLink
        v-if="row.id && adminUserFullName(row)"
        :to="adminUserSettingsRoute(row.id)"
        class="hover:underline focus-visible:underline"
        @click.stop
      >
        {{ adminUserFullName(row) }}
      </RouterLink>
      <template v-else>{{ adminUserFullName(row) }}</template>
    </template>
    <template #cell-email="{ row }">
      <RouterLink
        v-if="row.id && row.email && !adminUserFullName(row)"
        :to="adminUserSettingsRoute(row.id)"
        class="hover:underline focus-visible:underline"
        @click.stop
      >
        {{ row.email }}
      </RouterLink>
      <template v-else>{{ row.email }}</template>
    </template>
    <template #cell-is_superuser="{ row }">
      <div class="min-w-24" @click.stop>
        <v-select
          :model-value="Boolean(row.is_superuser)"
          :items="superuserOptions"
          :aria-label="t('adminPanel.users.superuserFor', { name: adminUserName(row) })"
          :disabled="pending || !row.id || row.is_integration"
          density="compact"
          hide-details
          @update:model-value="setSuperuser(row, $event)"
        />
      </div>
    </template>
    <template #cell-is_active="{ row }">{{ status(row) }}</template>
    <template #cell-block="{ row }">
      <v-btn
        icon variant="text" color="icon" size="32"
        :aria-label="t(`adminPanel.users.${activeAction(row)}.button`)"
        :disabled="pending || !row.id || row.is_integration"
        @click.stop="requestAction(activeAction(row), row, $event)"
      >
        <AdminUserActionIcon :action="activeAction(row)" />
        <v-tooltip activator="parent" :text="t(`adminPanel.users.${activeAction(row)}.button`)" />
      </v-btn>
    </template>
    <template #cell-delete="{ row }">
      <v-btn
        icon variant="text" color="icon" size="32"
        :aria-label="t('adminPanel.users.delete.action')"
        :disabled="pending || !row.id"
        @click.stop="requestAction('delete', row, $event)"
      >
        <AdminUserActionIcon action="remove" />
        <v-tooltip activator="parent" :text="t('adminPanel.users.delete.action')" />
      </v-btn>
    </template>
  </AdminCatalogTable>

  <AdminUserActionDialog
    :action="action?.kind"
    :email="action?.user.email"
    :activator="activator"
    :pending="pending"
    :error="actionError"
    @cancel="action = undefined"
    @confirm="confirmAction"
  />
</template>

<script setup lang="ts">
import type { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useNow } from '@vueuse/core';
import { computed, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type { DataTableHeader } from 'vuetify';
import UserIcon from '@/components/icons/UserIcon.vue';
import { toast } from '@/modules/toast';
import { adminPanelApi } from '@/services/clients';
import { formatDateTime } from '@/utils/time';
import AdminCatalogTable from '../components/AdminCatalogTable.vue';
import AdminUserActionDialog from '../components/AdminUserActionDialog.vue';
import AdminUserActionIcon from '../components/AdminUserActionIcon.vue';
import { useAdminUserMutation } from '../composables/useAdminUserMutation';
import type { AdminCatalogQuery } from '../model/admin-catalog';
import { adminUserBlockedUntil, adminUserFullName, adminUserName, adminUserSettingsRoute, isAdminUserActive, type AdminUserAction } from '../model/admin-user';

const { t } = useI18n();
const router = useRouter();
const { updateUser, deleteUser } = useAdminUserMutation();
const now = useNow({ interval: 1000 });
const table = ref<{ reload: () => void }>();
const action = shallowRef<{ kind: AdminUserAction; user: DtoUserLight }>();
const activator = shallowRef<HTMLElement>();
const pending = ref(false);
const actionError = ref<string>();
const updateError = ref<string>();

const headers = computed<DataTableHeader<DtoUserLight>[]>(() => [
  { key: 'last_name', title: t('adminPanel.users.name') },
  { key: 'username', title: t('adminPanel.users.username') },
  { key: 'email', title: t('common.fields.email') },
  { key: 'created_at', title: t('adminPanel.catalog.createdAt') },
  { key: 'last_active', title: t('adminPanel.users.lastActive'), value: ({ last_active }) => last_active ? formatDateTime(last_active) : '' },
  { key: 'is_superuser', title: t('adminPanel.users.superuser') },
  { key: 'is_active', title: t('adminPanel.users.status') },
  { key: 'block', title: '', sortable: false, align: 'center', width: 48 },
  { key: 'delete', title: '', sortable: false, align: 'center', width: 48 },
]);
const superuserOptions = computed(() => [
  { title: t('common.states.yes'), value: true },
  { title: t('common.states.no'), value: false },
]);

function activeAction(user: DtoUserLight) {
  return isAdminUserActive(user, now.value.getTime()) ? 'block' : 'unblock';
}

function status(user: DtoUserLight) {
  const timestamp = now.value.getTime();
  if (isAdminUserActive(user, timestamp)) return t('adminPanel.users.active');
  const until = adminUserBlockedUntil(user, timestamp);
  return until ? t('adminPanel.users.blockedUntil', { date: formatDateTime(until) }) : t('adminPanel.users.blocked');
}

async function loadUsers(query: AdminCatalogQuery, signal: AbortSignal) {
  return (await adminPanelApi.getAllUserList(query, { signal })).data;
}

function openUser(user: DtoUserLight) {
  if (user.id) void router.push(adminUserSettingsRoute(user.id));
}

function refreshAfterMutation() {
  toast.success(t('adminPanel.users.updated'));
  table.value?.reload();
}

async function setSuperuser(user: DtoUserLight, value: boolean) {
  if (!user.id || user.is_integration || pending.value || value === Boolean(user.is_superuser)) return;
  pending.value = true;
  updateError.value = undefined;
  try {
    await updateUser(user.id, { is_superuser: value });
    refreshAfterMutation();
  } catch {
    updateError.value = t('adminPanel.users.updateError');
  } finally {
    pending.value = false;
  }
}

function requestAction(kind: AdminUserAction, user: DtoUserLight, event: Event) {
  activator.value = event.currentTarget as HTMLElement;
  actionError.value = undefined;
  updateError.value = undefined;
  action.value = { kind, user };
}

async function confirmAction() {
  const selected = action.value;
  const id = selected?.user.id;
  if (!selected || !id || pending.value) return;
  pending.value = true;
  actionError.value = undefined;
  try {
    if (selected.kind === 'delete') await deleteUser(id);
    else await updateUser(id, { is_active: selected.kind === 'unblock' });
    action.value = undefined;
    refreshAfterMutation();
  } catch {
    actionError.value = t(`adminPanel.users.${selected.kind}.error`);
  } finally {
    pending.value = false;
  }
}
</script>
