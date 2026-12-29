<template>
  <q-page
    class="flex justify-center flex-grow"
    :class="{ 'aidoc-page--ny-lights': isNyLightsVisible }"
  >
    <div class="issue-panel__layout q-pt-sm flex flex-col no-wrap flex-grow">
      <q-drawer
        :model-value="aidocStore.isMenuOpen"
        @update:model-value="(v) => aidocStore.setMenuOpen(v)"
        bordered
        :width="isMobile ? DEFAULT_WIDTH : adaptiveWidth"
        :breakpoint="760"
        class="issue-side-drawer"
        @before-show="updateClientWidth"
      >
        <div ref="menuRef" class="nav-menu-bottom-bar">
          <NavMenuAIDocs
            data-id="favorites"
            class="draggable-item"
            filterBy="favorites"
            @updateFavoriteState="updateFavoriteState"
          />
          <NavMenuAIDocs
            ref="docsMenu"
            data-id="docs"
            class="draggable-item"
            filterBy="docs"
          />
        </div>
        <div
          v-show="!isMobile"
          class="handle-resize"
          @pointerdown="onPointerDown"
        ></div>
      </q-drawer>

      <q-page-container
        v-if="loading"
        class="flex flex-center flex-grow"
        style="position: relative; min-height: 60vh"
      >
        <q-inner-loading showing><DefaultLoader /></q-inner-loading>
      </q-page-container>

      <!-- ключ по документу: содержимое (редактор, вложения, комментарии)
           по-прежнему пересоздаётся на каждый документ, как при remount
           всей страницы раньше, а левое меню при этом остаётся живым -->
      <q-page-container
        v-else-if="!isEmptyDoc"
        :key="documentValue.id"
        class="flex-grow"
      >
        <div
          class="col items-stretch content-stretch flex column issue-panel__wrapper full-height no-wrap"
          :style="'position: relative'"
        >
          <EditorHeader
            v-model="documentValue.title"
            :canEdit="canEdit"
            :document="documentValue"
            :docVersionList="docVersionList"
            :author="documentValue.author"
            :lastUpdateBy="documentValue.update_by"
            :createDate="getDocDate(documentValue.created_at)"
            :updateDate="getDocDate(documentValue.update_at)"
            :isAdminOrAuthor="isAdminOrAuthor"
            :loading="isDocumentEditPending"
            :rules="[
              (val) =>
                (val.trim() && val.trim().length > 0) ||
                'Необходимо ввести название',
              (val) => val.length < 151 || 'Максимальный размер - 150 символов',
            ]"
            @refresh="handleRefreshDocSettings"
            @save-value="handleUpdateTitleAndEditor"
            @openDeleteDialog="openDeleteDialog"
            @updateDocument="updateDocument"
          />
          <div
            class="q-px-sm full-w"
            ref="editorContainer"
            @drop.prevent="
              (e: DragEvent) => (!isReadOnlyEditor ? handleDrop(e) : '')
            "
            @dragover.prevent
          >
            <EditorTipTapV2
              v-model="documentValue.content"
              ref="aidocEditor"
              editor-id="aidoc-editor"
              :read-only-editor="isReadOnlyEditor"
              :canEdit="canEdit"
              class="issue-panel__editor"
              :class="{ 'ny-theme': isNyLightsVisible }"
              :class-prevent="isAutoSave ? preventClickClass : ''"
              can-resize
              is-mention
              show-headings
              enable-anchors
              :members="workspaceUsers"
              :get-members-for-mention="getWorkspaceMembersForMention"
              @enable-editing="handleEnableEdit"
              v-click-outside:prevent-click-issue-outside="{
                isAutoSave,
              }"
              :side-panel-title="
                !isTouch && docProperties.length ? 'Поля документа' : undefined
              "
              @get-editor="(value) => (editor = value)"
            >
              <template #side-panel>
                <DocPropertiesBlock
                  :properties="docProperties"
                  :saving="docPropertiesSaving"
                  :can-edit="!!canEdit"
                  :save="saveDocProperty"
                />
              </template>
            </EditorTipTapV2>
          </div>

          <div
            v-if="canEdit && !isReadOnlyEditor"
            class="issue-panel__action-editor q-px-sm"
          >
            <q-btn
              class="secondary-btn"
              :class="isAutoSave ? preventClickClass : ''"
              no-caps
              @click="handleUndoEdit"
              style="width: 110px"
            >
              Отмена
            </q-btn>
            <q-btn
              class="primary-btn"
              :class="isAutoSave ? preventClickClass : ''"
              no-caps
              @click="handleUpdateTitleAndEditor"
              style="width: 110px"
            >
              Сохранить
            </q-btn>
          </div>
          <!-- На тач-экранах плашку редактора не открыть наведением: поля под текстом -->
          <div v-if="isTouch && docProperties.length" class="q-px-sm q-pt-sm">
            <div class="text-subtitle2">Поля документа</div>
            <DocPropertiesBlock
              :properties="docProperties"
              :saving="docPropertiesSaving"
              :can-edit="!!canEdit"
              :save="saveDocProperty"
            />
          </div>
          <SelectAttachments
            v-if="documentValue.id"
            entity-type="doc"
            :delete-attachment-func="deleteAttachment"
            :get-attachment-func="getAttachmentsList"
            :upload-attachment-func="uploadAttachments"
            :is-edit="canEdit"
            :id="documentValue.id"
            ref="selectAttachments"
          />
          <div class="q-px-sm">
            <q-separator class="q-mt-sm" />
          </div>
          <AidocComments :documentId="documentValue.id" />
        </div>
        <DeleteDocDialog v-model="showDeleteDialog" :document="documentValue" />
      </q-page-container>
      <q-page-container v-else class="flex flex-center flex-grow">
        <AiDocEmptyPlaceholder :is-admin-or-author="isAdminOrAuthor" />
      </q-page-container>
    </div>
  </q-page>
</template>

<script setup lang="ts">
//core
import { storeToRefs } from 'pinia';
import { computed, ref, onMounted, watch, nextTick } from 'vue';
import { Screen, useMeta, useQuasar } from 'quasar';
import { useRoute, useRouter } from 'vue-router';
// stores
import { useUserStore } from 'src/stores/user-store';
import { useRolesStore } from 'src/stores/roles-store';
import { useAiDocStore } from 'src/stores/aidoc-store';
import { parseDocRoute, docRoutePath } from 'src/utils/docRoute';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import { useNotificationStore } from 'stores/notification-store';

// interfaces
import {
  DtoDoc,
  DtoHistoryBodyLight,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';

// components
import SelectAttachments from 'src/components/SelectAttachments.vue';
import EditorHeader from 'src/components/EditorHeader.vue';
import DeleteDocDialog from 'src/components/dialogs/AIDocDialogs/DeleteDocDialog.vue';
import AidocComments from 'src/components/aidoc/AidocComments.vue';
import DocPropertiesBlock from 'src/modules/doc-properties/ui/DocPropertiesBlock.vue';
import { useDocProperties } from 'src/modules/doc-properties/composables/useDocProperties';
import EditorTipTapV2 from 'src/components/editorV2/EditorTipTapV2.vue';
import {
  scrollToAnchorWhenReady,
  keepAnchorInView,
} from 'src/utils/scrollToAnchor';
import { cleanContent } from 'src/components/editorV2/utils/editorUtils';
import DefaultLoader from 'src/components/loaders/DefaultLoader.vue';
import { SUCCESS_UPDATE_DOCUMENT } from 'src/constants/notifications';
import NavMenuAIDocs from 'src/components/menu/NavMenuAIDocs.vue';
//utils
import { handleEditorValue } from 'src/components/editorV2/utils/tiptap';
import AiDocEmptyPlaceholder from 'src/components/AiDocEmptyPlaceholder.vue';
import { Editor } from '@tiptap/vue-3';
import { useAttachmentsWithEditor } from 'src/composables/useAttachmentsWithEditor';
import { useExpansionGroupResize } from 'src/composables/useExpansionGroupResize';
import { useSortable } from 'src/composables/useSortable';
import { useDrawerResize } from 'src/composables/useDrawerResize';
import { useNyLightsVisible } from 'src/composables/useNyLights';
//composables
const route = useRoute();
const router = useRouter();
const $q = useQuasar();

//stores
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();
const aidocStore = useAiDocStore();
const { hasPermission, getWsRole } = useRolesStore();
const { setNotificationView } = useNotificationStore();

//storesToRefs
const { workspaceInfo, workspaceUsers } = storeToRefs(workspaceStore);
const { user } = storeToRefs(userStore);
// гирлянда видна; по этому же условию MainHeader держит под ней отступ
const isNyLightsVisible = useNyLightsVisible();

//states
const aidocEditor = ref();
const docsMenu = ref();
const menuRef = ref<HTMLElement | null>(null);
useExpansionGroupResize(menuRef, 'aidocMenuItemsLayout');
const { initSortable } = useSortable(menuRef, {
  draggable: '.draggable-item',
  filter: '.resizer',
  preventOnFilter: true,
});
const isReadOnlyEditor = ref(true);
// slug — адрес документа от корня, пока не попал в сгенерированный клиент
type DocWithPath = DtoDoc & { slug?: string };
const documentValue = ref<DocWithPath>({});
const updateCurrentEditorValue = ref();
const showDeleteDialog = ref(false);
const docVersionList = ref<DtoHistoryBodyLight[]>([]);
const loading = ref(false);
const isDocumentEditPending = ref(false);
const metadata = ref({
  // на главной странице АИДока тайтл — «АИДок», «Загрузка...» только при открытии документа
  title: route.params.docPath ? 'Загрузка...' : 'АИДок',
});

//composables
useMeta(() => {
  return {
    title: metadata.value.title,
  };
});

//consts
const preventClickClass = 'prevent-click-issue-outside';
const DEFAULT_WIDTH = 300;

//computeds
const currentUserRole = computed(() =>
  getWsRole(workspaceInfo?.value?.id ?? ''),
);

const canEdit = computed(() => {
  return (
    currentUserRole.value >= documentValue.value?.editor_role ||
    documentValue.value?.editor_ids?.includes(user.value.id) ||
    isAdminOrAuthor.value
  );
});

const isAdminOrAuthor = computed(() => {
  return (
    hasPermission('change-issue-primary') ||
    documentValue.value?.author?.id === user.value.id
  );
});

const isAutoSave = computed(() => user.value?.view_props?.autoSave);

const {
  properties: docProperties,
  saving: docPropertiesSaving,
  save: saveDocProperty,
} = useDocProperties(
  computed(() => workspaceInfo.value?.slug),
  computed(() => documentValue.value?.id),
);
const isTouch = $q.platform.has.touch;

const isEmptyDoc = computed(
  () => Object.keys(documentValue.value).length === 0,
);

// ресайз бокового меню (ручка у правой кромки дровера)
const clientWidth = ref(document.documentElement.clientWidth);
const isMobile = computed(() => $q.platform.is.mobile && Screen.lt.md);
const minWidth = computed(() => DEFAULT_WIDTH);
const maxWidth = computed(() =>
  isMobile.value ? DEFAULT_WIDTH : clientWidth.value / 2,
);
const { adaptiveWidth, onPointerDown, updateClientWidth } = useDrawerResize(
  minWidth,
  maxWidth,
  clientWidth,
  'aidocSidebarWidth',
  'left',
);

// при навигации (выбор документа и т.п.) закрываем меню на мобильных;
// на десктопе меню не должно закрываться само
watch(
  () => route.path,
  () => {
    if (Screen.lt.md) aidocStore.setMenuOpen(false);
  },
);

const updateFavoriteState = (id: string, state: boolean) => {
  docsMenu.value?.setFavoriteState(id, state);
};

//methods
const getDocDate = (date: string) => {
  return date?.split('T')[0].split('-').reverse().join('.');
};

const handleRefreshDocSettings = async () => {
  isDocumentEditPending.value = true;
  await refreshDocument();
  isDocumentEditPending.value = false;
};
const refreshDocument = async () => {
  const docRoute = parseDocRoute(route);
  if (!route.params.workspace || !docRoute) {
    return;
  }

  // Открытый документ перечитываем по id: после переименования адрес
  // в URL уже не существует, новый придёт в ответе и уйдёт в canonicalizeRoute.
  const res = await aidocStore.getAiDocByRef(
    route.params.workspace as string,
    isLoadedDocRoute() ? (documentValue.value.id as string) : docRoute.ref,
  );
  if (!res) return;
  const data: DocWithPath = res.data;
  documentValue.value = data;
  documentValue.value.content = data.content;
  const parentDocId = data.parent_doc ? data.parent_doc : null;
  aidocStore.setParentDoc(parentDocId);
  const ancestorsDocsIds = data.breadcrumbs ? data.breadcrumbs.slice(1) : null;
  aidocStore.setAncestorsDocsIds(ancestorsDocsIds);
  aidocStore.selectDoc(data.id, data.title, data.slug ?? null);
  aidocStore.setUpdatedDoc(null);

  metadata.value.title = `Документ ${documentValue.value.title}`;
  await getListVersion();
  canonicalizeRoute(data, docRoute.commentId);
};

// Ссылки по id продолжают работать, но в адресной строке держим путь
// по названиям — тот, что уходит в буфер и в закладки.
const canonicalizeRoute = (doc: DocWithPath, commentId?: string) => {
  if (!doc.slug) return;
  const path = docRoutePath(
    route.params.workspace as string,
    doc.slug,
    commentId,
  );
  if (route.path.replace(/\/$/, '') === path) return;
  router.replace({ path, query: route.query, hash: route.hash });
};

const handleEnableEdit = () => {
  isReadOnlyEditor.value = false;
  updateCurrentEditorValue.value = documentValue.value.content;

  window.scrollTo({
    top: 0,
    behavior: 'smooth',
  });
};

const handleUndoEdit = () => {
  isReadOnlyEditor.value = !isReadOnlyEditor.value;
  documentValue.value.content = updateCurrentEditorValue.value;
  updateCurrentEditorValue.value = undefined;
};

const handleUpdateTitleAndEditor = () => {
  isReadOnlyEditor.value = true;
  updateCurrentEditorValue.value = undefined;
  updateDocument();
};

const updateDocument = async (roles = {}) => {
  try {
    loading.value = true;
    aidocEditor.value.updateToC();
    documentValue.value.content = cleanContent(documentValue.value.content);
    const contents = await handleEditorValue(documentValue.value.content);
    await aidocStore.updateDocument(
      {
        doc: {
          title: documentValue.value.title,
          content: contents.html,
          reader_role: roles.reader_role ?? undefined,
          editor_role: roles.editor_role ?? undefined,
          reader_list: roles.reader_ids ?? undefined,
          editor_list: roles.editor_ids ?? undefined,
        },
        files: contents.files,
      },
      route.params.workspace,
      documentValue.value.id,
    );
    setNotificationView({
      type: 'success',
      open: true,
      customMessage: SUCCESS_UPDATE_DOCUMENT,
    });

    await refreshDocument();
  } catch (e) {
  } finally {
    loading.value = false;
  }
};

const openDeleteDialog = () => {
  showDeleteDialog.value = true;
};

const getWorkspaceMembersForMention = (search: string) =>
  workspaceStore.getWorkspaceMembersForMention(
    route.params.workspace as string,
    search,
  );

// блок вложений

const getAttachmentsList = async () => {
  return await aidocStore.docAttachmentsList(
    route.params.workspace as string,
    documentValue.value.id as string,
  );
};

const uploadAttachments = async (ev: object) => {
  await aidocStore.docAttachmentsUpload(ev, documentValue.value.id);
};

const deleteAttachment = async (attachmentId: string) => {
  await aidocStore.docAttachmentDelete(
    route.params.workspace,
    documentValue.value.id,
    attachmentId,
  );
};

const getListVersion = async () => {
  docVersionList.value = await aidocStore.getListVersion(
    route.params.workspace,
    documentValue.value.id,
  );
};

const editorContainer = ref<HTMLElement>();
const selectAttachments = ref();
const editor = ref<Editor>();

const { handleDrop } = useAttachmentsWithEditor(
  editor,
  (file: File) =>
    aidocStore.uploadDocAttachments(
      route.params?.workspace as string,
      route.params?.doc as string,
      [file],
    ),
  getAttachmentsList,
  () => selectAttachments.value.refresh(),
);

// Загрузка документа под лоадером контентной области.
// Раньше отрабатывала только в onMounted: страница пересоздавалась на каждый
// документ по ключу router-view. Теперь страница живёт — тот же путь запускает
// watch на route.params.docPath ниже.
const loadDocument = async () => {
  loading.value = true;
  try {
    await refreshDocument();
  } finally {
    loading.value = false;
  }

  if (isEmptyDoc.value) {
    aidocStore.selectDoc('', '');
    aidocStore.parentDocId = null;
  }

  await goToRouteAnchor();
};

/**
 * Переход к якорю из адресной строки.
 *
 * Одним nextTick не обойтись. Контентный контейнер пересоздаётся по
 * :key="documentValue.id", а сам EditorTipTapV2 держит содержимое под
 * `v-if="editorInstance"` и присваивает editorInstance в onMounted — то есть
 * редактор попадает в DOM только вторым кругом рендера, уже после того, как
 * первый nextTick отработал. Поэтому ждём появления самой цели.
 */
const goToRouteAnchor = async () => {
  const anchorId = decodeURIComponent(route.hash.replace(/^#/, ''));
  if (!anchorId) return;

  await nextTick();

  // behavior: 'auto' — намеренно без анимации. Плавная прокрутка длится
  // 300-500 мс и обрывается любым конкурирующим скроллом или сдвигом
  // раскладки, а при загрузке документа их хватает.
  const reached = await scrollToAnchorWhenReady(
    () =>
      aidocEditor.value?.scrollToAnchor?.(anchorId, { behavior: 'auto' }) ===
      true,
  );

  if (!reached) {
    console.warn('Якорь не найден в документе:', anchorId);
    return;
  }

  // Одного попадания мало: ниже ещё догружаются вложения и комментарии,
  // внутри документа — картинки. Пока страница короткая, прокрутка к якорю
  // в конце зажимается текущим максимумом и даёт визуально ноль. Держим
  // якорь в поле зрения, пока раскладка не устоится.
  keepAnchorInView(() =>
    aidocEditor.value?.scrollToAnchor?.(anchorId, {
      behavior: 'auto',
      highlight: false,
    }),
  );
};

// Переход между якорями ВНУТРИ одного документа роутер отрабатывает без
// пересоздания страницы (ключ router-view хэш не учитывает), поэтому
// onMounted и watch на route.params.docPath такой переход не поймают.
watch(() => route.hash, goToRouteAnchor);

// Состояние, которое раньше сбрасывалось само за счёт пересоздания страницы.
const resetDocumentState = () => {
  isReadOnlyEditor.value = true;
  updateCurrentEditorValue.value = undefined;
  showDeleteDialog.value = false;
  documentValue.value = {};
  docVersionList.value = [];
  metadata.value.title = route.params.docPath ? 'Загрузка...' : 'АИДок';
};

// Подмена адреса на канонический (по слагам) или снятие id комментария —
// тот же документ, перезагружать нечего.
const isLoadedDocRoute = () => {
  const docRoute = parseDocRoute(route);
  const { id, slug } = documentValue.value;
  return !!docRoute && !!id && (docRoute.ref === id || docRoute.ref === slug);
};

watch(
  () => route.params.docPath,
  async () => {
    if (isLoadedDocRoute()) return;
    resetDocumentState();
    await loadDocument();
  },
);

//hooks
onMounted(async () => {
  await loadDocument();
  await initSortable();
});
</script>

<style lang="scss" scoped>
.readonly-title-issue {
  .readonly-title-issue__edit {
    background-color: $border-color;
    border-radius: 0 8px 8px 0;
    visibility: hidden;
    z-index: -1;
    transition: 0.12s all ease-in-out;
  }

  :deep(.q-field__control) {
    padding-right: 0;

    &::before {
      outline: 1px solid transparent;
    }

    &:hover::before {
      outline: 1px solid $extra-light;
      transition: 0.15s all ease-in-out;
    }

    &:hover {
      .readonly-title-issue__edit {
        visibility: visible;
        z-index: 1;
      }
    }

    .q-field__marginal {
      height: auto;

      .q-btn {
        height: 100%;
      }
    }
  }

  &.no-outline {
    :deep(.q-field__control) {
      &::before {
        outline: 1px solid transparent;
      }
    }
  }
}

.issue-header__wrapper {
  padding-bottom: 20px;
  .q-field--with-bottom {
    padding-bottom: 0;
  }
}

.issue-side-drawer {
  @media screen and (max-width: 760px) {
    width: 90% !important;
  }
}

.handle-resize {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 0;
  width: 6px;
  cursor: col-resize;
  user-select: none;
  touch-action: none;
}

.nav-menu-bottom-bar {
  height: 100% !important;
}

.issue-panel__autor-label {
  flex-wrap: nowrap;
}

.issue-panel__action-editor {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  width: 99%;
  position: sticky;
  bottom: 0;
  z-index: 10;
  padding-bottom: 1rem;
  margin-top: auto;
}

.issue-panel__wrapper {
  gap: 8px;
  @media screen and (max-width: 550px) {
    flex-wrap: nowrap;
  }
}

:deep(.q-drawer) {
  position: fixed;
  top: 50px;
  margin-right: 10px !important;
  background: none;

  // на мобильных дровер на всю высоту, без отступа под шапку (как в обычном меню)
  @media screen and (max-width: 1319px) {
    top: 0;
  }
}

// Меню документов при гирлянде — как .ny-layout в MainLayout: начинается под
// тулбаром (Quasar опускает его inline-top на высоту шапки, а она выше на 20px)
// и перекрывает гирлянду. Для этого обёртка не должна быть контекстом наложения:
// с её z-index: 1 (app.scss) меню оказывается ниже гирлянды с любым своим z-index.
.aidoc-page--ny-lights {
  .issue-panel__layout {
    z-index: auto;
  }

  :deep(.q-drawer:not(.q-drawer--mobile)) {
    top: 50px !important;
  }
}

:deep(.q-page-container) {
  padding: 0 !important;
}

.issue-panel__editor {
  :deep(.html-editor__container) {
    min-height: 38.375rem;
    height: auto;
  }
  :deep(.tiptap) {
    min-height: 34.375rem;
    border-color: black !important;
  }
}

:deep(.html-editor) {
  overflow: visible !important;
}

:deep(.html-editor__toolbar) {
  height: auto;
  position: sticky;
  top: 50px;
  z-index: 10;
  background-color: $bg-color;
}

:deep(.html-editor__outer) {
  flex-grow: 1;
}

.ny-theme :deep(.html-editor__toolbar) {
  top: 80px;

  &::before {
    content: '';
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 80px;
    background-color: $bg-color;
  }
}

.issue-panel__layout {
  max-width: 99%;
}
</style>
