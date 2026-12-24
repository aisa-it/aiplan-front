<template>
  <section>
    <header class="mt-2 p-3">
      <h1 class="text-lg font-semibold">{{ t('adminPanel.sections.createNotification') }}</h1>
    </header>

    <v-form
      :disabled="sending"
      class="flex w-full max-w-[600px] flex-col gap-3 p-3 max-[1006px]:max-w-full"
      @submit.prevent="send"
    >
      <v-text-field
        v-model="title"
        :label="t('workspaceNotifications.dialog.subject')"
        density="compact"
        hide-details
        @keydown.enter.prevent
      />
      <v-textarea
        v-model="message"
        :label="t('common.fields.description')"
        :maxlength="MAX_MESSAGE_LENGTH"
        density="compact"
        rows="4"
        counter
        persistent-counter
      />

      <div class="flex items-center justify-between gap-3 max-[768px]:flex-col-reverse max-[768px]:items-start max-[768px]:gap-2">
        <v-checkbox
          v-model="sendToAll"
          :label="t('workspaceNotifications.dialog.sendToAll')"
          density="compact"
          hide-details
          @update:model-value="clearRecipientsForBroadcast"
        />
        <AdminNotificationRecipients
          v-model="recipients"
          :disabled="sendToAll || sending"
          class="w-[336px] max-[768px]:w-full"
        />
      </div>

      <div class="flex items-start justify-between gap-3 max-[768px]:flex-col-reverse max-[768px]:gap-2">
        <v-checkbox
          v-model="sendNow"
          :label="t('workspaceNotifications.dialog.sendNow')"
          density="compact"
          hide-details
          @update:model-value="clearDateForImmediateSend"
        />
        <AdminNotificationDate
          v-model="sendAt"
          :disabled="sendNow || sending"
          :invalid="dateInvalid"
          class="w-[336px] max-[768px]:w-full"
          @update:model-value="dateInvalid = false"
        />
      </div>

      <div class="flex gap-3 max-[768px]:flex-col-reverse max-[768px]:gap-2">
        <v-btn variant="outlined" color="primary" height="40" :disabled="sending" @click="reset">
          {{ t('common.actions.reset') }}
        </v-btn>
        <v-btn type="submit" variant="flat" color="primary" height="40" :disabled="sending || !readyToSend" :loading="sending">
          {{ t('workspaceNotifications.dialog.send') }}
        </v-btn>
      </div>
    </v-form>
  </section>
</template>

<script lang="ts">
import { ref } from 'vue';

// Keep the pending state when the administrator leaves and reopens the form.
const sending = ref(false);
</script>

<script setup lang="ts">
import type { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import dayjs from 'dayjs';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { toast } from '@/modules/toast';
import { adminPanelApi } from '@/services/clients';
import AdminNotificationDate from '../components/AdminNotificationDate.vue';
import AdminNotificationRecipients from '../components/AdminNotificationRecipients.vue';

const MAX_MESSAGE_LENGTH = 300;
const GENERIC_API_ERROR = 5000;
const { t } = useI18n();
const title = ref('');
const message = ref('');
const recipients = ref<(DtoUserLight & { id: string })[]>([]);
const sendAt = ref<string | null>(null);
const sendToAll = ref(false);
const sendNow = ref(false);
const dateInvalid = ref(false);

const readyToSend = computed(() => (
  Boolean(title.value.trim() && message.value.trim()) &&
  message.value.length <= MAX_MESSAGE_LENGTH &&
  (sendToAll.value || recipients.value.length > 0) &&
  (sendNow.value || Boolean(sendAt.value && !dateInvalid.value))
));

function clearRecipientsForBroadcast(value: boolean | null) {
  if (value) recipients.value = [];
}

function clearDateForImmediateSend(value: boolean | null) {
  if (value) {
    sendAt.value = null;
    dateInvalid.value = false;
  }
}

function reset() {
  title.value = '';
  message.value = '';
  recipients.value = [];
  sendAt.value = null;
  sendToAll.value = false;
  sendNow.value = false;
  dateInvalid.value = false;
}

async function send() {
  if (!readyToSend.value || sending.value) return;
  const scheduledAt = sendNow.value ? undefined : sendAt.value ?? undefined;
  if (scheduledAt) {
    const date = dayjs(scheduledAt);
    if (!date.isValid() || date.isBefore(dayjs(), 'minute')) {
      dateInvalid.value = true;
      return;
    }
  }

  sending.value = true;
  try {
    await adminPanelApi.createMessageForMember({
      title: title.value,
      msg: message.value,
      members: sendToAll.value ? [] : recipients.value.map(({ id }) => id),
      send_at: scheduledAt,
    }, { localErrorCodes: [GENERIC_API_ERROR] });
    reset();
    toast.success(t('adminPanel.createNotification.sent'));
  } catch {
    toast.error(t('adminPanel.createNotification.sendError'));
  } finally {
    sending.value = false;
  }
}
</script>
