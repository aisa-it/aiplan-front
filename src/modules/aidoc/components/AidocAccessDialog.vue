<template>
  <v-dialog
    :model-value="!!target"
    :aria-labelledby="titleId"
    :persistent="saving"
    width="600"
    max-width="calc(100% - 32px)"
    @update:model-value="closeIfDismissed"
  >
    <v-card v-if="target" class="aidoc-access-card">
      <v-card-title class="d-flex align-center justify-space-between ga-2">
        <h2 :id="titleId" class="aidoc-access-heading">{{ t('aidoc.documentAccess.title') }}</h2>
        <v-btn
          icon
          variant="text"
          color="icon"
          size="small"
          :aria-label="t('common.actions.close')"
          :disabled="saving"
          @click="target = null"
        ><CloseIcon /></v-btn>
      </v-card-title>

      <v-card-text v-if="loadingDocument" class="text-center">
        <DefaultLoader :aria-label="t('common.states.loading')" />
      </v-card-text>
      <v-card-text v-else-if="!document" role="alert">
        {{ t('aidoc.documentAccess.loadError') }}
        <v-btn variant="text" color="primary" @click="loadDocument(target)">{{ t('issues.groups.retry') }}</v-btn>
      </v-card-text>
      <v-card-text v-else class="aidoc-access-body">
        <div v-for="{ field, label } in thresholdFields" :key="field" class="aidoc-access-row">
          <span class="font-weight-medium">{{ label }}</span>
          <v-select
            v-model="thresholds[field]"
            :items="workspaceRoles"
            :menu-props="accessMenuProps"
            :aria-label="label"
            :readonly="!canEdit || saving"
            variant="underlined"
            density="compact"
            hide-details
          />
        </div>

        <h3 class="aidoc-access-heading aidoc-access-members-heading">{{ t('aidoc.documentAccess.individual') }}</h3>
        <v-text-field
          v-model="search"
          :label="t('common.actions.search')"
          variant="underlined"
          density="compact"
          hide-details
          class="aidoc-access-search"
        >
          <template #prepend-inner><SearchIcon :width="18" :height="18" /></template>
        </v-text-field>

        <div v-if="loadingMembers" class="text-center pa-2">
          <DefaultLoader :aria-label="t('common.states.loading')" />
        </div>
        <div v-else-if="membersFailed" role="alert">
          {{ t('projectSettings.control.loadFailed') }}
          <v-btn variant="text" color="primary" @click="loadMembers(target)">{{ t('issues.groups.retry') }}</v-btn>
        </div>
        <div v-else class="aidoc-access-members">
          <div v-for="{ id, user } in filteredMembers" :key="id" class="aidoc-access-row aidoc-access-member">
            <div class="aidoc-access-person">
              <UserAvatarMenu :user="user" />
              <div class="aidoc-access-member-name" :title="getName(user)">
                <div v-if="user.last_name" class="text-truncate">{{ user.last_name }}</div>
                <div v-if="user.first_name || !user.last_name" class="text-truncate">
                  {{ user.first_name || getName(user) }}
                </div>
              </div>
            </div>
            <v-select
              :model-value="edits.get(id) ?? individualAccess.get(id) ?? 0"
              :items="memberRoles"
              :menu-props="accessMenuProps"
              :aria-label="t('aidoc.documentAccess.memberAccess', { name: getName(user) })"
              :readonly="!canEdit || saving"
              variant="underlined"
              density="compact"
              hide-details
              @update:model-value="setIndividualAccess(id, $event)"
            />
          </div>
          <p v-if="!filteredMembers.length" class="pa-2">{{ t('projectSettings.control.noUsers') }}</p>
        </div>
      </v-card-text>

      <v-card-actions v-if="canEdit" class="justify-end px-4 pb-4">
        <v-btn width="110" variant="outlined" color="primary" :disabled="saving" @click="target = null">
          {{ t('aidoc.cancel') }}
        </v-btn>
        <v-btn width="110" variant="flat" color="primary" :loading="saving" @click="save">
          {{ t('common.actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, reactive, ref, shallowRef, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoDoc, DtoUserLight, DtoWorkspaceMemberLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import SearchIcon from '@/components/icons/SearchIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { memberUserId } from '@/components/settings/settings-members';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { toast } from '@/modules/toast';
import { docsApi, workspaceApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import {
  buildAccessUpdate, canManageAidocAccess, getIndividualAccess,
  type AccessThreshold, type AidocDocumentTarget, type IndividualAccess,
} from '../model/aidoc-access';

const target = defineModel<AidocDocumentTarget | null>({ required: true });
const emit = defineEmits<{ saved: [target: AidocDocumentTarget] }>();
const { t } = useI18n();
const titleId = useId();
const accessMenuProps = { location: 'bottom end' } as const;
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();

const document = shallowRef<DtoDoc>();
const thresholds = reactive<Partial<Record<AccessThreshold, number>>>({});
const edits = reactive(new Map<string, IndividualAccess>());
const individualAccess = computed(() => getIndividualAccess(document.value ?? {}));
const canEdit = computed(() => canEditDocument(document.value));
const saving = ref(false);
const loadingDocument = ref(false);
const loadingMembers = ref(false);
const membersFailed = ref(false);
const members = shallowRef<{ id: string; user: DtoUserLight }[]>([]);
const search = ref('');
let request: AbortController | undefined;

const thresholdFields = computed(() => [
  { field: 'reader_role', label: t('aidoc.documentAccess.sectionView') },
  { field: 'editor_role', label: t('aidoc.documentAccess.edit') },
] as const);
const workspaceRoles = computed(() => [
  { value: 20, title: t('aidoc.documentAccess.nobody') },
  { value: 5, title: t('aidoc.documentAccess.guests') },
  { value: 10, title: t('aidoc.documentAccess.members') },
  { value: 15, title: t('aidoc.documentAccess.adminsAndAuthor') },
]);
const memberRoles = computed(() => [
  { value: 0, title: t('aidoc.documentAccess.none') },
  { value: 1, title: t('aidoc.documentAccess.view') },
  { value: 2, title: t('aidoc.documentAccess.edit') },
]);
const filteredMembers = computed(() => {
  const query = search.value.trim().toLowerCase();
  if (!query) return members.value;
  return members.value.filter(({ user }) =>
    [user.last_name, user.first_name].some((name) => name?.toLowerCase().includes(query)),
  );
});

watch(target, (selection) => {
  request?.abort();
  document.value = undefined;
  members.value = [];
  search.value = '';
  edits.clear();
  loadingDocument.value = false;
  loadingMembers.value = false;
  membersFailed.value = false;
  saving.value = false;
  if (!selection) return;

  request = new AbortController();
  void loadDocument(selection);
  void loadMembers(selection);
}, { immediate: true });

onScopeDispose(() => request?.abort());

function closeIfDismissed(open: boolean) {
  if (!open && !saving.value) target.value = null;
}

function canEditDocument(doc: DtoDoc | undefined) {
  return target.value?.workspaceSlug === workspaceStore.currentWorkspaceSlug &&
    canManageAidocAccess(
      doc, userStore.user?.id, workspaceStore.meInWorkspace.role, workspaceStore.meInWorkspace.is_workspace_owner,
    );
}

function getName(user: DtoUserLight) {
  return [user.last_name, user.first_name].filter(Boolean).join(' ') ||
    user.email || user.username || t('projectSettings.control.noMember');
}

function setIndividualAccess(id: string, value: IndividualAccess) {
  if (!canEdit.value || saving.value) return;
  if (value === (individualAccess.value.get(id) ?? 0)) edits.delete(id);
  else edits.set(id, value);
}

function isCurrent(selection: AidocDocumentTarget, signal: AbortSignal) {
  return !signal.aborted && target.value === selection;
}

async function loadDocument(selection: AidocDocumentTarget) {
  const signal = request?.signal;
  if (!signal || loadingDocument.value) return;

  loadingDocument.value = true;
  try {
    const { data } = await docsApi.getDoc(selection.workspaceSlug, selection.docId, { signal });
    if (!isCurrent(selection, signal)) return;
    document.value = data;
    thresholds.reader_role = data.reader_role;
    thresholds.editor_role = data.editor_role;
  } catch {
    // The response interceptor reports the error.
  } finally {
    if (isCurrent(selection, signal)) loadingDocument.value = false;
  }
}

async function loadMembers(selection: AidocDocumentTarget) {
  const signal = request?.signal;
  if (!signal || loadingMembers.value) return;

  loadingMembers.value = true;
  membersFailed.value = false;
  try {
    const { data } = await workspaceApi.getWorkspaceMemberList(selection.workspaceSlug, {
      order_by: 'id',
      desc: false,
    }, { signal });
    if (!isCurrent(selection, signal)) return;

    const workspaceMembers: DtoWorkspaceMemberLight[] = data.result ?? [];
    members.value = workspaceMembers.flatMap((membership) => {
      const id = memberUserId(membership);
      const user = membership.member;
      return id && user?.is_onboarded ? [{ id, user }] : [];
    });
  } catch {
    if (isCurrent(selection, signal)) membersFailed.value = true;
  } finally {
    if (isCurrent(selection, signal)) loadingMembers.value = false;
  }
}

async function save() {
  const selection = target.value;
  const signal = request?.signal;
  if (!selection || !signal || !document.value || !canEdit.value || saving.value) return;

  const changedThresholds = {
    reader_role: thresholds.reader_role !== document.value.reader_role ? thresholds.reader_role : undefined,
    editor_role: thresholds.editor_role !== document.value.editor_role ? thresholds.editor_role : undefined,
  };
  if (changedThresholds.reader_role === undefined && changedThresholds.editor_role === undefined && !edits.size) {
    target.value = null;
    return;
  }

  saving.value = true;
  try {
    // The API replaces each access list in full. Apply only the draft edits to the latest lists.
    const { data: latest } = await docsApi.getDoc(selection.workspaceSlug, selection.docId, { signal });
    if (!isCurrent(selection, signal)) return;
    if (!canEditDocument(latest)) {
      document.value = latest;
      thresholds.reader_role = latest.reader_role;
      thresholds.editor_role = latest.editor_role;
      edits.clear();
      return;
    }

    const update = buildAccessUpdate(latest, changedThresholds, edits);
    if (Object.keys(update).length) {
      await docsApi.updateDoc(selection.workspaceSlug, selection.docId, { doc: JSON.stringify(update) });
      if (!isCurrent(selection, signal)) return;
      emit('saved', selection);
      toast.success(t('aidoc.documentAccess.saved'));
    }
    target.value = null;
  } catch {
    // Keep the draft open if saving fails.
  } finally {
    if (isCurrent(selection, signal)) saving.value = false;
  }
}
</script>

<style scoped>
.aidoc-access-heading {
  white-space: normal;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.4;
}

.aidoc-access-card {
  max-height: calc(100dvh - 48px);
}

.aidoc-access-body {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
}

.aidoc-access-body > :not(.aidoc-access-members) {
  flex-shrink: 0;
}

.aidoc-access-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 150px;
  align-items: center;
  gap: 12px;
  padding-inline-end: 8px;
}

.aidoc-access-row + .aidoc-access-row { margin-top: 8px; }

.aidoc-access-members-heading { margin-block: 24px 12px; }
.aidoc-access-search { margin-bottom: 4px; }

.aidoc-access-members {
  min-height: min(112px, 20dvh);
  max-height: 500px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}

.aidoc-access-member {
  padding-block: 8px;
}

.aidoc-access-member + .aidoc-access-member {
  margin-top: 0;
}

.aidoc-access-person {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.aidoc-access-member-name {
  min-width: 0;
  font-weight: 500;
  line-height: 1.2;
}

@media (max-width: 360px) {
  .aidoc-access-row {
    grid-template-columns: minmax(0, 1fr) min(150px, 50%);
    gap: 6px;
  }
}
</style>
