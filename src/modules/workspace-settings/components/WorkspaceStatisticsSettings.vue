<template>
  <div
    v-if="loading"
    class="grid min-h-[calc(100dvh-300px)] place-items-center"
  >
    <DefaultLoader :size="48" />
  </div>
  <div v-else-if="loadFailed" class="flex flex-wrap items-center gap-x-3 py-4">
    <p role="status">{{ t('workspaceSettings.statistics.loadFailed') }}</p>
    <v-btn color="primary" variant="text" @click="loadStatistics">
      {{ t('activities.ui.retry') }}
    </v-btn>
  </div>
  <div v-else-if="rows.length" class="min-w-0">
    <ActivityHotMapLegend />
    <div
      v-for="{ id, user, activities } in rows"
      :key="id"
      class="statistics-row"
    >
      <div class="statistics-member">
        <UserAvatarMenu
          v-if="user"
          :user="user"
          :size="width <= 650 ? 'medium' : 'extralarge'"
          :to="id === currentUser?.id ? profileRoute : undefined"
          :activator-label="
            id === currentUser?.id ? t('common.menu.profile') : undefined
          "
        />
        <div class="min-w-0 p-2 leading-6">
          <template v-if="user?.first_name || user?.last_name">
            <div
              v-if="user.first_name"
              class="truncate"
              :title="user.first_name"
            >
              {{ user.first_name }}
            </div>
            <div v-if="user.last_name" class="truncate" :title="user.last_name">
              {{ user.last_name }}
            </div>
          </template>
          <div v-else class="truncate">
            {{
              user?.username ||
              user?.email ||
              t('workspaceSettings.statistics.unknownUser')
            }}
          </div>
        </div>
      </div>
      <ActivityHotMap
        :activities="activities"
        :example-block="false"
        :selectable="false"
        class="min-w-0"
      />
    </div>
  </div>
  <p v-else class="py-4">{{ t('activities.ui.noData') }}</p>
</template>

<script setup lang="ts">
import { onMounted, onScopeDispose, ref, shallowRef } from 'vue';
import { useDisplay } from 'vuetify';
import { useI18n } from 'vue-i18n';
import { storeToRefs } from 'pinia';
import dayjs from 'dayjs';
import type {
  DtoUserLight,
  DtoWorkspaceMemberLight,
  TypesActivityTable,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import ActivityHotMap from '@/components/activity-hot-map/ActivityHotMap.vue';
import ActivityHotMapLegend from '@/components/activity-hot-map/ActivityHotMapLegend.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { usersApi, workspaceApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';

const props = defineProps<{ slug: string }>();
const { t } = useI18n();
const { width } = useDisplay();
const { user: currentUser } = storeToRefs(useUserStore());
const profileRoute = { name: 'profile', params: { workspace: props.slug } };

const rows = shallowRef<
  {
    id: string;
    user?: DtoUserLight;
    activities: TypesActivityTable;
  }[]
>([]);
const loading = ref(true);
const loadFailed = ref(false);
const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

const loadUser = async (id: string) => {
  try {
    const { data, status } = await usersApi.getUser(id, {
      signal,
      validateStatus: (status) =>
        status === 404 || (status >= 200 && status < 300),
    });
    if (status !== 404) return data ?? undefined;
  } catch {}
};

const loadStatistics = async () => {
  loading.value = true;
  loadFailed.value = false;
  const today = new Date();
  const from = new Date(today);
  from.setFullYear(from.getFullYear() - 1);
  const period = {
    from: dayjs(from).format('DDMMYYYY'),
    to: dayjs(today).add(1, 'day').format('DDMMYYYY'),
  };

  try {
    const { data } = await workspaceApi.getWorkspaceMembersActivityList(
      props.slug,
      period,
      { signal },
    );
    if (signal.aborted) return;

    const entries = Object.entries(data ?? {});
    if (!entries.length) return;

    const response = await workspaceApi.getWorkspaceMemberList(
      props.slug,
      undefined,
      { signal },
    );
    if (signal.aborted) return;

    const members: DtoWorkspaceMemberLight[] = response.data.result ?? [];
    const users = new Map<string, DtoUserLight>();
    for (const { member, member_id } of members) {
      const id = member_id || member?.id;
      if (id && member) users.set(id, member);
    }

    const nextRows = await Promise.all(
      entries.map(async ([id, activities]) => ({
        id,
        activities,
        user: users.get(id) ?? (await loadUser(id)),
      })),
    );
    if (!signal.aborted) rows.value = nextRows;
  } catch {
    if (!signal.aborted) loadFailed.value = true;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
};

onMounted(loadStatistics);
</script>

<style scoped>
.statistics-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  column-gap: 8px;
}

.statistics-member {
  display: flex;
  min-width: 0;
  align-items: center;
  margin-top: 20px;
}

@media (min-width: 651px) {
  .statistics-row {
    grid-template-columns: 200px minmax(0, 1fr);
  }

  .statistics-member {
    flex-direction: column;
    text-align: center;
  }

  .statistics-member > div {
    max-width: 100%;
  }

  .statistics-member :deep(.v-avatar) {
    width: 60px !important;
    height: 60px !important;
  }
}
</style>
