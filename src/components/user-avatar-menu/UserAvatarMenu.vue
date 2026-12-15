<template>
  <v-menu
    v-model="model"
    :open-on-click="!target && !to"
    :open-on-hover="!target"
    :close-delay="150"
    :target="target"
    transition="scale-transition"
    :location="isShowPopupMiddle ? 'bottom center' : undefined"
    :origin="isShowPopupMiddle ? 'top center' : undefined"
  >
    <template v-if="!target" #activator="{ props: activatorProps }">
      <component
        :is="to ? RouterLink : 'div'"
        v-bind="activatorProps"
        :to="to"
        :aria-label="activatorLabel"
        class="inline-flex cursor-pointer"
      >
        <UserAvatar :user="user" v-bind="displayUserAvatarOptions" />
      </component>
    </template>
    <div
      class="shadow-menu flex max-h-60 max-w-85 items-center justify-center gap-4 p-2.5 rounded-2xl"
      @pointerenter="emit('contentPointerenter')"
      @pointerleave="emit('contentPointerleave')"
    >
      <UserAvatar :user="user" :rounded="false" />

      <UserInfoDetails :user="user" :rewards="rewards" v-bind="displayUserInfoOptions" />
    </div>
  </v-menu>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { RouterLink, type RouteLocationRaw } from 'vue-router';

import UserAvatar from '@/components/user-avatar/UserAvatar.vue';
import UserInfoDetails from './components/UserInfoDetails.vue';
import { getCachedUserRewards, getUserRewards, type UserReward } from '@/services/user-rewards.service';

import { pickDefinedKeys } from '@/utils/object.ts';

import {
  type DisplayOptions as AvatarDisplayOptions,
  DEFAULT_OPTIONS as AVATAR_DEFAULT,
} from '../user-avatar/UserAvatar.config.ts';

import {
  type DisplayOptions as InfoDisplayOptions,
  DEFAULT_OPTIONS as INFO_DEFAULT,
} from './components/UserInfoDetails.config.ts';

import type { DtoUser } from '@aisa-it/aiplan-api-ts/src/data-contracts.ts';

const props = withDefaults(
  defineProps<
    {
      user: DtoUser;
      isShowPopupMiddle?: boolean;
      target?: HTMLElement;
      to?: RouteLocationRaw;
      activatorLabel?: string;
    } & InfoDisplayOptions &
      AvatarDisplayOptions
  >(),
  {
    isShowPopupMiddle: true,
    ...AVATAR_DEFAULT,
    ...INFO_DEFAULT,
  },
);

const model = defineModel<boolean>({ default: false });
const rewards = shallowRef<UserReward[]>([]);

watch([model, () => props.user.id], async ([open, userId], _, onCleanup) => {
  if (!open) return;
  rewards.value = userId ? getCachedUserRewards(userId) : [];
  if (!userId) return;

  let active = true;
  onCleanup(() => { active = false; });
  const updatedRewards = await getUserRewards(userId);
  if (active) rewards.value = updatedRewards;
}, { immediate: true });

const emit = defineEmits<{
  contentPointerenter: [];
  contentPointerleave: [];
}>();

const displayUserInfoOptions = computed(() =>
  pickDefinedKeys(props, INFO_DEFAULT),
);

const displayUserAvatarOptions = computed(() =>
  pickDefinedKeys(props, AVATAR_DEFAULT),
);
</script>

<style lang="scss" scoped>
.shadow-menu {
  box-shadow:
    0 1px 5px rgba(0, 0, 0, 0.2),
    0 2px 2px rgba(0, 0, 0, 0.14),
    0 3px 1px -2px rgba(0, 0, 0, 0.12);
  background-color: rgb(var(--v-theme-surface));
}

.dark .shadow-menu {
  box-shadow:
    0 1px 5px rgba(255, 255, 255, 0.2),
    0 2px 2px rgba(255, 255, 255, 0.14),
    0 3px 1px -2px rgba(255, 255, 255, 0.12);
}
</style>
