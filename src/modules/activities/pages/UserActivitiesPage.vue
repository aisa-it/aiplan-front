<template>
  <div class="min-w-0">
    <header class="p-4">
      <div v-if="loadingUser" class="grid min-h-24 place-items-center" role="status"
        :aria-label="t('common.states.loading')">
        <DefaultLoader />
      </div>
      <div v-else-if="!user" class="flex flex-wrap items-center gap-x-3">
        <p role="status">{{ t('activities.user.loadFailed') }}</p>
        <v-btn color="primary" variant="text" @click="loadUser">{{ t('activities.ui.retry') }}</v-btn>
      </div>
      <div v-else class="flex items-center gap-4">
        <div class="shrink-0">
          <UserAvatarMenu :user="user" :size="width <= 650 ? 60 : 100" no-hat />
        </div>
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-x-2">
            <h1 class="wrap-break-word text-lg font-normal min-[651px]:text-[30px]">{{ fullName }}</h1>
            <UserStatus :user="user" only-show />
          </div>
          <p v-if="user.username" class="wrap-break-word text-lg text-medium-emphasis">@{{ user.username }}</p>
          <p v-if="user.email" class="wrap-break-word text-lg text-medium-emphasis">{{ user.email }}</p>
        </div>
      </div>
    </header>

    <div v-if="user" class="px-4">
      <ActivityHotMap v-if="loadingMap || Object.keys(activityMap).length" :activities="activityMap"
        :load-req="loadingMap" :selected-day="currentDay" @update:selected-day="selectDay" />
      <div v-else-if="mapFailed" class="flex flex-wrap items-center gap-x-3">
        <p role="status">{{ t('activities.user.mapLoadFailed') }}</p>
        <v-btn color="primary" variant="text" @click="loadActivityMap">{{ t('activities.ui.retry') }}</v-btn>
      </div>
      <p v-else-if="!loadingList && !listFailed">
        {{ t(rowsCount ? 'profile.activities.notEnoughData' : 'profile.activities.empty') }}
      </p>
    </div>

    <ActivitiesList v-if="userId" :key="userId" :rows="rows" :rows-count="rowsCount" :loading="loadingList"
      :load-failed="listFailed" :current-day="currentDay" :rows-per-page-options="[10, 25, 100]"
      @request="loadActivities" @close-current-day="currentDay = ''" />
  </div>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useDisplay } from 'vuetify';
import { useI18n } from 'vue-i18n';
import dayjs from 'dayjs';
import type { DtoActivityEventFull, DtoUserLight, TypesActivityTable } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import ActivityHotMap from '@/components/activity-hot-map/ActivityHotMap.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import UserStatus from '@/components/user-status/shared/UserStatus.vue';
import { usersApi } from '@/services/clients';
import { getUserName } from '@/utils/helpers';
import type { ActivitiesListRequest } from '../model/activity.types';
import ActivitiesList from '../ui/ActivitiesList.vue';

const props = defineProps<{ userId: string }>();
const { t } = useI18n();
const { width } = useDisplay();
const user = shallowRef<DtoUserLight>();
const fullName = computed(() => user.value && (getUserName(user.value, false) || user.value.username || user.value.email));
const activityMap = shallowRef<TypesActivityTable>({});
const currentDay = ref('');
const rows = shallowRef<DtoActivityEventFull[]>([]);
const rowsCount = ref(0);
const loadingUser = ref(true);
const loadingMap = ref(true);
const mapFailed = ref(false);
const loadingList = ref(true);
const listFailed = ref(false);
let userScope = new AbortController();
let listRequest: AbortController | undefined;

onScopeDispose(() => {
  userScope.abort();
  listRequest?.abort();
});

watch(() => props.userId, () => {
  userScope.abort();
  listRequest?.abort();
  userScope = new AbortController();
  user.value = undefined;
  activityMap.value = {};
  currentDay.value = '';
  rows.value = [];
  rowsCount.value = 0;
  loadingList.value = true;
  listFailed.value = false;
  void loadUser();
}, { immediate: true });

async function loadUser() {
  const { signal } = userScope;
  loadingUser.value = true;
  try {
    const { data } = await usersApi.getUser(encodeURIComponent(props.userId), { signal });
    if (signal.aborted) return;
    user.value = data;
    void loadActivityMap();
  } catch {
    // The global interceptor handles a missing user. Other errors leave a retry action.
  } finally {
    if (!signal.aborted) loadingUser.value = false;
  }
}

async function loadActivityMap() {
  const { signal } = userScope;
  loadingMap.value = true;
  mapFailed.value = false;
  const today = dayjs();
  try {
    const { data } = await usersApi.getUserActivitiesTable(encodeURIComponent(props.userId), {
      from: today.subtract(1, 'year').format('DDMMYYYY'),
      to: today.add(1, 'day').format('DDMMYYYY'),
    }, { signal });
    if (!signal.aborted) activityMap.value = data ?? {};
  } catch {
    if (!signal.aborted) mapFailed.value = true;
  } finally {
    if (!signal.aborted) loadingMap.value = false;
  }
}

function selectDay(day: string) {
  if (day) currentDay.value = day;
}

async function loadActivities({ page, rowsPerPage }: ActivitiesListRequest) {
  listRequest?.abort();
  const request = new AbortController();
  listRequest = request;
  const { signal } = request;
  loadingList.value = true;
  listFailed.value = false;
  try {
    const { data } = await usersApi.getUserActivityList(encodeURIComponent(props.userId), {
      day: currentDay.value ? currentDay.value.replaceAll('.', '') : undefined,
      offset: (page - 1) * rowsPerPage,
      limit: rowsPerPage,
    }, { signal });
    if (signal.aborted) return;
    rows.value = data.result ?? [];
    rowsCount.value = data.count ?? 0;
  } catch {
    if (!signal.aborted) listFailed.value = true;
  } finally {
    if (!signal.aborted) loadingList.value = false;
  }
}
</script>
