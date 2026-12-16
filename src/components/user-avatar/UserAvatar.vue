<template>
  <div class="relative">
    <v-avatar :size="avatarSize" class="text-white" :class="roundClass">
      <v-img v-if="user.avatar_id" :src="getUrlFile(user.avatar_id)" cover>
        <template #error>
          <AvatarFallback
            :text="avatarText"
            :class="fallbackTextSize"
          />
        </template>
      </v-img>

      <AvatarFallback
        v-else
        :text="avatarText"
        :class="fallbackTextSize"
      />
    </v-avatar>
    <HatXmasIcon
      v-if="ny && !noHat"
      class="pointer-events-none absolute z-10 left-[85%] top-[-5%] w-full -translate-x-1/2 -translate-y-1/2 scale-[1.4]"
      :class="{
        'drop-shadow-[-3px_-1px_4px_rgba(0,0,0,0.7)]': !isDark,
      }"
      :width="avatarSize"
      :height="avatarSize"
    />

    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';

import { useUtilsStore } from '@/stores/utils-store.ts';
import { useAppTheme } from '@/composables/useAppTheme.ts';
import { getUrlFile } from '@/utils/helpers.ts';

import AvatarFallback from './components/AvatarFallback.vue';
import HatXmasIcon from '@/components/icons/HatXmasIcon.vue';

import type { DtoUser } from '@aisa-it/aiplan-api-ts/src/data-contracts.ts';

import {
  type DisplayOptions,
  DEFAULT_OPTIONS,
  AVATAR_SIZES,
  FALLBACK_TEXT_SIZE,
} from './UserAvatar.config.ts';

const props = withDefaults(
  defineProps<
    {
      user: DtoUser;
    } & DisplayOptions
  >(),
  DEFAULT_OPTIONS,
);

const avatarSize = computed(() =>
  typeof props.size === 'number' ? props.size : AVATAR_SIZES[props.size],
);
const fallbackTextSize = computed(() =>
  typeof props.size === 'number' ? 'text-lg' : FALLBACK_TEXT_SIZE[props.size],
);

const { isDark } = useAppTheme();

const avatarText = computed(() =>
  [props.user.last_name?.[0], props.user.first_name?.[0]]
    .filter(Boolean)
    .join(avatarSize.value >= AVATAR_SIZES.large ? ' ' : '')
    .toUpperCase(),
);

const roundClass = computed(() =>
  props.rounded ? 'rounded-full' : 'rounded-lg',
);

const { ny } = storeToRefs(useUtilsStore());
</script>
