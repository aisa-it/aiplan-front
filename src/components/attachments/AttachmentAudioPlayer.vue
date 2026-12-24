<template>
  <audio
    ref="audio"
    :src="src"
    preload="metadata"
    @loadedmetadata="syncDuration"
    @durationchange="syncDuration"
    @timeupdate="syncPosition"
    @play="playing = true"
    @pause="playing = false"
    @ended="playing = false"
    @waiting="buffering = true"
    @playing="buffering = false"
    @canplay="buffering = false"
    @error="emit('error')"
  />
  <v-slider
    class="attachment-audio-timeline"
    :model-value="position"
    :max="duration || 1"
    :disabled="!duration"
    :step="0.1"
    :thumb-size="12"
    :track-size="6"
    density="compact"
    hide-details
    :aria-label="t('attachments.audio.position')"
    :aria-valuetext="t('attachments.audio.elapsed', { position: formatTime(position), duration: formatTime(duration) })"
    @update:model-value="seek"
  />
  <div class="flex justify-between text-xs tabular-nums text-medium-emphasis">
    <span>{{ formatTime(position) }}</span>
    <span>{{ formatTime(duration) }}</span>
  </div>
  <div class="mt-1 flex items-center gap-0.5">
    <v-btn icon="mdi-rewind-10" size="small" variant="text" color="icon" :disabled="!duration"
      :aria-label="t('attachments.audio.back')" :title="t('attachments.audio.back')" @click="seek(position - 10)" />
    <v-btn icon size="small" variant="text" color="primary" :aria-label="playLabel" :title="playLabel" @click="togglePlay">
      <v-progress-circular v-if="playing && buffering" indeterminate :size="22" />
      <v-icon v-else :icon="playing ? 'mdi-pause' : 'mdi-play'" />
    </v-btn>
    <v-btn icon="mdi-fast-forward-10" size="small" variant="text" color="icon" :disabled="!duration"
      :aria-label="t('attachments.audio.forward')" :title="t('attachments.audio.forward')" @click="seek(position + 10)" />
    <v-spacer />
    <v-menu>
      <template #activator="{ props: activator }">
        <v-btn v-bind="activator" variant="text" color="icon" size="small" class="normal-case tabular-nums"
          :aria-label="`${t('attachments.audio.speed')} ${rate}×`" :title="t('attachments.audio.speed')">
          {{ rate }}x
        </v-btn>
      </template>
      <v-list density="compact" :aria-label="t('attachments.audio.speed')">
        <v-list-item v-for="speed in speeds" :key="speed" :active="rate === speed" @click="rate = speed">
          {{ speed }}x
        </v-list-item>
      </v-list>
    </v-menu>
    <v-btn :icon="muted === '1' ? 'mdi-volume-off' : 'mdi-volume-high'"
      size="small" variant="text" color="icon" :aria-label="muteLabel" :title="muteLabel" @click="toggleMute" />
    <v-slider :model-value="muted === '1' ? 0 : volume" :max="1" :step="0.01" :thumb-size="16" :track-size="4"
      class="attachment-audio-volume" density="compact" hide-details
      :aria-label="t('attachments.audio.volume')" @update:model-value="setVolume" />
  </div>
</template>

<script setup lang="ts">
import { useStorage } from '@vueuse/core';
import { computed, onBeforeUnmount, ref, useTemplateRef, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';

defineProps<{ src: string }>();
const emit = defineEmits<{ error: [] }>();
const { t } = useI18n();
const audio = useTemplateRef('audio');
const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const duration = ref(0);
const position = ref(0);
const playing = ref(false);
const buffering = ref(false);
const rate = ref(1);
const volume = useStorage('audio-player-volume', 1);
const muted = useStorage('audio-player-muted', '0');
const playLabel = computed(() => t(playing.value ? 'attachments.audio.pause' : 'attachments.audio.play'));
const muteLabel = computed(() => t(muted.value === '1' ? 'attachments.audio.unmute' : 'attachments.audio.mute'));

watchEffect(() => {
  if (!audio.value) return;
  audio.value.playbackRate = rate.value;
  audio.value.volume = Number.isFinite(volume.value) ? Math.min(1, Math.max(0, volume.value)) : 1;
  audio.value.muted = muted.value === '1';
});

onBeforeUnmount(() => {
  if (!audio.value) return;
  audio.value.pause();
  audio.value.removeAttribute('src');
  audio.value.load();
});

function syncDuration() {
  const length = audio.value?.duration ?? 0;
  duration.value = Number.isFinite(length) ? length : 0;
}

function syncPosition() {
  position.value = audio.value?.currentTime ?? 0;
}

function seek(value: number) {
  if (!audio.value || !duration.value) return;
  audio.value.currentTime = Math.min(duration.value, Math.max(0, value));
  syncPosition();
}

function togglePlay() {
  if (!audio.value) return;
  if (audio.value.paused) void audio.value.play().catch(() => {});
  else audio.value.pause();
}

function setVolume(value: number) {
  volume.value = value;
  muted.value = value === 0 ? '1' : '0';
}

function toggleMute() {
  if (muted.value === '1') setVolume(volume.value || 1);
  else muted.value = '1';
}

function formatTime(seconds: number) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60) % 60;
  const remainder = String(total % 60).padStart(2, '0');
  if (total < 3600) return `${minutes}:${remainder}`;
  return `${Math.floor(total / 3600)}:${String(minutes).padStart(2, '0')}:${remainder}`;
}
</script>

<style scoped>
.attachment-audio-timeline {
  margin-top: 9px;
}

.attachment-audio-timeline :deep(.v-input__control),
.attachment-audio-volume :deep(.v-input__control) {
  min-height: 18px;
  margin-inline: 0;
}

.attachment-audio-timeline:not(:hover, :focus-within) :deep(.v-slider-thumb) {
  opacity: 0;
}

.attachment-audio-volume {
  flex: 0 0 80px;
  width: 80px;
}

@media (max-width: 600px) {
  .attachment-audio-volume { display: none; }
}
</style>
