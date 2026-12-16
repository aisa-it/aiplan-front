<template>
  <section class="min-w-0 p-4">
    <h1 class="mb-4 text-[2.125rem] font-normal leading-10 tracking-[0.25px] break-words">
      {{ heading }}
    </h1>

    <v-data-table-server
      :headers="headers"
      :items="answers"
      :items-length="total"
      :items-per-page="pageSize"
      :page="page"
      :loading="loading"
      item-value="seq_id"
      hover
      class="form-answers-table rounded-lg border border-solid border-border"
      @click:row="openAnswerRow"
    >
      <template #item.seq_id="{ item }">
        <button
          v-if="item.seq_id != null"
          type="button"
          :aria-label="t('forms.answers.open', { number: item.seq_id })"
          class="cursor-pointer hover:underline focus-visible:underline"
          @click.stop="openAnswer(item)"
        >
          {{ item.seq_id }}
        </button>
        <span v-else>–</span>
      </template>

      <template #item.responder="{ item }">
        <div v-if="item.responder" class="flex items-center gap-2">
          <div class="shrink-0" @click.stop>
            <UserAvatarMenu :user="item.responder" size="small" />
          </div>
          <span class="truncate">{{ item.responder.username || getUserName(item.responder) }}</span>
        </div>
        <span v-else>{{ t('forms.answers.anonymous') }}</span>
      </template>

      <template #item.question="{ item }">
        <div class="py-2">
          <p v-for="(field, index) in item.fields?.slice(0, previewLength)" :key="index" class="truncate">
            {{ t('forms.answers.questionPreview', { number: index + 1, label: field.label ?? '' }) }}
          </p>
          <p v-if="item.fields && item.fields.length > previewLength" class="text-medium-emphasis">
            {{ t('forms.answers.moreQuestions', item.fields.length - previewLength) }}
          </p>
        </div>
      </template>

      <template #item.answer="{ item }">
        <div class="py-2">
          <p v-for="(field, index) in item.fields?.slice(0, previewLength)" :key="index" class="truncate">
            {{ t('forms.answers.answerPreview', {
              number: index + 1,
              value: formatAnswerValue(field, answerLabels),
            }) }}
          </p>
          <p v-if="item.fields && item.fields.length > previewLength" class="text-medium-emphasis">
            {{ t('forms.answers.moreAnswers', item.fields.length - previewLength) }}
          </p>
        </div>
      </template>

      <template #item.created_at="{ item }">
        {{ item.created_at ? formatDateTime(item.created_at) : '–' }}
      </template>

      <template #loading>
        <div class="flex justify-center p-8" role="status" :aria-label="t('common.states.loading')">
          <DefaultLoader />
        </div>
      </template>

      <template #no-data>
        <div class="flex flex-col items-center gap-2 py-12">
          <template v-if="loadFailed">
            <p role="alert">{{ t('forms.answers.loadError') }}</p>
            <v-btn variant="text" color="primary" @click="refresh">
              {{ t('forms.answers.retry') }}
            </v-btn>
          </template>
          <template v-else>
            <DocumentIcon :width="56" :height="56" aria-hidden="true" />
            <p>{{ t('forms.answers.empty') }}</p>
          </template>
        </div>
      </template>

      <template #bottom>
        <PaginationDefault
          v-if="total > 0"
          v-model:selected-page="page"
          v-model:rows-per-page="pageSize"
          :rows-number="total"
          class="px-3 pb-2"
        />
      </template>
    </v-data-table-server>

    <FormAnswerDialog
      v-if="selectedAnswer !== null"
      :workspace-slug="workspaceSlug"
      :form-slug="formSlug"
      :form-title="formTitle || formSlug"
      :answer-seq-id="selectedAnswer"
      @close="selectedAnswer = null"
    />
  </section>
</template>

<script setup lang="ts">
import { useTitle } from '@vueuse/core';
import { computed, ref, toRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DataTableHeader } from 'vuetify';

import DocumentIcon from '@/components/icons/DocumentIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import PaginationDefault from '@/components/pagination/PaginationDefault.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { getUserName } from '@/utils/helpers';
import { formatDateTime } from '@/utils/time';
import FormAnswerDialog from '../components/FormAnswerDialog.vue';
import { useFormAnswers } from '../composables/useFormAnswers';
import { formatAnswerValue, type FormAnswer } from '../model/form-answer';

const props = defineProps<{ workspaceSlug: string; formSlug: string }>();
const { t } = useI18n();
const { formTitle, answers, total, page, pageSize, loading, loadFailed, refresh } =
  useFormAnswers(toRef(props, 'workspaceSlug'), toRef(props, 'formSlug'));

const heading = computed(() => t('forms.answers.title', { form: formTitle.value || props.formSlug }));
useTitle(heading, { restoreOnUnmount: (originalTitle) => originalTitle });

const previewLength = 2;
const selectedAnswer = ref<number | null>(null);
watch([() => props.workspaceSlug, () => props.formSlug], () => {
  selectedAnswer.value = null;
});

const answerLabels = computed(() => ({
  yes: t('common.states.yes'),
  no: t('common.states.no'),
  empty: t('forms.answers.noAnswer'),
  attachment: t('forms.answers.attachment'),
}));

const headers = computed<DataTableHeader[]>(() => [
  { key: 'seq_id', title: '№', sortable: false, width: 72 },
  { key: 'responder', title: t('forms.answers.responder'), sortable: false, width: 200 },
  { key: 'question', title: t('forms.answers.question'), sortable: false, width: '33%' },
  { key: 'answer', title: t('forms.answers.answer'), sortable: false },
  { key: 'created_at', title: t('forms.answers.createdAt'), sortable: false, width: 152 },
]);

function openAnswer(answer: FormAnswer) {
  if (answer.seq_id != null) selectedAnswer.value = answer.seq_id;
}

function openAnswerRow(_: MouseEvent, { item }: { item: FormAnswer }) {
  openAnswer(item);
}
</script>

<style scoped>
.form-answers-table {
  font-size: 0.8125rem;
  font-weight: 400;
}

.form-answers-table :deep(table) {
  min-width: 760px;
  table-layout: fixed;
}

.form-answers-table :deep(.v-data-table__th) {
  font-size: 0.75rem;
  font-weight: 500;
}

.form-answers-table :deep(.v-data-table__tr--clickable) {
  cursor: pointer;
}
</style>
