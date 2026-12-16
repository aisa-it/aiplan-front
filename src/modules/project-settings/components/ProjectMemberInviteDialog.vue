<template>
  <v-dialog
    v-model="open"
    :aria-label="t('projectSettings.members.inviteTitle')"
    :persistent="pending"
    max-width="520"
  >
    <v-card rounded="xl">
      <v-card-title>{{ t('projectSettings.members.inviteTitle') }}</v-card-title>
      <v-card-text class="grid gap-4">
        <v-autocomplete
          v-model:menu="menu"
          v-model:search="search"
          :model-value="selected"
          :items="items"
          :label="t('projectSettings.members.user')"
          :disabled="pending || loadingMemberIds || memberIdsFailed"
          :loading="loadingMemberIds || isLoading"
          item-title="title"
          item-value="id"
          density="compact"
          hide-details
          hide-selected
          no-filter
          return-object
          @update:model-value="selectUser"
        >
          <template #selection="{ item }">
            <span class="truncate">{{ item.title }}</span>
          </template>
          <template #item="{ item, props: option }">
            <v-list-item v-bind="option" density="compact">
              <template #prepend>
                <span class="me-2 inline-flex" @click.stop>
                  <UserAvatarMenu :user="item.user" size="small" :is-show-popup-middle="false" />
                </span>
              </template>
            </v-list-item>
          </template>
          <template #no-data>
            <v-list-item
              v-if="!hasMore && !loadFailed"
              :title="isLoading ? t('common.states.loading') : t('projectSettings.control.noUsers')"
            />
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
            <div v-if="loadFailed" class="flex items-center justify-between gap-2 px-4 py-1">
              <span role="status">{{ t('projectSettings.control.loadFailed') }}</span>
              <v-btn variant="text" color="primary" :loading="isLoading" @mousedown.prevent @click="retry">
                {{ t('workspaceSettings.members.retry') }}
              </v-btn>
            </div>
          </template>
        </v-autocomplete>
        <div v-if="memberIdsFailed" class="flex items-center justify-between gap-2">
          <span role="status">{{ t('projectSettings.control.loadFailed') }}</span>
          <v-btn variant="text" color="primary" @click="loadMemberIds">
            {{ t('workspaceSettings.members.retry') }}
          </v-btn>
        </div>
        <v-select
          v-model="role"
          :items="roles"
          :label="t('workspaceSettings.members.role')"
          :disabled="pending || isSelf"
          density="compact"
          hide-details
        />
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn
          color="primary" variant="outlined" height="40" min-width="115"
          :disabled="pending"
          @click="open = false"
        >
          {{ t('common.actions.cancel') }}
        </v-btn>
        <v-btn
          color="primary" variant="flat" height="40" min-width="115"
          :disabled="!selected || pending"
          :loading="pending"
          @click="selected && emit('invite', selected.id, role)"
        >
          {{ t('workspaceSettings.members.invite') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { memberName, memberUserId } from '@/components/settings/settings-members';
import { usePagedOptionSearch } from '@/composables/usePagedOptionSearch';
import { workspaceApi } from '@/services/clients';
import { ProjectService } from '@/services/project.service';
import { MEMBER_PAGE_SIZE, nextMemberOffset } from '../model/project-control-members';

const props = defineProps<{
  workspaceSlug: string;
  projectId: string;
  roles: { value: number; title: string }[];
  currentSuperuserId?: string;
  pending: boolean;
}>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ invite: [userId: string, role: number] }>();
const { t } = useI18n();
const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

interface UserOption {
  id: string;
  title: string;
  user: DtoUserLight;
}
const selected = shallowRef<UserOption>();
const role = ref(5);
const isSelf = computed(() =>
  !!selected.value && selected.value.id === props.currentSuperuserId,
);
const memberIds = shallowRef(new Set<string>());
const loadingMemberIds = ref(false);
const memberIdsFailed = ref(false);

async function loadMemberIds() {
  loadingMemberIds.value = true;
  memberIdsFailed.value = false;
  const ids = new Set<string>();
  try {
    let offset: number | undefined = 0;
    while (offset !== undefined) {
      const { result, count } = await ProjectService.getProjectMembers(
        props.workspaceSlug, props.projectId, { offset, limit: MEMBER_PAGE_SIZE }, signal,
      );
      signal.throwIfAborted();
      for (const member of result) {
        const id = memberUserId(member);
        if (id) ids.add(id);
      }
      offset = nextMemberOffset(offset, result.length, count);
    }
    memberIds.value = ids;
  } catch {
    if (!signal.aborted) memberIdsFailed.value = true;
  } finally {
    if (!signal.aborted) loadingMemberIds.value = false;
  }
}
void loadMemberIds();

const load = computed(() => {
  const { workspaceSlug } = props;
  return async (query: string, offset: number, signal: AbortSignal) => {
    const { data } = await workspaceApi.getWorkspaceMemberList(
      workspaceSlug, { offset, limit: MEMBER_PAGE_SIZE, search_query: query || undefined }, { signal },
    );
    const members = data.result ?? [];
    const items: UserOption[] = [];
    for (const member of members) {
      const user = member.member;
      const id = memberUserId(member);
      if (!id || !user?.is_active || memberIds.value.has(id)) continue;
      const name = memberName(user);
      const title = user.email && user.email !== name ? `${name} (${user.email})` : name;
      items.push({ id, title, user });
    }
    return { items, nextOffset: nextMemberOffset(offset, members.length, data.count) };
  };
});
const { menu, search, items, isLoading, hasMore, loadMore, loadFailed, retry } = usePagedOptionSearch(load);
function selectUser(option: UserOption | null) {
  selected.value = option ?? undefined;
  if (isSelf.value) role.value = 15;
}

function loadVisiblePage(visible: boolean) {
  if (visible && menu.value) loadMore();
}

watch(menu, (isOpen) => {
  if (!isOpen) search.value = '';
});
</script>
