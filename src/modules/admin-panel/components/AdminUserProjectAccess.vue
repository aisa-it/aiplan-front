<template>
  <AdminCatalogTable
    :title="nested ? undefined : t('adminPanel.projects.title')"
    :empty-text="t('adminPanel.projects.empty')"
    :headers="headers"
    :load="loadProjects"
    :refresh-version="refreshVersion"
    :hide-search="nested"
    :hide-header="nested"
    section-heading
  >
    <template #cell-role="{ row }">
      <v-select
        :model-value="row.current_user_membership?.role ?? null"
        :items="roles"
        :aria-label="t('adminPanel.users.access.projectRole', { name: row.name })"
        :disabled="pending || !workspaceRole || !row.id"
        density="compact"
        hide-details
        class="min-w-36"
        @update:model-value="emit('role', row, $event)"
      />
    </template>
    <template #actions="{ row }">
      <v-btn
        v-if="row.current_user_membership?.role"
        icon variant="text" color="icon" size="32"
        :aria-label="t('adminPanel.users.access.removeProject')"
        :disabled="pending || !row.id"
        @click="emit('remove', row, $event)"
      >
        <AdminUserActionIcon action="remove" />
        <v-tooltip activator="parent" :text="t('adminPanel.users.access.removeProject')" />
      </v-btn>
    </template>
  </AdminCatalogTable>
</template>

<script setup lang="ts">
import type { DtoProjectLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DataTableHeader } from 'vuetify';
import { useMemberRoles } from '@/components/settings/settings-members';
import { adminPanelApi } from '@/services/clients';
import type { AdminCatalogQuery } from '../model/admin-catalog';
import AdminCatalogTable from './AdminCatalogTable.vue';
import AdminUserActionIcon from './AdminUserActionIcon.vue';

const props = defineProps<{
  userId: string;
  workspaceId: string;
  workspaceRole?: number;
  pending: boolean;
  refreshVersion: number;
  nested?: boolean;
}>();
const emit = defineEmits<{ role: [project: DtoProjectLight, role: number]; remove: [project: DtoProjectLight, event: Event] }>();
const { t } = useI18n();
const roles = useMemberRoles();
const headers = computed<DataTableHeader<DtoProjectLight>[]>(() => [
  { key: 'name', title: t('adminPanel.users.access.name'), sortable: false },
  { key: 'role', title: t('adminPanel.users.access.role'), sortable: false, width: 184 },
  { key: 'settings', title: '', sortable: false, align: 'center', width: 48 },
]);

async function loadProjects(query: AdminCatalogQuery, signal: AbortSignal) {
  return (await adminPanelApi.getProjectListByUser(props.userId, props.workspaceId, {
    ...query, all: true, order_by: 'role', desc: true,
  }, { signal })).data;
}
</script>
