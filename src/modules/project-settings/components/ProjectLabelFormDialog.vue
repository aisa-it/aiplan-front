<template>
  <v-dialog
    :model-value="true"
    :aria-label="title"
    :persistent="pending"
    max-width="704"
    @update:model-value="(open) => { if (!open) emit('close'); }"
  >
    <v-card rounded="xl">
      <v-form :disabled="pending" validate-on="submit lazy" @submit.prevent="submit">
        <v-card-title>{{ title }}</v-card-title>
        <v-card-text class="grid gap-3">
          <v-text-field
            v-model="name"
            :label="t('projectSettings.fields.name')"
            :rules="nameRules"
            density="compact"
            hide-details="auto"
          />
          <v-text-field
            v-model="color"
            :label="t('projectSettings.fields.color')"
            :rules="colorRules"
            density="compact"
            hide-details="auto"
          >
            <template #append-inner>
              <ProjectColorPicker v-model="color" :label="t('projectSettings.fields.color')" :disabled="pending" opaque-only />
            </template>
          </v-text-field>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn
            height="40" min-width="110" variant="outlined" color="primary"
            :disabled="pending"
            @click="emit('close')"
          >
            {{ t('common.actions.cancel') }}
          </v-btn>
          <v-btn
            height="40" min-width="110" variant="flat" color="primary" class="text-white!" type="submit"
            :disabled="pending"
            :loading="pending"
          >
            {{ t(tag ? 'common.actions.change' : 'common.actions.create') }}
          </v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SubmitEventPromise } from 'vuetify';
import type { DtoLabelLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useProjectPalette } from '../composables/useProjectPalette';
import ProjectColorPicker from './ProjectColorPicker.vue';

const props = defineProps<{ tag?: DtoLabelLight; pending: boolean }>();
const emit = defineEmits<{ close: []; submit: [tag: { name: string; color: string }] }>();
const { t } = useI18n();
const { palette, getThemeColor } = useProjectPalette();

const title = computed(() => t(props.tag ? 'projectSettings.labels.editTitle' : 'projectSettings.labels.createTitle'));
const name = ref(props.tag?.name ?? '');
const color = ref(props.tag
  ? getThemeColor(props.tag.color)
  : palette.value[Math.floor(Math.random() * palette.value.length)]!);

const nameRules = [
  (value: string) => !!value || t('projectSettings.labels.nameRequired'),
  (value: string) => !!value?.trim() || t('projectSettings.labels.nameWhitespace'),
  (value: string) => (value?.length ?? 0) < 300 || t('projectSettings.labels.nameTooLong'),
];
const colorRules = [
  (value: string) => /^#[0-9a-f]{6}$/i.test(value) || t('projectSettings.labels.invalidColor'),
];

async function submit(event: SubmitEventPromise) {
  const { valid } = await event;
  if (valid && !props.pending) emit('submit', { name: name.value, color: color.value });
}
</script>
