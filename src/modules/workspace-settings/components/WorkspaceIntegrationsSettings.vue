<template>
  <section class="min-w-0" aria-labelledby="workspace-integrations-title">
    <h2 id="workspace-integrations-title" class="mb-2 px-4 text-xl font-medium">
      {{ t('workspaceSettings.tabs.integrations') }}
    </h2>

    <v-table class="bg-transparent" :aria-busy="loading">
      <thead>
        <tr>
          <th scope="col" class="w-px text-center">
            {{ t('common.fields.avatar') }}
          </th>
          <th scope="col" class="text-left">
            {{ t('workspaceSettings.nameTitle') }}
          </th>
          <th scope="col" class="text-left">
            {{ t('workspaceSettings.integrations.description') }}
          </th>
          <th v-if="canEdit" scope="col" class="w-[10%]">
            <span class="sr-only">
              {{ t('workspaceSettings.integrations.actions') }}
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.name">
          <td class="py-2">
            <img
              v-if="row.avatarUrl"
              :src="row.avatarUrl"
              alt=""
              class="mx-auto size-10 max-w-none rounded-full"
            />
          </td>
          <td>{{ row.name }}</td>
          <td class="break-words py-2">{{ row.description }}</td>
          <td v-if="canEdit" class="text-center">
            <v-btn
              v-if="row.name"
              icon
              variant="text"
              size="32"
              :color="row.added ? 'error' : 'icon'"
              :aria-label="actionLabel(row.added)"
              :loading="pendingName === row.name"
              :disabled="loading || pendingName !== undefined || loadFailed"
              @click="toggleIntegration(row.name, Boolean(row.added))"
            >
              <RemoveIntegrationIcon v-if="row.added" />
              <AddIcon v-else />
              <v-tooltip activator="parent" :text="actionLabel(row.added)" />
            </v-btn>
          </td>
        </tr>
      </tbody>
    </v-table>

    <p v-if="loading && !rows.length" class="py-4 text-center" role="status">
      {{ t('workspaceSettings.integrations.loading') }}
    </p>
    <div
      v-else-if="loadFailed"
      class="flex flex-wrap items-center justify-center gap-x-3 py-4"
    >
      <p role="status">{{ t('workspaceSettings.integrations.loadFailed') }}</p>
      <v-btn color="primary" variant="text" @click="loadIntegrations">
        {{ t('activities.ui.retry') }}
      </v-btn>
    </div>
    <p v-else-if="!rows.length" class="py-4 text-center text-xl font-medium">
      {{ t('workspaceSettings.integrations.empty') }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { IntegrationsIntegration } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import AddIcon from '@/components/icons/AddIcon.vue';
import { useAppTheme } from '@/composables/useAppTheme';
import { toast } from '@/modules/toast';
import { httpClient, workspaceApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByWs } from '@/utils/permissions';
import RemoveIntegrationIcon from './RemoveIntegrationIcon.vue';

const props = defineProps<{ slug: string; active: boolean }>();
const { t } = useI18n();
const { isDark } = useAppTheme();
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();

const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

const canEdit = computed(
  () =>
    workspaceStore.currentWorkspaceSlug === props.slug &&
    checkPermissionByWs(userStore.workspaceRoleName, 'ws-settings'),
);
const integrations = shallowRef<IntegrationsIntegration[]>([]);
const loading = ref(false);
const loadFailed = ref(false);
const pendingName = ref<string>();
let refreshRequested = false;

const avatarUrl = (avatar: string | undefined, dark: boolean) => {
  if (!avatar) return;

  const { documentElement: svg } = new DOMParser().parseFromString(
    avatar,
    'image/svg+xml',
  );
  if (svg.localName !== 'svg') return;

  if (!svg.hasAttribute('xmlns')) {
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  if (!svg.hasAttribute('viewBox')) {
    const width = Number.parseFloat(svg.getAttribute('width') ?? '') || 100;
    const height = Number.parseFloat(svg.getAttribute('height') ?? '') || 100;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  if (dark) {
    svg.querySelectorAll('path:not([class])').forEach((path) => {
      path.setAttribute('fill', '#dde2ea');
    });
  }

  return `data:image/svg+xml,${encodeURIComponent(svg.outerHTML)}`;
};

const rows = computed(() =>
  integrations.value.map((integration) => ({
    ...integration,
    avatarUrl: avatarUrl(integration.avatar, isDark.value),
  })),
);

const actionLabel = (added?: boolean) =>
  t(
    added
      ? 'workspaceSettings.integrations.disconnect'
      : 'workspaceSettings.integrations.connect',
  );

const shouldRefresh = () => refreshRequested && props.active && !signal.aborted;

const loadIntegrations = async () => {
  if (loading.value || signal.aborted) return;
  loading.value = true;

  do {
    refreshRequested = false;
    loadFailed.value = false;
    try {
      const { data } = await workspaceApi.getIntegrationList(props.slug, {
        signal,
      });
      if (!signal.aborted) integrations.value = data ?? [];
    } catch {
      if (!signal.aborted) loadFailed.value = true;
    }
  } while (shouldRefresh());

  loading.value = false;
};

const toggleIntegration = async (name: string, added: boolean) => {
  if (!canEdit.value || pendingName.value || loading.value || loadFailed.value) {
    return;
  }
  pendingName.value = name;

  try {
    if (added) {
      // The generated SDK uses POST for this DELETE endpoint.
      await httpClient.delete(
        `/api/auth/workspaces/${encodeURIComponent(props.slug)}/integrations/${encodeURIComponent(name)}/`,
        { signal },
      );
    } else {
      await workspaceApi.addIntegrationToWorkspace(props.slug, name, { signal });
    }
    if (signal.aborted) return;

    integrations.value = integrations.value.map((integration) =>
      integration.name === name ? { ...integration, added: !added } : integration,
    );
    toast.success(
      t(
        added
          ? 'workspaceSettings.integrations.disconnected'
          : 'workspaceSettings.integrations.connected',
      ),
    );
    await loadIntegrations();
  } catch {
    // API errors are displayed by the shared interceptor.
  } finally {
    pendingName.value = undefined;
    if (shouldRefresh()) void loadIntegrations();
  }
};

watch(
  () => props.active,
  (active) => {
    if (!active) return;
    if (loading.value || pendingName.value) {
      refreshRequested = true;
      return;
    }
    void loadIntegrations();
  },
  { immediate: true },
);
</script>
