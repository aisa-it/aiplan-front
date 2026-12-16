<template>
  <ul v-if="states.length" ref="list" class="grid list-none gap-2 p-0">
    <li
      v-for="(state, index) in states"
      :key="state.id"
      class="project-state-card flex min-h-[82px] min-w-0 items-center gap-2 rounded-lg border border-border p-3 sm:p-4"
    >
      <button
        v-if="sortableGroup && states.length > 1"
        type="button"
        class="project-state-handle grid size-8 shrink-0 cursor-grab place-items-center rounded text-icon active:cursor-grabbing"
        :disabled="disabled"
        :aria-label="t('projectSettings.states.reorder', { name: translatedName(state) })"
        @keydown.up.prevent="move(index, index - 1)"
        @keydown.down.prevent="move(index, index + 1)"
      >
        <v-icon icon="mdi-drag-vertical" size="24" />
      </button>
      <span v-else class="grid size-8 shrink-0 place-items-center text-icon" aria-hidden="true">
        <v-icon icon="mdi-drag-vertical" size="24" />
      </span>

      <span class="mr-2 size-5 shrink-0 rounded-full" :style="{ backgroundColor: state.color }" aria-hidden="true" />
      <div class="min-w-0 flex-1">
        <h4 class="break-words text-lg font-semibold leading-tight">
          {{ state.default ? t('projectSettings.states.defaultName', { name: translatedName(state) }) : translatedName(state) }}
        </h4>
        <p v-if="state.description" class="whitespace-pre-wrap break-words text-sm">{{ state.description }}</p>
      </div>
      <div class="flex shrink-0">
        <v-btn
          icon variant="text" color="icon" size="32"
          :aria-label="t('common.actions.edit')"
          :disabled="disabled"
          @click="emit('edit', state)"
        >
          <EditIcon :width="24" :height="24" />
          <v-tooltip activator="parent" :text="t('common.actions.edit')" />
        </v-btn>
        <v-btn
          icon variant="text" color="error" size="32"
          :aria-label="t('common.actions.delete')"
          :disabled="disabled"
          @click="emit('remove', state)"
        >
          <BinIcon :width="24" :height="24" color="currentColor" />
          <v-tooltip activator="parent" :text="t('common.actions.delete')" />
        </v-btn>
      </div>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Sortable from 'sortablejs';
import EditIcon from '@/components/icons/EditIcon.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { isProjectStateGroup, type ProjectState } from '../model/project-states';

const props = defineProps<{
  states: ProjectState[];
  sortableGroup: boolean;
  disabled: boolean;
}>();
const emit = defineEmits<{
  edit: [state: ProjectState];
  remove: [state: ProjectState];
  reorder: [stateId: string, position: number];
}>();
const { t } = useI18n();
const list = ref<HTMLElement | null>(null);
let sortable: Sortable | undefined;

function translatedName(state: ProjectState) {
  const name = state.name ?? '';
  const key = name.toLowerCase();
  if (key === 'backlog') return t('projectSettings.states.openStateName');
  return isProjectStateGroup(key) ? t(`projectSettings.states.groups.${key}`) : name;
}

function move(from: number, to: number) {
  const state = props.states[from];
  if (!props.disabled && state && props.states[to] && from !== to) {
    emit('reorder', state.id, to + 1);
  }
}

watch(list, (element, _old, onCleanup) => {
  if (!element || !props.sortableGroup) return;
  const instance = Sortable.create(element, {
    draggable: '.project-state-card',
    handle: '.project-state-handle',
    ghostClass: 'project-state-sort-ghost',
    animation: 150,
    forceFallback: true,
    fallbackOnBody: true,
    fallbackTolerance: 5,
    delay: 300,
    delayOnTouchOnly: true,
    touchStartThreshold: 5,
    disabled: props.disabled,
    onEnd({ oldIndex, newIndex, item, from }) {
      if (oldIndex == null || newIndex == null || oldIndex === newIndex) return;
      // Restore the DOM before Vue applies the order returned by the API.
      item.remove();
      from.insertBefore(item, from.children[oldIndex] ?? null);
      move(oldIndex, newIndex);
    },
  });
  sortable = instance;
  onCleanup(() => {
    instance.destroy();
    sortable = undefined;
  });
}, { flush: 'post' });

watch(() => props.disabled, (disabled) => sortable?.option('disabled', disabled));
</script>

<style scoped>
.project-state-sort-ghost {
  opacity: 0.4;
}

.project-state-handle:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
</style>
