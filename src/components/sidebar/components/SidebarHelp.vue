<template>
  <div v-if="compact" class="sidebar-help-rail">
    <v-menu ref="compactMenu" location="end" :offset="8">
      <template #activator="{ props: menuProps }">
        <button
          v-bind="menuProps"
          class="sidebar-rail-item"
          :title="t('sidebar.help')"
          :aria-label="t('sidebar.help')"
        >
          <HelpIcon color="currentColor" />
        </button>
      </template>
      <div class="sidebar-help-popup">
        <HelpItems
          compact
          :release-notes-activator="compactMenu?.activatorEl"
          @open-guide="emit('open-guide')"
        />
      </div>
    </v-menu>
  </div>
  <div v-else class="sidebar-help">
    <button
      type="button"
      class="sidebar-help-header"
      :aria-expanded="open"
      @click="emit('update:open', !open)"
    >
      <HelpIcon color="currentColor" />
      <span class="sidebar-help-label">{{ t('sidebar.help') }}</span>
      <span
        class="material-symbols-rounded sidebar-chevron"
        :class="{ 'sidebar-chevron--open': open }"
        >expand_more</span
      >
    </button>
    <div
      class="sidebar-help-content"
      :class="{ 'sidebar-help-content--open': open }"
      :inert="!open"
      :aria-hidden="!open"
    >
      <div class="sidebar-help-content-inner">
        <HelpItems @open-guide="emit('open-guide')" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { VMenu } from 'vuetify/components';
import HelpIcon from '../icons/HelpIcon.vue';
import HelpItems from './SidebarHelpItems.vue';

defineProps<{ compact: boolean; open: boolean }>();
const emit = defineEmits<{ 'update:open': [value: boolean]; 'open-guide': [] }>();
const { t } = useI18n();
const compactMenu = useTemplateRef<InstanceType<typeof VMenu>>('compactMenu');
</script>

<style scoped src="../styles/SidebarHelp.css"></style>
