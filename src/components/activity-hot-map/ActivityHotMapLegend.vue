<template>
  <div class="flex gap-[3px] p-[5px]">
    <v-tooltip
      v-for="(level, index) in ACTIVITY_LEVEL_KEYS"
      :key="level"
      location="top"
      open-on-click
      :text="t(`activityHotMap.levels.${level}`)"
    >
      <template #activator="{ props: tooltipProps }">
        <button
          v-bind="tooltipProps"
          type="button"
          class="size-[18px] hover:border-2 hover:border-[gray]"
          :class="getActivityLevelClass(index, isDark)"
          :aria-label="t(`activityHotMap.levels.${level}`)"
        />
      </template>
    </v-tooltip>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useAppTheme } from '@/composables/useAppTheme';
import {
  ACTIVITY_LEVEL_KEYS,
  getActivityLevelClass,
} from './ActivityHotMap.config';

const { t } = useI18n();
const { isDark } = useAppTheme();
</script>
