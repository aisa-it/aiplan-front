<template>
  <section class="min-w-0 px-4 pt-3">
    <h2 class="mb-4 text-2xl font-semibold">{{ t('projectSettings.tabs.properties') }}</h2>
    <ProjectDefaultProperties :workspace-slug="workspaceSlug" :project-id="projectId" :project-key="projectKey" />

    <section class="mt-4">
      <header class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-base font-semibold">{{ t('projectSettings.properties.custom') }}</h3>
        <v-btn prepend-icon="mdi-plus" color="primary" variant="flat" class="text-white!" height="40"
          :disabled="actionsDisabled" aria-haspopup="dialog" @click="openDialog($event, { type: 'create' })">
          {{ t('common.actions.create') }}
        </v-btn>
      </header>

      <div v-if="loadFailed" class="flex flex-wrap items-center gap-2">
        <span role="status">{{ t('projectSettings.properties.loadFailed') }}</span>
        <v-btn color="primary" variant="text" @click="loadProperties">{{ t('activities.ui.retry') }}</v-btn>
      </div>
      <div v-if="loading && !properties.length" class="flex justify-center py-8" role="status"
        :aria-label="t('common.states.loading')">
        <DefaultLoader />
      </div>
      <p v-else-if="!loadFailed && !properties.length" class="text-medium-emphasis">
        {{ t('projectSettings.properties.empty') }}
      </p>
      <p v-if="sortFailed" class="mb-2 text-error" role="status">{{ t('projectSettings.properties.sortFailed') }}</p>

      <ul ref="list" class="m-0 grid list-none gap-2 p-0" :aria-busy="loading || !!pending">
        <li v-for="(property, index) in properties" :key="property.id"
          class="project-property-card flex min-w-0 items-center gap-3 rounded-lg border border-border p-3 sm:p-4">
          <button type="button" class="project-property-handle grid size-8 shrink-0 place-items-center rounded text-icon"
            :class="{ 'cursor-grab active:cursor-grabbing': !sortDisabled }"
            :disabled="sortDisabled" :aria-label="t('projectSettings.properties.reorder', { name: property.name })"
            @keydown.up.prevent="reorder(index, index - 1)" @keydown.down.prevent="reorder(index, index + 1)">
            <v-icon icon="mdi-drag-vertical" size="24" />
          </button>
          <div class="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <h4 class="text-lg font-medium leading-tight">{{ property.name }}</h4>
            <p class="text-xs text-medium-emphasis">
              {{ isPropertyType(property.type) ? t(`projectSettings.properties.types.${property.type}`) : property.type }} |
              {{ t(property.only_admin ? 'projectSettings.properties.admins' : 'projectSettings.properties.all') }}
            </p>
          </div>
          <div class="flex shrink-0">
            <v-btn icon variant="text" color="icon" size="32" :disabled="actionsDisabled" aria-haspopup="dialog"
              :aria-label="t('common.actions.edit')" @click="openDialog($event, { type: 'edit', property })">
              <EditIcon :width="24" :height="24" />
              <v-tooltip activator="parent" :text="t('common.actions.edit')" />
            </v-btn>
            <v-btn icon variant="text" color="error" size="32" :disabled="actionsDisabled" aria-haspopup="dialog"
              :aria-label="t('common.actions.delete')" @click="openDialog($event, { type: 'delete', property })">
              <BinIcon :width="24" :height="24" color="currentColor" />
              <v-tooltip activator="parent" :text="t('common.actions.delete')" />
            </v-btn>
          </div>
        </li>
      </ul>
    </section>

    <ProjectPropertyFormDialog
      v-if="dialog && dialog.type !== 'delete'"
      :workspace-slug="workspaceSlug" :project-id="projectId" :properties="properties"
      :property="dialog.type === 'edit' ? dialog.property : undefined"
      :pending="pending === 'save'" :save-failed="mutationFailed"
      @close="closeDialog" @submit="save"
    />
    <v-dialog
      v-if="dialog?.type === 'delete'"
      :model-value="true" persistent max-width="400"
      :aria-label="t('projectSettings.properties.deleteTitle')"
    >
      <v-card rounded="xl">
        <v-card-title class="text-lg font-semibold">{{ t('projectSettings.properties.deleteTitle') }}</v-card-title>
        <v-card-text>
          {{ t('projectSettings.properties.deleteWarning') }}
          <p v-if="mutationFailed" class="mt-2 text-error" role="status">{{ t('projectSettings.properties.deleteFailed') }}</p>
        </v-card-text>
        <v-card-actions class="justify-end gap-2 px-4 pb-4">
          <v-btn color="primary" variant="outlined" height="40" min-width="100" :disabled="!!pending" @click="closeDialog">
            {{ t('projectSettings.properties.cancel') }}
          </v-btn>
          <v-btn color="error" variant="flat" class="text-white!" height="40" min-width="100"
            :disabled="!!pending" :loading="pending === 'delete'" @click="remove(dialog.property.id)">
            {{ t('common.actions.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Sortable from 'sortablejs';
import EditIcon from '@/components/icons/EditIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { toast } from '@/modules/toast';
import { useUserStore } from '@/stores/user-store';
import { checkPermissionByProject } from '@/utils/permissions';
import { projectPropertiesApi } from '../api/project-properties';
import { isPropertyType, type ProjectProperty, type ProjectPropertyForm } from '../model/project-properties';
import ProjectDefaultProperties from './ProjectDefaultProperties.vue';
import ProjectPropertyFormDialog from './ProjectPropertyFormDialog.vue';

const props = defineProps<{ workspaceSlug: string; projectId: string; projectKey: string; active: boolean }>();
const { t } = useI18n();
const userStore = useUserStore();
const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

type Dialog = { type: 'create' } | { type: 'edit' | 'delete'; property: ProjectProperty };
const dialog = shallowRef<Dialog>();
let activator: HTMLElement | undefined;
const properties = shallowRef<ProjectProperty[]>([]);
const loading = ref(false);
const loadFailed = ref(false);
const mutationFailed = ref(false);
const sortFailed = ref(false);
const pending = ref<'save' | 'delete' | 'sort'>();
const canManage = computed(() => checkPermissionByProject(userStore.projectRoleName, 'project-settings'));
const actionsDisabled = computed(() => !props.active || !canManage.value || loading.value || loadFailed.value || !!pending.value);
const sortDisabled = computed(() => actionsDisabled.value || !!dialog.value || properties.value.length < 2);

async function loadProperties() {
  if (loading.value || signal.aborted) return;
  loading.value = true;
  loadFailed.value = false;
  try {
    const result = await projectPropertiesApi.list(props.workspaceSlug, props.projectId, signal);
    if (!signal.aborted) properties.value = result;
  } catch {
    if (!signal.aborted) loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

watch([() => props.active, canManage], ([active, allowed]) => {
  if (active && allowed && !pending.value) void loadProperties();
}, { immediate: true });

function openDialog(event: MouseEvent, action: Dialog) {
  activator = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined;
  mutationFailed.value = false;
  dialog.value = action;
}

async function closeDialog() {
  if (pending.value) return;
  const trigger = activator;
  dialog.value = undefined;
  activator = undefined;
  await nextTick();
  if (props.active && !dialog.value && trigger?.isConnected) trigger.focus({ preventScroll: true });
}

async function mutate(kind: 'save' | 'delete', request: () => Promise<unknown>, message: string) {
  if (actionsDisabled.value || signal.aborted) return;
  pending.value = kind;
  mutationFailed.value = false;
  try {
    await request();
    if (signal.aborted) return;
    dialog.value = undefined;
    activator = undefined;
    toast.success(message);
    await loadProperties();
  } catch {
    if (!signal.aborted) mutationFailed.value = true;
  } finally {
    pending.value = undefined;
  }
}

function save(data: ProjectPropertyForm) {
  const action = dialog.value;
  const { workspaceSlug, projectId } = props;
  if (action?.type === 'edit') {
    void mutate('save', () => projectPropertiesApi.update(workspaceSlug, projectId, action.property.id, data),
      t('projectSettings.properties.updated'));
  } else if (action?.type === 'create') {
    const last = properties.value.at(-1)?.sort_order;
    void mutate('save', () => projectPropertiesApi.create(workspaceSlug, projectId, { ...data, sort_order: (last ?? -1) + 1 }),
      t('projectSettings.properties.created'));
  }
}

function remove(id: string) {
  void mutate('delete', () => projectPropertiesApi.remove(props.workspaceSlug, props.projectId, id),
    t('projectSettings.properties.deleted'));
}

async function reorder(from: number, to: number) {
  const property = properties.value[from];
  if (sortDisabled.value || !property || !properties.value[to] || from === to) return;
  const { workspaceSlug, projectId } = props;
  const previous = properties.value;
  const ordered = [...previous];
  ordered.splice(from, 1);
  ordered.splice(to, 0, property);
  pending.value = 'sort';
  sortFailed.value = false;
  properties.value = ordered;
  try {
    const result = await Promise.allSettled(ordered.flatMap(({ id, sort_order }, index) =>
      sort_order === index ? [] : [projectPropertiesApi.update(workspaceSlug, projectId, id, { sort_order: index })],
    ));
    if (signal.aborted) return;
    sortFailed.value = result.some(({ status }) => status === 'rejected');
    properties.value = sortFailed.value ? previous : ordered.map((item, index) => ({ ...item, sort_order: index }));
    await loadProperties();
  } finally {
    pending.value = undefined;
  }
}

const list = ref<HTMLElement | null>(null);
let sortable: Sortable | undefined;
watch(list, (element, _old, onCleanup) => {
  if (!element) return;
  const instance = Sortable.create(element, {
    draggable: '.project-property-card',
    handle: '.project-property-handle',
    ghostClass: 'project-property-sort-ghost',
    animation: 150,
    forceFallback: true,
    fallbackOnBody: true,
    fallbackTolerance: 5,
    delay: 300,
    delayOnTouchOnly: true,
    touchStartThreshold: 5,
    disabled: sortDisabled.value,
    onEnd({ oldIndex, newIndex, item, from }) {
      if (oldIndex == null || newIndex == null || oldIndex === newIndex) return;
      // Vue applies the new order to the original DOM.
      item.remove();
      from.insertBefore(item, from.children[oldIndex] ?? null);
      void reorder(oldIndex, newIndex);
    },
  });
  sortable = instance;
  onCleanup(() => {
    instance.destroy();
    sortable = undefined;
  });
}, { flush: 'post' });
watch(sortDisabled, (disabled) => sortable?.option('disabled', disabled));
</script>

<style scoped>
.project-property-sort-ghost {
  opacity: 0.4;
}

.project-property-handle:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
</style>
