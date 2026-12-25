<template>
  <header class="aidoc-document-header">
    <div class="aidoc-document-header-row">
      <h1 v-if="!editingTitle" class="aidoc-document-title">{{ document.title }}</h1>
      <v-textarea
        v-else
        v-model="titleDraft"
        :aria-label="t('aidoc.create.name')"
        :error-messages="titleError"
        :readonly="savingTitle"
        class="aidoc-document-title-input"
        density="compact"
        hide-details="auto"
        rows="1"
        auto-grow
        autofocus
        @keydown.enter.exact.prevent="saveTitle"
        @keydown.esc.stop.prevent="cancelTitle"
      />
      <div class="aidoc-document-actions">
        <v-tooltip v-if="document.llm_content" :text="t('aidoc.document.aiGenerated')">
          <template #activator="{ props: tooltipProps }">
            <span class="aidoc-document-ai" v-bind="tooltipProps" tabindex="0">
              <span class="material-symbols-rounded" aria-hidden="true">auto_awesome</span>
              <span class="sr-only">{{ t('aidoc.document.aiGenerated') }}</span>
            </span>
          </template>
        </v-tooltip>
        <button
          v-for="action in directActions"
          :key="action.label"
          type="button"
          class="aidoc-document-action"
          :class="{ 'text-error': action.danger }"
          :aria-label="action.label"
          :disabled="action.disabled"
          @click="action.onClick"
        >
          <component
            :is="action.icon"
            v-if="typeof action.icon !== 'string'"
            :width="24"
            :height="24"
            color="currentColor"
            aria-hidden="true"
          />
          <span v-else class="material-symbols-rounded" aria-hidden="true">{{ action.icon }}</span>
          <v-tooltip activator="parent" location="bottom" :text="action.label" />
        </button>
        <ActionMenu v-if="overflowActions.length" :items="overflowActions" location="bottom end" plain>
          <template #activator="{ props: menuProps }">
            <button
              v-bind="menuProps"
              type="button"
              class="aidoc-document-action"
              :aria-label="t('aidoc.actions')"
            >
              <span class="material-symbols-rounded" aria-hidden="true">more_vert</span>
            </button>
          </template>
        </ActionMenu>
      </div>
    </div>
    <div v-if="document.author || document.created_at || document.update_by" class="aidoc-document-byline">
      <i18n-t v-if="document.author || document.created_at" keypath="aidoc.document.createdBy" scope="global" tag="span">
        <template #user>
          <UserAvatarMenu v-if="document.author?.id" :user="document.author" :to="userRoute(document.author.id)"
            :activator-label="userName(document.author)">
            <template #activator-content>{{ userName(document.author) }}</template>
          </UserAvatarMenu>
          <template v-else>{{ userName(document.author) }}</template>
        </template>
        <template #date>{{ formatDocumentDate(document.created_at) }}</template>
      </i18n-t><i18n-t
        v-if="document.update_by"
        :keypath="document.author || document.created_at ? 'aidoc.document.updatedByAfterAuthor' : 'aidoc.document.updatedBy'"
        scope="global"
        tag="span"
      >
        <template #user>
          <UserAvatarMenu v-if="document.update_by.id" :user="document.update_by" :to="userRoute(document.update_by.id)"
            :activator-label="userName(document.update_by)">
            <template #activator-content>{{ userName(document.update_by) }}</template>
          </UserAvatarMenu>
          <template v-else>{{ userName(document.update_by) }}</template>
        </template>
        <template #date>{{ formatDocumentDate(document.update_at) }}</template>
      </i18n-t>
    </div>
  </header>
</template>

<script setup lang="ts">
import type { DtoDoc, DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useWindowSize } from '@vueuse/core';
import { computed, ref, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import EditIcon from '@/components/icons/EditIcon.vue';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import ActionMenu from '@/components/menus/ActionMenu.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { useUserStore } from '@/stores/user-store';

const props = defineProps<{
  workspace: string;
  document: DtoDoc;
  canEdit: boolean;
  canDelete: boolean;
  rename: (title: string) => Promise<boolean>;
}>();
const emit = defineEmits<{
  access: [];
  watchers: [];
  versions: [];
  copy: [];
  delete: [];
}>();
const { t } = useI18n();
const { width } = useWindowSize();
const userStore = useUserStore();
const editingTitle = ref(false);
const savingTitle = ref(false);
const titleDraft = ref('');
const titleError = computed(() => {
  if (!titleDraft.value.trim()) return t('aidoc.create.nameRequired');
  if (titleDraft.value.length > 150) return t('aidoc.create.nameTooLong', { max: 150 });
  return '';
});

type HeaderAction = {
  label: string;
  icon: string | Component;
  minWidth: number;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
};

// Keep the Quasar breakpoints so the same actions move into the overflow menu.
const actions = computed<HeaderAction[]>(() => [
  ...(props.canEdit && !editingTitle.value
    ? [{ label: t('common.actions.edit'), icon: EditIcon, minWidth: 0, onClick: startTitleEdit }]
    : []),
  ...(editingTitle.value
    ? [{
      label: t('common.actions.save'), icon: 'check', minWidth: 0, onClick: saveTitle,
      disabled: !props.canEdit || !!titleError.value || savingTitle.value,
    }, { label: t('common.actions.close'), icon: CloseIcon, minWidth: 0, onClick: cancelTitle, disabled: savingTitle.value }]
    : []),
  { label: t('aidoc.accessRights'), icon: 'manage_accounts', minWidth: 1024, onClick: () => emit('access') },
  { label: t('aidoc.watchers'), icon: 'visibility', minWidth: 1440, onClick: () => emit('watchers') },
  { label: t('aidoc.document.versions'), icon: 'history', minWidth: 1440, onClick: () => emit('versions') },
  { label: t('sidebar.copyLink'), icon: LinkIcon, minWidth: 1920, onClick: () => emit('copy') },
  ...(props.canDelete
    ? [{ label: t('common.actions.delete'), icon: BinIcon, minWidth: 1920, danger: true, onClick: () => emit('delete') }]
    : []),
]);

const directActions = computed(() => actions.value.filter((action) => width.value >= action.minWidth));
const overflowActions = computed(() => actions.value.filter((action) => width.value < action.minWidth));

function startTitleEdit() {
  titleDraft.value = props.document.title ?? '';
  editingTitle.value = true;
}

function cancelTitle() {
  if (!savingTitle.value) editingTitle.value = false;
}

async function saveTitle() {
  if (!props.canEdit || !editingTitle.value || savingTitle.value || titleError.value) return;
  const title = titleDraft.value.trim();
  if (title === props.document.title) {
    editingTitle.value = false;
    return;
  }
  savingTitle.value = true;
  try {
    if (await props.rename(title)) editingTitle.value = false;
  } finally {
    savingTitle.value = false;
  }
}

function formatDocumentDate(date?: string) {
  return date?.split('T')[0]?.split('-').reverse().join('.');
}

function userName(user?: DtoUserLight) {
  if (!user) return '';
  return [user.last_name, user.first_name, user.is_active === false ? `(${t('common.states.blocked')})` : '']
    .filter(Boolean).join(' ') || user.username || user.email;
}

function userRoute(id: string) {
  return id === userStore.user?.id
    ? { name: 'profile', params: { workspace: props.workspace } }
    : { name: 'user-activities', params: { workspace: props.workspace, id } };
}
</script>

<style scoped>
.aidoc-document-header { margin-bottom: 12px; }

.aidoc-document-header-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 4px;
}

.aidoc-document-title {
  flex: 1;
  min-width: 0;
  padding-block: 4px;
  font-size: 18px;
  font-weight: 700;
  line-height: 24px;
  overflow-wrap: anywhere;
}

.aidoc-document-title-input {
  flex: 1;
  min-width: 0;
}

.aidoc-document-actions {
  display: flex;
  flex: none;
  align-items: center;
  min-height: 32px;
  color: rgb(var(--v-theme-icon));
}

.aidoc-document-action,
.aidoc-document-ai {
  display: grid;
  flex: none;
  width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 6px;
}

.aidoc-document-action:not(:disabled):hover,
.aidoc-document-action[aria-expanded='true'] {
  background-color: rgba(var(--v-theme-on-background), var(--v-hover-opacity));
}

.aidoc-document-action:disabled { opacity: .45; }

.aidoc-document-byline {
  color: rgba(var(--v-theme-text), .75);
  font-size: 12px;
  line-height: 18px;
}

.aidoc-document-byline :deep(a:hover) { text-decoration: underline; }
</style>
