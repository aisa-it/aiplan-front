<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emits('update:modelValue', $event)"
  >
    <q-card class="worklog-dialog">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">
          {{ worklog ? 'Изменить запись' : 'Списать время' }}
        </div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>

      <q-card-section>
        <WorklogForm
          :workspace-slug="workspaceSlug"
          :project-id="projectId"
          :issue-created-at="issueCreatedAt"
          :is-admin="isAdmin"
          :worklog="worklog"
          :saving="saving"
          @submit="submit"
        />
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';

import WorklogForm from './WorklogForm.vue';

import {
  createIssueWorklog,
  IWorklog,
  IWorklogCreate,
  IWorklogUpdate,
  updateIssueWorklog,
} from '../services/api';

const props = defineProps<{
  modelValue: boolean;
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  // момент создания задачи: раньше этого дня работу не записать
  issueCreatedAt?: string;
  // администратор проекта может записывать за любого участника
  isAdmin: boolean;
  // запись, которую правят; без неё окно создаёт новую
  worklog?: IWorklog | null;
}>();

const emits = defineEmits<{
  'update:modelValue': [value: boolean];
  created: [worklog: IWorklog];
  updated: [worklog: IWorklog];
}>();

const saving = ref(false);

// Правка: на сервер уходят только изменённые поля.
const submitUpdate = async (edited: IWorklog, values: IWorklogCreate) => {
  const body: IWorklogUpdate = {};
  if (values.work_date !== edited.work_date.slice(0, 10))
    body.work_date = values.work_date;
  if (values.spent_minutes !== edited.spent_minutes)
    body.spent_minutes = values.spent_minutes;
  if (values.comment !== edited.comment) body.comment = values.comment;
  if (Object.keys(body).length) {
    const worklog = await updateIssueWorklog(
      props.workspaceSlug,
      props.projectId,
      props.issueId,
      edited.id,
      body,
    );
    emits('updated', worklog);
  }
};

const submitCreate = async (values: IWorklogCreate) => {
  const worklog = await createIssueWorklog(
    props.workspaceSlug,
    props.projectId,
    props.issueId,
    values,
  );
  emits('created', worklog);
};

const submit = async (values: IWorklogCreate) => {
  saving.value = true;
  try {
    // ошибки (дата раньше задачи, нет прав) показывает перехватчик axios
    await (props.worklog
      ? submitUpdate(props.worklog, values)
      : submitCreate(values));
    emits('update:modelValue', false);
  } catch {
    // уведомление уже показано
  } finally {
    saving.value = false;
  }
};
</script>

<style scoped lang="scss">
.worklog-dialog {
  width: min(440px, 95vw);
  border-radius: 12px;
}
</style>
