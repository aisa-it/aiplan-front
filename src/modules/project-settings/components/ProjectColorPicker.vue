<template>
  <v-menu
    v-model="open"
    :close-on-content-click="false"
    location="center"
    origin="overlap"
    transition="scale-transition"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        type="button" icon variant="text" color="icon" size="28"
        :disabled="disabled"
        :aria-label="label"
      >
        <v-icon icon="mdi-eyedropper" size="18" />
      </v-btn>
    </template>

    <v-card class="project-color-picker" :class="{ 'picker-dark': isDark }">
      <div class="picker-preview">
        <div :style="{ backgroundColor: hex }">
          <div class="picker-formats" role="group" :aria-label="t('projectSettings.colorPicker.format')">
            <button type="button" :aria-pressed="format === 'hex'" @click="setFormat('hex')">
              {{ hasAlpha ? 'HEXA' : 'HEX' }}
            </button>
            <button type="button" :aria-pressed="format === 'rgb'" @click="setFormat('rgb')">
              {{ hasAlpha ? 'RGBA' : 'RGB' }}
            </button>
          </div>
          <input
            class="picker-value"
            :value="input"
            :aria-label="format === 'hex' ? 'HEX' : 'RGB'"
            :aria-invalid="!validInput"
            spellcheck="false"
            @input="updateInput"
            @keydown.enter.prevent.stop="confirm"
          />
        </div>
      </div>

      <div v-if="view === 'palette'" class="picker-palette">
        <button
          v-for="swatch in palette"
          :key="swatch"
          type="button"
          class="picker-swatch"
          :style="{ backgroundColor: swatch }"
          :aria-label="swatch"
          :aria-pressed="swatch === hex"
          @click="setPaletteColor(swatch)"
        />
      </div>
      <v-color-picker
        v-else-if="view === 'spectrum'"
        class="picker-spectrum"
        :model-value="hex"
        :mode="hasAlpha ? 'hexa' : 'hex'"
        :canvas-height="132"
        hide-inputs
        width="100%"
        elevation="0"
        @update:model-value="(value) => { if (typeof value === 'string') setPaletteColor(value); }"
      />
      <div v-else class="picker-tune">
        <div v-for="channel in ['r', 'g', 'b'] as const" :key="channel" class="picker-channel">
          <span aria-hidden="true">{{ channel.toUpperCase() }}</span>
          <v-slider
            :model-value="color[channel]"
            :color="channelColors[channel]"
            :aria-label="channel.toUpperCase()"
            :max="255"
            :step="1"
            hide-details
            @update:model-value="setChannel(channel, $event)"
          />
          <input
            type="number" min="0" max="255"
            :value="color[channel]"
            :aria-label="channel.toUpperCase()"
            @input="setChannel(channel, ($event.target as HTMLInputElement).valueAsNumber)"
            @keydown.enter.prevent.stop="confirm"
          />
        </div>
        <div v-if="hasAlpha" class="picker-channel">
          <span aria-hidden="true">A</span>
          <v-slider
            :model-value="Math.round((color.alpha ?? 1) * 100)"
            aria-label="A" :max="100" :step="1" hide-details
            @update:model-value="setAlpha($event)"
          />
          <input
            type="number" min="0" max="100"
            :value="Math.round((color.alpha ?? 1) * 100)"
            aria-label="A"
            @input="setAlpha(($event.target as HTMLInputElement).valueAsNumber)"
            @keydown.enter.prevent.stop="confirm"
          />
        </div>
      </div>

      <div class="picker-views" role="group" :aria-label="t('projectSettings.colorPicker.view')">
        <button
          v-for="item in views"
          :key="item.value"
          type="button"
          :aria-label="t(item.label)"
          :aria-pressed="view === item.value"
          :disabled="item.value !== 'palette' && !custom"
          @click="view = item.value"
        >
          <span v-if="item.value === 'spectrum'" class="material-symbols-rounded picker-gradient-icon" aria-hidden="true">
            {{ item.icon }}
          </span>
          <v-icon v-else :icon="item.icon" size="18" />
        </button>
      </div>

      <div class="picker-controls">
        <v-checkbox
          :model-value="custom"
          :label="t('projectSettings.colorPicker.custom')"
          density="compact"
          hide-details
          @update:model-value="setCustom(Boolean($event))"
        />
        <div class="picker-actions">
          <v-btn
            type="button" height="40" class="picker-confirm"
            :aria-label="t('common.actions.confirm')"
            :disabled="!validInput"
            @click="confirm"
          >
            <v-icon icon="mdi-check" size="20" />
          </v-btn>
          <v-btn
            type="button" height="40" class="picker-cancel"
            :aria-label="t('common.actions.cancel')"
            @click="open = false"
          >
            <v-icon icon="mdi-close" size="20" />
          </v-btn>
        </div>
      </div>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAppTheme } from '@/composables/useAppTheme';

defineProps<{ label: string; disabled?: boolean }>();
const selected = defineModel<string>({ required: true });
const { t } = useI18n();
const { isDark } = useAppTheme();

const lightPalette = [
  '#0E224C', '#0E5159', '#205024', '#6F551C', '#664500', '#411111', '#66214D',
  '#1C3A80', '#14757F', '#2E7032', '#9F792A', '#A36100', '#7F2222', '#963171',
  '#2A52B3', '#1A99A5', '#3C9040', '#CF9D39', '#E07D00', '#BD3434', '#C64195',
  '#1F66FF', '#05A5B4', '#1DAF22', '#FF9200', '#FF5F00', '#FF0505', '#FD0080',
];
const darkPalette = [
  '#78A0FF', '#34B3BF', '#56AA5A', '#EAB959', '#FF9A20', '#E35555', '#E35CB0',
  '#9EBCFF', '#62C4CD', '#7CBE80', '#F1CD89', '#FFB860', '#F08282', '#EB82C2',
  '#B1CAFF', '#90D5DB', '#A2D2A6', '#F7E1B9', '#FFD6A0', '#FFAFAF', '#F3A8D4',
  '#6A8DE6', '#4AA0A8', '#679A6A', '#D4B572', '#F29A4D', '#D15A5A', '#D16FA6',
];
const palette = computed(() => isDark.value ? darkPalette : lightPalette);

type Format = 'hex' | 'rgb';
type Channel = 'r' | 'g' | 'b';
type Color = Record<Channel, number> & { alpha?: number };

const views = [
  { value: 'spectrum', icon: 'gradient', label: 'projectSettings.colorPicker.spectrum' },
  { value: 'tune', icon: 'mdi-tune', label: 'projectSettings.colorPicker.tune' },
  { value: 'palette', icon: 'mdi-palette-swatch', label: 'projectSettings.colorPicker.palette' },
] as const;
const channelColors = { r: 'red', g: 'green', b: 'blue' };
const open = ref(false);
const custom = ref(false);
const view = ref<(typeof views)[number]['value']>('palette');
const format = ref<Format>('hex');
const color = ref<Color>({ r: 0, g: 0, b: 0 });
const input = ref('');

const hex = computed(() => formatColor(color.value, 'hex'));
const hasAlpha = computed(() => color.value.alpha !== undefined);
const validInput = computed(() => !!readColor(input.value, format.value));

function readColor(value: string, type: Format): Color | undefined {
  const text = value.trim();
  if (type === 'rgb') {
    const match = /^(rgb|rgba)\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*((?:\d*\.)?\d+))?\s*\)$/i.exec(text);
    if (!match) return;
    const [, name, red, green, blue, opacity] = match;
    const [r, g, b] = [red, green, blue].map(Number);
    const alpha = opacity === undefined ? undefined : Number(opacity);
    if (Math.max(r, g, b) > 255 || (name.toLowerCase() === 'rgba') !== (alpha !== undefined) || (alpha ?? 1) > 1) return;
    return { r, g, b, alpha };
  }

  const digits = text.replace(/^#/, '');
  if (!/^(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(digits)) return;
  const expanded = digits.length < 5 ? Array.from(digits, (digit) => digit + digit).join('') : digits;
  const byte = (start: number) => Number.parseInt(expanded.slice(start, start + 2), 16);
  return { r: byte(0), g: byte(2), b: byte(4), alpha: expanded.length === 8 ? byte(6) / 255 : undefined };
}

function formatColor({ r, g, b, alpha }: Color, type: Format) {
  if (type === 'rgb') {
    return alpha === undefined ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${Number(alpha.toFixed(3))})`;
  }
  const bytes = alpha === undefined ? [r, g, b] : [r, g, b, Math.round(255 * alpha)];
  return '#' + bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function setFormat(value: Format) {
  format.value = value;
  input.value = formatColor(color.value, value);
}

function setColor(value: Color) {
  color.value = value;
  input.value = formatColor(value, format.value);
}

function updateInput(event: Event) {
  input.value = (event.target as HTMLInputElement).value;
  const parsed = readColor(input.value, format.value);
  if (parsed) color.value = parsed;
}

function setPaletteColor(value: string) {
  const parsed = readColor(value, 'hex');
  if (parsed) setColor({ ...parsed, alpha: parsed.alpha ?? color.value.alpha });
}

function setChannel(channel: Channel, value: number) {
  if (Number.isFinite(value)) setColor({ ...color.value, [channel]: Math.round(Math.max(0, Math.min(255, value))) });
}

function setAlpha(value: number) {
  if (Number.isFinite(value)) setColor({ ...color.value, alpha: Math.max(0, Math.min(100, value)) / 100 });
}

function setCustom(value: boolean) {
  custom.value = value;
  if (!value) view.value = 'palette';
}

function sourceFormat(): Format {
  return /^rgba?\(/i.test(selected.value) ? 'rgb' : 'hex';
}

watch(open, (isOpen) => {
  if (!isOpen) return;
  format.value = sourceFormat();
  const initial = readColor(selected.value, format.value) ?? readColor(palette.value[0], 'hex');
  if (initial) setColor(initial);
});

function confirm() {
  if (!validInput.value) return;
  selected.value = formatColor(color.value, sourceFormat());
  open.value = false;
}
</script>

<style scoped>
.project-color-picker {
  width: min(320px, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  overflow: auto;
  border-radius: 16px;
  box-shadow: 0 1px 4px rgb(0 0 0 / 0.32), 0 0 0 1px rgb(var(--v-theme-border));
}

.picker-preview {
  color: #fff;
  background: repeating-conic-gradient(#fff 0 25%, #c3c3c3 0 50%) 0 0 / 10px 10px;
}

.picker-formats,
.picker-views,
.picker-actions {
  display: grid;
}

.picker-formats,
.picker-actions {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.picker-formats button,
.picker-views button {
  height: 48px;
}

.picker-formats button {
  font-size: 16px;
  font-weight: 500;
  letter-spacing: 0.5px;
}

.picker-formats button[aria-pressed='false'] {
  background-color: rgb(var(--v-theme-border));
  color: rgb(var(--v-theme-on-surface));
}

.picker-dark .picker-formats button[aria-pressed='false'] {
  background-color: #606060;
  color: #fff;
}

.picker-value {
  display: block;
  width: 100%;
  height: 48px;
  padding-inline: 8px;
  text-align: center;
  font-size: 16px;
  font-weight: 500;
  letter-spacing: 0.5px;
}

.picker-value[aria-invalid='true'] {
  text-decoration: underline wavy;
}

.picker-palette {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 1px;
  padding: 2px;
}

.picker-swatch {
  aspect-ratio: 1;
  border-radius: 2px;
}

.picker-spectrum,
.picker-tune {
  height: 184px;
}

.picker-spectrum {
  overflow: hidden;
}

.picker-tune {
  display: grid;
  align-content: space-evenly;
  padding: 4px 16px;
}

.picker-channel {
  display: grid;
  grid-template-columns: 1em minmax(0, 1fr) 3.5em;
  align-items: center;
  gap: 12px;
}

.picker-channel input {
  min-width: 0;
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 4px;
  text-align: center;
}

.picker-views {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.picker-views button[aria-pressed='false'] {
  background-color: rgba(var(--v-theme-on-surface), 0.09);
}

.picker-gradient-icon {
  font-size: 18px;
  line-height: 1;
  vertical-align: middle;
}

.picker-views button:enabled {
  cursor: pointer;
}

@media (hover: hover) {
  .picker-views button:enabled:hover {
    background-color: rgba(var(--v-theme-on-surface), 0.16);
  }
}

.picker-views button:disabled {
  color: rgba(var(--v-theme-on-surface), 0.45);
}

.picker-controls {
  padding: 0 16px 8px;
}

.picker-controls :deep(.v-checkbox) {
  min-height: 46px;
}

.picker-actions {
  gap: 8px;
  padding-top: 8px;
}

.picker-confirm {
  background-color: #05bd8d;
  color: #fff;
}

.picker-cancel {
  background-color: #dc3e3e;
  color: #fff;
}

.project-color-picker :is(input, button):focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
</style>
