<template>
  <AdminCatalogTable
    :title="t('adminPanel.projects.title')"
    :empty-text="t('adminPanel.projects.empty')"
    :headers="headers"
    :load="loadProjects"
    date-only
  >
    <template #actions="{ row }">
      <v-btn
        icon variant="text" color="icon" size="32"
        :aria-label="t('adminPanel.projects.settingsAction', { name: row.name })"
        :disabled="pending || !row.id"
        @click.stop="editProject(row, $event)"
      >
        <SettingsIcon :width="22" :height="22" />
        <v-tooltip activator="parent" :text="t('adminPanel.settings')" />
      </v-btn>
    </template>
  </AdminCatalogTable>

  <AdminConfirmAction
    :open="Boolean(action)"
    :activator="actionActivator"
    :title="t('adminPanel.projects.settingsTitle')"
    :pending="pending"
    :error="error"
    @cancel="action = undefined"
    @confirm="confirmAction"
  >
    <i18n-t v-if="action?.needsWorkspace" keypath="adminPanel.workspaces.settingsPrompt" tag="p" scope="global">
      <template #name><strong>{{ action.workspaceName }}</strong></template>
    </i18n-t>
    <i18n-t v-if="action?.needsProject" keypath="adminPanel.projects.settingsPrompt" tag="p" scope="global">
      <template #name><strong>{{ action.project.name }}</strong></template>
    </i18n-t>
  </AdminConfirmAction>
</template>

<script setup lang="ts">
import type { DtoProject } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, onScopeDispose, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type { DataTableHeader } from 'vuetify';
import SettingsIcon from '@/components/icons/SettingsIcon.vue';
import { toast } from '@/modules/toast';
import { adminPanelApi } from '@/services/clients';
import { UserService } from '@/services/user.service';
import { useUserStore } from '@/stores/user-store';
import AdminCatalogTable from '../components/AdminCatalogTable.vue';
import AdminConfirmAction from '../components/AdminConfirmAction.vue';
import type { AdminCatalogQuery } from '../model/admin-catalog';

type ProjectAccess = {
  project: DtoProject;
  projectId: string;
  slug: string;
  workspaceId: string;
  workspaceName: string;
  needsWorkspace: boolean;
  needsProject: boolean;
};

const props = defineProps<{ workspaceId: string }>();
const { t } = useI18n();
const router = useRouter();
const userStore = useUserStore();
const action = ref<ProjectAccess>();
const actionActivator = shallowRef<HTMLElement>();
const pending = ref(false);
const error = ref<string>();
const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

const headers = computed<DataTableHeader<DtoProject>[]>(() => [
  { key: 'identifier', title: t('adminPanel.projects.identifier') },
  { key: 'name', title: t('adminPanel.catalog.name') },
  { key: 'total_members', title: t('adminPanel.catalog.participantsCount') },
  {
    key: 'project_lead',
    title: t('adminPanel.projects.lead'),
    sortable: false,
    value: ({ project_lead_detail: lead }) => [lead?.last_name, lead?.first_name, lead?.email].filter(Boolean).join(' '),
  },
  { key: 'created_at', title: t('adminPanel.catalog.createdAt') },
  { key: 'updated_at', title: t('adminPanel.catalog.updatedAt') },
  { key: 'settings', title: '', align: 'center', sortable: false, width: 64 },
]);

async function loadProjects(query: AdminCatalogQuery, requestSignal: AbortSignal) {
  return (await adminPanelApi.getWorkspaceProjectList(props.workspaceId, query, { signal: requestSignal })).data;
}

function openSettings({ slug, projectId }: ProjectAccess) {
  return router.push({ name: 'project-settings', params: { workspace: slug, project: projectId } });
}

async function editProject(project: DtoProject, event: Event) {
  if (pending.value || !project.id) return;
  const activator = event.currentTarget as HTMLElement;
  pending.value = true;
  error.value = undefined;

  const projectId = project.id;
  const workspaceId = project.workspace_detail?.id || project.workspace || props.workspaceId;
  try {
    const [workspaceMemberships, projectMemberships, detail] = await Promise.all([
      UserService.getCurrentUserWorkspaceMemberships([workspaceId], signal),
      UserService.getCurrentUserProjectMemberships([projectId], signal),
      project.workspace_detail?.slug
        ? project.workspace_detail
        : adminPanelApi.getWorkspaceByAdmin(workspaceId, { signal }).then(({ data }) => data),
    ]);
    if (signal.aborted) return;
    const slug = detail?.slug;
    if (!slug) throw new Error('Missing workspace slug');

    const projectMembership = projectMemberships.find(({ project_id }) => project_id === projectId);
    const access: ProjectAccess = {
      project,
      projectId,
      workspaceId,
      slug,
      workspaceName: detail?.name ?? slug,
      needsWorkspace: !workspaceMemberships.some(({ workspace_id }) => workspace_id === workspaceId),
      needsProject: projectMembership?.role !== 15 && !projectMembership?.is_project_lead,
    };
    if (access.needsWorkspace || access.needsProject) {
      actionActivator.value = activator;
      action.value = access;
    } else await openSettings(access);
  } catch {
    if (!signal.aborted) toast.error(t('adminPanel.projects.settingsError'));
  } finally {
    pending.value = false;
  }
}

async function confirmAction() {
  const access = action.value;
  if (pending.value || !access) return;
  pending.value = true;
  error.value = undefined;
  const { workspaceId, projectId } = access;
  try {
    const userId = userStore.user?.id;
    if (!userId) throw new Error('Missing current user');
    if (access.needsWorkspace) {
      await adminPanelApi.authAdminUsersWorkspacesMemberCreate(workspaceId, userId, { role: 15 });
      access.needsWorkspace = false;
    }
    if (signal.aborted) return;
    if (access.needsProject) {
      await adminPanelApi.authAdminUsersWorkspacesProjectsMemberCreate(workspaceId, userId, projectId, { role: 15 });
      access.needsProject = false;
    }
    if (!signal.aborted) await openSettings(access);
    action.value = undefined;
  } catch {
    if (!signal.aborted) error.value = t('adminPanel.projects.settingsError');
  } finally {
    pending.value = false;
  }
}
</script>
