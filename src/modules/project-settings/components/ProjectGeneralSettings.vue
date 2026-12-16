<template>
  <div
    v-if="addressUpdateFailed || pending === 'address'"
    class="mb-5 flex flex-wrap items-center gap-x-3"
  >
    <p role="status">{{ t('projectSettings.addressUpdateFailed') }}</p>
    <v-btn
      color="primary"
      variant="text"
      :loading="pending === 'address'"
      :disabled="Boolean(pending)"
      @click="retryProjectAddress"
    >
      {{ t('projectSettings.retryAddressUpdate') }}
    </v-btn>
  </div>

  <v-form class="grid gap-5 md:gap-9" :disabled="Boolean(pending)" @submit.prevent="save">
    <SettingsRow :title="t('projectSettings.image')" :hint="t('projectSettings.imageHint')">
      <div class="flex flex-wrap items-center gap-3">
        <v-avatar v-if="project.logo" size="48" rounded="sm">
          <v-img :src="getUrlFile(project.logo)" />
        </v-avatar>
        <DefaultProjectImage v-else />
        <v-btn
          color="primary"
          variant="outlined"
          height="40"
          width="110"
          :disabled="Boolean(pending)"
          @click="uploadOpen = true"
        >
          {{ t('common.actions.upload') }}
        </v-btn>
        <v-btn
          v-if="project.logo"
          color="error"
          variant="flat"
          height="40"
          width="110"
          :disabled="Boolean(pending)"
          :loading="pending === 'remove-logo'"
          @click="removeLogo"
        >
          {{ t('common.actions.delete') }}
        </v-btn>
        <template v-else>
          <span>{{ t('projectSettings.or') }}</span>
          <ProjectEmojiPicker v-model="form.emoji" :disabled="Boolean(pending)" />
        </template>
      </div>
    </SettingsRow>

    <SettingsRow :title="t('projectSettings.nameTitle')" :hint="t('projectSettings.name')">
      <v-text-field
        v-model="form.name"
        :label="t('projectSettings.name')"
        :rules="[validateName]"
        density="compact"
        hide-details="auto"
      />
    </SettingsRow>

    <SettingsRow :title="t('projectSettings.identifier')" :hint="t('projectSettings.identifierHint')">
      <v-text-field
        :model-value="form.identifier"
        :label="t('projectSettings.identifierHint')"
        :rules="[validateIdentifier]"
        density="compact"
        hide-details="auto"
        @update:model-value="form.identifier = ($event ?? '').toUpperCase()"
      />
    </SettingsRow>

    <SettingsRow :title="t('projectSettings.privacy')" :hint="t('projectSettings.privacyHint')">
      <v-select
        v-model="form.public"
        :label="t('projectSettings.privacyHint')"
        :items="networkChoices"
        density="compact"
        hide-details
      />
    </SettingsRow>

    <SettingsRow
      v-for="field in permissionFields"
      :key="field"
      :title="t(`projectSettings.permissions.${field}.title`)"
      :hint="t(`projectSettings.permissions.${field}.hint`)"
      class="md:items-center"
    >
      <v-switch
        v-model="form[field]"
        :aria-label="t(`projectSettings.permissions.${field}.title`)"
        color="primary"
        density="compact"
        hide-details
      />
    </SettingsRow>

    <div class="flex justify-end px-2">
      <v-btn
        type="submit"
        color="primary"
        :variant="hasChanges ? 'flat' : 'outlined'"
        :disabled="!hasChanges || !validForm || Boolean(pending)"
        :loading="pending === 'save'"
        height="40"
      >
        {{ t('common.actions.save') }}
      </v-btn>
    </div>

    <SettingsRow
      v-if="canDelete"
      :title="t('projectSettings.deleteProject')"
      :hint="t('projectSettings.deleteHint')"
      class="md:items-center"
    >
      <div class="flex justify-end px-2">
        <v-btn color="error" variant="flat" height="40" :disabled="Boolean(pending)" @click="deleteOpen = true">
          {{ t('projectSettings.deleteProject') }}
        </v-btn>
      </div>
    </SettingsRow>
  </v-form>

  <UploadAvatarDialog
    v-if="uploadOpen"
    v-model="uploadOpen"
    :loading="pending === 'upload'"
    @upload="uploadLogo"
  />

  <v-dialog
    v-model="deleteOpen"
    :aria-label="t('projectSettings.deleteTitle')"
    :persistent="pending === 'delete'"
    max-width="520"
  >
    <v-card rounded="xl">
      <v-card-title>{{ t('projectSettings.deleteTitle') }}</v-card-title>
      <v-card-text>
        <i18n-t keypath="projectSettings.deleteQuestion" scope="global" tag="p">
          <template #name><b>"{{ project.name }}"</b></template>
        </i18n-t>
        <p>{{ t('workspaceSettings.deleteWarning') }}</p>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn
          color="primary"
          variant="outlined"
          height="40"
          width="100"
          :disabled="pending === 'delete'"
          @click="deleteOpen = false"
        >
          {{ t('common.actions.cancel') }}
        </v-btn>
        <v-btn
          color="error"
          variant="flat"
          height="40"
          width="100"
          :loading="pending === 'delete'"
          @click="deleteProject"
        >
          {{ t('common.actions.delete') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { NETWORK_CHOICES, PROJECT_IDENTIFIER_LENGTH } from '@/constants/constants';
import { useTranslatedOptions } from '@/i18n/useTranslatedOptions';
import SettingsRow from '@/components/settings/SettingsRow.vue';
import UploadAvatarDialog from '@/modules/profile/components/general-settings/UploadAvatarDialog.vue';
import type { ProjectDetails } from '@/services/project.service';
import { getUrlFile } from '@/utils/helpers';
import { useProjectGeneralSettings } from '../composables/useProjectGeneralSettings';
import DefaultProjectImage from './DefaultProjectImage.vue';
import ProjectEmojiPicker from './ProjectEmojiPicker.vue';

const props = defineProps<{
  workspaceSlug: string;
  projectId: string;
  project: ProjectDetails;
}>();
const { t } = useI18n();
const networkChoices = useTranslatedOptions(NETWORK_CHOICES);
const { MIN, MAX } = PROJECT_IDENTIFIER_LENGTH;
const namePattern = /^[A-Za-zА-Яа-яёЁ0-9 ._\/\-\\!#\$%&'\"\(\)\*\+,\-.:;№<=>?@\[\\\]\^_\{\|\}~]+$/;

function validateName(value: string) {
  if (!value.trim()) return t('dialogs.project.validation.nameMin');
  if (value.length > 100) return t('dialogs.project.validation.maxLength', { max: 100 });
  return namePattern.test(value) || t('dialogs.project.validation.nameFormat');
}

function validateIdentifier(value: string) {
  if (value.trim().length < MIN) return t('projectSettings.identifierMin', { min: MIN });
  if (value.length > MAX) return t('dialogs.project.validation.maxLength', { max: MAX });
  return /^[A-Z0-9]+$/.test(value) || t('dialogs.project.validation.identifierFormat');
}

const {
  form, permissionFields, validForm, hasChanges, pending, canDelete,
  uploadOpen, deleteOpen, save, uploadLogo, removeLogo, deleteProject,
  addressUpdateFailed, retryProjectAddress,
} = useProjectGeneralSettings({
  workspaceSlug: props.workspaceSlug,
  projectId: props.projectId,
  project: props.project,
  validateName,
  validateIdentifier,
});
</script>
