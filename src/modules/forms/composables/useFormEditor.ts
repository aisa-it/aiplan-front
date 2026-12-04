import dayjs from 'dayjs';
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import type {
  DtoProjectLight,
  DtoProjectPropertyTemplate,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';

import { ProjectService } from '@/services/project.service';
import { UserService } from '@/services/user.service';
import { FormService } from '../api/forms.service';
import {
  createFormDraft,
  createFormQuestion,
  moveFormOption,
  moveFormQuestion,
  removeFormOption,
  removeFormQuestion,
  toFormWritePayload,
} from '../model/form-editor';
import type { FormQuestionType } from '../model/form.types';

export function useFormEditor(workspaceSlug: string, formSlug?: string) {
  const draft = ref(createFormDraft());
  const autoCreateIssue = ref(false);
  const formLoading = ref(false);
  const formLoadFailed = ref(false);
  const saving = ref(false);
  const initialEndDate = ref('');
  const initialProjectName = ref<string>();
  const projects = shallowRef<DtoProjectLight[]>([]);
  const projectsLoading = ref(false);
  const projectsLoadFailed = ref(false);
  const propertyTemplates = shallowRef<DtoProjectPropertyTemplate[] | null>(null);
  const templatesLoading = ref(false);
  const templatesLoadFailed = ref(false);
  const templatesRefresh = ref(0);
  const controller = new AbortController();
  const { signal } = controller;
  let nextQuestionKey = 1;

  onScopeDispose(() => controller.abort());

  const projectOptions = computed(() => {
    const options = projects.value.flatMap((project) =>
      project.id ? [{ value: project.id, title: project.name || project.id }] : [],
    );
    const currentId = draft.value.target_project_id;
    if (currentId && !options.some(({ value }) => value === currentId)) {
      options.unshift({ value: currentId, title: initialProjectName.value || currentId });
    }
    return options;
  });

  async function loadForm() {
    if (!formSlug || formLoading.value) return;
    formLoading.value = true;
    formLoadFailed.value = false;
    try {
      const form = await FormService.getForm(formSlug, signal);
      if (signal.aborted) return;

      draft.value = createFormDraft(form);
      initialEndDate.value = draft.value.end_date;
      initialProjectName.value = form.target_project_detail?.name;
      autoCreateIssue.value = Boolean(draft.value.target_project_id);
      nextQuestionKey = Math.max(0, ...draft.value.fields.map((field) => field.key)) + 1;
    } catch {
      if (!signal.aborted) formLoadFailed.value = true;
    } finally {
      if (!signal.aborted) formLoading.value = false;
    }
  }

  async function loadProjects() {
    if (projectsLoading.value) return;
    projectsLoading.value = true;
    projectsLoadFailed.value = false;
    try {
      const result = (await ProjectService.getProjects(workspaceSlug)) ?? [];
      if (signal.aborted) return;

      const ids = result.flatMap(({ id }) => (id ? [id] : []));
      const memberships = ids.length
        ? (await UserService.getCurrentUserProjectMemberships(ids)) ?? []
        : [];
      if (signal.aborted) return;

      const roles = new Map(memberships.map(({ project_id, role }) => [project_id, role]));
      projects.value = result.filter(
        (project) =>
          project.id &&
          (roles.get(project.id) ?? project.current_user_membership?.role ?? 0) > 5,
      );
    } catch {
      if (!signal.aborted) projectsLoadFailed.value = true;
    } finally {
      if (!signal.aborted) projectsLoading.value = false;
    }
  }

  const targetProjectId = computed(() =>
    autoCreateIssue.value ? draft.value.target_project_id : null,
  );

  watch(
    [targetProjectId, templatesRefresh],
    async ([id], _, onCleanup) => {
      propertyTemplates.value = null;
      templatesLoading.value = Boolean(id);
      templatesLoadFailed.value = false;
      if (!id) return;

      const request = new AbortController();
      onCleanup(() => request.abort());
      try {
        const result = await FormService.getPropertyTemplates(workspaceSlug, id, request.signal);
        if (!request.signal.aborted) propertyTemplates.value = result;
      } catch {
        if (!request.signal.aborted) templatesLoadFailed.value = true;
      } finally {
        if (!request.signal.aborted) templatesLoading.value = false;
      }
    },
    { immediate: true },
  );

  function selectProject(id: string | null) {
    if (id === draft.value.target_project_id) return;
    draft.value.target_project_id = id;
    initialProjectName.value = undefined;
    for (const field of draft.value.fields) {
      field.property_template_id = null;
      field.issue_name_field = false;
    }
  }

  function retryTemplates() {
    templatesRefresh.value++;
  }

  function addQuestion(type: FormQuestionType) {
    draft.value.fields.push(createFormQuestion(type, nextQuestionKey++));
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    draft.value.fields = moveFormQuestion(draft.value.fields, index, direction);
  }

  function removeQuestion(index: number) {
    draft.value.fields = removeFormQuestion(draft.value.fields, index);
  }

  function moveOption(question: number, option: number, direction: -1 | 1) {
    draft.value.fields = moveFormOption(draft.value.fields, question, option, direction);
  }

  function removeOption(question: number, option: number) {
    draft.value.fields = removeFormOption(draft.value.fields, question, option);
  }

  function selectIssueName(index: number) {
    draft.value.fields.forEach((field, fieldIndex) => {
      if (field.type === 'input' && fieldIndex !== index) field.issue_name_field = false;
    });
  }

  function dateError(value?: string | null) {
    if (!value) return;
    const parsed = dayjs(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !parsed.isValid() || parsed.format('YYYY-MM-DD') !== value) {
      return 'forms.editor.dateInvalid';
    }
    if (value !== initialEndDate.value && value < dayjs().format('YYYY-MM-DD')) {
      return 'forms.editor.datePast';
    }
  }

  async function save() {
    if (saving.value) return false;
    saving.value = true;
    const payload = toFormWritePayload({
      ...draft.value,
      target_project_id: targetProjectId.value,
    });
    try {
      if (formSlug) await FormService.updateForm(workspaceSlug, formSlug, payload);
      else await FormService.createForm(workspaceSlug, payload);
      return !signal.aborted;
    } catch {
      // Общий interceptor показывает ошибку. Черновик остаётся открытым.
      return false;
    } finally {
      saving.value = false;
    }
  }

  void loadForm();
  void loadProjects();

  return {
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
  };
}
