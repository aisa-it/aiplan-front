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
  <AidocWatchersDialog v-model="watchersTarget" @saved="documents.refreshActiveDocument" />
  <AidocAccessDialog v-model="accessRightsTarget" @saved="documents.refreshActiveDocument" />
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
  <template v-if="docRef">
    <AidocDocumentView
      v-if="activeDocument"
      :key="activeDocument.id"
      :workspace="workspace"
      :document="activeDocument"
      :documents="documents"
      @open-watchers="openWatchers"
      @open-access-rights="openAccessRights"
    />
    <section v-else class="aidoc-home">
      <DefaultLoader v-if="documentState === 'loading'" :aria-label="t('aidoc.loading')" />
      <template v-else>
        <p role="status">{{ t('aidoc.document.loadError') }}</p>
        <v-btn class="mt-2" color="primary" variant="text" @click="retryDocument">
          {{ t('aidoc.retry') }}
        </v-btn>
      </template>
    </section>
  </template>
  <section v-else class="aidoc-home">
    <DefaultLoader v-if="rootsState === 'loading'" :aria-label="t('aidoc.loading')" />
    <template v-else>
      <AIDocIcon :width="120" :height="120" aria-hidden="true" />
      <h1 class="aidoc-home-title">{{ homeTitle }}</h1>
      <v-btn
        v-if="roots.length && canEditDocuments"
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
import { useTitle } from '@vueuse/core';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AIDocIcon from '@/components/icons/AIDocIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { useBreadcrumbs } from '@/composables/useBreadcrumbs';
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
import { aidocDocumentRoute, parseAidocDocumentPath } from '../model/aidoc-route';

const AidocCreateDialog = defineAsyncComponent(() => import('../components/AidocCreateDialog.vue'));
const AidocHierarchyDialog = defineAsyncComponent(() => import('../components/AidocHierarchyDialog.vue'));
const AidocDocumentView = defineAsyncComponent(() => import('../components/AidocDocumentView.vue'));

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();
const { mobileOpen } = useAidocDrawer();
const workspace = computed(() => getStringParam(route.params.workspace) ?? '');
const documentPath = computed(() => parseAidocDocumentPath(route.params.docPath));
const docRef = computed(() => documentPath.value.ref);
const notificationsWorkspace = ref<string | null>(null);
const hierarchyOpen = ref(false);
const watchersTarget = shallowRef<AidocDocumentTarget | null>(null);
const accessRightsTarget = shallowRef<AidocDocumentTarget | null>(null);
const createTarget = shallowRef<{ workspaceSlug: string; parent?: AidocEntry } | null>(null);
const documents = useAidocDocuments(workspace, docRef);
const { roots, rootsState, activeDocument, documentState, retryDocument } = documents;
const { setAidocDocumentTitle } = useBreadcrumbs();
watch(() => activeDocument.value?.title, setAidocDocumentTitle, { immediate: true });
onScopeDispose(() => setAidocDocumentTitle());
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

const homeTitle = computed(() => {
  if (rootsState.value === 'ready') {
    return t(roots.value.length ? 'aidoc.selectDocument' : 'aidoc.createDocument');
  }
  return t('aidoc.title');
});

useTitle(computed(() => {
  if (activeDocument.value) return t('aidoc.document.tabTitle', { title: activeDocument.value.title ?? '' });
  return docRef.value && documentState.value === 'loading' ? t('aidoc.loading') : t('aidoc.title');
}), { restoreOnUnmount: (originalTitle) => originalTitle });

watch(activeDocument, (doc) => {
  if (!doc?.slug || doc.slug === docRef.value) return;
  const { commentId } = documentPath.value;
  void router.replace({
    ...aidocDocumentRoute(workspace.value, commentId ? `${doc.slug}/${commentId}` : doc.slug),
    query: route.query,
    hash: route.hash,
  });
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
