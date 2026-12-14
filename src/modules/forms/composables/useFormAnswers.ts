import { useEventBus } from '@vueuse/core';
import { ref, shallowRef, watch, type Ref } from 'vue';

import { FormService } from '../api/forms.service';
import type { FormAnswer } from '../model/form-answer';
import { formChangedEvent } from '../model/form.events';

export function useFormAnswers(workspaceSlug: Ref<string>, formSlug: Ref<string>) {
  const formTitle = ref<string>();
  const answers = shallowRef<FormAnswer[]>([]);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(10);
  const loading = ref(false);
  const loadFailed = ref(false);
  const reload = ref(0);

  watch([workspaceSlug, formSlug], () => {
    formTitle.value = undefined;
    answers.value = [];
    total.value = 0;
    page.value = 1;
  });

  watch(
    [workspaceSlug, formSlug, page, pageSize, reload],
    async ([workspace, slug, pageNumber, limit], _, onCleanup) => {
      const request = new AbortController();
      const { signal } = request;
      onCleanup(() => request.abort());

      loading.value = true;
      loadFailed.value = false;
      try {
        const [result, form] = await Promise.all([
          FormService.getAnswers(workspace, slug, { offset: (pageNumber - 1) * limit, limit }, signal),
          formTitle.value === undefined ? FormService.getForm(slug, signal) : undefined,
        ]);
        if (signal.aborted) return;

        if (form) formTitle.value = form.title ?? '';
        total.value = result.total;
        const lastPage = Math.max(1, Math.ceil(result.total / limit));
        if (pageNumber > lastPage) {
          page.value = lastPage;
          return;
        }
        answers.value = result.items;
      } catch {
        if (signal.aborted) return;
        answers.value = [];
        loadFailed.value = true;
      } finally {
        if (!signal.aborted) loading.value = false;
        request.abort();
      }
    },
    { immediate: true },
  );

  function refresh() {
    reload.value++;
  }

  useEventBus(formChangedEvent).on((change) => {
    if (
      change.type === 'updated' &&
      change.workspaceSlug === workspaceSlug.value &&
      change.formSlug === formSlug.value
    ) {
      formTitle.value = change.title;
      if (loading.value) refresh();
    }
  });

  return { formTitle, answers, total, page, pageSize, loading, loadFailed, refresh };
}
