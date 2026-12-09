<template>
  <v-form class="grid min-w-0 grid-cols-1 gap-2 px-4 pt-4" :aria-busy="busy" @submit.prevent="saveTemplate">
    <div class="flex items-start gap-2">
      <ProjectIssueTemplateSelect
        class="min-w-0 flex-1"
        :model-value="selected"
        :workspace-slug="workspaceSlug"
        :project-id="projectId"
        :disabled="busy"
        :can-delete="canEdit"
        @update:model-value="selectTemplate"
        @delete="deleteTarget = $event"
      />
      <v-btn
        color="primary" height="40" class="px-2"
        :aria-label="t('projectSettings.templates.create')"
        :disabled="busy || !canEdit"
        @click="applyTemplate(null)"
      >
        <AddIcon :width="24" :height="24" />
        <span class="max-[720px]:hidden">{{ t('projectSettings.templates.create') }}</span>
      </v-btn>
    </div>

    <v-text-field
      v-model="name"
      :label="t('common.fields.name')"
      :rules="[(value: string) => !!value || t('projectSettings.templates.nameFieldRequired')]"
      :disabled="busy || !canEdit || !!savedTemplate"
      class="mb-4"
      density="compact"
      hide-details="auto"
    />

    <EditorTipTap
      :key="editorRevision"
      v-model="content"
      editor-id="new-issue-template-editor"
      :workspace-slug="workspaceSlug"
      :project-identifier="projectIdentifier"
      :editable="!busy && canEdit && !savedTemplate"
      :show-actions="false"
      :excluded-tabs="['drawio', 'mermaid']"
      disable-images
      @get-editor="setEditor"
    />

    <p v-if="saveError" role="status" class="text-sm">{{ t(saveError) }}</p>
    <div v-if="savedTemplate && !busy" class="flex flex-wrap items-center gap-x-3">
      <span role="status">{{ t('projectSettings.templates.savedLoadFailed') }}</span>
      <v-btn variant="text" color="primary" @click="openSavedTemplate">
        {{ t('activities.ui.retry') }}
      </v-btn>
    </div>

    <div class="flex justify-end gap-2 px-4 py-2 max-[720px]:px-0">
      <v-btn
        v-if="hasContent || selected || savedTemplate"
        variant="outlined" color="primary" height="40"
        :min-width="selected ? 140 : 100"
        :disabled="busy || !canEdit"
        class="max-[720px]:min-w-0! max-[720px]:flex-1"
        @click="applyTemplate(null)"
      >
        {{ t('projectSettings.templates.clear') }}
      </v-btn>
      <span class="inline-flex max-[720px]:flex-1">
        <v-btn
          type="submit" variant="flat" color="primary" height="40"
          :min-width="selected ? 140 : 105"
          :disabled="!canSave" :loading="saving"
          class="max-[720px]:w-full max-[720px]:min-w-0!"
        >
          {{ t(selected ? 'common.actions.edit' : 'common.actions.save') }}
        </v-btn>
        <v-tooltip v-if="saveHint" activator="parent" :text="saveHint" />
      </span>
    </div>
  </v-form>

  <v-dialog
    :model-value="!!deleteTarget"
    :persistent="deleting"
    :aria-label="t('projectSettings.templates.deleteTitle')"
    max-width="520"
    @update:model-value="(open) => { if (!open && !deleting) deleteTarget = null; }"
  >
    <v-card rounded="xl">
      <v-card-title>{{ t('projectSettings.templates.deleteTitle') }}</v-card-title>
      <v-card-text>
        <i18n-t keypath="projectSettings.templates.deleteQuestion" scope="global" tag="p" class="[overflow-wrap:anywhere]">
          <template #name><b v-if="deleteTarget?.name"> "{{ deleteTarget.name }}"</b></template>
        </i18n-t>
        <p>{{ t('projectSettings.templates.deleteWarning') }}</p>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn variant="outlined" color="primary" height="40" min-width="100"
          :disabled="deleting" @click="deleteTarget = null">
          {{ t('common.actions.cancel') }}
        </v-btn>
        <v-btn variant="flat" color="error" class="text-white!" height="40" min-width="100"
          :disabled="!canEdit" :loading="deleting" @click="deleteTemplate">
          {{ t('common.actions.delete') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Editor } from '@tiptap/core';
import AddIcon from '@/components/icons/AddIcon.vue';
import { EditorTipTap } from '@/modules/editor';
import { toast } from '@/modules/toast';
import { projectsApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { checkPermissionByProject } from '@/utils/permissions';
import { loadProjectIssueTemplatePage, type ProjectIssueTemplate } from '../model/project-issue-templates';
import ProjectIssueTemplateSelect from './ProjectIssueTemplateSelect.vue';

const props = defineProps<{ workspaceSlug: string; projectId: string; projectIdentifier: string }>();
const dirty = defineModel<boolean>('dirty', { required: true });
const reportedBusy = defineModel<boolean>('busy', { required: true });
const { t } = useI18n();
const userStore = useUserStore();
const lookup = new AbortController();
onScopeDispose(() => lookup.abort());

const selected = shallowRef<ProjectIssueTemplate | null>(null);
const name = ref('');
const content = ref('');
const baseline = shallowRef({ name: '', content: '' });
const editor = shallowRef<Editor | null>(null);
const editorRevision = ref(0);
let focusEditor = false;
const saving = ref(false);
const deleting = ref(false);
const loadingSaved = ref(false);
const deleteTarget = shallowRef<ProjectIssueTemplate | null>(null);
const savedTemplate = shallowRef<{ id: string } | { name: string }>();
const saveError = ref<'projectSettings.templates.createFailed' | 'projectSettings.templates.updateFailed'>();
const canEdit = computed(() => checkPermissionByProject(userStore.projectRoleName, 'project-settings'));
const busy = computed(() => saving.value || deleting.value || loadingSaved.value);
const hasContent = computed(() => !!content.value && editor.value?.isEmpty === false);
const canSave = computed(() =>
  canEdit.value && !busy.value && !!name.value && hasContent.value && !savedTemplate.value,
);
const saveHint = computed(() => {
  if (!name.value) return t('projectSettings.templates.nameRequired');
  if (!hasContent.value) return t('projectSettings.templates.contentRequired');
});

watch(
  () => !savedTemplate.value && (name.value !== baseline.value.name || content.value !== baseline.value.content),
  (value) => { dirty.value = value; },
  { immediate: true },
);
watch(
  busy,
  (value) => { reportedBusy.value = value; },
  { flush: 'sync', immediate: true },
);

function setEditor(value: Editor | null) {
  editor.value = value;
  if (!value) return;
  // Compare changes against the HTML as parsed by the editor, including legacy templates.
  const html = value.getHTML();
  baseline.value = { ...baseline.value, content: html };
  content.value = html;
  if (focusEditor) {
    focusEditor = false;
    value.commands.focus();
  }
}

function applyTemplate(template: ProjectIssueTemplate | null) {
  selected.value = template;
  name.value = template?.name ?? '';
  content.value = template?.template ?? '';
  baseline.value = { name: name.value, content: content.value };
  saveError.value = undefined;
  savedTemplate.value = undefined;
  editor.value = null;
  focusEditor = true;
  editorRevision.value++;
}

function selectTemplate(template: ProjectIssueTemplate | null) {
  if (template && template.id === selected.value?.id && !savedTemplate.value) return;
  applyTemplate(template);
}

async function openSavedTemplate() {
  const saved = savedTemplate.value;
  const { signal } = lookup;
  if (!saved || loadingSaved.value || signal.aborted) return;
  const { workspaceSlug, projectId } = props;
  loadingSaved.value = true;
  try {
    if ('id' in saved) {
      const { data } = await projectsApi.getIssueTemplate(workspaceSlug, projectId, saved.id, { signal });
      if (!signal.aborted && data?.id === saved.id) applyTemplate({ ...data, id: saved.id });
      return;
    }

    let offset: number | undefined = 0;
    while (offset !== undefined) {
      const { items, nextOffset } = await loadProjectIssueTemplatePage(
        workspaceSlug, projectId, offset, signal,
      );
      if (signal.aborted) return;
      const template = items.find((item) => item.name === saved.name);
      if (template) {
        applyTemplate(template);
        return;
      }
      offset = nextOffset;
    }
  } catch {
    // Keep the last submitted values visible while the user can retry reading.
  } finally {
    loadingSaved.value = false;
  }
}

async function saveTemplate() {
  if (!canSave.value) return;
  const { workspaceSlug, projectId } = props;
  const template = selected.value;
  const payload = { name: name.value, template: content.value };
  saving.value = true;
  saveError.value = undefined;
  try {
    if (template) {
      await projectsApi.updateIssueTemplate(workspaceSlug, projectId, template.id, payload);
      savedTemplate.value = { id: template.id };
      toast.success(t('projectSettings.templates.updated'));
    } else {
      await projectsApi.createIssueTemplate(workspaceSlug, projectId, payload);
      savedTemplate.value = { name: payload.name };
      toast.success(t('projectSettings.templates.created'));
    }
    await openSavedTemplate();
  } catch {
    saveError.value = template ? 'projectSettings.templates.updateFailed' : 'projectSettings.templates.createFailed';
  } finally {
    saving.value = false;
  }
}

async function deleteTemplate() {
  const target = deleteTarget.value;
  if (!target || busy.value || !canEdit.value) return;
  deleting.value = true;
  try {
    await projectsApi.deleteIssueTemplate(props.workspaceSlug, props.projectId, target.id);
    const saved = savedTemplate.value;
    const isSavedTarget = saved && ('id' in saved ? saved.id === target.id : saved.name === target.name);
    if (selected.value?.id === target.id || isSavedTarget) applyTemplate(null);
    deleteTarget.value = null;
    toast.success(t('projectSettings.templates.deleted'));
  } catch {
    // The response interceptor reports the failure and the dialog stays open for retry.
  } finally {
    deleting.value = false;
  }
}
</script>

<style scoped>
:deep(#new-issue-template-editor .editor-tiptap__content) {
  min-height: 25rem;
}
</style>
