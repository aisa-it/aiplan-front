<template>
  <v-dialog :model-value="true" :aria-label="title" :persistent="pending" max-width="450" scrollable
    @update:model-value="(open) => { if (!open) emit('close'); }">
    <v-form :disabled="pending" @submit.prevent="submit">
      <v-card rounded="xl">
        <v-card-title class="flex items-center justify-between gap-2 whitespace-normal text-lg font-semibold">
          {{ title }}
          <v-btn icon="mdi-close" variant="text" color="icon" size="32" :aria-label="t('common.actions.close')"
            :disabled="pending" @click="emit('close')" />
        </v-card-title>
        <v-card-text class="grid gap-4">
          <v-text-field v-model="value" :label="t('projectSettings.dictionaries.value')" autofocus density="compact"
            :rules="[(input: string) => !!input?.trim() || t('projectSettings.dictionaries.valueRequired')]"
            hide-details="auto" validate-on="blur" />
          <div class="grid gap-2">
            <div class="flex flex-wrap items-center gap-x-2">
              <span class="text-sm text-medium-emphasis">{{ t('projectSettings.dictionaries.attributeList') }}</span>
              <v-btn prepend-icon="mdi-plus" color="primary" variant="text" density="comfortable"
                :disabled="pending" @click="addAttribute">
                {{ t('projectSettings.dictionaries.addAttribute') }}
              </v-btn>
            </div>
            <div v-for="(attr, index) in attrs" :key="attr.id" class="flex min-w-0 items-center gap-2">
              <v-text-field v-model="attr.key" :label="t('projectSettings.dictionaries.attributeKey')"
                class="min-w-0 flex-1" density="compact" hide-details />
              <v-text-field v-model="attr.text" :label="t('projectSettings.dictionaries.value')"
                class="min-w-0 flex-1" density="compact" hide-details />
              <v-btn icon="mdi-close" variant="text" color="icon" size="32" :disabled="pending"
                :aria-label="t('projectSettings.dictionaries.removeAttribute', { number: index + 1 })"
                @click="attrs.splice(index, 1)" />
            </div>
            <p v-if="attrsError" class="text-xs text-error" role="status">{{ attrsError }}</p>
            <p class="text-xs text-medium-emphasis">{{ t('projectSettings.dictionaries.attributeHint') }}</p>
          </div>
          <p v-if="saveFailed" class="text-sm text-error" role="status">{{ t('projectSettings.properties.saveFailed') }}</p>
        </v-card-text>
        <v-card-actions class="flex-wrap justify-end gap-y-2">
          <v-btn variant="outlined" color="primary" height="40" min-width="110" :disabled="pending" @click="emit('close')">
            {{ t('projectSettings.properties.cancel') }}
          </v-btn>
          <v-btn variant="flat" color="primary" class="text-white!" height="40" min-width="110" type="submit"
            :disabled="pending || !value.trim()" :loading="pending">
            {{ t(row ? 'common.actions.save' : 'common.actions.add') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-form>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DictionaryRowInput, ProjectDictionaryRow } from '@/services/project-dictionaries.service';

const props = defineProps<{ row?: ProjectDictionaryRow; pending: boolean; saveFailed: boolean }>();
const emit = defineEmits<{ close: []; submit: [input: DictionaryRowInput] }>();
const { t } = useI18n();
const title = computed(() => t(props.row ? 'projectSettings.dictionaries.editRow' : 'projectSettings.dictionaries.addRow'));
const value = ref(props.row?.value ?? '');
interface AttributeDraft {
  id: number;
  key: string;
  text: string;
  original?: { text: string; value: unknown };
}
const attrs = ref<AttributeDraft[]>(Object.entries(props.row?.attrs ?? {}).map(([key, originalValue], id) => {
  const text = typeof originalValue === 'string' ? originalValue : JSON.stringify(originalValue) ?? '';
  return { id, key, text, original: { text, value: originalValue } };
}));
const attrsError = ref('');
let nextId = attrs.value.length;

function addAttribute() {
  attrs.value.push({ id: nextId++, key: '', text: '' });
}

function parseValue(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Edited attributes may also contain plain strings.
    }
  }
  return trimmed;
}

function submit() {
  if (props.pending || !value.value.trim()) return;
  attrsError.value = '';
  const entries = new Map<string, unknown>();
  for (const { key, text, original } of attrs.value) {
    const name = key.trim();
    if (!name && !text.trim()) continue;
    if (!name) {
      attrsError.value = t('projectSettings.dictionaries.attributeKeyRequired');
      return;
    }
    if (entries.has(name)) {
      attrsError.value = t('projectSettings.dictionaries.duplicateKey', { key: name });
      return;
    }
    entries.set(name, original?.text === text ? original.value : parseValue(text));
  }
  emit('submit', { value: value.value.trim(), attrs: Object.fromEntries(entries) });
}
</script>
