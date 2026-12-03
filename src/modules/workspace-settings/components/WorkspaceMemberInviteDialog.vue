<template>
  <v-dialog
    v-model="open"
    :aria-label="t('workspaceSettings.members.inviteTitle')"
    :persistent="pending"
    max-width="520"
  >
    <v-card rounded="xl">
      <v-card-title>{{ t('workspaceSettings.members.inviteTitle') }}</v-card-title>
      <v-card-text class="space-y-3">
        <div v-if="emails.length" class="flex flex-wrap gap-1">
          <v-chip
            v-for="email in emails"
            :key="email"
            :disabled="pending"
            :color="isEmail(email) ? undefined : 'error'"
            closable
            size="small"
            @click:close="emails = emails.filter((item) => item !== email)"
          >
            {{ email }}
          </v-chip>
        </div>
        <v-text-field
          v-model="draft"
          :label="t('workspaceSettings.members.enterEmail')"
          :error-messages="error"
          :disabled="pending"
          inputmode="email"
          data-id="invite-member-email"
          density="compact"
          hide-details="auto"
          autocomplete="off"
          @keydown.enter.prevent="commitEmails"
          @keydown.space.prevent="commitEmails"
          @blur="commitEmails"
        />
        <v-select
          :model-value="invitesSelf ? 15 : role"
          :items="roles"
          :label="t('workspaceSettings.members.role')"
          :disabled="invitesSelf || pending"
          data-id="select-roles-member-email"
          density="compact"
          hide-details
          @update:model-value="role = $event"
        />
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn
          color="primary"
          variant="outlined"
          height="40"
          min-width="115"
          data-id="cancel-member-button"
          :disabled="pending"
          @click="open = false"
        >
          {{ t('common.actions.cancel') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          height="40"
          min-width="115"
          data-id="invite-member-button"
          :disabled="!canSubmit || pending"
          :loading="pending"
          @click="emit('invite', allEmails, invitesSelf ? 15 : role)"
        >
          {{ t('workspaceSettings.members.invite') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { isEmail } from '@/utils/validation';

const props = defineProps<{
  roles: { value: number; title: string }[];
  userEmail?: string;
  superuser?: boolean;
  pending: boolean;
}>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ invite: [emails: string[], role: number] }>();
const { t } = useI18n();
const draft = ref('');
const emails = ref<string[]>([]);
const role = ref(5);
const touched = ref(false);
const allEmails = computed(() => [
  ...new Set([
    ...emails.value,
    ...draft.value.toLowerCase().split(/[\s,;]+/).filter(Boolean),
  ]),
]);
const invitesSelf = computed(
  () => !!props.superuser && allEmails.value.includes(props.userEmail?.toLowerCase() ?? ''),
);
const canSubmit = computed(() => allEmails.value.length > 0 && allEmails.value.every(isEmail));
const error = computed(() => {
  if (!touched.value || canSubmit.value) return undefined;
  return t(
    allEmails.value.length
      ? 'workspaceSettings.members.invalidEmails'
      : 'workspaceSettings.members.emailRequired',
  );
});
const commitEmails = () => {
  touched.value = true;
  emails.value = allEmails.value;
  draft.value = '';
};
</script>
