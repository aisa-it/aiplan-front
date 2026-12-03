<template>
  <v-dialog
    v-model="open"
    :aria-label="t('workspaceSettings.members.editTitle')"
    :persistent="Boolean(pending)"
    data-id="edit-member-dialog-button"
    max-width="520"
  >
    <v-card rounded="xl">
      <v-card-title>{{ t('workspaceSettings.members.editTitle') }}</v-card-title>
      <v-card-text>
        <v-select
          v-model="role"
          :items="roles"
          :aria-label="t('workspaceSettings.members.role')"
          :disabled="Boolean(pending)"
          density="compact"
          hide-details
        />
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn
          color="primary"
          variant="outlined"
          height="40"
          :disabled="Boolean(pending)"
          @click="open = false"
        >
          {{ t('common.actions.cancel') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          height="40"
          :disabled="role === undefined || Boolean(pending)"
          :loading="pending === 'role'"
          @click="role !== undefined && emit('changeRole', role)"
        >
          {{ t('common.actions.change') }}
        </v-btn>
      </v-card-actions>
      <v-card-text v-if="!member.member?.email">
        <v-form class="grid gap-2" @submit.prevent="saveEmail">
          <p class="text-error">{{ t('workspaceSettings.members.setEmail') }}</p>
          <v-text-field
            v-model="email"
            :label="t('common.fields.email')"
            :error-messages="emailError"
            :disabled="Boolean(pending)"
            inputmode="email"
            density="compact"
            hide-details="auto"
            @blur="emailTouched = true"
          />
          <v-btn
            color="primary"
            variant="flat"
            type="submit"
            height="40"
            class="justify-self-end"
            :disabled="Boolean(pending)"
            :loading="pending === 'email'"
          >
            {{ t('common.actions.save') }}
          </v-btn>
        </v-form>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { isEmail } from '@/utils/validation';
import type { WorkspaceMember } from '../composables/useWorkspaceMembers';

const props = defineProps<{
  member: WorkspaceMember;
  roles: { value: number; title: string }[];
  pending?: 'role' | 'email';
}>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ changeRole: [role: number]; setEmail: [email: string] }>();
const { t } = useI18n();
const role = ref(props.roles.find(({ value }) => value === props.member.role)?.value);
const email = ref('');
const emailTouched = ref(false);
const emailError = computed(() =>
  emailTouched.value && !isEmail(email.value.trim()) ? t('common.validation.email') : undefined,
);
const saveEmail = () => {
  emailTouched.value = true;
  const value = email.value.trim().toLowerCase();
  if (isEmail(value)) emit('setEmail', value);
};
</script>
