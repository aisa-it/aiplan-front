<template>
  <p v-if="updateError" class="mb-3 text-error" role="alert">{{ updateError }}</p>
  <div class="grid min-w-0 items-start gap-4" :class="{ 'grid-cols-2': !mobile }">
    <AdminCatalogTable
      :title="t('adminPanel.sections.workspaces')"
      :empty-text="t('adminPanel.users.access.noWorkspaces')"
      :headers="headers"
      :load="loadWorkspaces"
      :open-row="mobile ? undefined : selectWorkspace"
      :selected-row="selected?.id"
      :expanded="expanded"
      :refresh-version="workspaceRevision"
      section-heading
    >
      <template #cell-role="{ row }">
        <div @click.stop>
          <v-select
            :model-value="row.current_user_membership?.role ?? null"
            :items="roles"
            :aria-label="t('adminPanel.users.access.workspaceRole', { name: row.name })"
            :disabled="pending || !row.id"
            density="compact"
            hide-details
            class="min-w-36"
            @update:model-value="setWorkspaceRole(row, $event)"
          />
        </div>
      </template>
      <template #actions="{ row }">
        <v-btn
          v-if="row.current_user_membership?.role"
          icon variant="text" color="icon" size="32"
          :aria-label="t('adminPanel.users.access.removeWorkspace')"
          :disabled="pending || !row.id"
          @click.stop="requestRemoval(row, $event)"
        >
          <AdminUserActionIcon action="remove" />
          <v-tooltip activator="parent" :text="t('adminPanel.users.access.removeWorkspace')" />
        </v-btn>
      </template>
      <template v-if="mobile" #cell-expand="{ row }">
        <v-btn
          :icon="selected?.id === row.id ? 'mdi-chevron-up' : 'mdi-chevron-down'"
          variant="text" color="icon" size="32"
          :aria-label="t('adminPanel.users.access.workspaceProjects', { name: row.name })"
          :aria-expanded="selected?.id === row.id"
          :disabled="!row.id"
          @click.stop="toggleWorkspace(row)"
        />
      </template>
      <template #expanded="{ row }">
        <AdminUserProjectAccess
          v-if="mobile && row.id && row.id === selected?.id"
          :key="row.id"
          :user-id="userId"
          :workspace-id="row.id"
          :workspace-role="selected.role"
          :pending="pending"
          :refresh-version="projectRevision"
          nested
          @role="setProjectRole"
          @remove="requestProjectRemoval"
        />
      </template>
    </AdminCatalogTable>

    <template v-if="!mobile">
      <AdminUserProjectAccess
        v-if="selected"
        :key="selected.id"
        :user-id="userId"
        :workspace-id="selected.id"
        :workspace-role="selected.role"
        :pending="pending"
        :refresh-version="projectRevision"
        @role="setProjectRole"
        @remove="requestProjectRemoval"
      />
      <section v-else class="min-w-0">
        <h2 class="p-3 text-lg font-semibold">{{ t('adminPanel.projects.title') }}</h2>
        <div class="flex min-h-[50vh] flex-col items-center justify-center gap-2 p-4">
          <DocumentIcon :width="56" :height="56" aria-hidden="true" />
          <p>{{ t('adminPanel.users.access.selectWorkspace') }}</p>
        </div>
      </section>
    </template>
  </div>

  <AdminConfirmAction
    :open="Boolean(removal)"
    :activator="activator"
    :title="t(`adminPanel.users.access.${removal?.projectId ? 'projectDeletion' : 'workspaceDeletion'}.title`)"
    :cancel-text="t('adminPanel.users.cancel')"
    :pending="pending"
    :error="removalError"
    danger
    @cancel="removal = undefined"
    @confirm="confirmRemoval"
  >
    <p><strong>{{ t(`adminPanel.users.access.${removal?.projectId ? 'projectDeletion' : 'workspaceDeletion'}.prompt`) }}</strong></p>
  </AdminConfirmAction>
</template>

<script setup lang="ts">
import type { DtoProjectLight, DtoWorkspace } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay, type DataTableHeader } from 'vuetify';
import DocumentIcon from '@/components/icons/DocumentIcon.vue';
import { useMemberRoles } from '@/components/settings/settings-members';
import { adminPanelApi } from '@/services/clients';
import type { AdminCatalogQuery } from '../model/admin-catalog';
import AdminCatalogTable from './AdminCatalogTable.vue';
import AdminConfirmAction from './AdminConfirmAction.vue';
import AdminUserActionIcon from './AdminUserActionIcon.vue';
import AdminUserProjectAccess from './AdminUserProjectAccess.vue';

const props = defineProps<{ userId: string }>();
const { t } = useI18n();
const { smAndDown: mobile } = useDisplay();
const roles = useMemberRoles();
const selected = ref<{ id: string; role?: number }>();
const expanded = computed(() => mobile.value && selected.value ? [selected.value.id] : []);
const workspaceRevision = ref(0);
const projectRevision = ref(0);
const removal = shallowRef<{ workspaceId: string; projectId?: string }>();
const activator = shallowRef<HTMLElement>();
const pending = ref(false);
const updateError = ref<string>();
const removalError = ref<string>();

const headers = computed<DataTableHeader<DtoWorkspace>[]>(() => {
  const columns: DataTableHeader<DtoWorkspace>[] = [
    { key: 'name', title: t('adminPanel.users.access.name'), sortable: false },
    { key: 'role', title: t('adminPanel.users.access.role'), sortable: false, width: 184 },
    { key: 'settings', title: '', sortable: false, align: 'center', width: 48 },
  ];
  if (mobile.value) columns.push({ key: 'expand', title: '', sortable: false, align: 'center', width: 48 });
  return columns;
});

async function loadWorkspaces(query: AdminCatalogQuery, signal: AbortSignal) {
  return (await adminPanelApi.geWorkspaceListByUser(props.userId, {
    ...query, all: true, order_by: 'role', desc: true,
  }, { signal })).data;
}

function selectWorkspace(workspace: DtoWorkspace) {
  if (workspace.id) selected.value = { id: workspace.id, role: workspace.current_user_membership?.role };
}

function toggleWorkspace(workspace: DtoWorkspace) {
  if (selected.value?.id === workspace.id) selected.value = undefined;
  else selectWorkspace(workspace);
}

async function setWorkspaceRole(workspace: DtoWorkspace, role: number) {
  const id = workspace.id;
  if (!id || pending.value || role === workspace.current_user_membership?.role) return;
  pending.value = true;
  updateError.value = undefined;
  try {
    await adminPanelApi.authAdminUsersWorkspacesMemberCreate(id, props.userId, { role });
    if (selected.value?.id === id) selected.value.role = role;
    workspaceRevision.value++;
  } catch {
    updateError.value = t('adminPanel.users.access.roleError');
  } finally {
    pending.value = false;
  }
}

async function setProjectRole(project: DtoProjectLight, role: number) {
  const workspace = selected.value;
  if (!workspace?.role || !project.id || pending.value || role === project.current_user_membership?.role) return;
  pending.value = true;
  updateError.value = undefined;
  try {
    await adminPanelApi.authAdminUsersWorkspacesProjectsMemberCreate(workspace.id, props.userId, project.id, { role });
    if (selected.value?.id === workspace.id) projectRevision.value++;
  } catch {
    updateError.value = t('adminPanel.users.access.roleError');
  } finally {
    pending.value = false;
  }
}

function showRemoval(target: NonNullable<typeof removal.value>, event: Event) {
  activator.value = event.currentTarget as HTMLElement;
  removalError.value = undefined;
  updateError.value = undefined;
  removal.value = target;
}

function requestRemoval(workspace: DtoWorkspace, event: Event) {
  if (workspace.id) showRemoval({ workspaceId: workspace.id }, event);
}

function requestProjectRemoval(project: DtoProjectLight, event: Event) {
  if (selected.value && project.id) showRemoval({ workspaceId: selected.value.id, projectId: project.id }, event);
}

async function confirmRemoval() {
  if (!removal.value || pending.value) return;
  const { workspaceId, projectId } = removal.value;
  pending.value = true;
  removalError.value = undefined;
  try {
    if (projectId) {
      await adminPanelApi.authAdminUsersWorkspacesProjectsMemberDelete(workspaceId, props.userId, projectId);
    } else {
      await adminPanelApi.authAdminUsersWorkspacesMemberDelete(workspaceId, props.userId);
      if (selected.value?.id === workspaceId) selected.value.role = undefined;
      workspaceRevision.value++;
    }
    if (selected.value?.id === workspaceId) projectRevision.value++;
    removal.value = undefined;
  } catch {
    removalError.value = t(`adminPanel.users.access.${projectId ? 'projectDeletion' : 'workspaceDeletion'}.error`);
  } finally {
    pending.value = false;
  }
}
</script>
