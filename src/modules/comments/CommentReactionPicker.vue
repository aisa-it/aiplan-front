<template>
  <div class="comment-reaction-picker" :class="{
    'comment-reaction-picker--visible': visible,
    'comment-reaction-picker--touch': expanded,
  }" role="group" :aria-label="t('comments.addReaction')">
    <button v-for="emoji in emojis" :key="emoji" type="button" class="comment-reaction-picker__emoji"
      :disabled="busy" :aria-label="t('comments.reaction', { emoji })" :aria-pressed="selected.has(emoji)"
      @click.stop="emit('react', emoji)">{{ emoji }}</button>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

defineProps<{
  visible: boolean;
  expanded: boolean;
  busy: boolean;
  selected: ReadonlySet<string>;
}>();
const emit = defineEmits<{ react: [emoji: string] }>();
const { t } = useI18n();
const emojis = ['👍', '👎', '😮', '😂', '❤️', '🤡', '🤮', '💩'];
</script>

<style scoped>
.comment-reaction-picker {
  position: absolute;
  z-index: 1;
  inset-block-end: 0;
  inset-inline-start: 100%;
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  gap: 4px;
  inline-size: var(--comment-reaction-width);
  block-size: 30px;
  padding-block: 4px;
  overflow: hidden;
  border-radius: 999px;
  background-color: rgb(var(--v-theme-surface));
  box-shadow: 0 1px 3px rgb(0 0 0 / 25%);
  opacity: 0;
  pointer-events: none;
}

.comment-reaction-picker--visible,
.comment-reaction-picker:has(:focus-visible) {
  opacity: 1;
  pointer-events: auto;
}

.comment-reaction-picker--visible:hover,
.comment-reaction-picker--touch,
.comment-reaction-picker:has(:focus-visible) {
  block-size: 82px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  scrollbar-width: none;
  touch-action: pan-y;
}

.comment-reaction-picker:not(.comment-reaction-picker--touch, .comment-reaction-picker--visible:hover, :has(:focus-visible))
  .comment-reaction-picker__emoji:not(:first-child) {
  display: none;
}

.v-theme--dark .comment-reaction-picker {
  background-color: #474a52;
}

.comment-reaction-picker__emoji {
  display: grid;
  flex: none;
  place-items: center;
  inline-size: 22px;
  block-size: 22px;
  border-radius: 50%;
  font-size: 14px;
  line-height: 1;
}

.comment-reaction-picker__emoji:hover,
.comment-reaction-picker__emoji[aria-pressed='true'] {
  background-color: rgb(var(--v-theme-on-surface) / 12%);
}

.comment-reaction-picker__emoji:focus-visible {
  outline: 1px solid rgb(var(--v-theme-primary));
}

.comment-reaction-picker__emoji:disabled {
  opacity: 0.6;
}
</style>
