<template>
  <v-dialog
    :model-value="!!workspaceSlug"
    :persistent="saving"
    :aria-labelledby="titleId"
    class="sprint-notifications-dialog"
    @update:model-value="onDialogUpdate"
  >
    <v-card v-if="workspaceSlug" class="sprint-notifications-card">
      <h2 :id="titleId" class="sprint-notifications-title">
        {{ t('sprints.notificationSettings.title') }}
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
          class="mx-4 sprint-notifications-tabs"
        >
          <v-tab v-for="option in channels" :key="option" :value="option" class="text-uppercase">
            {{ t(`projects.notificationSettings.${option}`) }}
          </v-tab>
        </v-tabs>

        <div class="sprint-notifications-content">
          <p class="sprint-notifications-subtitle">
            {{ t(`projects.notificationSettings.${channel}Subtitle`) }}
          </p>
          <div class="sprint-notifications-scroll">
            <table class="sprint-notifications-table">
              <thead>
                <tr>
                  <th scope="col">{{ t('common.fields.name') }}</th>
                  <th v-for="column in columns" :key="column.key" scope="col">
                    {{ t(column.label) }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="field in rows" :key="field ?? 'all'">
                  <th scope="row">{{ labelFor(field) }}</th>
                  <td v-for="column in columns" :key="column.key">
                    <v-checkbox-btn
                      class="sprint-notifications-checkbox"
                      density="compact"
                      color="primary"
                      :aria-label="`${labelFor(field)} — ${t(column.label)}`"
                      :model-value="isEnabled(column.key, field)"
                      :disabled="saving"
                      @update:model-value="setEnabled(column.key, field, $event === true)"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>

      <div class="d-flex justify-end ga-2 pa-2">
        <v-btn color="primary" variant="outlined" :disabled="saving" @click="workspaceSlug = null">
          {{ t('projects.notificationSettings.cancel') }}
        </v-btn>
        <v-btn color="primary" variant="flat" :disabled="!draft" :loading="saving" @click="save">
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

const channels = ['email', 'tg', 'app'] as const;
const fields = [
  'disable_sprint_name',
  'disable_sprint_description',
  'disable_sprint_date',
  'disable_sprint_watcher_list',
  'disable_sprint_issue_list',
] as const satisfies readonly (keyof TypesWorkspaceMemberNS)[];
type SprintField = (typeof fields)[number];
type SettingsKey = keyof AiplanWorkspaceNotificationRequest;

const workspaceSlug = defineModel<string | null>({ required: true });
const { t } = useI18n();
const titleId = useId();
const channel = ref<(typeof channels)[number]>('email');
const draft = ref<AiplanWorkspaceNotificationRequest | null>(null);
const loading = ref(false);
const saving = ref(false);
let disposed = false;
onScopeDispose(() => {
  disposed = true;
});

const rows = [null, ...fields];
const columns = computed(() => [
  {
    key: `notification_author_settings_${channel.value}` as const,
    label: 'projects.notificationSettings.author',
  },
  {
    key: `notification_settings_${channel.value}` as const,
    label: 'sprints.notificationSettings.watcher',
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

function labelFor(field: SprintField | null) {
  return field
    ? t(`sprints.notificationSettings.fields.${field}`)
    : t('projects.notificationSettings.all');
}

function isEnabled(key: SettingsKey, field: SprintField | null) {
  const settings = draft.value?.[key];
  return field ? !settings?.[field] : fields.every((option) => !settings?.[option]);
}

function setEnabled(key: SettingsKey, field: SprintField | null, enabled: boolean) {
  const settings = draft.value?.[key];
  if (!settings || saving.value) return;
  for (const option of field ? [field] : fields) settings[option] = !enabled;
}

async function save() {
  const slug = workspaceSlug.value;
  const settings = draft.value;
  if (!slug || !settings || saving.value) return;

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
.sprint-notifications-dialog :deep(.v-overlay__content) {
  width: max(360px, 40vw);
}

.sprint-notifications-card {
  border-radius: 16px;
}

.sprint-notifications-title {
  padding: 28px 16px 40px;
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 24px;
  white-space: normal;
}

.sprint-notifications-tabs :deep(.v-tab.v-btn) {
  flex: 1 1 0;
  min-width: 0;
  padding-inline: 4px;
}

.sprint-notifications-content {
  padding: 8px 16px 16px;
}

.sprint-notifications-subtitle {
  margin: 8px;
  color: rgba(var(--v-theme-text), 0.7);
}

.sprint-notifications-scroll {
  max-height: max(30dvh, calc(100dvh - 420px));
  overflow: auto;
}

.sprint-notifications-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
}

.sprint-notifications-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: rgb(var(--v-theme-surface));
}

.sprint-notifications-table thead th:first-child {
  width: 60%;
}

.sprint-notifications-table th:first-child {
  padding-inline: 8px;
  text-align: start;
}

.sprint-notifications-table th:not(:first-child) {
  font-weight: 500;
  overflow-wrap: anywhere;
}

.sprint-notifications-table tbody th {
  height: 48px;
  font-weight: 400;
}

.sprint-notifications-checkbox :deep(.v-selection-control__wrapper) {
  margin-inline: auto;
}

.sprint-notifications-checkbox :deep(.v-selection-control__input > .v-icon) {
  font-size: 24px;
}

.sprint-notifications-checkbox.v-selection-control--dirty :deep(.v-selection-control__input > .v-icon) {
  color: rgb(var(--v-theme-primary));
  background: linear-gradient(white, white) center / 60% 60% no-repeat;
}

@media (max-width: 760px) {
  .sprint-notifications-dialog :deep(.v-overlay__content) {
    width: max(80vw, min(360px, calc(100vw - 48px)));
  }
}

@media (max-width: 480px) {
  .sprint-notifications-table thead th:first-child {
    width: auto;
  }

  .sprint-notifications-table thead th:nth-child(2) {
    width: 22%;
  }

  .sprint-notifications-table thead th:last-child {
    width: 96px;
  }
}
</style>
