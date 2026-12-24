<template>
  <ProfileSettingsRow :title="t('adminPanel.users.rewards.issued')">
    <v-skeleton-loader v-if="loading" type="chip" width="220" :aria-label="t('common.states.loading')" />
    <div v-else-if="loadFailed" class="flex flex-wrap items-center gap-2">
      <p role="alert">{{ t('adminPanel.catalog.loadError') }}</p>
      <v-btn variant="text" color="primary" @click="loadRewards">{{ t('adminPanel.catalog.retry') }}</v-btn>
    </div>
    <span v-else-if="!rewards.length" class="text-sm">{{ t('adminPanel.users.rewards.empty') }}</span>
    <ul v-else class="flex flex-wrap gap-1">
      <li v-for="reward in rewards" :key="reward.id" class="min-w-0 max-w-full p-1">
        <v-chip variant="outlined" rounded="pill" class="reward-chip max-w-full">
          <span class="mr-1.5 shrink-0" aria-hidden="true">{{ reward.icon }}</span>
          <span class="wrap-anywhere">{{ reward.title }}</span>
          <template #append>
            <v-btn
              icon variant="plain" color="text" size="20" :ripple="false"
              :aria-label="t('adminPanel.users.rewards.remove', { title: reward.title })"
              :disabled="pending !== undefined" :loading="pending === reward.id"
              @click="removeReward(reward.id)"
            >
              <v-icon icon="mdi-close-circle" size="18" />
            </v-btn>
          </template>
        </v-chip>
      </li>
    </ul>
  </ProfileSettingsRow>

  <ProfileSettingsRow :title="t('adminPanel.users.rewards.issue')">
    <v-form @submit.prevent="createReward">
      <div class="flex flex-wrap items-start gap-1">
        <v-btn
          v-for="emoji in rewardIcons" :key="emoji"
          type="button" variant="text" width="40" min-width="40" height="40"
          class="reward-icon" :class="{ 'reward-icon-active': icon === emoji }"
          :aria-label="t('adminPanel.users.rewards.icon', { icon: emoji })" :aria-pressed="icon === emoji"
          :disabled="pending !== undefined" @click="selectIcon(emoji)"
        >
          {{ emoji }}
        </v-btn>
        <v-text-field
          v-model.trim="customIcon" class="ml-2 w-40 flex-none"
          :label="t('adminPanel.users.rewards.customIcon')" :rules="[validIcon]"
          :disabled="pending !== undefined" maxlength="16" hide-details="auto"
        />
      </div>

      <v-text-field
        ref="titleInput" v-model="title" class="mt-2" :label="t('adminPanel.users.rewards.title')"
        :rules="titleRules" :disabled="pending !== undefined"
      />

      <div class="flex justify-end">
        <v-btn
          type="submit" variant="outlined" color="primary" min-width="160" height="40"
          :disabled="loading || loadFailed || pending !== undefined" :loading="pending === 'create'"
        >
          {{ t('adminPanel.users.rewards.submit', { icon }) }}
        </v-btn>
      </div>
    </v-form>
  </ProfileSettingsRow>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, ref, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SubmitEventPromise } from 'vuetify';
import ProfileSettingsRow from '@/modules/profile/components/general-settings/ProfileSettingsRow.vue';
import { toast } from '@/modules/toast';
import { adminUserRewards, type UserReward } from '@/services/user-rewards.service';

const props = defineProps<{ userId: string }>();
const { t } = useI18n();
const rewardIcons = ['🏆', '🥇', '⭐', '🔥', '💎', '🚀', '🤝', '🤡', '💩'] as const;
const selectedIcon = ref<(typeof rewardIcons)[number]>(rewardIcons[0]);
const customIcon = ref('');
const title = ref('');
const titleInput = useTemplateRef('titleInput');
const icon = computed(() => customIcon.value.trim() || selectedIcon.value);
const rewards = shallowRef<UserReward[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const pending = ref<string>();
const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

const titleRules = [
  (value: string) => Boolean(value.trim()) || t('adminPanel.users.rewards.titleRequired'),
  (value: string) => [...value.trim()].length <= 100 || t('profile.validation.maxLength', { length: 100 }),
];

function validIcon(value: string) {
  return !/[\p{L}\s]/u.test(value.trim()) || t('adminPanel.users.rewards.invalidIcon');
}

function selectIcon(emoji: (typeof rewardIcons)[number]) {
  selectedIcon.value = emoji;
  customIcon.value = '';
}

async function loadRewards() {
  loading.value = true;
  loadFailed.value = false;
  try {
    rewards.value = await adminUserRewards.list(props.userId, signal);
  } catch {
    if (!signal.aborted) loadFailed.value = true;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}

async function createReward(event: SubmitEventPromise) {
  const { valid } = await event;
  if (!valid || signal.aborted || loading.value || loadFailed.value || pending.value) return;

  pending.value = 'create';
  try {
    const reward = await adminUserRewards.create(props.userId, { title: title.value.trim(), icon: icon.value });
    if (signal.aborted) return;
    rewards.value = [...rewards.value, reward];
    title.value = '';
    await nextTick();
    titleInput.value?.resetValidation();
    toast.success(t('adminPanel.users.rewards.created'));
  } catch {
    // The API interceptor displays the server error. Keep the form for retry.
  } finally {
    pending.value = undefined;
  }
}

async function removeReward(rewardId: string) {
  if (pending.value) return;

  pending.value = rewardId;
  try {
    await adminUserRewards.remove(props.userId, rewardId);
    if (signal.aborted) return;
    rewards.value = rewards.value.filter(({ id }) => id !== rewardId);
    toast.success(t('adminPanel.users.rewards.removed'));
  } catch {
    // The API interceptor displays the server error. Keep the reward visible.
  } finally {
    pending.value = undefined;
  }
}

onMounted(loadRewards);
</script>

<style scoped>
.reward-icon {
  border: 1px solid transparent;
  font-size: 20px;
}

.reward-icon-active {
  border-color: rgb(var(--v-theme-primary));
}

.reward-chip {
  min-height: 28px;
  height: auto;
  padding-inline: 12px 4px;
  border-color: rgb(var(--v-theme-border));
  color: rgb(var(--v-theme-text));
}

.reward-chip :deep(.v-chip__content) {
  min-width: 0;
  white-space: normal;
}
</style>
