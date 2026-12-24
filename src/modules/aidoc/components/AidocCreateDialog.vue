<template>
  <v-dialog
    :model-value="true"
    :aria-labelledby="titleId"
    class="aidoc-create-dialog"
    width="var(--aidoc-create-width)"
    max-width="calc(100% - 32px)"
    persistent
  >
    <v-card class="aidoc-create-card">
      <v-card-title class="aidoc-create-heading d-flex align-center justify-space-between ga-2">
        <h2 :id="titleId" class="aidoc-create-title">{{ t('aidoc.create.title') }}</h2>
        <v-btn
          icon
          variant="text"
          color="icon"
          size="small"
          :aria-label="t('common.actions.close')"
          :disabled="saving"
          @click="emit('close')"
        ><CloseIcon /></v-btn>
      </v-card-title>

      <v-form @submit.prevent="createDocument">
        <v-card-text class="d-flex flex-column ga-5 pt-6">
          <v-text-field
            v-model="title"
            :label="t('aidoc.create.name')"
            :rules="titleRules"
            :readonly="saving"
            variant="underlined"
            density="compact"
            autofocus
          />

          <v-menu
            v-model="parentMenu"
            :disabled="saving"
            :close-on-content-click="false"
            location="bottom end"
            max-height="400"
          >
            <template #activator="{ props: activatorProps }">
              <v-text-field
                v-bind="activatorProps"
                :model-value="parent?.title ?? (rootSelected ? t('aidoc.create.root') : '')"
                :label="t('aidoc.create.parent')"
                :append-inner-icon="parentMenu ? 'mdi-menu-up' : 'mdi-menu-down'"
                variant="underlined"
                density="compact"
                hide-details
                readonly
                @keydown.enter.prevent="toggleParentMenu"
                @keydown.space.prevent="toggleParentMenu"
              />
            </template>
            <v-sheet class="pa-2">
              <v-checkbox
                :model-value="rootSelected"
                :label="t('aidoc.create.makeRoot')"
                class="aidoc-create-root-option"
                color="primary"
                density="compact"
                hide-details
                @update:model-value="chooseRoot"
              />
              <div v-if="rootsState === 'loading'" class="text-center pa-2">
                <DefaultLoader :aria-label="t('common.states.loading')" />
              </div>
              <v-btn v-else-if="rootsState === 'error'" variant="text" color="primary" @click="documents.loadRoots">
                {{ t('aidoc.retry') }}
              </v-btn>
              <v-treeview
                v-else-if="treeItems.length"
                v-model:opened="opened"
                :activated="parent ? [parent.id] : []"
                :items="treeItems"
                :load-children="loadChildren"
                :open-on-click="false"
                item-value="id"
                class="aidoc-create-tree"
                density="compact"
                activatable
                active-strategy="single-independent"
                color="primary"
                @update:activated="chooseParent"
              />
            </v-sheet>
          </v-menu>

          <WorkspaceWatchersSelect
            v-model="watchers"
            :workspace-slug="workspaceSlug"
            :current-user="userStore.user"
            :label="t('aidoc.watcher')"
            :name-for-user="formatWatcherName"
            :saving="saving"
            order-by="id"
          />

          <p v-if="createFailed" role="alert" class="text-error">{{ t('aidoc.create.failed') }}</p>
        </v-card-text>

        <v-card-actions class="aidoc-create-actions justify-end px-4 pt-4 pb-4">
          <v-btn width="105" height="40" variant="outlined" color="primary" :disabled="saving" @click="emit('close')">
            {{ t('aidoc.cancel') }}
          </v-btn>
          <v-btn width="105" height="40" type="submit" variant="flat" color="primary" :loading="saving" :disabled="!validTitle">
            {{ t('common.actions.create') }}
          </v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import WorkspaceWatchersSelect from '@/components/selects/WorkspaceWatchersSelect.vue';
import { toast } from '@/modules/toast';
import { docsApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import type { AidocDocuments, AidocEntry } from '../composables/useAidocDocuments';
import { aidocDocumentRoute } from '../model/aidoc-route';

const props = defineProps<{
  workspaceSlug: string;
  initialParent?: AidocEntry;
  documents: AidocDocuments;
}>();
const emit = defineEmits<{ close: []; created: [parentId?: string] }>();
const { t } = useI18n();
const router = useRouter();
const titleId = useId();
const userStore = useUserStore();
const { roots, rootsState, children, getAncestorIds } = props.documents;

const maxTitleLength = 150;
const title = ref('');
const validTitle = computed(() => !!title.value.trim() && title.value.length <= maxTitleLength);
const titleRules = [
  (value: string) => !!value.trim() || t('aidoc.create.nameRequired'),
  (value: string) => value.length <= maxTitleLength || t('aidoc.create.nameTooLong', { max: maxTitleLength }),
];

const parent = shallowRef(props.initialParent);
const rootSelected = ref(!props.initialParent);
const parentMenu = ref(false);
const opened = ref<string[]>([]);
const watchers = ref<DtoUserLight[]>([]);
const saving = ref(false);
const createFailed = ref(false);

watch(
  () => parent.value ? getAncestorIds(parent.value.id) : [],
  (ancestors, previous = []) => {
    const newAncestors = ancestors.filter((id) => !previous.includes(id) && !opened.value.includes(id));
    if (newAncestors.length) opened.value = [...opened.value, ...newAncestors];
  },
  { immediate: true },
);

type ParentTreeItem = AidocEntry & { children?: ParentTreeItem[] };

function toTreeItems(entries: AidocEntry[]): ParentTreeItem[] {
  return entries.map((entry) => ({
    ...entry,
    children: entry.hasChildren ? toTreeItems(children.get(entry.id) ?? []) : undefined,
  }));
}

const treeItems = computed(() => toTreeItems(roots.value));

function formatWatcherName(user: DtoUserLight) {
  return [user.last_name?.trim(), user.first_name?.trim()].filter(Boolean).join(' ');
}

function toggleParentMenu() {
  if (!saving.value) parentMenu.value = !parentMenu.value;
}

function chooseRoot(selected: boolean | null) {
  rootSelected.value = !!selected;
  parent.value = undefined;
}

async function loadChildren(item: unknown) {
  if (item && typeof item === 'object' && 'id' in item && typeof item.id === 'string') {
    await props.documents.loadChildren(item.id);
  }
}

function chooseParent(ids: unknown[]) {
  const selected = [roots.value, ...children.values()].flat().find(({ id }) => id === ids[0]);
  if (!selected) return;

  rootSelected.value = false;
  parent.value = selected;
  if (selected.hasChildren && !opened.value.includes(selected.id)) {
    opened.value = [...opened.value, selected.id];
    void props.documents.loadChildren(selected.id);
  }
}

async function createDocument() {
  if (!validTitle.value || saving.value) return;

  const workspace = props.workspaceSlug;
  const parentId = parent.value?.id;
  const watcherIds = watchers.value.flatMap(({ id }) => id ? [id] : []);
  const request = {
    doc: JSON.stringify({ title: title.value, content: '', watcher_list: [...new Set(watcherIds)] }),
  };
  parentMenu.value = false;
  saving.value = true;
  createFailed.value = false;
  try {
    const { data } = parentId
      ? await docsApi.createDoc(workspace, parentId, request)
      : await docsApi.createRootDoc(workspace, request);

    const documentText = t('aidoc.create.createdDocument');
    const success = ` ${t('aidoc.create.created')}`;
    if (data.id) {
      const { href } = router.resolve(aidocDocumentRoute(workspace, data.id));
      toast.success([{ text: documentText, href, target: '_blank' }, success]);
    } else {
      toast.success(documentText + success);
    }
    emit('created', parentId);
    emit('close');
  } catch {
    createFailed.value = true;
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.aidoc-create-dialog { --aidoc-create-width: 60vw; }

.aidoc-create-card {
  padding-inline: 8px;
  padding-block-end: 8px;
}

.aidoc-create-heading { white-space: normal; }

.aidoc-create-tree :deep(.v-treeview-item .v-list-item-action > .v-btn--icon) {
  color: rgb(var(--v-theme-icon));
}

.aidoc-create-root-option :deep(.v-selection-control--dirty .v-selection-control__input > .v-icon) {
  color: rgb(var(--v-theme-primary));
  background: linear-gradient(white, white) center / 60% 60% no-repeat;
}

.aidoc-create-title {
  font-size: 20px;
  font-weight: 500;
  line-height: 1.4;
}

@media (max-width: 1010px) {
  .aidoc-create-dialog { --aidoc-create-width: 90vw; }
}

@media (max-width: 599px) {
  .aidoc-create-card { padding: 0; }

  .aidoc-create-actions {
    flex-direction: column-reverse;
    align-items: stretch;
  }

  .aidoc-create-actions :deep(.v-btn) { width: 100% !important; }
}
</style>
