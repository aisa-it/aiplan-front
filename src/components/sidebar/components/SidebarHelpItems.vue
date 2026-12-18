<template>
  <div
    class="sidebar-help-items"
    :class="{ 'sidebar-help-items--compact': compact }"
  >
    <button type="button" class="sidebar-help-item" @click="emit('open-guide')">
      <BookIcon />{{ t(compact ? 'sidebar.shortGuide' : 'sidebar.userGuide') }}
    </button>
    <button type="button" class="sidebar-help-item" @click="openFeedback">
      <EditIcon />{{ t('sidebar.leaveFeedback') }}
    </button>
    <a
      class="sidebar-help-item"
      href="https://t.me/aiplan_faq"
      target="_blank"
      rel="noopener noreferrer"
      ><ChatIcon />{{
        t(compact ? 'sidebar.shortSupport' : 'sidebar.contactSupport')
      }}</a
    >
    <v-divider />
    <button type="button" class="sidebar-help-item" aria-haspopup="dialog" @click="openReleaseNotes">
      <span>{{ t('sidebar.version') }} <AiplanVersion /></span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { useEventBus } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import AiplanVersion from '@/components/AiplanVersion.vue';
import { openFeedbackDialogKey } from '@/modules/feedback/model/feedback-events';
import { openReleaseNotesKey } from '@/modules/release-notes/model/release-notes-events';
import BookIcon from '../icons/BookIcon.vue';
import EditIcon from '@/components/icons/EditIcon.vue';
import ChatIcon from '../icons/ChatIcon.vue';

const props = defineProps<{ compact?: boolean; releaseNotesActivator?: HTMLElement }>();
const emit = defineEmits<{ 'open-guide': [] }>();
const { t } = useI18n();
const feedbackDialog = useEventBus(openFeedbackDialogKey);
const releaseNotes = useEventBus(openReleaseNotesKey);

function openReleaseNotes(event: MouseEvent) {
  const activator = props.releaseNotesActivator ?? event.currentTarget;
  if (activator instanceof HTMLElement) releaseNotes.emit(activator);
}

function openFeedback(event: MouseEvent) {
  if (event.currentTarget instanceof HTMLElement) feedbackDialog.emit(event.currentTarget);
}
</script>

<style scoped>
.sidebar-help-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 40px;
  padding: 8px 16px;
  color: inherit;
  text-decoration: none;
  text-align: left;
}
.sidebar-help-item:hover {
  background: rgba(var(--v-theme-primary), 0.08);
}
.sidebar-help-items--compact .sidebar-help-item {
  min-height: 48px;
  gap: 32px;
  font-size: 14px;
}
.sidebar-help-items--compact .sidebar-help-item:last-child {
  white-space: nowrap;
}
</style>
