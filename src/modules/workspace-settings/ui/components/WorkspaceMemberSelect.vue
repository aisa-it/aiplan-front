<template>
  <q-select
    dense
    use-input
    input-debounce="400"
    class="base-selector"
    :model-value="modelValue"
    :label="label"
    :options="options"
    :option-label="userLabel"
    :clearable="clearable"
    :loading="loading"
    @filter="onFilter"
    @update:model-value="(val) => emits('update:modelValue', val ?? null)"
  >
    <template #option="scope">
      <q-item v-bind="scope.itemProps" class="q-pa-xs">
        <q-item-section avatar class="q-pa-xs q-pr-none">
          <AvatarImage
            :text="initials(scope.opt)"
            :image="scope.opt.avatar_id"
            :member="scope.opt"
            :show-avatar-popup="false"
          />
        </q-item-section>
        <q-item-section class="q-py-xs q-pl-none q-pr-xs">
          <q-item-label class="word-wrap">{{
            userLabel(scope.opt)
          }}</q-item-label>
          <q-item-label caption>{{ scope.opt.email }}</q-item-label>
        </q-item-section>
      </q-item>
    </template>
    <template #no-option>
      <q-item>
        <q-item-section class="text-grey">Никого не найдено</q-item-section>
      </q-item>
    </template>
  </q-select>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import AvatarImage from 'src/components/AvatarImage.vue';
import { userInitials, userLabel } from '../../utils/user-label';

const props = withDefaults(
  defineProps<{
    modelValue: DtoUserLight | null;
    workspaceSlug: string;
    label?: string;
    clearable?: boolean;
    // ID пользователей, которых не предлагать (уже в команде)
    excludeIds?: string[];
  }>(),
  { label: 'Пользователь', clearable: false, excludeIds: () => [] },
);

const emits = defineEmits<{
  'update:modelValue': [value: DtoUserLight | null];
}>();

const workspaceStore = useWorkspaceStore();

const options = ref<DtoUserLight[]>([]);
const loading = ref(false);

const initials = (u: DtoUserLight) => userInitials(u);

const onFilter = (query: string, update: (fn: () => void) => void) => {
  loading.value = true;
  // isInitState = false: не перезаписывать общий список участников в сторе
  workspaceStore
    .getWorkspaceMembers(
      props.workspaceSlug,
      { offset: 0, limit: 20, search_query: query || undefined },
      false,
    )
    .then((res) => {
      const excluded = new Set(props.excludeIds);
      const users = (res?.result ?? [])
        .map((m) => m.member)
        .filter((u): u is DtoUserLight => !!u?.id && !excluded.has(u.id));
      update(() => (options.value = users));
    })
    .catch(() => update(() => (options.value = [])))
    .finally(() => (loading.value = false));
};
</script>
