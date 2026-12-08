<template>
  <v-dialog
    :model-value="true"
    :aria-label="title"
    :persistent="pending"
    max-width="704"
    @update:model-value="(open) => { if (!open) emit('close'); }"
  >
    <v-card rounded="xl">
      <v-form :disabled="pending" @submit.prevent="submit">
        <v-card-title>{{ title }}</v-card-title>
        <v-card-text class="grid gap-4">
          <v-text-field
            v-model="name"
            :label="t('projectSettings.fields.name')"
            :error-messages="nameTouched && !name.trim() ? t('projectSettings.states.nameRequired') : undefined"
            density="compact"
            hide-details="auto"
            @blur="nameTouched = true"
          />
          <v-textarea
            v-model="description"
            :label="t('common.fields.description')"
            density="compact"
            rows="3"
            hide-details
          />
          <v-select
            v-model="group"
            :items="groupOptions"
            :label="t('projectSettings.states.group')"
            density="compact"
            hide-details
          />
          <v-text-field
            v-model="color"
            :label="t('projectSettings.fields.color')"
            density="compact"
            hide-details
          >
            <template #append-inner>
              <ProjectColorPicker v-model="color" :label="t('projectSettings.fields.color')" :disabled="pending" />
            </template>
          </v-text-field>
          <v-checkbox
            v-if="state"
            v-model="isDefault"
            :label="t('projectSettings.states.default')"
            :disabled="pending || state.default === true"
            :hint="t('projectSettings.states.changeDefaultHint')"
            :hide-details="state.default !== true"
            persistent-hint
            color="primary"
            density="compact"
          />
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn
            height="40" min-width="100" variant="outlined" color="primary"
            :disabled="pending"
            @click="emit('close')"
          >
            {{ t('common.actions.cancel') }}
          </v-btn>
          <v-btn
            height="40" min-width="100" variant="flat" color="primary" type="submit"
            :disabled="!canSubmit || pending"
            :loading="pending"
          >
            {{ t(state ? 'common.actions.change' : 'common.actions.create') }}
          </v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  isProjectStateGroup,
  PROJECT_STATE_GROUPS,
  randomStateColor,
  type ProjectState,
  type ProjectStateDraft,
  type ProjectStateGroup,
} from '../model/project-states';
import ProjectColorPicker from './ProjectColorPicker.vue';

const props = defineProps<{ state?: ProjectState; group?: ProjectStateGroup; pending: boolean }>();
const emit = defineEmits<{ close: []; submit: [draft: ProjectStateDraft] }>();
const { t } = useI18n();

const title = computed(() => t(props.state ? 'projectSettings.states.editTitle' : 'projectSettings.states.createTitle'));
const groupOptions = computed(() =>
  PROJECT_STATE_GROUPS.map((value) => ({ value, title: t(`projectSettings.states.groups.${value}`) })),
);
const name = ref(props.state?.name ?? '');
const description = ref(props.state?.description ?? '');
const color = ref(props.state?.color ?? randomStateColor());
const stateGroup = props.state?.group;
const group = ref(stateGroup && isProjectStateGroup(stateGroup) ? stateGroup : props.group);
const isDefault = ref(props.state?.default === true);
const nameTouched = ref(false);
const canSubmit = computed(() => Boolean(name.value.trim() && group.value));

function submit() {
  const selectedGroup = group.value;
  if (!canSubmit.value || !selectedGroup || props.pending) return;
  emit('submit', {
    name: name.value,
    description: description.value,
    color: color.value,
    group: selectedGroup,
    ...(isDefault.value && !props.state?.default ? { default: true } : {}),
  });
}
</script>
