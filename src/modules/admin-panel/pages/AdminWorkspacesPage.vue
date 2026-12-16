<template>
  <AdminCatalogTable
    ref="table"
    :title="t('adminPanel.sections.workspaces')"
    :empty-text="t('adminPanel.workspaces.empty')"
    :headers="headers"
    :load="loadWorkspaces"
    :open-row="openProjects"
  >
    <template #avatar="{ row }">
      <WorkspaceAvatar :name="row.name" :logo="row.logo" :size="32" />
      <v-tooltip activator="parent" :text="row.name" />
    </template>
    <template #actions="{ row }">
      <div class="flex items-center justify-end gap-2">
        <v-btn
          icon variant="text" color="icon" size="32"
          :aria-label="t('adminPanel.workspaces.settingsAction', { name: row.name })"
          :disabled="pending || !row.id || !row.slug"
          @click.stop="editWorkspace(row, $event)"
        >
          <SettingsIcon :width="22" :height="22" />
          <v-tooltip activator="parent" :text="t('adminPanel.settings')" />
        </v-btn>
        <v-btn
          icon variant="text" color="error" size="32"
          :aria-label="t('adminPanel.workspaces.deleteAction', { name: row.name })"
          :disabled="pending || !row.slug"
          @click.stop="showDelete(row, $event)"
        >
          <BinIcon :width="20" :height="20" color="currentColor" aria-hidden="true" />
          <v-tooltip activator="parent" :text="t('common.actions.delete')" />
        </v-btn>
      </div>
    </template>
  </AdminCatalogTable>

  <AdminConfirmAction
    :open="Boolean(action)"
    :activator="actionActivator"
    :title="t(action?.kind === 'delete' ? 'adminPanel.workspaces.deleteTitle' : 'adminPanel.workspaces.settingsTitle')"
    :pending="pending"
    :danger="action?.kind === 'delete'"
    :error="error"
    @cancel="action = undefined"
    @confirm="confirmAction"
  >
    <i18n-t :keypath="action?.kind === 'delete' ? 'adminPanel.workspaces.deletePrompt' : 'adminPanel.workspaces.settingsPrompt'" tag="p" scope="global">
      <template #name><strong>{{ action?.workspace.name }}</strong></template>
    </i18n-t>
  </AdminConfirmAction>
</template>

<script setup lang="ts">
import type { DtoWorkspaceWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, onScopeDispose, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type { DataTableHeader } from 'vuetify';
import SettingsIcon from '@/components/icons/SettingsIcon.vue';
import WorkspaceAvatar from '@/components/select-workspace/components/WorkspaceAvatar.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { toast } from '@/modules/toast';
import { useWorkspaceDeparture } from '@/modules/workspace-settings/composables/useWorkspaceDeparture';
import { adminPanelApi } from '@/services/clients';
import { UserService } from '@/services/user.service';
import { useUserStore } from '@/stores/user-store';
import AdminCatalogTable from '../components/AdminCatalogTable.vue';
import AdminConfirmAction from '../components/AdminConfirmAction.vue';
import type { AdminCatalogQuery } from '../model/admin-catalog';

const { t } = useI18n();
const router = useRouter();
const userStore = useUserStore();
const departWorkspace = useWorkspaceDeparture();
const table = ref<{ reload: () => void }>();
const action = ref<{ kind: 'delete' | 'edit'; workspace: DtoWorkspaceWithCount }>();
const actionActivator = shallowRef<HTMLElement>();
const pending = ref(false);
const error = ref<string>();
const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

const headers = computed<DataTableHeader<DtoWorkspaceWithCount>[]>(() => [
  { key: 'avatar', title: t('adminPanel.workspaces.avatar'), align: 'center', sortable: false, width: 90 },
  { key: 'name', title: t('adminPanel.catalog.name') },
  { key: 'total_projects', title: t('adminPanel.workspaces.projectsCount') },
  { key: 'total_members', title: t('adminPanel.catalog.participantsCount') },
  { key: 'owner_id', title: t('adminPanel.workspaces.owner'), value: ({ owner }) => [owner?.last_name, owner?.first_name, owner?.email].filter(Boolean).join(' ') },
  { key: 'created_at', title: t('adminPanel.catalog.createdAt') },
  { key: 'updated_at', title: t('adminPanel.catalog.updatedAt') },
  { key: 'settings', title: '', sortable: false, width: 104 },
]);

async function loadWorkspaces(query: AdminCatalogQuery, requestSignal: AbortSignal) {
  return (await adminPanelApi.getAllWorkspaceList(query, { signal: requestSignal })).data;
}

function openProjects(workspace: DtoWorkspaceWithCount) {
  if (!workspace.id) return;
  void router.push({ name: 'admin-workspace-projects', params: { adminWorkspaceId: workspace.id } });
}

function openSettings(slug: string) {
  return router.push({ name: 'admin-workspace-settings', params: { adminWorkspaceSlug: slug } });
}

function showDelete(workspace: DtoWorkspaceWithCount, event: Event) {
  error.value = undefined;
  actionActivator.value = event.currentTarget as HTMLElement;
  action.value = { kind: 'delete', workspace };
}

async function editWorkspace(workspace: DtoWorkspaceWithCount, event: Event) {
  if (pending.value || !workspace.id || !workspace.slug) return;
  const activator = event.currentTarget as HTMLElement;
  pending.value = true;
  error.value = undefined;
  try {
    const memberships = await UserService.getCurrentUserWorkspaceMemberships([workspace.id], signal);
    if (signal.aborted) return;
    const membership = memberships.find(({ workspace_id }) => workspace_id === workspace.id);
    if (membership?.role === 15 || membership?.is_workspace_owner) await openSettings(workspace.slug);
    else {
      actionActivator.value = activator;
      action.value = { kind: 'edit', workspace };
    }
  } catch {
    if (!signal.aborted) toast.error(t('adminPanel.workspaces.settingsError'));
  } finally {
    pending.value = false;
  }
}

async function confirmAction() {
  if (pending.value || !action.value) return;
  const { kind, workspace } = action.value;
  const { id, slug } = workspace;
  if (!slug) return;

  pending.value = true;
  error.value = undefined;
  try {
    if (kind === 'delete') {
      await adminPanelApi.deleteWorkspaceByAdmin(slug);
      if (!signal.aborted) {
        toast.success(t('adminPanel.workspaces.deleted'));
        table.value?.reload();
      }
      await departWorkspace(slug, signal, true);
    } else {
      const userId = userStore.user?.id;
      if (!id || !userId) throw new Error('Missing workspace or current user');
      await adminPanelApi.authAdminUsersWorkspacesMemberCreate(id, userId, { role: 15 });
      if (!signal.aborted) await openSettings(slug);
    }
    action.value = undefined;
  } catch {
    if (!signal.aborted) error.value = t(kind === 'delete' ? 'adminPanel.workspaces.deleteError' : 'adminPanel.workspaces.settingsError');
  } finally {
    pending.value = false;
  }
}
</script>
