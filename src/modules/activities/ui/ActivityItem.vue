<template>
  <li class="flex items-center gap-2 py-2">
    <UserAvatarMenu
      v-if="activity.actor_detail"
      :user="activity.actor_detail"
      :navigate-to-activity="card || activity.actor_detail.id !== userStore.user?.id"
      :hide-full-name="!card"
      :no-hat="!showAvatarHat"
    >
      <template v-if="card && !hideVerbBadge" #avatar-badge>
        <v-avatar class="activity-item-badge" size="18" color="teal" aria-hidden="true">
          <v-icon :icon="activityIcon" size="14" color="white" />
        </v-avatar>
      </template>
    </UserAvatarMenu>

    <div class="min-w-0 wrap-break-word" :class="card ? 'activity-item-card' : 'flex-1'">
      <span class="font-semibold">{{ actorName }}{{ ' ' }}</span>
      <slot name="message">
        <ActivityMessage v-if="message" :message="message" />
      </slot>
      <slot name="details" />

      <div v-if="activityDate || $slots['date-details']" class="mt-0.5 flex flex-wrap justify-between gap-x-3 text-xs">
        <span v-if="activityDate" class="whitespace-nowrap">{{ activityDate }}</span>
        <slot name="date-details" />
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { useUserStore } from '@/stores/user-store';
import { formatDateTime } from '@/utils/time';

import ActivityMessage from './ActivityMessage.vue';
import { getActivityUserName } from '../renders/activity-value.helpers';
import { formatActivityDate } from '../utils/formatActivityDate';

import type { ActivityMessage as ActivityMessageModel } from '../renders/activity-renderer.types';
import type { DtoActivityEventFull } from '@aisa-it/aiplan-api-ts/src/data-contracts';

const props = defineProps<{
  activity: DtoActivityEventFull;
  message?: ActivityMessageModel;
  card?: boolean;
  showAvatarHat?: boolean;
  hideVerbBadge?: boolean;
}>();

const { t } = useI18n();
const userStore = useUserStore();

const actorName = computed(() => {
  const actor = props.activity.actor_detail;
  if (props.card) return getActivityUserName(actor, actor?.username ?? '');

  return actor?.is_bot
    ? [actor.last_name, t('activities.ui.bot')].filter(Boolean).join(' ')
    : [actor?.last_name, actor?.first_name].filter(Boolean).join(' ');
});

const activityDate = computed(() =>
  props.activity.created_at
    ? (props.card ? formatDateTime : formatActivityDate)(props.activity.created_at)
    : '',
);

const verbIcons: Record<string, string> = {
  deleted: 'mdi-delete-outline',
  created: 'mdi-plus-circle-outline',
  updated: 'mdi-pencil-outline',
};
const activityIcon = computed(() => verbIcons[props.activity.verb ?? ''] ?? 'mdi-eye-outline');
</script>

<style scoped>
.activity-item-badge {
  position: absolute;
  inset-block-start: -3px;
  inset-inline-end: -4px;
}

.activity-item-card {
  padding: 8px;
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 8px;
  background-color: rgb(var(--v-theme-surface));
}
</style>
