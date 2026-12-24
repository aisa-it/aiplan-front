import type { DtoFormLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useEventBus } from '@vueuse/core';
import { computed, ref, watch, type Ref } from 'vue';

import { FormService } from '../api/forms.service';
import { formChangedEvent } from '../model/form.events';

export function useFormsList(workspaceSlug: Ref<string>) {
  const forms = ref<DtoFormLight[]>([]);
  const searchQuery = ref<string | null>('');
  const loading = ref(false);
  const loadFailed = ref(false);
  const refreshCount = ref(0);

  const filteredForms = computed(() => {
    const query = searchQuery.value?.trim().toLowerCase();
    if (!query) return forms.value;

    return forms.value.filter((form) =>
      `${form.title ?? ''} ${form.slug ?? ''}`.toLowerCase().includes(query),
    );
  });

  watch(
    [workspaceSlug, refreshCount],
    async ([slug], [previousSlug], onCleanup) => {
      if (slug !== previousSlug) forms.value = [];

      const controller = new AbortController();
      const { signal } = controller;
      onCleanup(() => controller.abort());

      loading.value = true;
      loadFailed.value = false;
      try {
        const result = await FormService.getForms(slug, signal);
        if (!signal.aborted) forms.value = result;
      } catch {
        if (!signal.aborted) loadFailed.value = true;
      } finally {
        if (!signal.aborted) loading.value = false;
      }
    },
    { immediate: true },
  );

  useEventBus(formChangedEvent).on((change) => {
    if (change.workspaceSlug !== workspaceSlug.value) return;
    if (change.type === 'deleted') {
      forms.value = forms.value.filter((form) => form.slug !== change.formSlug);
    }
    refreshCount.value++;
  });

  return { searchQuery, filteredForms, loading, loadFailed };
}
