<template>
  <AidocSidebar
    :workspace="workspace"
    :documents="documents"
    @open-notifications="notificationsWorkspace = workspace"
    @open-hierarchy="hierarchyOpen = true"
    @open-watchers="openWatchers"
    @open-access-rights="openAccessRights"
  />
  <AidocNotificationsDialog v-model="notificationsWorkspace" />
  <AidocWatchersDialog v-model="watchersTarget" />
  <AidocAccessDialog v-model="accessRightsTarget" />
  <AidocHierarchyDialog
    v-if="hierarchyOpen"
    :workspace="workspace"
    @close="hierarchyOpen = false"
    @saved="documents.refreshAfterHierarchyChange"
  />
  <AidocCreateDialog
    v-if="createTarget"
    :workspace-slug="createTarget.workspaceSlug"
    :initial-parent="createTarget.parent"
    :documents="documents"
    @close="createTarget = null"
    @created="documents.refreshAfterCreate"
  />
  <section class="aidoc-home">
    <DefaultLoader v-if="rootsState === 'loading'" :aria-label="t('aidoc.loading')" />
    <template v-else>
      <AIDocIcon :width="120" :height="120" aria-hidden="true" />
      <h1 class="aidoc-home-title">{{ title }}</h1>
      <v-btn
        v-if="!docRef && roots.length && canEditDocuments"
        color="primary"
        variant="flat"
        class="aidoc-hierarchy-button"
        @click="hierarchyOpen = true"
      >{{ t('aidoc.changeHierarchy') }}</v-btn>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, inject, onBeforeUnmount, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AIDocIcon from '@/components/icons/AIDocIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { getStringParam } from '@/utils/object';
import { checkPermissionByWs } from '@/utils/permissions';
import AidocNotificationsDialog from '../components/AidocNotificationsDialog.vue';
import AidocWatchersDialog from '../components/AidocWatchersDialog.vue';
import AidocAccessDialog from '../components/AidocAccessDialog.vue';
import type { AidocDocumentTarget } from '../model/aidoc-access';
import AidocSidebar from '../components/AidocSidebar.vue';
import { useAidocDocuments, type AidocEntry } from '../composables/useAidocDocuments';
import { createAidocHandlerKey } from '../model/aidoc-create-handler';
import { useAidocDrawer } from '../composables/useAidocDrawer';
import { getDocumentRef } from '../model/aidoc-route';

const AidocCreateDialog = defineAsyncComponent(() => import('../components/AidocCreateDialog.vue'));
const AidocHierarchyDialog = defineAsyncComponent(() => import('../components/AidocHierarchyDialog.vue'));

const route = useRoute();
const { t } = useI18n();
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();
const { mobileOpen } = useAidocDrawer();
const workspace = computed(() => getStringParam(route.params.workspace) ?? '');
const docRef = computed(() => getDocumentRef(route.params.docPath));
const notificationsWorkspace = ref<string | null>(null);
const hierarchyOpen = ref(false);
const watchersTarget = shallowRef<AidocDocumentTarget | null>(null);
const accessRightsTarget = shallowRef<AidocDocumentTarget | null>(null);
const createTarget = shallowRef<{ workspaceSlug: string; parent?: AidocEntry } | null>(null);
const documents = useAidocDocuments(workspace, docRef);
const { roots, rootsState, selectedTitle } = documents;
const canEditDocuments = computed(() => checkPermissionByWs(userStore.workspaceRoleName, 'edit-document'));
const canCreate = computed(() => workspace.value === workspaceStore.currentWorkspaceSlug &&
  canEditDocuments.value && (!docRef.value || !!documents.selectedDocument.value),
);
const createAidocHandler = inject(createAidocHandlerKey, null);

function openCreateDocument() {
  if (!canCreate.value || createTarget.value) return;
  createTarget.value = { workspaceSlug: workspace.value, parent: documents.selectedDocument.value };
}

if (createAidocHandler) {
  watch(canCreate, (allowed) => {
    createAidocHandler.value = allowed ? openCreateDocument : null;
  }, { immediate: true });
  onScopeDispose(() => {
    if (createAidocHandler.value === openCreateDocument) createAidocHandler.value = null;
  });
}

const title = computed(() => {
  if (docRef.value) return selectedTitle.value ?? t('aidoc.title');
  if (rootsState.value === 'ready') {
    return t(roots.value.length ? 'aidoc.selectDocument' : 'aidoc.createDocument');
  }
  return t('aidoc.title');
});

function openWatchers(docId: string) {
  watchersTarget.value = { workspaceSlug: workspace.value, docId };
}

function openAccessRights(docId: string) {
  accessRightsTarget.value = { workspaceSlug: workspace.value, docId };
}

watch(workspace, () => {
  notificationsWorkspace.value = null;
  hierarchyOpen.value = false;
  watchersTarget.value = null;
  accessRightsTarget.value = null;
  createTarget.value = null;
});
watch([workspace, docRef], () => { mobileOpen.value = false; });
onBeforeUnmount(() => { mobileOpen.value = false; });
</script>

<style scoped>
.aidoc-home {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 16px;
  text-align: center;
}
.aidoc-home-title {
  max-width: 100%;
  margin: 0;
  font-weight: 400;
  font-size: 25px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.aidoc-hierarchy-button { margin-top: 24px; }
</style>
