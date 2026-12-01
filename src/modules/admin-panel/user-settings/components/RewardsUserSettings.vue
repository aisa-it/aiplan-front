<template>
  <FormSection :title="'Выданные награды'">
    <q-skeleton v-if="loading" type="QChip" width="220px" />
    <span v-else-if="!rewards.length" class="body-2">Наград пока нет</span>
    <div v-else class="reward-list">
      <q-chip
        v-for="reward in rewards"
        :key="reward.id"
        removable
        class="reward-chip"
        @remove="remove(reward)"
      >
        <span class="reward-chip__icon">{{ reward.icon }}</span>
        {{ reward.title }}
      </q-chip>
    </div>
  </FormSection>

  <FormSection :title="'Выдать награду'">
    <div class="reward-icons">
      <q-btn
        v-for="emoji in DEFAULT_REWARD_ICONS"
        :key="emoji"
        flat
        dense
        class="reward-icons__item"
        :class="{ 'reward-icons__item_active': icon === emoji }"
        :aria-label="`Значок ${emoji}`"
        @click="selectIcon(emoji)"
      >
        {{ emoji }}
      </q-btn>
      <q-input
        v-model.trim="customIcon"
        ref="customIconInput"
        dense
        class="base-input reward-icons__custom"
        label="Свой эмодзи"
        maxlength="16"
        :rules="[(val) => isEmojiOrEmpty(val)]"
      />
    </div>

    <q-input
      v-model="title"
      ref="titleInput"
      dense
      class="base-input q-mt-sm"
      label="Название награды"
      :rules="[
        (val) => isEmpty(val, 'название награды'),
        (val) => maxLength(val, 100),
      ]"
      @keyup.enter="create"
    />

    <div class="row justify-end">
      <q-btn
        no-caps
        class="secondary-btn"
        style="min-width: 160px"
        :loading="saving"
        @click="create"
      >
        Выдать {{ icon }}
      </q-btn>
    </div>
  </FormSection>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import FormSection from '../ui/FormSection.vue';

import { api } from '../services/api';
import { useNotificationStore } from 'src/stores/notification-store';
import {
  invalidateUserRewards,
  type IUserReward,
} from 'src/composables/useUserRewards';
import { isEmpty, maxLength } from 'src/utils/validation';

import { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

const DEFAULT_REWARD_ICONS = [
  '🏆',
  '🥇',
  '⭐',
  '🔥',
  '💎',
  '🚀',
  '🤝',
  '🤡',
  '💩',
];

const props = defineProps<{ user: DtoUserLight }>();

const { setNotificationView } = useNotificationStore();

const rewards = ref<IUserReward[]>([]);
const loading = ref(true);
const saving = ref(false);

const selectedIcon = ref(DEFAULT_REWARD_ICONS[0]);
const customIcon = ref('');
const title = ref('');

const titleInput = ref();
const customIconInput = ref();

// Свой эмодзи важнее выбранного из набора.
const icon = computed(() => customIcon.value || selectedIcon.value);

// Значок — эмодзи, а не подпись: буквы и пробелы сервер отклонит.
const isEmojiOrEmpty = (val: string) =>
  !/[\p{L}\s]/u.test(val ?? '') || 'Здесь нужен эмодзи, а не текст';

const selectIcon = (emoji: string) => {
  selectedIcon.value = emoji;
  customIcon.value = '';
};

const load = async () => {
  if (!props.user.id) return;
  try {
    rewards.value = await api.getRewards(props.user.id);
  } finally {
    loading.value = false;
  }
};

const create = async () => {
  titleInput.value.validate();
  customIconInput.value.validate();
  if (titleInput.value.hasError || customIconInput.value.hasError) return;
  if (!props.user.id || saving.value) return;

  saving.value = true;
  try {
    const reward = await api.createReward(props.user.id, {
      title: title.value.trim(),
      icon: icon.value,
    });
    rewards.value.push(reward);
    invalidateUserRewards(props.user.id);

    title.value = '';
    titleInput.value.resetValidation();
    setNotificationView({
      open: true,
      type: 'success',
      customMessage: 'Награда выдана',
    });
  } finally {
    saving.value = false;
  }
};

const remove = async (reward: IUserReward) => {
  if (!props.user.id) return;

  await api.deleteReward(props.user.id, reward.id);
  rewards.value = rewards.value.filter((item) => item.id !== reward.id);
  invalidateUserRewards(props.user.id);
  setNotificationView({
    open: true,
    type: 'success',
    customMessage: 'Награда снята',
  });
};

onMounted(load);
</script>

<style lang="scss" scoped>
.reward-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.reward-chip {
  max-width: 100%;

  &__icon {
    margin-right: 6px;
  }
}

.reward-icons {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 4px;

  &__item {
    width: 40px;
    height: 40px;
    border: 1px solid transparent;
    border-radius: 8px;
    font-size: 20px;

    &_active {
      border-color: var(--q-primary);
    }
  }

  &__custom {
    width: 160px;
    margin-left: 8px;
  }
}
</style>
