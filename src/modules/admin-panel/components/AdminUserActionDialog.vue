<template>
  <AdminConfirmAction
    :open="Boolean(action)"
    :activator="activator"
    :title="action ? t(`adminPanel.users.${action}.title`) : ''"
    :cancel-text="t('adminPanel.users.cancel')"
    :confirm-text="action === 'save' ? t('common.actions.save') : action ? t(`adminPanel.users.${action}.button`) : ''"
    :confirm-color="action === 'save' ? 'primary' : action === 'unblock' ? 'success' : 'error'"
    :pending="pending"
    :error="error"
    @cancel="emit('cancel')"
    @confirm="emit('confirm')"
  >
    <p v-if="action === 'save'"><strong>{{ t('adminPanel.users.save.prompt') }}</strong></p>
    <p v-else-if="action">{{ t(`adminPanel.users.${action}.prompt`, { email }) }}</p>
  </AdminConfirmAction>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { AdminUserAction } from '../model/admin-user';
import AdminConfirmAction from './AdminConfirmAction.vue';

defineProps<{
  action?: AdminUserAction | 'save';
  email?: string;
  activator?: HTMLElement;
  pending: boolean;
  error?: string;
}>();
const emit = defineEmits<{ cancel: []; confirm: [] }>();
const { t } = useI18n();
</script>
