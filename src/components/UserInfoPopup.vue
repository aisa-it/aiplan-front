<template>
  <q-menu
    ref="userMenu"
    fit
    transition-show="scale"
    transition-hide="scale"
    :self="isShowPopupMiddle ? 'top middle' : undefined"
    :anchor="isShowPopupMiddle ? 'bottom middle' : undefined"
  >
    <div class="avatar-popup">
      <q-avatar
        v-if="showAvatarPopup"
        :size="'38px'"
        :class="{
          avatar: true,
          'none-avatar': !image,
          square: true,
        }"
      >
        <q-img
          v-if="image"
          :src="getUrlFile(image)"
          spinner-size="38px"
          :style="'object-fit: cover; width: 100%; height: 100%; background-color: white;'"
        >
          <template v-slot:error>
            <div class="none-avatar text-avatar">
              {{ error || text }}
            </div>
          </template>
        </q-img>
        <div v-else class="text-avatar">
          {{ text }}
        </div>
        <HatXmasIcon
          v-if="ny"
          :class="`hat-overlay ${
            theme === 'light' ? 'hat-overlay_shadowed' : ''
          }`"
          :width="44"
          :height="44"
        />
      </q-avatar>
      <div
        class="column word-wrap"
        :style="showAvatarPopup ? 'width: 90%' : 'width: 100%'"
      >
        <div class="flex items-center">
          <span
            class="body-1-medium word-wrap"
            :class="{ 'text-center': isPopupTextCenter }"
          >
            {{ tooltip }}
          </span>

          <div
            v-if="tooltip"
            style="position: relative; width: 24px; height: 24px"
          >
            <component
              v-if="member?.status"
              :is="UserStatus"
              v-bind="userStatusProps"
            />
          </div>
        </div>
        <div class="flex items-center">
          <span class="body-2" :class="{ 'text-center': isPopupTextCenter }"
            >@{{ member?.username || '' }}</span
          >
          <div
            v-if="!tooltip"
            style="position: relative; width: 24px; height: 24px"
          >
            <component
              v-if="member?.status"
              :is="UserStatus"
              v-bind="userStatusProps"
            />
          </div>
          <div
            v-if="teamBadges.length"
            class="team-list"
            :class="{ 'team-list_center': isPopupTextCenter }"
          >
            <div
              v-for="badge in teamBadges"
              :key="badge.teamId"
              class="team-badge"
            >
              <span class="team-badge__team">{{ badge.team }}</span>
              <template v-if="badge.role">
                <span class="team-badge__sep">/</span>
                <span class="team-badge__role">{{ badge.role }}</span>
              </template>
            </div>
          </div>
        </div>

        <span
          class="body-2 full-w"
          :class="{ 'text-center': isPopupTextCenter }"
          >{{ member?.email }}</span
        >

        <span
          class="body-2 full-w"
          :class="{ 'text-center': isPopupTextCenter }"
          >{{ formatTime(new Date(), member?.user_timezone) }}
          {{ getCityFromTimezone(member?.user_timezone) }}</span
        >

        <div
          v-if="rewards.length"
          class="award-list"
          :class="{ 'award-list_center': isPopupTextCenter }"
        >
          <div v-for="reward in rewards" :key="reward.id" class="award-badge">
            <span class="award-badge__icon">{{ reward.icon }}</span>
            <span class="award-badge__text">{{ reward.title }}</span>
          </div>
        </div>
      </div>
    </div>
  </q-menu>
</template>

<script setup lang="ts">
//core
import { nextTick, ref, watch } from 'vue';
//utils
import { getUrlFile } from 'src/utils/helpers';
import { formatTime, getCityFromTimezone } from 'src/utils/time';
//composables
import { useUserRewards } from 'src/composables/useUserRewards';
import { useUserTeams } from 'src/composables/useUserTeams';
//components
import UserStatus from './selects/components/UserStatus.vue';
import HatXmasIcon from './icons/HatXmasIcon.vue';

const props = withDefaults(
  defineProps<{
    member?: object;
    isShowPopupMiddle: boolean;
    isPopupTextCenter: boolean;
    showAvatarPopup: boolean;
    tooltip?: string;
    image?: string;
    text?: string;
    error?: string;
    theme: string;
    ny: boolean;
  }>(),
  {
    isShowPopupMiddle: false,
    isPopupTextCenter: false,
    showAvatarPopup: true,
  },
);

//state
const { rewards } = useUserRewards(() => props.member?.id);
const userMenu = ref();
const userStatusProps = ref({
  class: 'q-ml-sm',
  style: 'position: absolute',
  status: props.member?.status,
  'status-emoji': props.member?.status_emoji,
  'status-end-time': props.member?.status_end_date,
  icon: true,
});

const { badges: teamBadges } = useUserTeams(() => props.member?.id);

// Награды и команды приходят после открытия и меняют высоту меню.
watch([rewards, teamBadges], () =>
  nextTick(() => userMenu.value?.updatePosition()),
);

//methods
const showMenu = () => {
  userMenu.value?.show();
};

//expose
defineExpose({
  showMenu,
});
</script>

<style lang="sass" scoped>
@use "sass:map"
.avatar
  position: relative
  color: white

.square
  border-radius: 8px

.border
  outline: 2px solid $grey-5

.avatar-error
  top: 0
  left: 0
  right: 0
  bottom: 0
  position: absolute
  display: flex
  align-items: center
  justify-content: center
  padding: 3px 0 0 0
  background-color: $grey-5
  color: red
  font-size: map.get($body2,'size')
</style>

<style lang="scss" scoped>
.q-tooltip {
  background-color: blue !important;
}

.avatar-popup {
  padding: 10px;
  max-width: 340px;
  max-height: 240px;
  display: flex;
  flex-direction: row;
  gap: 8px;
  align-items: center;
  justify-content: center;
}

.team-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-left: 6px;
  max-height: 52px;
  overflow-y: auto;

  &_center {
    justify-content: center;
  }
}

// цвета как у чипа команды в списке пользователей
.team-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 2px 8px;
  border-radius: 12px;
  background: $color_accent_light;
  color: $color_accent;
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;

  &__team,
  &__role {
    overflow-wrap: anywhere;
  }

  &__sep,
  &__role {
    opacity: 0.75;
  }
}

.award-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
  max-height: 92px;
  overflow-y: auto;

  &_center {
    justify-content: center;
  }
}

.award-badge {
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
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);

  &__icon {
    font-size: 13px;
    line-height: 1;
  }

  &__text {
    overflow-wrap: anywhere;
  }
}

.hat-overlay {
  position: absolute;
  top: -55%;
  left: 40%;
  transform: translate(-50%, -50%) scale(0.7);
  width: 100%;
  height: auto;
  background-size: contain;
  background-repeat: no-repeat;
  pointer-events: none;
  z-index: 10;

  &_shadowed {
    filter: drop-shadow(-3px -1px 4px rgba(0, 0, 0, 0.7));
  }
}
</style>
