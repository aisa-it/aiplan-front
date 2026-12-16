<template>
  <v-menu v-model="open" location="bottom start">
    <template #activator="{ props }">
      <v-btn
        v-bind="props"
        :aria-label="t('projectSettings.emoji')"
        :disabled="disabled"
        append-icon="mdi-menu-down"
        class="emoji-picker"
        color="icon"
        variant="text"
        height="40"
        rounded="0"
      >
        {{ formatProjectEmoji(emoji) }}
      </v-btn>
    </template>
    <v-card :aria-label="t('projectSettings.emoji')" class="emoji-options flex flex-wrap gap-1 pa-2" role="menu">
      <v-btn
        v-for="option in PROJECT_EMOJI_OPTIONS"
        :key="option.value"
        :aria-checked="option.value === emoji"
        :aria-label="option.label"
        :variant="option.value === emoji ? 'tonal' : 'text'"
        color="icon"
        icon
        size="36"
        role="menuitemradio"
        @click="emoji = option.value"
      >
        {{ option.label }}
      </v-btn>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { PROJECT_EMOJI_OPTIONS } from '@/constants/emojis';
import { formatProjectEmoji } from '@/modules/projects/model/project-emoji';

defineProps<{ disabled: boolean }>();
const emoji = defineModel<string>({ required: true });
const open = ref(false);
const { t } = useI18n();
</script>

<style scoped>
.emoji-picker {
  border-bottom: 1px solid rgb(var(--v-theme-border));
}

.emoji-options {
  width: min(296px, calc(100vw - 32px));
}
</style>
