<template>
  <v-btn
    icon
    variant="text"
    rounded="lg"
    :ripple="false"
    :aria-label="t('selectWorkspace.workspaces')"
    class="workspace-btn ml-3"
  >
    <WorkspaceAvatar :name="currentWorkspaceName" :logo="workspaceLogo" />

    <v-menu
      v-model="workspacesMenuOpen"
      activator="parent"
      location="bottom start"
      :offset="4"
      :close-on-content-click="false"
    >
      <v-list min-width="280" rounded="lg" class="py-1">
        <v-list-item>
          <template #title>
            <span class="text-sm text-text">{{
              t('selectWorkspace.workspaces')
            }}</span>
          </template>
          <template #append>
            <v-btn
              icon
              variant="text"
              size="small"
              :ripple="false"
              class="h-6 w-6"
              @click.stop="isWorkspaceCreateOpen = true"
            >
              <AddIcon :width="24" :height="24" class="text-icon" />
            </v-btn>
          </template>
        </v-list-item>

        <v-list-item
          v-for="workspace in workspaces"
          :key="workspace.id"
          :active="workspace.slug === route.params.workspace"
          color="primary"
          @click="selectWorkspace(workspace.slug)"
        >
          <template #prepend>
            <WorkspaceAvatar :name="workspace.name" :logo="workspace.logo" />
          </template>

          <v-list-item-title
            class="abbreviated-text min-w-0 max-w-[150px] text-sm"
            :class="
              workspace.slug === route.params.workspace
                ? 'text-primary'
                : 'text-text'
            "
          >
            {{ workspace.name }}
          </v-list-item-title>

          <template #append>
            <div class="ml-2 flex items-center" @click.stop>
              <v-btn
                icon
                variant="text"
                size="x-small"
                :ripple="false"
                @click.stop
              >
                <StarIcon
                  :width="16"
                  :height="16"
                  :filled="workspace.is_favorite"
                  :color="workspace.is_favorite ? '#F2994A' : '#474a52'"
                  @click.stop="toggleFavorite(workspace)"
                />
              </v-btn>

              <v-menu
                location="end"
                :offset="4"
                open-on-click
                :close-on-content-click="false"
              >
                <template #activator="{ props: menuProps }">
                  <v-btn
                    v-bind="menuProps"
                    icon
                    variant="text"
                    size="x-small"
                    :ripple="false"
                    class="h-5 w-5"
                    @click.stop
                  >
                    <v-icon size="18" color="#474a52"
                      >mdi-dots-horizontal</v-icon
                    >
                  </v-btn>
                </template>

                <v-list min-width="180" rounded="lg" density="compact">
                  <v-list-item>
                    <div class="flex items-center gap-2 text-text">
                      <BellIcon :width="16" :height="16" color="#474a52" />
                      <span class="text-xs font-normal">{{
                        t('selectWorkspace.notifications')
                      }}</span>
                    </div>
                  </v-list-item>
                  <v-list-item
                    v-if="canOpenSettings(workspace)"
                    :to="{
                      name: 'workspace-settings',
                      params: { workspace: workspace.slug },
                    }"
                    @click.stop="workspacesMenuOpen = false"
                  >
                    <div class="flex items-center gap-2 text-text">
                      <SettingsIcon
                        :width="16"
                        :height="16"
                        color="currentColor"
                      />
                      <span class="text-xs font-normal">{{
                        t('selectWorkspace.settings')
                      }}</span>
                    </div>
                  </v-list-item>
                </v-list>
              </v-menu>
            </div>
          </template>
        </v-list-item>
      </v-list>
    </v-menu>
  </v-btn>

  <NewWorkspaceDialog
    v-model="isWorkspaceCreateOpen"
    @ws-name="selectWorkspace"
  />
</template>

<script setup lang="ts">
import AddIcon from '@/components/icons/AddIcon.vue';
import BellIcon from '@/components/icons/BellIcon.vue';
import SettingsIcon from '@/components/icons/SettingsIcon.vue';
import StarIcon from '@/components/icons/StarIcon.vue';
import WorkspaceAvatar from './components/WorkspaceAvatar.vue';
import type {
  DtoWorkspaceMemberWithOwner,
  DtoWorkspaceWithCount,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { storeToRefs } from 'pinia';
import { useWorkspacesStore } from '@/stores/workspaces-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useUserStore } from '@/stores/user-store';
import { usersApi } from '@/services/clients';
import { checkPermissionByWs, defineRole } from '@/utils/permissions';
import NewWorkspaceDialog from '@/components/dialogs/NewWorkspaceDialog.vue';

const { t } = useI18n();

const route = useRoute();
const router = useRouter();

const workspacesStore = useWorkspacesStore();
const { workspaces } = storeToRefs(workspacesStore);

const workspaceStore = useWorkspaceStore();
const { workspaceName, workspaceLogo, currentWorkspaceSlug, workspaceInfo } =
  storeToRefs(workspaceStore);
const { user, workspaceRoleName } = storeToRefs(useUserStore());

const isWorkspaceCreateOpen = ref(false);
const workspacesMenuOpen = ref(false);
const workspaceMemberships = ref<Record<string, DtoWorkspaceMemberWithOwner>>(
  {},
);
watch(workspacesMenuOpen, async (open, _previous, onCleanup) => {
  if (!open) return;
  const currentId = workspaceInfo.value?.id;
  if (currentId) delete workspaceMemberships.value[currentId];
  const ids = workspaces.value.flatMap((workspace) =>
    workspace.id &&
    (workspace.slug === currentWorkspaceSlug.value ||
      !workspace.current_user_membership)
      ? [workspace.id]
      : [],
  );
  if (!ids.length) return;
  const controller = new AbortController();
  onCleanup(() => controller.abort());
  try {
    const { data } = await usersApi.getCurrentUserWorkspaceMemberships(ids, {
      signal: controller.signal,
    });
    if (controller.signal.aborted) return;
    workspaceMemberships.value = Object.fromEntries(
      (data ?? []).flatMap((membership) =>
        membership.workspace_id ? [[membership.workspace_id, membership]] : [],
      ),
    );
  } catch {}
});

const currentWorkspaceName = computed(() => workspaceName.value || '');
const canOpenSettings = (workspace: DtoWorkspaceWithCount) => {
  if (!workspace.slug) return false;
  const membership = workspace.id
    ? workspaceMemberships.value[workspace.id]
    : undefined;
  if (workspace.slug === currentWorkspaceSlug.value) {
    if (!membership)
      return checkPermissionByWs(workspaceRoleName.value, 'ws-settings');
    const role = membership.is_workspace_owner
      ? 'owner'
      : defineRole(membership.role ?? 0);
    return checkPermissionByWs(role, 'ws-settings');
  }
  const ownerId = workspace.owner_id ?? workspace.owner?.id;
  const role =
    membership?.is_workspace_owner || (ownerId && ownerId === user.value?.id)
      ? 'owner'
      : defineRole(
          workspace.current_user_membership?.role ?? membership?.role ?? 0,
        );
  return checkPermissionByWs(role, 'ws-settings');
};

const selectWorkspace = (slug?: string) => {
  if (slug) {
    router.push({ name: 'general-workspace', params: { workspace: slug } });
  }
};

const toggleFavorite = (workspace: DtoWorkspaceWithCount) => {
  workspacesStore.toggleFavorite(workspace.id);
};
</script>
