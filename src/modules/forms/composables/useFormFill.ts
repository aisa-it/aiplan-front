import { isAxiosError } from 'axios';
import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';

import { toast } from '@/modules/toast/toast';
import { UserService } from '@/services/user.service';
import { useUserStore } from '@/stores/user-store';
import { useUtilsStore } from '@/stores/utils-store';
import { FormService } from '../api/forms.service';
import {
  buildFormAnswers,
  getFieldError,
  getFormPages,
  getInitialValue,
  type FillValue,
} from '../model/form-fill';
import type { FormDetails } from '../model/form.types';

type FormState = 'loading' | 'login' | 'ready' | 'unavailable' | 'completed' | 'error';

function needsLogin(error: unknown) {
  const status = isAxiosError(error) && error.response?.status;
  return status === 401 || status === 403;
}

export function useFormFill(workspaceSlug: Ref<string>, slug: Ref<string>) {
  const { t } = useI18n();
  const userStore = useUserStore();
  const utilsStore = useUtilsStore();

  const state = ref<FormState>('loading');
  const form = shallowRef<FormDetails>();
  const authenticated = ref(false);
  const submitting = ref(false);
  const values = ref<FillValue[]>([]);
  const page = ref(0);
  const showErrors = ref(false);
  const reload = ref(0);
  const fields = computed(() => form.value?.fields ?? []);
  const pages = computed(() => getFormPages(fields.value, values.value));
  const currentFields = computed(() => pages.value[page.value] ?? []);
  const lastPage = computed(() => page.value === pages.value.length - 1);
  const errors = computed(() =>
    fields.value.map((field, index) => getFieldError(field, values.value[index])),
  );
  const missingRequired = computed(() =>
    currentFields.value.some((index) => errors.value[index] === 'required'),
  );
  const workspaceLink = computed(() => {
    const workspace = userStore.user?.last_workspace_slug;
    return workspace ? { name: 'general-workspace', params: { workspace } } : '/';
  });

  // Keep uploaded IDs for retries without replacing the local files used for previews.
  const uploadedIds = new WeakMap<File, string>();
  let request: AbortController;

  watch([workspaceSlug, slug, reload], async ([, formSlug], _, onCleanup) => {
    request = new AbortController();
    const { signal } = request;
    onCleanup(() => request.abort());

    state.value = 'loading';
    form.value = undefined;
    authenticated.value = false;
    submitting.value = false;
    values.value = [];
    page.value = 0;
    showErrors.value = false;
    try {
      const user = await UserService.getCurrentUser().catch((error) => {
        if (!needsLogin(error)) throw error;
        return null;
      });
      if (signal.aborted) return;
      if (user) {
        userStore.replaceUser(user);
        authenticated.value = true;
      }

      const data = await FormService.getFormForFilling(formSlug, !!user, signal);
      if (signal.aborted) return;
      if (!user && data.auth_require) {
        await showLogin(signal);
        return;
      }
      form.value = data;
      values.value = fields.value.map(getInitialValue);
      state.value = data.active === false ? 'unavailable' : 'ready';
    } catch (error) {
      if (signal.aborted) return;
      if (!authenticated.value && needsLogin(error)) {
        await showLogin(signal);
      } else {
        const status = isAxiosError(error) && error.response?.status;
        state.value = status === 404 || status === 410 ? 'unavailable' : 'error';
      }
    }
  }, { immediate: true });

  async function showLogin(signal: AbortSignal) {
    await utilsStore.getVersion();
    if (!signal.aborted) state.value = 'login';
  }

  function refresh() {
    reload.value++;
  }

  function goToPage(index: number) {
    if (submitting.value || !pages.value[index]) return;
    page.value = index;
    showErrors.value = false;
    window.scrollTo(0, 0);
  }

  function clearAnswers() {
    if (page.value === 0) {
      values.value = fields.value.map(getInitialValue);
    } else {
      for (const index of currentFields.value) {
        values.value[index] = getInitialValue(fields.value[index]);
      }
    }
    showErrors.value = false;
  }

  async function nextPage() {
    if (state.value !== 'ready' || submitting.value || !currentFields.value.length) return;
    const invalidPage = pages.value.findIndex((indices, index) =>
      index <= page.value && indices.some((i) => errors.value[i]),
    );
    if (invalidPage !== -1) {
      if (invalidPage !== page.value) goToPage(invalidPage);
      showErrors.value = true;
      return;
    }
    if (!lastPage.value) {
      goToPage(page.value + 1);
      return;
    }

    submitting.value = true;
    const { signal } = request;
    let uploading = true;
    try {
      const visible = new Set(pages.value.flat());
      for (const [index, value] of values.value.entries()) {
        if (!visible.has(index) || !(value instanceof File) || uploadedIds.has(value)) continue;
        const attachment = await FormService.uploadFormAttachment(
          workspaceSlug.value, slug.value, value, authenticated.value, signal,
        );
        if (signal.aborted) return;
        if (!attachment.id) throw new Error('Missing form attachment ID');
        uploadedIds.set(value, attachment.id);
      }

      uploading = false;
      const answers = buildFormAnswers(fields.value, values.value, uploadedIds);
      await FormService.submitFormAnswer(slug.value, answers, authenticated.value, signal);
      if (signal.aborted) return;
      state.value = 'completed';
      values.value = [];
      toast.success(t('forms.fill.sent'));
    } catch {
      if (!signal.aborted) toast.error(t(uploading ? 'forms.fill.uploadError' : 'forms.fill.submitError'));
    } finally {
      if (!signal.aborted) submitting.value = false;
    }
  }

  return {
    state, form, authenticated, submitting, workspaceLink, refresh,
    fields, values, page, pages, currentFields, lastPage, missingRequired,
    showErrors, errors, goToPage, clearAnswers, nextPage,
  };
}
