<template>
  <v-autocomplete
    v-bind="searchFieldIcons"
    v-model="selected"
    v-model:search="term"
    :items="items"
    :label="label"
    :placeholder="placeholder"
    :persistent-placeholder="Boolean(placeholder)"
    :no-data-text="empty"
    :loading="loading"
    :no-filter="Boolean(loadOptions)"
    variant="underlined"
    density="compact"
    hide-details
    multiple
    clearable
    class="mb-2"
  >
    <template v-if="$slots['prepend-item']" #prepend-item><slot name="prepend-item" /></template>
    <template #item="{ item, props: option }">
      <v-list-item v-bind="option" :subtitle="item.subtitle">
        <template v-if="item.color || item.user" #prepend>
          <UserAvatar v-if="item.user" :user="item.user" size="small" class="me-2" />
          <span v-else class="me-2 size-3 rounded-full" :style="{ backgroundColor: item.color }" />
        </template>
      </v-list-item>
    </template>
  </v-autocomplete>
</template>

<script lang="ts">
import type { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

export interface SearchOption {
  value: string;
  title: string;
  subtitle?: string;
  color?: string;
  user?: DtoUserLight;
}
</script>

<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue';
import { watchDebounced } from '@vueuse/core';
import { searchFieldIcons } from '../icons/quasar-icons';
import UserAvatar from '@/components/user-avatar/UserAvatar.vue';

const props = defineProps<{
  label: string;
  unavailable: string;
  empty?: string;
  placeholder?: string;
  options: SearchOption[];
  scopeKey?: string;
  loadOptions?: (term: string, signal: AbortSignal) => Promise<SearchOption[]>;
}>();
const selected = defineModel<string[]>({ required: true });
const term = ref('');
const remote = ref<SearchOption[]>();
const loading = ref(false);
const chosen = new Map<string, SearchOption>();
let request: AbortController | undefined;

const items = computed(() => {
  const available = remote.value ?? props.options;
  const byId = new Map(available.map((option) => [option.value, option]));
  for (const id of selected.value) {
    if (!byId.has(id)) {
      byId.set(id, props.options.find(({ value }) => value === id) ?? chosen.get(id) ?? {
        title: props.unavailable, value: id,
      });
    }
  }
  return [...byId.values()];
});

watch(selected, () => {
  for (const { value, ...option } of items.value) {
    if (selected.value.includes(value) && option.title !== props.unavailable) {
      chosen.set(value, { value, ...option });
    }
  }
});
watch(() => props.scopeKey, () => {
  request?.abort();
  remote.value = undefined;
  term.value = '';
  loading.value = false;
  chosen.clear();
});
watch(term, () => {
  request?.abort();
  loading.value = false;
  if (!term.value) remote.value = undefined;
});
watchDebounced(term, async (value) => {
  if (!props.loadOptions || !value) return;
  const controller = new AbortController();
  request = controller;
  loading.value = true;
  try {
    const options = await props.loadOptions(value, controller.signal);
    if (!controller.signal.aborted) remote.value = options;
  } catch {
    if (!controller.signal.aborted) remote.value = [];
  } finally {
    if (!controller.signal.aborted) loading.value = false;
  }
}, { debounce: 700 });
onScopeDispose(() => request?.abort());
</script>
