<template>
  <q-dialog ref="dialogRef" :persistent="saving" @hide="onDialogHide">
    <q-card class="status-worklog-dialog">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">Списать время</div>
        <q-space />
        <q-btn icon="close" flat round dense :disable="saving" v-close-popup />
      </q-card-section>

      <q-card-section class="q-pb-none word-wrap">
        Задача перейдёт в статус «{{ stateName }}».
        {{
          required
            ? 'Чтобы закрыть её, спишите потраченное время.'
            : 'Можно сразу списать потраченное время.'
        }}
      </q-card-section>

      <q-card-section>
        <WorklogForm
          :workspace-slug="workspaceSlug"
          :project-id="projectId"
          :issue-created-at="issueCreatedAt"
          :is-admin="isAdmin"
          :saving="saving"
          @submit="submit"
        >
          <template v-if="!required" #actions>
            <q-btn
              flat
              dense
              no-caps
              class="secondary-btn"
              style="width: 130px"
              label="Без списания"
              :disable="saving"
              @click="submit()"
            />
          </template>
        </WorklogForm>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
// Окно списания при закрытии задачи. Открывается через Dialog.create, а не из
// шаблона: в календаре статус меняют из меню, которое закрывается, как только
// мышь уходит в окно, и вложенное окно закрылось бы вместе с ним.
import { ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';

import WorklogForm from './WorklogForm.vue';

import { IWorklogCreate } from '../services/api';

const props = defineProps<{
  workspaceSlug: string;
  projectId: string;
  issueCreatedAt?: string;
  isAdmin: boolean;
  stateName?: string;
  // без записи работ задачу не закрыть
  required: boolean;
  // меняет статус вместе с записью; без записи — только статус
  save: (worklog?: IWorklogCreate) => Promise<void>;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK } = useDialogPluginComponent();

const saving = ref(false);

const submit = async (worklog?: IWorklogCreate) => {
  saving.value = true;
  try {
    await props.save(worklog);
    onDialogOK();
  } catch {
    // ошибку показал перехватчик axios; введённое остаётся в окне
  } finally {
    saving.value = false;
  }
};
</script>

<style scoped lang="scss">
.status-worklog-dialog {
  width: min(440px, 95vw);
  border-radius: 12px;
}
</style>
