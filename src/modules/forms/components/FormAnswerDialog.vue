<template>
  <v-dialog
    v-model="open"
    :width="width <= 1280 ? '100%' : '70vw'"
    height="80vh"
    :aria-labelledby="titleId"
    scrollable
    @after-leave="emit('close')"
  >
    <v-card class="form-answer-dialog">
      <v-card-title>
        <h2
          :id="titleId"
          class="wrap-break-word whitespace-normal text-xl font-normal"
        >
          {{ title }}
        </h2>
      </v-card-title>

      <v-card-text
        v-if="loading"
        class="flex items-center justify-center"
        role="status"
        :aria-label="t('common.states.loading')"
      >
        <v-progress-circular indeterminate color="primary" />
      </v-card-text>

      <v-card-text v-else-if="loadError">
        <p role="alert" class="mb-3">{{ t('forms.answers.dialogLoadError') }}</p>
        <v-btn color="primary" variant="outlined" @click="retry += 1">
          {{ t('forms.answers.retry') }}
        </v-btn>
      </v-card-text>

      <v-card-text v-else-if="answer">
        <div
          v-if="answer.responder || answer.created_at"
          class="mb-8 flex flex-wrap items-center gap-3 text-medium-emphasis"
        >
          <template v-if="answer.responder">
            <UserAvatarMenu :user="answer.responder" size="small" />
            <span v-if="responderName">{{ responderName }}</span>
          </template>
          <time v-if="answer.created_at" :datetime="answer.created_at">
            {{ formatDateTime(answer.created_at) }}
          </time>
        </div>

        <ol v-if="answerFields.length" class="space-y-5">
          <li v-for="({ field, asset }, index) in answerFields" :key="index">
            <h3 class="mb-2 wrap-break-word whitespace-pre-wrap text-lg font-semibold">
              {{ index + 1 }}. {{ field.label }}
            </h3>
            <template v-if="field.type === 'attachment'">
              <FormAnswerAttachment v-if="asset" :asset="asset" />
              <p v-else>{{ labels.empty }}</p>
            </template>
            <ul
              v-else-if="
                field.type === 'multiselect' && Array.isArray(field.value) && field.value.length
              "
              class="wrap-break-word whitespace-pre-wrap"
            >
              <li v-for="(option, optionIndex) in field.value" :key="optionIndex">
                {{ formatAnswerValue({ ...field, value: option }, labels) }}
              </li>
            </ul>
            <p v-else class="flex items-center gap-2 wrap-break-word whitespace-pre-wrap">
              <span
                v-if="field.type === 'color' && isHexColor(field.value)"
                class="h-4 w-4 shrink-0 rounded-full border border-border"
                :style="{ backgroundColor: field.value }"
                aria-hidden="true"
              />
              {{ formatAnswerValue(field, labels) }}
            </p>
          </li>
        </ol>
        <p v-else>{{ labels.empty }}</p>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';

import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { getUserName } from '@/utils/helpers';
import { formatDateTime } from '@/utils/time';

import { FormService } from '../api/forms.service';
import {
  formatAnswerValue,
  getAnswerAttachment,
  type FormAnswer,
} from '../model/form-answer';
import FormAnswerAttachment from './FormAnswerAttachment.vue';

const props = defineProps<{
  workspaceSlug: string;
  formSlug: string;
  formTitle: string;
  answerSeqId: number;
}>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const { width } = useDisplay();

const titleId = useId();
const open = ref(true);
const loading = ref(false);
const loadError = ref(false);
const answer = shallowRef<FormAnswer>();
const retry = ref(0);
const labels = computed(() => ({
  yes: t('common.states.yes'),
  no: t('common.states.no'),
  empty: t('forms.answers.noAnswer'),
  attachment: t('forms.answers.attachment'),
}));
const answerFields = computed(() => {
  const record = answer.value;
  return record?.fields?.map((field) => ({
    field,
    asset: field.type === 'attachment'
      ? getAnswerAttachment(record, field.value)
      : undefined,
  })) ?? [];
});
const responderName = computed(() => {
  const responder = answer.value?.responder;
  if (!responder) return '';
  return getUserName(responder, false) || responder.username || '';
});
const title = computed(() => {
  const form = props.formTitle || answer.value?.form?.title || '';
  if (!answer.value) return form;
  const username = answer.value.responder?.username;
  const user = username ? '@' + username : responderName.value;
  return user
    ? t('forms.answers.dialogTitleNamed', { form, user })
    : t('forms.answers.dialogTitleAnonymous', { form });
});

watch(
  [open, () => props.workspaceSlug, () => props.formSlug, () => props.answerSeqId, retry],
  async ([isOpen, workspaceSlug, formSlug, answerSeqId], _, onCleanup) => {
    if (!isOpen) return;

    const controller = new AbortController();
    const { signal } = controller;
    onCleanup(() => controller.abort());

    loading.value = true;
    loadError.value = false;
    answer.value = undefined;
    try {
      const result = await FormService.getAnswer(workspaceSlug, formSlug, answerSeqId, signal);
      if (!signal.aborted) answer.value = result;
    } catch {
      if (!signal.aborted) loadError.value = true;
    } finally {
      if (!signal.aborted) loading.value = false;
    }
  },
  { immediate: true },
);

function isHexColor(value: unknown): value is string {
  return (
    typeof value === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)
  );
}
</script>

<style scoped>
.form-answer-dialog {
  border-radius: 16px;
}
</style>
