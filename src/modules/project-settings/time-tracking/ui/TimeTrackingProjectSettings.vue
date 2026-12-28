<template>
  <div>
    <div class="row mobile-block q-mt-md">
      <div class="col">
        <h4 class="text-lg font-semibold text-brand-base">
          Списание при смене статуса
        </h4>
        <p class="text-sm text-brand-secondary">
          Спрашивать ли потраченное время, когда задачу переводят в завершённый
          или отменённый статус. При обязательном заполнении закрыть задачу без
          списания нельзя, в том числе через API
        </p>
      </div>
      <div class="col q-mt-xs">
        <q-select
          ref="selectRef"
          v-model="mode"
          dense
          emit-value
          map-options
          label="Списание при смене статуса"
          class="base-selector"
          :options="WORKLOG_ON_STATE_CHANGE_CHOICES"
          :popup-content-style="selectWidth"
        />
      </div>
    </div>

    <q-card-actions style="background-color: transparent" align="right">
      <q-btn
        :flat="!hasChanges"
        :outline="!hasChanges"
        no-caps
        :class="hasChanges ? 'primary-btn' : 'secondary-btn'"
        :disable="!hasChanges"
        :loading="saving"
        @click="onSubmit"
      >
        Сохранить
      </q-btn>
    </q-card-actions>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { storeToRefs } from 'pinia';

import { useProjectStore } from 'src/stores/project-store';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import { useNotificationStore } from 'src/stores/notification-store';

import { useFormChanges } from 'src/composables/useFormChanges';
import { useResizeObserverSelect } from 'src/utils/useResizeObserverSelect';

import { WORKLOG_ON_STATE_CHANGE_CHOICES } from 'src/constants/constants';
import { SUCCESS_UPDATE_DATA } from 'src/constants/notifications';
import { IProject, WorklogOnStateChange } from 'src/interfaces/projects';

import { updateProject } from '../../services/api';

const projectStore = useProjectStore();
const { project } = storeToRefs(projectStore);
const { currentWorkspaceSlug } = storeToRefs(useWorkspaceStore());
const { setNotificationView } = useNotificationStore();

const mode = ref<WorklogOnStateChange>('off');
const saving = ref(false);

const selectRef = ref();
const { getWidthStyle: selectWidth } = useResizeObserverSelect(selectRef);

const { hasChanges, init } = useFormChanges(mode, {
  transform: (val) => ({ worklog_on_state_change: val }),
});

const onSubmit = async () => {
  const slug = currentWorkspaceSlug.value as string;
  const payload: Partial<IProject> = { worklog_on_state_change: mode.value };

  saving.value = true;
  try {
    // ошибки показывает перехватчик axios
    await updateProject(slug, project.value.id, payload);
    await projectStore.getProjectInfo(slug, project.value.id);
    setNotificationView({
      open: true,
      type: 'success',
      customMessage: SUCCESS_UPDATE_DATA,
    });
  } catch {
    // уведомление уже показано
  } finally {
    saving.value = false;
  }
};

watch(
  () => project.value,
  (val) => {
    mode.value = val?.worklog_on_state_change ?? 'off';
    init();
  },
  { immediate: true },
);
</script>

<style lang="scss" scoped>
h4 {
  margin-top: 0;
}
</style>
