<template>
  <section>
    <h3 class="mb-4 text-base font-semibold">{{ t('projectSettings.properties.defaults') }}</h3>
    <div class="project-default-properties grid" :aria-busy="saving">
      <ul
        v-for="column in columns"
        :key="column[0]?.key"
        class="m-0 flex list-none flex-col items-center border-e border-border px-4"
      >
        <li v-for="{ key, icon, color } in column" :key="key" class="flex min-h-9 w-full max-w-[220px] items-center gap-3">
          <component :is="icon" :width="20" :height="20" :color="color" class="shrink-0" aria-hidden="true" />
          <span class="flex-1 text-sm">{{ t(`projectSettings.properties.fields.${key}`) }}</span>
          <v-btn
            icon variant="text" color="icon" size="28"
            :aria-label="t('projectSettings.properties.visibilityOf', { field: t(`projectSettings.properties.fields.${key}`) })"
            :aria-pressed="!hiddenFields.includes(key)"
            :disabled="saving"
            @click="toggleField(key)"
          >
            <v-icon :icon="hiddenFields.includes(key) ? 'mdi-eye-off' : 'mdi-eye'" size="18" />
          </v-btn>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, shallowRef, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import CheckStatusIcon from '@/components/icons/CheckStatusIcon.vue';
import ConnectIcon from '@/components/icons/ConnectIcon.vue';
import CreateDateIcon from '@/components/icons/CreateDateIcon.vue';
import EndDateIcon from '@/components/icons/EndDateIcon.vue';
import ExecuteDateIcon from '@/components/icons/ExecuteDateIcon.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import ObserveIcon from '@/components/icons/ObserveIcon.vue';
import PriorityIcon from '@/components/icons/PriorityIcon.vue';
import SprintIcon from '@/components/icons/SprintIcon.vue';
import StartDateIcon from '@/components/icons/StartDateIcon.vue';
import TagIcon from '@/components/icons/TagIcon.vue';
import UserIcon from '@/components/icons/UserIcon.vue';
import AlertIcon from '@/modules/import-jira/icons/AlertIcon.vue';
import { toast } from '@/modules/toast';
import { ProjectService } from '@/services/project.service';
import { useProjectStore } from '@/stores/project-store';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByProject } from '@/utils/permissions';
import type projectSettingsRu from '../i18n/ru';

const props = defineProps<{ workspaceSlug: string; projectId: string; projectKey: string }>();
const { t } = useI18n();
const projectStore = useProjectStore();
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();

type DefaultProperty = { key: keyof typeof projectSettingsRu.properties.fields; icon: Component; color?: string };
const columns: DefaultProperty[][] = [
  [
    { key: 'priority', icon: PriorityIcon },
    { key: 'author', icon: UserIcon },
    { key: 'assignees', icon: UserIcon },
    { key: 'watchers', icon: ObserveIcon },
  ],
  [
    { key: 'state', icon: CheckStatusIcon },
    { key: 'sprint', icon: SprintIcon },
    { key: 'link_count', icon: LinkIcon },
    { key: 'labels', icon: TagIcon },
  ],
  [
    { key: 'created_at', icon: CreateDateIcon },
    { key: 'target_date', icon: ExecuteDateIcon },
    { key: 'start_date', icon: StartDateIcon },
    { key: 'completed_at', icon: EndDateIcon },
  ],
  [
    { key: 'blocker_issues', icon: AlertIcon, color: 'rgb(236, 177, 104)' },
    { key: 'blocked_issues', icon: AlertIcon, color: 'rgb(230, 111, 96)' },
    { key: 'sub_issues_count', icon: ConnectIcon },
  ],
];

const pendingFields = shallowRef<string[]>();
const saving = computed(() => pendingFields.value !== undefined);
const hiddenFields = computed(() => pendingFields.value ?? projectStore.project?.hide_fields ?? []);

async function toggleField(key: string) {
  const { workspaceSlug, projectId, projectKey } = props;
  const isCurrent = () =>
    workspaceStore.currentWorkspaceSlug === workspaceSlug &&
    projectStore.loadedProjectRoute?.workspaceSlug === workspaceSlug &&
    projectStore.loadedProjectRoute.projectKey === projectKey &&
    projectStore.project?.id === projectId;
  if (saving.value || !isCurrent() || !checkPermissionByProject(userStore.projectRoleName, 'project-settings')) return;

  const requestKey = projectKey === projectStore.project?.identifier ? projectKey : projectId;
  const nextFields = hiddenFields.value.includes(key)
    ? hiddenFields.value.filter((field) => field !== key)
    : [...hiddenFields.value, key];
  pendingFields.value = nextFields;
  try {
    const updated = await ProjectService.updateProject(workspaceSlug, requestKey, { hide_fields: nextFields });
    const currentProject = projectStore.project;
    if (!isCurrent() || !currentProject) return;

    const savedFields = updated.hide_fields ?? nextFields;
    projectStore.project = { ...currentProject, hide_fields: savedFields };
    toast.success(t('projectSettings.saved'));

    const columns = projectStore.meInProject?.view_props?.columns_to_show;
    const visibleColumns = columns?.filter((column) => !savedFields.includes(column));
    if (visibleColumns && visibleColumns.length !== columns?.length) {
      await projectStore.updateViewSettings(workspaceSlug, projectId, { columns_to_show: visibleColumns });
    }
  } catch {
    // The response interceptor reports API errors. On failure the toggle uses the last saved fields.
  } finally {
    pendingFields.value = undefined;
  }
}
</script>

<style scoped>
.project-default-properties {
  grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
}

.project-default-properties > :last-child {
  border-inline-end: 0;
}
</style>
