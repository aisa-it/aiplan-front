<template>
  <v-dialog
    v-model="open"
    class="form-editor-overlay"
    persistent
    :width="dialogWidth"
    max-width="calc(100vw - 24px)"
    aria-labelledby="form-editor-title"
    @after-leave="emit('close')"
  >
    <v-card class="form-editor-card">
      <v-form @submit.prevent="submit">
        <header class="form-editor-heading">
          <h2 id="form-editor-title">{{ title }}</h2>
          <v-btn
            v-if="!smallScreen"
            icon
            variant="text"
            color="text"
            width="28"
            height="28"
            :aria-label="t('common.actions.close')"
            :disabled="saving"
            @click="close"
          >
            <v-icon icon="mdi-close" size="18" />
          </v-btn>
        </header>

        <div v-if="formLoading" class="flex min-h-32 items-center justify-center" role="status">
          <v-progress-circular
            indeterminate
            color="primary"
            :aria-label="t('common.states.loading')"
          />
        </div>
        <div v-else-if="formLoadFailed" class="py-6">
          <p role="alert" class="mb-3 text-error">{{ t('forms.editor.loadError') }}</p>
          <v-btn color="primary" variant="outlined" @click="loadForm">
            {{ t('forms.editor.retry') }}
          </v-btn>
        </div>

        <div v-else :inert="saving">
          <div class="form-editor-fields">
            <v-text-field
              v-model="draft.title"
              :label="t('forms.editor.name')"
              :rules="[nameRule]"
              :disabled="saving"
              density="compact"
            />
            <v-text-field
              :model-value="draft.end_date"
              type="date"
              persistent-placeholder
              clearable
              :label="t('forms.columns.endDate')"
              :rules="[dateRule]"
              :disabled="saving"
              density="compact"
              class="form-editor-date"
              @update:model-value="draft.end_date = $event ?? ''"
            />
          </div>

          <fieldset class="form-editor-access min-w-0">
            <legend>{{ t('forms.editor.access') }}</legend>
            <v-radio-group
              v-model="draft.auth_require"
              :inline="!smallScreen"
              hide-details
              :disabled="saving"
              color="#3f75ff"
            >
              <v-radio :label="t('forms.editor.anonymous')" :value="false" />
              <v-radio :label="t('forms.editor.authenticated')" :value="true" />
            </v-radio-group>
          </fieldset>

          <div class="form-editor-project">
            <v-checkbox
              v-model="autoCreateIssue"
              :label="t('forms.editor.autoCreateIssue')"
              :disabled="saving"
              color="#3f75ff"
              density="compact"
              hide-details
            />
            <v-autocomplete
              :model-value="draft.target_project_id"
              :items="projectOptions"
              :loading="autoCreateIssue && projectsLoading"
              :label="t('forms.editor.project')"
              :rules="[projectRule]"
              :disabled="!autoCreateIssue || saving || projectsLoading"
              density="compact"
              hide-details="auto"
              class="form-editor-project-select"
              @update:model-value="selectProject"
            />
            <v-select
              v-if="autoCreateIssue"
              v-model="draft.default_issue_priority"
              :items="priorityOptions"
              :label="t('forms.editor.priority')"
              :disabled="saving"
              density="compact"
              hide-details
              clearable
              class="form-editor-priority"
            >
              <template #selection="{ item }">
                <PrioritySingleIcon :type="item.value" class="mr-2" />
                {{ item.title }}
              </template>
              <template #item="{ props: itemProps, item }">
                <v-list-item v-bind="itemProps">
                  <template #prepend>
                    <PrioritySingleIcon :type="item.value" class="mr-3" />
                  </template>
                </v-list-item>
              </template>
            </v-select>
          </div>
          <div
            v-if="autoCreateIssue && projectsLoadFailed"
            class="flex flex-wrap items-center gap-2"
          >
            <span role="alert" class="text-error">{{ t('forms.editor.projectLoadError') }}</span>
            <v-btn variant="text" color="primary" @click="loadProjects">
              {{ t('forms.editor.retry') }}
            </v-btn>
          </div>
          <div v-if="templatesLoadFailed" class="flex flex-wrap items-center gap-2">
            <span role="alert" class="text-error">{{ t('forms.editor.templatesLoadError') }}</span>
            <v-btn variant="text" color="primary" @click="retryTemplates">
              {{ t('forms.editor.retry') }}
            </v-btn>
          </div>

          <fieldset class="mt-2 min-w-0">
            <legend>{{ t('forms.editor.notifications') }}</legend>
            <div class="form-editor-notifications">
              <v-checkbox
                v-model="draft.notification_channels.telegram"
                :label="t('common.fields.telegram')"
                :disabled="saving"
                color="#3f75ff"
                density="compact"
                hide-details
              />
              <v-checkbox
                v-model="draft.notification_channels.app"
                :label="t('forms.editor.system')"
                :disabled="saving"
                color="#3f75ff"
                density="compact"
                hide-details
              />
              <v-checkbox
                v-model="draft.notification_channels.email"
                :label="t('common.fields.email')"
                :disabled="saving"
                color="#3f75ff"
                density="compact"
                hide-details
              />
            </div>
          </fieldset>

          <div class="form-editor-description mt-6">
            <EditorTipTap
              v-model="draft.description"
              :placeholder="t('common.fields.description')"
              :editable="!saving"
              :show-actions="false"
              :excluded-tabs="excludedEditorTabs"
              disable-images
            />
          </div>

          <div class="mt-6">
            <FormQuestionEditor
              v-for="(field, index) in draft.fields"
              :key="field.key"
              v-model="draft.fields[index]"
              :index="index"
              :fields="draft.fields"
              :auto-create-issue="autoCreateIssue"
              :property-templates="propertyTemplates"
              @move="moveQuestion(index, $event)"
              @remove="removeQuestion(index)"
              @select-issue-name="selectIssueName(index)"
              @move-option="(option, direction) => moveOption(index, option, direction)"
              @remove-option="removeOption(index, $event)"
            />

            <v-menu>
              <template #activator="{ props: activatorProps }">
                <v-btn
                  v-bind="activatorProps"
                  color="#3f75ff"
                  variant="text"
                  prepend-icon="mdi-plus"
                  width="158"
                  height="40"
                  class="form-editor-button form-editor-add"
                  :aria-label="t('forms.editor.addQuestion')"
                  :disabled="saving"
                >
                  {{ t('common.actions.add') }}
                </v-btn>
              </template>
              <v-list density="compact">
                <v-list-item
                  v-for="type in questionTypes"
                  :key="type"
                  :title="t(`forms.question.types.${type}`)"
                  @click="addQuestion(type)"
                />
              </v-list>
            </v-menu>
          </div>
        </div>

        <footer class="form-editor-actions">
          <v-btn
            color="var(--form-editor-action-color)"
            variant="outlined"
            height="40"
            :width="actionWidth"
            class="form-editor-button"
            :disabled="saving"
            @click="close"
          >
            {{ t('forms.editor.cancel') }}
          </v-btn>
          <v-btn
            v-if="!formLoadFailed"
            type="submit"
            color="var(--form-editor-action-color)"
            variant="flat"
            height="40"
            :width="actionWidth"
            class="form-editor-button text-white"
            :loading="saving"
            :disabled="!canSubmit"
          >
            {{ t(formSlug ? 'common.actions.edit' : 'common.actions.create') }}
          </v-btn>
        </footer>
      </v-form>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';

import PrioritySingleIcon from '@/components/icons/PrioritySingleIcon.vue';
import { EditorTipTap } from '@/modules/editor';
import { toast } from '@/modules/toast/toast';
import { useFormEditor } from '../composables/useFormEditor';
import { FORM_PRIORITIES, FORM_QUESTION_TYPES } from '../model/form.types';
import FormQuestionEditor from './FormQuestionEditor.vue';

const props = defineProps<{ workspaceSlug: string; formSlug?: string }>();
const emit = defineEmits<{ close: []; saved: [] }>();
const { t } = useI18n();
const { width } = useDisplay();
const smallScreen = computed(() => width.value < 600);
const dialogWidth = computed(() => width.value <= 1010 ? '90vw' : '60vw');
const actionWidth = computed(() => {
  if (smallScreen.value) return '100%';
  return props.formSlug ? 170 : 100;
});

const open = ref(true);
const validating = ref(false);
const {
  draft,
  autoCreateIssue,
  formLoading,
  formLoadFailed,
  saving,
  projectOptions,
  projectsLoading,
  projectsLoadFailed,
  propertyTemplates,
  templatesLoading,
  templatesLoadFailed,
  loadForm,
  loadProjects,
  retryTemplates,
  selectProject,
  dateError,
  save,
  addQuestion,
  moveQuestion,
  removeQuestion,
  moveOption,
  removeOption,
  selectIssueName,
} = useFormEditor(props.workspaceSlug, props.formSlug);

const excludedEditorTabs = ['drawio', 'mermaid'];
const questionTypes = FORM_QUESTION_TYPES.filter((type) => type !== 'multiselect');
const priorityOptions = computed(() =>
  FORM_PRIORITIES.map((value) => ({ value, title: t(`issues.groups.priorities.${value}`) })),
);
const title = computed(() =>
  props.formSlug ? t('forms.editor.edit', { slug: props.formSlug }) : t('forms.editor.create'),
);
const canSubmit = computed(() =>
  !saving.value && !validating.value && !formLoading.value && !formLoadFailed.value &&
  Boolean(draft.value.title.trim()) &&
  (!autoCreateIssue.value || (Boolean(draft.value.target_project_id) && !templatesLoading.value)),
);

function nameRule(value: string) {
  return Boolean(value?.trim()) || t('forms.editor.nameRequired');
}

function projectRule(value: string | null) {
  return !autoCreateIssue.value || Boolean(value) || t('forms.editor.projectRequired');
}

function dateRule(value: string | null) {
  const error = dateError(value);
  return error ? t(error) : true;
}

function close() {
  if (!saving.value) open.value = false;
}

async function submit(event: PromiseLike<{ valid: boolean }>) {
  if (!canSubmit.value) return;
  validating.value = true;
  try {
    if (!((await event).valid) || !open.value || !(await save())) return;
    toast.success(t(props.formSlug ? 'forms.editor.updated' : 'forms.editor.created'));
    emit('saved');
    close();
  } finally {
    validating.value = false;
  }
}
</script>

<style scoped>
.form-editor-overlay {
  --v-overlay-opacity: 0.4;
}

.form-editor-card {
  --form-editor-action-color: #3f75ff;
  padding: 24px;
  border-radius: 16px;
  scrollbar-width: none;
}

.form-editor-card.v-theme--dark {
  --form-editor-action-color: #5685fb;
  box-shadow: 0 1px 5px rgb(255 255 255 / 20%), 0 2px 2px rgb(255 255 255 / 14%);
}

.form-editor-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 16px;
}

.form-editor-heading h2 {
  overflow-wrap: anywhere;
  font-size: 24px;
  font-weight: 500;
  line-height: 1.185;
}

.form-editor-fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, min(340px, 50%));
  column-gap: 8px;
}

.form-editor-fields :deep(.v-field),
.form-editor-project :deep(.v-field) {
  --v-input-control-height: 40px;
}

.form-editor-card :deep(.v-label) {
  font-size: 14px;
  opacity: 1;
}

.form-editor-card :deep(.v-field-label) {
  color: #8b8b98;
}

.form-editor-card :deep(.v-field-label--floating) {
  top: 5px;
  transform: none;
  font-size: 10.5px;
  line-height: 13px;
}

.form-editor-card :deep(.v-field:not(.v-field--focused):not(.v-field--error) .v-field__outline::before) {
  border-color: rgb(var(--v-theme-border));
  opacity: 1;
}

.form-editor-date :deep(.v-field__clearable) {
  position: absolute;
  z-index: 1;
  inset-block: 0;
  inset-inline-end: 24px;
}

.form-editor-date :deep(input::-webkit-calendar-picker-indicator) {
  position: absolute;
  inset-inline-end: 0;
  margin: 0;
  opacity: 0.65;
  cursor: pointer;
}

.form-editor-access {
  margin-top: 14px;
}

.form-editor-project,
.form-editor-notifications {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  column-gap: 16px;
}

.form-editor-project :deep(.v-checkbox .v-selection-control),
.form-editor-notifications :deep(.v-checkbox .v-selection-control) {
  --v-selection-control-size: 40px;
}

.form-editor-project :deep(.v-checkbox .v-selection-control--dirty .v-icon),
.form-editor-notifications :deep(.v-checkbox .v-selection-control--dirty .v-icon) {
  background: linear-gradient(white, white) center / 12px 12px no-repeat;
}

.form-editor-project-select {
  flex: 0 1 200px;
  width: 200px;
}

.form-editor-project-select :deep(.v-field--disabled .v-field__outline) {
  display: none;
}

.form-editor-priority {
  flex: 0 1 160px;
  width: 160px;
}

.form-editor-description :deep(.editor-tiptap__body) {
  min-height: 210px;
}

.form-editor-description :deep(.editor-tiptap__editor-content) {
  height: 210px;
  min-height: 210px;
  overflow-y: auto;
  scrollbar-width: none;
}

.form-editor-description :deep(.editor-tiptap__content) {
  min-height: 210px;
}

.form-editor-description :deep(p.is-editor-empty:first-child::before) {
  color: rgb(var(--v-theme-text));
}

.form-editor-description :deep(.editor-toolbar:not(.editor-toolbar--mobile)) {
  position: relative;
}

.form-editor-description :deep(.editor-toolbar__primary) {
  padding-block: 5px;
}

.form-editor-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}

.form-editor-button {
  line-height: 18px;
  text-transform: none;
}

.form-editor-add {
  justify-content: flex-start;
  padding-inline: 12px;
}

.form-editor-add :deep(.v-btn__prepend) {
  margin-inline-end: 16px;
}

@media (max-width: 599px) {
  .form-editor-fields {
    grid-template-columns: minmax(0, 1fr);
  }

  .form-editor-project,
  .form-editor-notifications {
    flex-direction: column;
  }

  .form-editor-project-select,
  .form-editor-priority {
    flex-basis: auto;
    width: 100%;
  }

  .form-editor-actions {
    flex-direction: column-reverse;
  }
}
</style>
