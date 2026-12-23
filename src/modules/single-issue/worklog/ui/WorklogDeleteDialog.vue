<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emits('update:modelValue', $event)"
  >
    <q-card class="worklog-delete-dialog">
      <q-card-section class="column q-pt-none">
        <h6 class="q-ma-md">Удаление записи работ</h6>
        <span v-if="worklog">
          Удалить запись
          <b>{{ formatMinutes(worklog.spent_minutes) }}</b> за
          {{ dayLabel(worklog.work_date)
          }}<template v-if="workerName">, {{ workerName }}</template
          >?<br />Запись будет удалена навсегда, затраченное время задачи
          уменьшится.
        </span>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn
          dense
          no-caps
          class="secondary-btn"
          style="width: 100px"
          label="Отменить"
          v-close-popup
        />
        <q-btn
          flat
          dense
          no-caps
          class="delete-btn"
          style="width: 100px"
          label="Удалить"
          :loading="deleting"
          @click="emits('delete')"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { IWorklog } from '../services/api';
import { formatMinutes } from '../utils/duration';

const props = defineProps<{
  modelValue: boolean;
  worklog: IWorklog | null;
  deleting: boolean;
}>();

const emits = defineEmits<{
  'update:modelValue': [value: boolean];
  delete: [];
}>();

const workerName = computed(() => {
  const u = props.worklog?.user_detail;
  return [u?.last_name, u?.first_name].filter(Boolean).join(' ');
});

// день работы — дата без времени: через Date он сдвинулся бы часовым поясом
const dayLabel = (day: string) =>
  day.slice(0, 10).split('-').reverse().join('.');
</script>

<style scoped lang="scss">
.worklog-delete-dialog {
  width: min(440px, 95vw);
  border-radius: 12px;
}
</style>
