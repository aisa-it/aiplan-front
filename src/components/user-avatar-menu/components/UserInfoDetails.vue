<template>
  <div class="flex flex-col flex-1 gap-0.5 w-full min-w-0">
    <UserInfoRow
      v-for="row in visibleRows"
      :key="row.key"
      :text="row.text"
      :text-style="row.class"
    >
      <UserStatus v-if="row.showBadge && user.status" :user="user" only-show />
    </UserInfoRow>
    <span v-if="!hideTime" class="w-full text-sm wrap-break-word">
      {{ formattedTime }}
      {{ timeCity }}
    </span>
    <ul v-if="rewards?.length" class="mt-1.5 flex max-h-[92px] flex-wrap gap-1 overflow-y-auto">
      <li v-for="reward in rewards" :key="reward.id" class="reward-badge">
        <span class="shrink-0 text-[13px] leading-none" aria-hidden="true">{{ reward.icon }}</span>
        <span class="wrap-anywhere">{{ reward.title }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import UserInfoRow from './UserInfoRow.vue';
import UserStatus from '@/components/user-status/shared/UserStatus.vue';

import { formatTime, getTimezoneKey } from '@/utils/time.ts';
import { getUserName } from '@/utils/helpers.ts';
import type { UserReward } from '@/services/user-rewards.service';

import {
  type DisplayOptions,
  DEFAULT_OPTIONS,
} from './UserInfoDetails.config.ts';
import type { DtoUser } from '@aisa-it/aiplan-api-ts/src/data-contracts';

const props = withDefaults(
  defineProps<
    {
      user: DtoUser;
      rewards?: UserReward[];
    } & DisplayOptions
  >(),
  DEFAULT_OPTIONS,
);

const { t } = useI18n();

const fullName = computed(() => getUserName(props.user, props.hideBlockStatus, 'last-name-first'));

const allRows = computed(() => [
  {
    key: 'fullName',
    text: fullName.value,
    visible: !props.hideFullName,
    class: 'font-bold text-base!',
  },
  {
    key: 'userName',
    text: `@${props.user?.username || ''}`,
    visible: !props.hideUserName,
  },
  {
    key: 'email',
    text: `${props.user?.email || ''}`,
    visible: !props.hideEmail,
  },
]);

const visibleRows = computed(() => {
  const rows = allRows.value.filter((row) => row.visible);
  const showBadge = !props.hideStatus && rows.length > 0;
  return rows.map((row, index) => ({
    ...row,
    showBadge: showBadge && index === 0,
  }));
});

const formattedTime = computed(() =>
  formatTime(new Date(), props.user?.user_timezone),
);

const timeCity = computed(() => {
  const key = getTimezoneKey(props.user?.user_timezone);
  return key ? t(`timezones.${key}`).split(',')[0] : '';
});
</script>

<style scoped>
.reward-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 2px 8px;
  border: 1px solid #b8860b;
  border-radius: 12px;
  background: linear-gradient(135deg, #ffe58a 0%, #f5b301 55%, #d98e00 100%);
  color: #3d2a00;
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 25%);
}
</style>
