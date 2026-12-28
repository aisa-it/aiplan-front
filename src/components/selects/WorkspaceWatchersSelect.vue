<template>
  <UserMultiSelect
    v-model="selected" :label="label" :current-user="currentUser" :name-for-user="nameForUser"
    :load-options="loadOptions" :disabled="disabled" :saving="saving"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { DtoUserLight, DtoWorkspaceMemberLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { workspaceApi } from '@/services/clients';
import UserMultiSelect from './UserMultiSelect.vue';

const props = defineProps<{
  workspaceSlug: string;
  label: string;
  currentUser?: DtoUserLight | null;
  nameForUser?: (user: DtoUserLight) => string;
  orderBy?: 'id';
  disabled?: boolean;
  saving?: boolean;
}>();
const selected = defineModel<DtoUserLight[]>({ required: true });

const loadOptions = computed(() => {
  const { workspaceSlug, orderBy } = props;
  return async (query: string, offset: number, signal: AbortSignal) => {
    const limit = 15;
    const { data } = await workspaceApi.getWorkspaceMemberList(
      workspaceSlug, {
        offset,
        limit,
        search_query: query || undefined,
        order_by: orderBy,
        desc: orderBy ? false : undefined,
      }, { signal },
    );
    const members: DtoWorkspaceMemberLight[] = data.result ?? [];
    const self: DtoUserLight | undefined = offset === 0 && !query ? data.my_entity?.member : undefined;
    const users = [self, ...members.map(({ member }) => member)];
    const next = offset + members.length;
    return {
      items: users.filter((user): user is DtoUserLight => Boolean(user?.id && user.is_active)),
      nextOffset: members.length && (data.count === undefined ? members.length === limit : next < data.count) ? next : undefined,
    };
  };
});
</script>
