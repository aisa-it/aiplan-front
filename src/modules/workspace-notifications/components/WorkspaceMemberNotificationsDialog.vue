<template>
  <v-dialog
    :model-value="!!workspaceSlug"
    :persistent="saving"
    :aria-labelledby="titleId"
    class="member-notifications-dialog"
    @update:model-value="onDialogUpdate"
  >
    <v-card
      v-if="workspaceSlug"
      class="member-notifications-card"
      :class="{ 'member-notifications-card--compact': compact }"
    >
      <h2 :id="titleId" class="member-notifications-title">
        {{ title }}
      </h2>

      <v-card-text v-if="loading" class="py-8 text-center">
        <DefaultLoader :aria-label="t('common.states.loading')" />
      </v-card-text>
      <v-card-text v-else-if="!draft" role="alert">
        {{ t('projects.notificationSettings.loadError') }}
      </v-card-text>
      <template v-else>
        <v-tabs
          v-model="channel"
          grow
          density="compact"
          color="primary"
          class="mx-4 member-notifications-tabs"
        >
          <v-tab v-for="option in channels" :key="option" :value="option" class="text-uppercase">
            {{ t(`projects.notificationSettings.${option}`) }}
          </v-tab>
        </v-tabs>

        <div class="member-notifications-content">
          <p class="member-notifications-subtitle">
            {{ t(`projects.notificationSettings.${channel}Subtitle`) }}
          </p>
          <div class="member-notifications-scroll">
            <table class="member-notifications-table">
              <thead>
                <tr>
                  <th scope="col">{{ t('projects.notificationSettings.name') }}</th>
                  <th v-for="column in columns" :key="column.key" scope="col">
                    {{ column.label }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows" :key="row.key ?? 'all'">
                  <th scope="row">{{ row.label }}</th>
                  <td v-for="column in columns" :key="column.key">
                    <v-checkbox-btn
                      class="member-notifications-checkbox"
                      density="compact"
                      color="primary"
                      :aria-label="`${row.label} — ${column.label}`"
                      :model-value="isEnabled(column.key, row.key)"
                      :disabled="saving"
                      @update:model-value="setEnabled(column.key, row.key, $event === true)"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>

      <div class="member-notifications-actions d-flex justify-end ga-2 pa-2">
        <v-btn color="primary" variant="outlined" :disabled="saving" @click="workspaceSlug = null">
          {{ t('projects.notificationSettings.cancel') }}
        </v-btn>
        <v-btn color="primary" variant="flat" :disabled="!draft || channelMuted" :loading="saving" @click="save">
          {{ t('common.actions.save') }}
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type {
  AiplanWorkspaceNotificationRequest,
  TypesWorkspaceMemberNS,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { WorkspaceService } from '@/services/workspace.service';
import { toast } from '@/modules/toast';
import {
  notificationChannels as channels,
  notificationMuteKeys,
  type NotificationChannel,
} from '@/modules/projects/model/project-notifications';
import { useUserStore } from '@/stores/user-store';

type SettingsKey = keyof AiplanWorkspaceNotificationRequest;
type FieldKey = keyof TypesWorkspaceMemberNS;

const props = defineProps<{
  title: string;
  memberLabel: string;
  fields: readonly { key: FieldKey; label: string }[];
  compact?: boolean;
  respectGlobalMute?: boolean;
}>();

const workspaceSlug = defineModel<string | null>({ required: true });
const { t } = useI18n();
const titleId = useId();
const channel = ref<NotificationChannel>('email');
const userStore = useUserStore();
const channelMuted = computed(() => props.respectGlobalMute &&
  userStore.user?.settings?.[notificationMuteKeys[channel.value]]);
const draft = ref<AiplanWorkspaceNotificationRequest | null>(null);
const loading = ref(false);
const saving = ref(false);
let disposed = false;
onScopeDispose(() => {
  disposed = true;
});

const rows = computed(() => [
  { key: null, label: t('projects.notificationSettings.all') },
  ...props.fields,
]);
const columns = computed(() => [
  {
    key: `notification_author_settings_${channel.value}` as const,
    label: t('projects.notificationSettings.author'),
  },
  {
    key: `notification_settings_${channel.value}` as const,
    label: props.memberLabel,
  },
]);

function onDialogUpdate(open: boolean) {
  if (!open) workspaceSlug.value = null;
}

watch(
  workspaceSlug,
  async (slug, _, onCleanup) => {
    draft.value = null;
    loading.value = !!slug;
    saving.value = false;
    if (!slug) return;

    const controller = new AbortController();
    onCleanup(() => controller.abort());
    try {
      const membership = await WorkspaceService.getMeInWorkspace(slug, controller.signal);
      if (controller.signal.aborted) return;

      const settings: AiplanWorkspaceNotificationRequest = {};
      for (const option of channels) {
        const authorKey = `notification_author_settings_${option}` as const;
        const memberKey = `notification_settings_${option}` as const;
        settings[authorKey] = { ...membership[authorKey] };
        settings[memberKey] = { ...membership[memberKey] };
      }
      draft.value = settings;
    } catch {
      // The response interceptor displays the API error.
    } finally {
      if (!controller.signal.aborted) loading.value = false;
    }
  },
  { immediate: true },
);

function isEnabled(key: SettingsKey, field: FieldKey | null) {
  const settings = draft.value?.[key];
  return field ? !settings?.[field] : props.fields.every(({ key }) => !settings?.[key]);
}

function setEnabled(key: SettingsKey, field: FieldKey | null, enabled: boolean) {
  const settings = draft.value?.[key];
  if (!settings || saving.value) return;
  for (const option of field ? [field] : props.fields.map(({ key }) => key)) {
    settings[option] = !enabled;
  }
}

async function save() {
  const slug = workspaceSlug.value;
  const settings = draft.value;
  if (!slug || !settings || saving.value || channelMuted.value) return;

  saving.value = true;
  try {
    await WorkspaceService.updateMyNotifications(slug, settings);
    if (disposed || workspaceSlug.value !== slug || draft.value !== settings) return;
    toast.success();
    workspaceSlug.value = null;
  } catch {
    // The response interceptor displays the API error and the dialog stays open for retry.
  } finally {
    if (!disposed && draft.value === settings) saving.value = false;
  }
}
</script>

<style scoped>
.member-notifications-dialog :deep(.v-overlay__content) {
  width: max(360px, 40vw);
}

.member-notifications-card {
  border-radius: 16px;
}

.member-notifications-title {
  padding: 28px 16px 40px;
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 24px;
  white-space: normal;
}

.member-notifications-tabs :deep(.v-tab.v-btn) {
  flex: 1 1 0;
  min-width: 0;
  padding-inline: 4px;
}

.member-notifications-content {
  padding: 8px 16px 16px;
}

.member-notifications-subtitle {
  margin: 8px;
  color: rgba(var(--v-theme-text), 0.7);
}

.member-notifications-card--compact .member-notifications-title {
  padding: 15px 16px;
  letter-spacing: 0.15px;
}

.member-notifications-card--compact .member-notifications-content {
  padding: 0 16px 8px;
}

.member-notifications-card--compact .member-notifications-scroll {
  max-height: max(30dvh, calc(100dvh - 400px));
}

.member-notifications-card--compact .member-notifications-actions {
  padding: 8px 16px 16px !important;
}

.member-notifications-scroll {
  max-height: max(30dvh, calc(100dvh - 420px));
  overflow: auto;
}

.member-notifications-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
}

.member-notifications-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: rgb(var(--v-theme-surface));
}

.member-notifications-table thead th:first-child {
  width: 60%;
}

.member-notifications-table th:first-child {
  padding-inline: 8px;
  text-align: start;
}

.member-notifications-table th:not(:first-child) {
  font-weight: 500;
  overflow-wrap: anywhere;
}

.member-notifications-table tbody th {
  height: 48px;
  font-weight: 400;
}

.member-notifications-checkbox :deep(.v-selection-control__wrapper) {
  margin-inline: auto;
}

.member-notifications-checkbox :deep(.v-selection-control__input > .v-icon) {
  font-size: 24px;
}

.member-notifications-checkbox.v-selection-control--dirty :deep(.v-selection-control__input > .v-icon) {
  color: rgb(var(--v-theme-primary));
  background: linear-gradient(white, white) center / 60% 60% no-repeat;
}

@media (max-width: 760px) {
  .member-notifications-dialog :deep(.v-overlay__content) {
    width: max(80vw, min(360px, calc(100vw - 48px)));
  }
}

@media (max-width: 480px) {
  .member-notifications-card--compact .member-notifications-actions {
    flex-direction: column;
  }

  .member-notifications-card--compact .member-notifications-scroll {
    max-height: 30dvh;
  }

  .member-notifications-card--compact .member-notifications-table thead th:last-child {
    width: 26%;
  }

  .member-notifications-table thead th:first-child {
    width: auto;
  }

  .member-notifications-table thead th:nth-child(2) {
    width: 22%;
  }

  .member-notifications-table thead th:last-child {
    width: 96px;
  }
}
</style>
