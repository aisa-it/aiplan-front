<template>
  <div v-if="loading" class="flex min-h-[50vh] items-center justify-center" role="status" :aria-label="t('common.states.loading')">
    <DefaultLoader />
  </div>
  <div v-else-if="!user" class="flex min-h-[50vh] flex-col items-center justify-center gap-2">
    <p role="alert">{{ t('adminPanel.users.loadError') }}</p>
    <v-btn variant="text" color="primary" @click="loadUser">{{ t('adminPanel.catalog.retry') }}</v-btn>
  </div>
  <section v-else class="min-w-0 p-4 pb-8">
    <h1 class="text-base">
      <strong>{{ t('adminPanel.users.userLabel') }}</strong> {{ adminUserName(user) }}
    </h1>
    <p class="mt-1 mb-4"><strong>{{ t('adminPanel.users.emailLabel') }}</strong> {{ user.email }}</p>
    <v-divider />

    <SettingsTabs v-model="tab" :tabs="tabs" :label="t('adminPanel.sections.users')" id-prefix="admin-user" />
    <div v-show="tab === 'general'" id="admin-user-panel-general" role="tabpanel" aria-labelledby="admin-user-tab-general">
      <AdminUserGeneralSettings :user="user" @update:user="user = $event" />
    </div>
    <div v-show="tab === 'access'" id="admin-user-panel-access" role="tabpanel" aria-labelledby="admin-user-tab-access">
      <AdminUserAccessSettings v-if="tab === 'access'" :user-id="userId" />
    </div>
    <div v-show="tab === 'rewards'" id="admin-user-panel-rewards" role="tabpanel" aria-labelledby="admin-user-tab-rewards">
      <AdminUserRewardsSettings v-if="rewardsOpened" :user-id="userId" />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, onMounted, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import SettingsTabs from '@/components/settings/SettingsTabs.vue';
import { adminPanelApi } from '@/services/clients';
import AdminUserAccessSettings from '../components/AdminUserAccessSettings.vue';
import AdminUserGeneralSettings from '../components/AdminUserGeneralSettings.vue';
import AdminUserRewardsSettings from '../components/AdminUserRewardsSettings.vue';
import { adminUserName } from '../model/admin-user';

const props = defineProps<{ userId: string }>();
const { t } = useI18n();
const tabIds = ['general', 'access', 'rewards'] as const;
const tab = ref<(typeof tabIds)[number]>('general');
const rewardsOpened = ref(false);
watch(tab, (value) => {
  if (value === 'rewards') rewardsOpened.value = true;
});
const tabs = computed(() => tabIds.map((value) => ({ value, label: t(`adminPanel.users.tabs.${value}`) })));
const user = shallowRef<DtoUserLight>();
const loading = ref(true);
const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

async function loadUser() {
  loading.value = true;
  try {
    const { data } = await adminPanelApi.getUserById(props.userId, { signal });
    if (!signal.aborted) user.value = data;
  } catch {
    if (!signal.aborted) user.value = undefined;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}

onMounted(loadUser);
</script>
