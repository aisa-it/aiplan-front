<template>
  <v-btn
    color="primary"
    variant="flat"
    :ripple="false"
    class="new-issue-btn"
    data-tour="create-issue"
    :disabled="
      !workspaceSlug ||
      isWorkspaceLoading ||
      (isFormsPage && !canCreateForm) ||
      (isAidocPage && !createAidocHandler)
    "
    @click="openDialog"
  >
    <AddIcon />
    <span class="leading-none">{{ t('common.actions.create') }}</span>
  </v-btn>
  <IssueCreationDialog
    v-if="dialog"
    :workspace-slug="dialog.workspaceSlug"
    :initial-project="dialog.initialProject"
    @close="dialog = null"
  />
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, inject, shallowRef } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';

import AddIcon from '@/components/icons/AddIcon.vue';
import { createAidocHandlerKey } from '@/modules/aidoc/model/aidoc-create-handler';
import { isAidocRoute } from '@/modules/aidoc/model/aidoc-route';
import { useFormManagement } from '@/modules/forms/composables/useFormManagement';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { getStringParam } from '@/utils/object';

const IssueCreationDialog = defineAsyncComponent(
  () =>
    import('@/modules/issues/components/create-issue/IssueCreationDialog.vue'),
);

const { t } = useI18n();
const route = useRoute();
const { canCreateForm, openFormEditor } = useFormManagement();
const isFormsPage = computed(() => route.name === 'forms');
const createAidocHandler = inject(createAidocHandlerKey, null);
const isAidocPage = computed(() => isAidocRoute(route.name));
const { currentWorkspaceSlug, isLoading: isWorkspaceLoading } =
  storeToRefs(useWorkspaceStore());
const workspaceSlug = computed(
  () => getStringParam(route.params.workspace) || currentWorkspaceSlug.value,
);
const dialog = shallowRef<{
  workspaceSlug: string;
  initialProject?: string;
} | null>(null);

const openDialog = () => {
  const slug = workspaceSlug.value;
  if (!slug || isWorkspaceLoading.value) return;

  if (isAidocPage.value) {
    createAidocHandler?.value?.();
    return;
  }

  if (isFormsPage.value) {
    openFormEditor();
    return;
  }

  dialog.value = {
    workspaceSlug: slug,
    initialProject: getStringParam(route.params.project) || undefined,
  };
};
</script>
