import type { DtoFormLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { storeToRefs } from 'pinia';
import { computed, inject, provide, ref, shallowRef, watch, type InjectionKey } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';

import { toast } from '@/modules/toast/toast';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByWs } from '@/utils/permissions';
import { FormService } from '../api/forms.service';

const formManagementKey: InjectionKey<ReturnType<typeof provideFormManagement>> =
  Symbol('formManagement');

export function provideFormManagement() {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const { currentWorkspaceSlug: workspaceSlug } = storeToRefs(useWorkspaceStore());
  const { workspaceRoleName } = storeToRefs(useUserStore());
  const formEditor = shallowRef<{ slug?: string } | null>(null);
  const formToDelete = shallowRef<DtoFormLight | null>(null);
  const deleting = ref(false);
  const canCreateForm = computed(() =>
    Boolean(workspaceSlug.value) && checkPermissionByWs(workspaceRoleName.value, 'create-form'),
  );

  watch(workspaceSlug, () => {
    formEditor.value = null;
    formToDelete.value = null;
  });

  function openFormEditor(slug?: string) {
    if (!workspaceSlug.value || formEditor.value || formToDelete.value) return;
    if (!slug && !canCreateForm.value) return;
    formEditor.value = { slug };
  }

  function requestDeleteForm(form: DtoFormLight) {
    if (!form.slug || formEditor.value || deleting.value) return;
    formToDelete.value = form;
  }

  async function copyFormLink(formSlug?: string) {
    const workspace = workspaceSlug.value;
    if (!workspace || !formSlug) return;
    const { href } = router.resolve({
      name: 'form-fill',
      params: { workspaceSlug: workspace, slug: formSlug },
    });
    try {
      await navigator.clipboard.writeText(new URL(href, location.origin).href);
    } catch {
      toast.error(t('forms.copyError'));
    }
  }

  async function confirmDeleteForm() {
    const workspace = workspaceSlug.value;
    const formSlug = formToDelete.value?.slug;
    if (!workspace || !formSlug || deleting.value) return;

    deleting.value = true;
    try {
      await FormService.deleteForm(workspace, formSlug);
    } catch {
      // Ошибку показывает общий interceptor. Диалог остаётся открытым.
      return;
    } finally {
      deleting.value = false;
    }
    if (workspaceSlug.value === workspace) formToDelete.value = null;
    toast.success(t('forms.deleteDialog.success'));

    if (
      route.name === 'form-answers' &&
      route.params.workspace === workspace &&
      route.params.formSlug === formSlug
    ) {
      await router.replace({ name: 'forms', params: { workspace } });
    }
  }

  const management = {
    formEditor, formToDelete, deleting, canCreateForm,
    openFormEditor, requestDeleteForm, confirmDeleteForm, copyFormLink,
  };
  provide(formManagementKey, management);
  return management;
}

export function useFormManagement() {
  return inject(formManagementKey)!;
}
