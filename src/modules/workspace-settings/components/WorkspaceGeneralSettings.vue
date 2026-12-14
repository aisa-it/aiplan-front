<template>
  <v-form class="grid gap-6" @submit.prevent="save()">
    <WorkspaceSettingsRow
      :title="t('common.fields.avatar')"
      :hint="t('workspaceSettings.avatarHint')"
      class="md:min-h-[70px]"
    >
      <div class="flex flex-wrap items-center gap-2">
        <WorkspaceAvatar :name="workspace.name" :logo="logo" :size="48" />
        <v-btn
          v-if="canEdit"
          height="40"
          variant="outlined"
          color="primary"
          :disabled="Boolean(pending)"
          @click="uploadOpen = true"
        >
          {{ t('common.actions.upload') }}
        </v-btn>
        <v-btn
          v-if="canEdit && logo"
          height="40"
          color="error"
          :disabled="Boolean(pending)"
          :loading="pending === 'removeLogo'"
          @click="removeLogo()"
        >
          {{ t('common.actions.delete') }}
        </v-btn>
      </div>
    </WorkspaceSettingsRow>

    <WorkspaceSettingsRow
      :title="t('workspaceSettings.leader')"
      :hint="t('workspaceSettings.leaderHint')"
      class="md:min-h-[70px]"
    >
      <div class="flex min-h-9 items-center gap-2">
        <UserAvatarMenu
          v-if="workspace.owner"
          :user="workspace.owner"
          :to="leaderProfileLink"
          :activator-label="leaderProfileLink ? t('common.menu.profile') : undefined"
          size="medium"
          :is-show-popup-middle="false"
        />
        <div class="flex min-w-0 items-center gap-1">
          <span class="font-bold">{{
            workspaceLeaderName(workspace.owner) ||
            t('workspaceSettings.noLeader')
          }}</span>
          <v-btn
            icon
            variant="text"
            size="28"
            rounded="sm"
            color="icon"
            class="-translate-y-1 shrink-0"
            :aria-label="t('workspaceSettings.leaderHint')"
            :disabled="!canChangeLeader || Boolean(pending)"
            @click="openLeader"
            ><EditIcon :width="20" :height="20"
          /></v-btn>
        </div>
      </div>
    </WorkspaceSettingsRow>

    <WorkspaceSettingsRow
      :title="t('workspaceSettings.nameTitle')"
      :hint="t('workspaceSettings.name')"
      class="md:min-h-[70px]"
    >
      <v-text-field
        v-model="name"
        data-id="workspace-name-settings"
        :label="t('workspaceSettings.name')"
        :rules="[validateName]"
        :readonly="!canEdit || Boolean(pending)"
        density="compact"
        hide-details="auto"
      />
    </WorkspaceSettingsRow>

    <WorkspaceSettingsRow
      :title="t('workspaceSettings.description')"
      :hint="t('workspaceSettings.descriptionHint')"
    >
      <EditorTipTap
        v-model="description"
        v-model:fullscreen="fullscreen"
        editor-id="workspace-editor"
        class-prevent="workspace-settings-editor"
        :workspace-slug="slug"
        :editable="canEdit && pending !== 'save'"
        :can-edit="canEdit"
        :excluded-tabs="['drawio', 'mermaid']"
        :show-actions="false"
        disable-images
        can-resize
        allow-fullscreen
      />
    </WorkspaceSettingsRow>

    <WorkspaceSettingsRow
      title="URL"
      :hint="t('workspaceSettings.urlHint')"
      class="md:min-h-[70px]"
    >
      <v-text-field
        :model-value="slug"
        :prefix="baseUrl"
        :aria-label="t('workspaceSettings.urlHint')"
        disabled
        density="compact"
        hide-details
      />
    </WorkspaceSettingsRow>

    <WorkspaceSettingsRow
      :title="t('workspaceSettings.token')"
      :hint="t('workspaceSettings.tokenHint')"
    >
      <div class="flex min-w-0 items-center gap-2">
        <v-text-field
          :model-value="token"
          :type="tokenVisible ? 'text' : 'password'"
          :aria-label="t('workspaceSettings.token')"
          :loading="loadingToken"
          autocomplete="off"
          class="min-w-0"
          readonly
          density="compact"
          hide-details
        >
          <template #append-inner>
            <v-btn
              :icon="tokenVisible ? 'mdi-eye' : 'mdi-eye-off'"
              :aria-label="
                t(
                  tokenVisible
                    ? 'workspaceSettings.hideToken'
                    : 'workspaceSettings.showToken',
                )
              "
              :disabled="!token"
              size="small"
              variant="text"
              color="icon"
              @click="tokenVisible = !tokenVisible"
            />
          </template>
        </v-text-field>
        <v-btn
          v-if="canEdit"
          icon="mdi-lock-reset"
          color="error"
          width="42"
          height="40"
          data-id="workspace-token-reset-settings"
          :aria-label="t('workspaceSettings.resetToken')"
          :disabled="Boolean(pending) || loadingToken"
          :loading="pending === 'resetToken'"
          @click="resetToken()"
        />
        <v-btn
          icon="mdi-content-copy"
          variant="outlined"
          color="primary"
          width="40"
          height="40"
          data-id="copy-token-settings"
          :aria-label="t('workspaceSettings.copyToken')"
          :disabled="!token || pending === 'resetToken'"
          @click="copyToken()"
        />
      </div>
      <div v-if="tokenLoadError" class="mt-1 flex flex-wrap items-center gap-x-2">
        <p role="status" class="text-sm text-error">
          {{
            t(
              tokenLoadError === 'reset'
                ? 'workspaceSettings.resetTokenReadError'
                : 'workspaceSettings.tokenReadError',
            )
          }}
        </p>
        <v-btn
          variant="text"
          color="primary"
          :disabled="Boolean(pending) || loadingToken"
          @click="loadToken()"
        >
          {{ t('workspaceSettings.retryTokenRead') }}
        </v-btn>
      </div>
    </WorkspaceSettingsRow>

    <div v-if="canEdit" class="flex justify-end px-2">
      <v-btn
        type="submit"
        data-id="workspace-save-settings"
        color="primary"
        height="40"
        :variant="hasChanges ? 'flat' : 'outlined'"
        :disabled="!hasChanges || !hasValidName || Boolean(pending)"
        :loading="pending === 'save' && !leaderOpen"
      >
        {{ t('common.actions.save') }}
      </v-btn>
    </div>

    <WorkspaceSettingsRow
      v-if="canDelete"
      :title="t('workspaceSettings.deleteWorkspace')"
      :hint="t('workspaceSettings.deleteHint')"
    >
      <div class="flex justify-end px-2">
        <v-btn
          data-id="workspace-delete-settings"
          color="error"
          height="40"
          :disabled="Boolean(pending)"
          @click="deleteOpen = true"
        >
          {{ t('workspaceSettings.deleteWorkspace') }}
        </v-btn>
      </div>
    </WorkspaceSettingsRow>
  </v-form>

  <UploadAvatarDialog
    v-if="uploadOpen"
    v-model="uploadOpen"
    :title="t('workspaceSettings.uploadImage')"
    :loading="pending === 'upload'"
    @upload="handleUpload"
  />

  <v-dialog
    v-model="leaderOpen"
    :aria-label="t('workspaceSettings.leader')"
    :persistent="pending === 'save'"
    max-width="500"
  >
    <v-card rounded="lg" class="px-5 pb-5 pt-7">
      <v-select
        v-model="nextLeader"
        :items="leaders"
        :label="t('workspaceSettings.leader')"
        :loading="loadingLeaders"
        :readonly="loadingLeaders"
        :disabled="Boolean(pending)"
        class="my-1.5"
        density="compact"
        hide-details
      >
        <template #item="{ item, props: option }">
          <v-list-item v-bind="option">
            <template v-if="item.user" #prepend>
              <span class="me-2 inline-flex" @click.stop>
                <UserAvatarMenu
                  :user="item.user"
                  size="small"
                  :is-show-popup-middle="false"
                />
              </span>
            </template>
          </v-list-item>
        </template>
      </v-select>
      <div class="mt-1 flex justify-end">
        <v-btn
          data-id="workspace-save-settings"
          color="primary"
          :variant="canSaveLeader ? 'flat' : 'outlined'"
          :disabled="!canSaveLeader || Boolean(pending)"
          :loading="pending === 'save'"
          class="disabled:opacity-60!"
          height="40"
          @click="handleLeaderSave"
          >{{ t('common.actions.save') }}</v-btn
        >
      </div>
    </v-card>
  </v-dialog>

  <v-dialog
    v-model="deleteOpen"
    :persistent="pending === 'delete'"
    :aria-label="t('workspaceSettings.deleteTitle')"
    max-width="520"
  >
    <v-card rounded="xl">
      <v-card-title>{{ t('workspaceSettings.deleteTitle') }}</v-card-title>
      <v-card-text>
        <i18n-t keypath="workspaceSettings.deleteQuestion" tag="p">
          <template #name
            ><b>"{{ workspace.name }}"</b></template
          >
        </i18n-t>
        <p>{{ t('workspaceSettings.deleteWarning') }}</p>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn
          color="primary"
          variant="outlined"
          :disabled="pending === 'delete'"
          @click="deleteOpen = false"
        >
          {{ t('common.actions.cancel') }}
        </v-btn>
        <v-btn
          color="error"
          variant="flat"
          height="40"
          min-width="100"
          :loading="pending === 'delete'"
          @click="deleteWorkspace()"
        >
          {{ t('common.actions.delete') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoWorkspace } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import EditIcon from '@/components/icons/EditIcon.vue';
import WorkspaceAvatar from '@/components/select-workspace/components/WorkspaceAvatar.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { EditorTipTap } from '@/modules/editor';
import UploadAvatarDialog from '@/modules/profile/components/general-settings/UploadAvatarDialog.vue';
import { useUserStore } from '@/stores/user-store';
import {
  useWorkspaceSettings,
  workspaceLeaderName,
} from '../composables/useWorkspaceSettings';
import WorkspaceSettingsRow from '@/components/settings/SettingsRow.vue';

const props = defineProps<{ slug: string; workspace: DtoWorkspace; inAdminPanel?: boolean }>();
const { t } = useI18n();
const userStore = useUserStore();
const leaderProfileLink = computed(() => {
  const leaderId = props.workspace.owner?.id;
  if (leaderId && leaderId === userStore.user?.id) {
    return { name: 'profile', params: { workspace: props.slug } };
  }
});
const {
  canEdit,
  canChangeLeader,
  canDelete,
  name,
  description,
  ownerId,
  pending,
  logo,
  validateName,
  hasChanges,
  hasValidName,
  leaders,
  loadingLeaders,
  loadLeaders,
  save,
  uploadLogo,
  removeLogo,
  token,
  loadingToken,
  tokenLoadError,
  loadToken,
  resetToken,
  copyToken,
  deleteWorkspace,
} = useWorkspaceSettings(props.slug, () => props.workspace, props.inAdminPanel);

const baseUrl =
  (import.meta.env.VITE_API_URL || window.location.origin).replace(/\/+$/, '') +
  '/';
const fullscreen = ref(false);
const uploadOpen = ref(false);
const leaderOpen = ref(false);
const deleteOpen = ref(false);
const nextLeader = ref<string>();
const canSaveLeader = computed(
  () =>
    canChangeLeader.value &&
    !loadingLeaders.value &&
    Boolean(nextLeader.value) &&
    nextLeader.value !== ownerId.value &&
    hasValidName.value,
);
const tokenVisible = ref(false);
watch(token, () => {
  tokenVisible.value = false;
});

const openLeader = () => {
  nextLeader.value = ownerId.value;
  leaderOpen.value = true;
  void loadLeaders();
};
const handleLeaderSave = async () => {
  if (nextLeader.value && (await save(nextLeader.value)))
    leaderOpen.value = false;
};
const handleUpload = async (file: File) => {
  if (await uploadLogo(file)) uploadOpen.value = false;
};
</script>

<style scoped>
:deep(
  .editor-tiptap-shell:not(.editor-tiptap-shell--fullscreen)
    .workspace-settings-editor.editor-tiptap__editor-content
) {
  min-height: 210px;
}

:deep(
  .editor-tiptap-shell:not(.editor-tiptap-shell--fullscreen)
    .workspace-settings-editor
    .editor-tiptap__content
) {
  min-height: 208px;
}
</style>
