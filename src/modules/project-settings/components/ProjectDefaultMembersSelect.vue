<template>
  <v-autocomplete
    v-model:menu="menu"
    v-model:search="search"
    :model-value="selected"
    :items="options"
    :label="label"
    :aria-label="label"
    :item-title="memberTitle"
    :loading="isLoading"
    :disabled="disabled"
    :placeholder="menu ? t('common.actions.search') : undefined"
    item-value="id"
    clearable
    density="compact"
    hide-details
    multiple
    no-filter
    @update:model-value="selectMembers"
  >
    <template #selection="{ index }">
      <span v-if="index === 0" class="truncate" :title="selectedTitles.join(', ')">
        <template v-for="(id, position) in selectedInDisplayOrder" :key="id">
          <span v-if="id === user?.id" class="font-medium text-primary">{{ t('projectSettings.control.you') }}</span>
          <template v-else>{{ selectedTitles[position] }}</template>
          <template v-if="position < selectedInDisplayOrder.length - 1">, </template>
        </template>
      </span>
    </template>

    <template #item="{ item, props: option }">
      <v-list-item v-bind="option" density="compact">
        <template v-if="item.user" #prepend>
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
      <div v-if="loadFailed" class="flex flex-wrap items-center justify-between gap-2 px-4 py-1">
        <span role="status">{{ t('projectSettings.control.loadFailed') }}</span>
        <v-btn variant="text" color="primary" :loading="isLoading" @mousedown.prevent @click="retry">
          {{ t('activities.ui.retry') }}
        </v-btn>
      </div>
    </template>
  </v-autocomplete>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoProjectMemberLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { usePagedOptionSearch } from '@/composables/usePagedOptionSearch';
import { ProjectService } from '@/services/project.service';
import { useUserStore } from '@/stores/user-store';
import {
  MEMBER_PAGE_SIZE,
  nextMemberOffset,
  projectMemberName,
  projectMemberOption,
  type ProjectMemberOption,
} from '../model/project-control-members';

const props = defineProps<{
  workspaceSlug: string;
  projectId: string;
  label: string;
  defaults: DtoProjectMemberLight[];
  assignees?: boolean;
  active: boolean;
  disabled: boolean;
}>();
const selected = defineModel<string[]>({ required: true });
const { t } = useI18n();
const { user } = storeToRefs(useUserStore());
const selectedOptions = shallowRef<ProjectMemberOption[]>([]);

function memberTitle(item: ProjectMemberOption | string) {
  if (typeof item === 'string') return item;
  return projectMemberName(item.user, t('common.states.blocked')) || t('projectSettings.control.noMember');
}

const load = computed(() => {
  const { workspaceSlug, projectId, assignees } = props;
  return async (query: string, offset: number, signal: AbortSignal) => {
    const { result, count, currentMembership } = await ProjectService.getProjectMembers(
      workspaceSlug, projectId,
      { offset, limit: MEMBER_PAGE_SIZE, search_query: query || undefined, desc: false }, signal,
    );
    const members = offset === 0 && !query && currentMembership
      ? [currentMembership, ...result]
      : result;
    return {
      items: members
        .filter((member) => member.member?.is_active === true && (!assignees || (member.role ?? 0) > 5))
        .flatMap(projectMemberOption),
      nextOffset: nextMemberOffset(offset, result.length, count),
    };
  };
});

const { menu, search, items, isLoading, hasMore, loadMore, loadFailed, retry } = usePagedOptionSearch(load);
const knownMembers = computed(() => new Map(
  [...selectedOptions.value, ...props.defaults.flatMap(projectMemberOption), ...items.value]
    .map((option) => [option.id, option]),
));
const selectedInDisplayOrder = computed(() => {
  const id = user.value?.id;
  if (!id || !selected.value.includes(id)) return selected.value;
  return [id, ...selected.value.filter((value) => value !== id)];
});
const selectedTitles = computed(() => selectedInDisplayOrder.value.map((id) =>
  id === user.value?.id ? t('projectSettings.control.you') : memberTitle(knownMembers.value.get(id) ?? { id }),
));
const options = computed(() => {
  if (search.value?.trim()) return items.value;

  const ids = new Set([...selectedInDisplayOrder.value, ...items.value.map(({ id }) => id)]);
  return [...ids].flatMap((id) => {
    const member = knownMembers.value.get(id);
    return member?.user ? [member] : [];
  });
});

function selectMembers(ids: string[] | null) {
  selectedOptions.value = (ids ?? []).flatMap((id) => knownMembers.value.get(id) ?? []);
  selected.value = ids ?? [];
}

function loadVisiblePage(visible: boolean) {
  if (visible && menu.value) loadMore();
}

watch(() => props.active, (active) => {
  if (!active) menu.value = false;
});
watch(menu, (open) => {
  if (!open) search.value = '';
});
</script>
