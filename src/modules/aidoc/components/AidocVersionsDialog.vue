<template>
  <v-dialog v-model="open" :persistent="restoring" width="332" max-width="calc(100% - 32px)" :aria-labelledby="listTitleId">
    <v-card rounded="sm">
      <header class="aidoc-versions-header">
        <h2 :id="listTitleId" class="aidoc-versions-title">{{ t('aidoc.document.versions') }}</h2>
        <v-btn icon variant="text" color="icon" :size="32" :disabled="restoring" :aria-label="t('common.actions.close')" @click="open = false">
          <CloseIcon />
        </v-btn>
      </header>
      <div class="aidoc-versions-content">
        <v-list v-if="versions.length" class="aidoc-versions-list">
          <v-list-item
            v-for="version in versions"
            :key="version.Id"
            class="aidoc-version-card"
            @click="selectVersion(version)"
          >
            <v-list-item-title class="aidoc-version-date">{{ versionDate(version.crated_at) }}</v-list-item-title>
            <v-list-item-subtitle class="aidoc-version-author">{{ userName(versionAuthor(version)) }}</v-list-item-subtitle>
          </v-list-item>
        </v-list>
        <div v-if="loadingVersions" class="text-center py-2">
          <DefaultLoader :aria-label="t('aidoc.loading')" />
        </div>
        <div v-else-if="versionsFailed" role="status">
          <p>{{ t('aidoc.version.loadError') }}</p>
          <v-btn color="primary" variant="text" @click="loadVersions">{{ t('aidoc.retry') }}</v-btn>
        </div>
        <p v-else-if="!versions.length">{{ t('aidoc.version.empty') }}</p>
        <v-btn v-else-if="offset < total" block color="primary" variant="text" @click="loadVersions">
          {{ t('aidoc.version.loadMore') }}
        </v-btn>
      </div>
    </v-card>
  </v-dialog>

  <v-dialog
    :model-value="!!selected"
    :persistent="restoring"
    width="1200"
    max-width="calc(100% - 32px)"
    :aria-labelledby="previewTitleId"
    scrollable
    @update:model-value="(visible) => !visible && closePreview()"
  >
    <v-card v-if="selected" rounded="xl" class="aidoc-version-preview">
      <v-card-title class="d-flex align-start justify-space-between">
        <div class="aidoc-version-details">
          <h2 :id="previewTitleId">
            {{ t('aidoc.version.date', { date: versionDate(selected.crated_at) }) }}
          </h2>
          <div v-if="previewAuthor" class="d-flex align-center flex-wrap ga-2">
            <span>{{ t('aidoc.version.author') }}</span>
            <UserAvatarMenu :user="previewAuthor" :size="22" navigate-to-activity />
            <span>{{ userName(previewAuthor) }}</span>
          </div>
        </div>
        <v-btn icon variant="text" color="icon" size="small" :disabled="restoring" :aria-label="t('common.actions.close')" @click="closePreview">
          <CloseIcon />
        </v-btn>
      </v-card-title>
      <v-card-text>
        <div v-if="loadingPreview" class="text-center py-4">
          <DefaultLoader :aria-label="t('aidoc.loading')" />
        </div>
        <div v-else-if="!preview" role="status">
          <p>{{ t('aidoc.version.previewError') }}</p>
          <v-btn color="primary" variant="text" @click="loadPreview">{{ t('aidoc.retry') }}</v-btn>
        </div>
        <EditorTipTap
          v-else
          :model-value="preview.old_body ?? ''"
          :workspace-slug="target.workspaceSlug"
          :can-edit="false"
          editor-id="aidoc-version-editor"
          read-only-editor
        />
      </v-card-text>
      <v-card-actions v-if="preview && canEdit" class="justify-end">
        <v-btn variant="outlined" color="primary" :disabled="restoring" @click="closePreview">{{ t('aidoc.cancel') }}</v-btn>
        <v-btn variant="flat" color="primary" :loading="restoring" :disabled="restoreDisabled" @click="restoreVersion">
          {{ t('aidoc.version.restore') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { DtoHistoryBody, DtoHistoryBodyLight, DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, onMounted, onScopeDispose, ref, shallowRef, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { EditorTipTap } from '@/modules/editor';
import { toast } from '@/modules/toast';
import { docsApi } from '@/services/clients';
import type { AidocDocumentTarget } from '../model/aidoc-access';

type Version = DtoHistoryBodyLight & { Id: string };
const props = defineProps<{
  target: AidocDocumentTarget;
  canEdit: boolean;
  restoreDisabled: boolean;
  restore: (versionId: string, content: string) => Promise<boolean>;
}>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const listTitleId = useId();
const previewTitleId = useId();
const versions = shallowRef<Version[]>([]);
const offset = ref(0);
const total = ref(0);
const loadingVersions = ref(true);
const versionsFailed = ref(false);
const selected = shallowRef<Version>();
const preview = shallowRef<DtoHistoryBody>();
const loadingPreview = ref(false);
const restoring = ref(false);
const lifetime = new AbortController();
let previewRequest: AbortController | undefined;
let listRequest: AbortController | undefined;

const previewAuthor = computed(() => versionAuthor(preview.value) ?? versionAuthor(selected.value));
onMounted(loadVersions);
onScopeDispose(() => {
  lifetime.abort();
  listRequest?.abort();
  previewRequest?.abort();
});

function versionAuthor(version?: DtoHistoryBodyLight & { Author?: DtoUserLight }) {
  return version?.author ?? version?.Author;
}

function userName(user?: DtoUserLight) {
  return user && ([user.last_name, user.first_name].filter(Boolean).join(' ') || user.username || user.email);
}

function versionDate(value?: string) {
  if (!value) return '';
  const [day, time] = value.split('T');
  return [day?.split('-').reverse().join('.'), time?.slice(0, 5)].filter(Boolean).join(' ');
}

async function loadVersions() {
  const { workspaceSlug, docId } = props.target;
  listRequest?.abort();
  listRequest = new AbortController();
  const { signal } = listRequest;
  loadingVersions.value = true;
  versionsFailed.value = false;
  try {
    const { data } = await docsApi.getDocHistoryList(workspaceSlug, docId, { offset: offset.value, limit: 100 }, { signal });
    if (signal.aborted) return;
    const result: DtoHistoryBodyLight[] = data.result ?? [];
    versions.value = [...versions.value, ...result.flatMap((entry) => entry.Id ? [{ ...entry, Id: entry.Id }] : [])];
    offset.value += result.length;
    total.value = result.length ? data.count ?? offset.value : offset.value;
  } catch {
    if (!signal.aborted) versionsFailed.value = true;
  } finally {
    if (!signal.aborted) loadingVersions.value = false;
  }
}

function selectVersion(version: Version) {
  selected.value = version;
  void loadPreview();
}

async function loadPreview() {
  if (!selected.value) return;
  previewRequest?.abort();
  previewRequest = new AbortController();
  const { signal } = previewRequest;
  const { workspaceSlug, docId } = props.target;
  preview.value = undefined;
  loadingPreview.value = true;
  try {
    const { data } = await docsApi.getDocHistory(workspaceSlug, docId, selected.value.Id, { signal });
    if (!signal.aborted) preview.value = data;
  } catch {
    // Keep the preview open so the request can be retried.
  } finally {
    if (!signal.aborted) loadingPreview.value = false;
  }
}

function closePreview() {
  if (restoring.value) return;
  previewRequest?.abort();
  selected.value = undefined;
  preview.value = undefined;
}

async function restoreVersion() {
  if (!selected.value || !preview.value || !props.canEdit || props.restoreDisabled || restoring.value) return;
  restoring.value = true;
  try {
    const restored = await props.restore(selected.value.Id, preview.value.old_body ?? '');
    if (lifetime.signal.aborted || !restored) return;
    toast.success(t('aidoc.version.restored'));
    selected.value = undefined;
    preview.value = undefined;
    versions.value = [];
    offset.value = 0;
    total.value = 0;
    void loadVersions();
  } catch {
    if (!lifetime.signal.aborted) toast.error(t('aidoc.version.restoreError'));
  } finally {
    restoring.value = false;
  }
}
</script>

<style scoped>
.aidoc-versions-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 68px;
  padding: 16px;
}

.aidoc-versions-title {
  font-size: 20px;
  font-weight: 700;
  line-height: 28px;
}

.aidoc-versions-content { padding: 16px; }

.aidoc-versions-list {
  display: grid;
  gap: 8px;
  max-height: min(750px, 65dvh);
  padding: 0;
  overflow: auto;
}

.aidoc-version-card {
  min-height: 72px;
  padding: 16px;
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 8px;
}

.aidoc-version-date,
.aidoc-version-author {
  font-size: 14px;
  line-height: 18px;
}

.aidoc-version-author {
  color: rgba(var(--v-theme-text), .7);
  opacity: 1;
}

.aidoc-version-preview { min-height: min(750px, calc(100dvh - 48px)); }

.aidoc-version-details {
  min-width: 0;
  font-size: 14px;
  white-space: normal;
}
</style>
