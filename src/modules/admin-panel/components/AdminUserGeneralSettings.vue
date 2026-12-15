<template>
  <p v-if="!user.is_onboarded" class="mb-3 text-lg font-semibold text-warning">
    {{ t('adminPanel.users.onboardingWarning') }}
  </p>

  <v-form @submit.prevent="requestSave">
    <ProfileSettingsRow :title="t('common.fields.fullName')">
      <div class="grid gap-3 sm:grid-cols-2">
        <v-text-field v-model="draft.firstName" :label="t('common.fields.firstName')" :rules="firstNameRules" :disabled="disabled" />
        <v-text-field v-model="draft.lastName" :label="t('common.fields.lastName')" :rules="lastNameRules" :disabled="disabled" />
      </div>
    </ProfileSettingsRow>
    <ProfileSettingsRow :title="t('common.fields.email')">
      <v-text-field v-model="draft.email" :label="t('adminPanel.users.emailInput')" type="email" :rules="emailRules" :disabled="disabled" />
    </ProfileSettingsRow>
    <ProfileSettingsRow :title="t('common.fields.telegramId')">
      <v-text-field v-model.trim="draft.telegramId" :label="t('common.fields.telegramId')" inputmode="numeric" :rules="telegramRules" :disabled="disabled" />
    </ProfileSettingsRow>
    <ProfileSettingsRow :title="t('common.fields.username')">
      <v-text-field v-model="draft.username" :label="t('common.fields.username')" :rules="usernameRules" :disabled="disabled" />
    </ProfileSettingsRow>

    <div class="flex flex-wrap justify-end gap-2 max-sm:*:w-full">
      <v-btn
        type="button" variant="outlined" :color="blockAction === 'block' ? 'error' : 'success'"
        min-width="160" height="40" :disabled="disabled" @click="requestBlock"
      >
        {{ t(`adminPanel.users.${blockAction}.button`) }}
      </v-btn>
      <v-btn type="submit" variant="outlined" color="primary" min-width="160" height="40" :disabled="disabled">
        {{ t('common.actions.save') }}
      </v-btn>
    </div>
  </v-form>

  <AdminUserActionDialog
    :action="dialog"
    :email="user.email"
    :activator="activator"
    :pending="pending"
    :error="error"
    @cancel="dialog = undefined"
    @confirm="confirmAction"
  />
</template>

<script setup lang="ts">
import type { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useNow } from '@vueuse/core';
import { computed, reactive, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SubmitEventPromise } from 'vuetify';
import ProfileSettingsRow from '@/modules/profile/components/general-settings/ProfileSettingsRow.vue';
import { useProfileValidationRules } from '@/modules/profile/composables/useProfileValidationRules';
import { toast } from '@/modules/toast';
import { useAdminUserMutation } from '../composables/useAdminUserMutation';
import { isAdminUserActive, type AdminUserPatch } from '../model/admin-user';
import AdminUserActionDialog from './AdminUserActionDialog.vue';

const props = defineProps<{ user: DtoUserLight }>();
const emit = defineEmits<{ 'update:user': [user: DtoUserLight] }>();
const { t } = useI18n();
const { emailRules, usernameRules } = useProfileValidationRules();
const firstNameRules = nameRules('firstName');
const lastNameRules = nameRules('lastName');
const { updateUser } = useAdminUserMutation();
const now = useNow({ interval: 1000 });
const draft = reactive({ firstName: '', lastName: '', email: '', telegramId: '', username: '' });
const dialog = ref<'save' | 'block' | 'unblock'>();
const activator = shallowRef<HTMLElement>();
const pending = ref(false);
const error = ref<string>();
const disabled = computed(() => pending.value || !props.user.id || props.user.is_integration);
const blockAction = computed(() => isAdminUserActive(props.user, now.value.getTime()) ? 'block' : 'unblock');
const telegramRules = [
  (value: string) => !value || (/^\d+$/.test(value) && Number.isSafeInteger(Number(value))) || t('profile.validation.telegramId'),
];

function nameRules(field: 'firstName' | 'lastName') {
  return [
    (value: string) => value.length > 0 || t(`profile.validation.required.${field}`),
    (value: string) => !/^-+$/.test(value) || t(`adminPanel.users.validation.${field}.containsLetter`),
    (value: string) => value.length <= 100 || t('profile.validation.maxLength', { length: 100 }),
    (value: string) => /^[а-яёА-ЯЁ-]+$|^[a-zA-Z-]+$/.test(value) || t(`adminPanel.users.validation.${field}.characters`),
  ];
}

watch(() => [props.user.first_name, props.user.last_name, props.user.email, props.user.telegram_id, props.user.username] as const,
  ([firstName, lastName, email, telegramId, username], previous) => {
    if (!previous || previous[0] !== firstName) draft.firstName = firstName ?? '';
    if (!previous || previous[1] !== lastName) draft.lastName = lastName ?? '';
    if (!previous || previous[2] !== email) draft.email = email ?? '';
    if (!previous || previous[3] !== telegramId) draft.telegramId = telegramId == null ? '' : String(telegramId);
    if (!previous || previous[4] !== username) draft.username = username ?? '';
  }, { immediate: true });

function showDialog(kind: NonNullable<typeof dialog.value>, source?: HTMLElement) {
  activator.value = source;
  error.value = undefined;
  dialog.value = kind;
}

async function requestSave(event: SubmitEventPromise) {
  const source = event.submitter ?? undefined;
  const { valid } = await event;
  if (valid && !disabled.value) showDialog('save', source);
}

function requestBlock(event: Event) {
  showDialog(blockAction.value, event.currentTarget as HTMLElement);
}

async function savePatch(patch: AdminUserPatch, errorKey: string) {
  const id = props.user.id;
  if (!id || disabled.value) return;
  pending.value = true;
  error.value = undefined;
  try {
    if (Object.keys(patch).length) {
      const saved = await updateUser(id, patch);
      emit('update:user', { ...props.user, ...patch, ...saved });
      toast.success(t('adminPanel.users.updated'));
    }
    dialog.value = undefined;
  } catch {
    error.value = t(errorKey);
  } finally {
    pending.value = false;
  }
}

function confirmSave() {
  const { user } = props;
  const telegramId = draft.telegramId ? Number(draft.telegramId) : null;
  return savePatch({
    ...(draft.firstName !== (user.first_name ?? '') ? { first_name: draft.firstName } : {}),
    ...(draft.lastName !== (user.last_name ?? '') ? { last_name: draft.lastName } : {}),
    ...(draft.email !== (user.email ?? '') ? { email: draft.email } : {}),
    ...(draft.username !== (user.username ?? '') ? { username: draft.username } : {}),
    ...(telegramId !== (user.telegram_id ?? null) ? { telegram_id: telegramId } : {}),
  }, 'adminPanel.users.save.error');
}

function confirmAction() {
  const kind = dialog.value;
  if (kind === 'save') return confirmSave();
  if (kind === 'block' || kind === 'unblock') return savePatch({ is_active: kind === 'unblock' }, `adminPanel.users.${kind}.error`);
}
</script>
