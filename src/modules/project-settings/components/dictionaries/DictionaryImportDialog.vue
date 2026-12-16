<template>
  <v-dialog :model-value="true" :aria-label="t('projectSettings.dictionaries.importTitle')" :persistent="busy"
    max-width="600" scrollable @update:model-value="(open) => { if (!open) emit('close'); }">
    <v-form :disabled="busy" @submit.prevent="submit">
      <v-card rounded="xl">
        <v-card-title class="flex items-center justify-between gap-2 whitespace-normal text-lg font-semibold">
          {{ t('projectSettings.dictionaries.importTitle') }}
          <v-btn icon="mdi-close" variant="text" color="icon" size="32" :aria-label="t('common.actions.close')"
            :disabled="busy" @click="emit('close')" />
        </v-card-title>
        <v-card-text class="grid gap-3">
          <v-checkbox v-model="replace" :label="t('projectSettings.dictionaries.replace')" color="primary"
            density="compact" hide-details />
          <v-textarea v-model="jsonText" class="font-mono" :label="t('projectSettings.dictionaries.importInput')"
            :hint="t('projectSettings.dictionaries.importHint', { example: exampleWithAttributes })"
            :error-messages="error" rows="3" max-rows="12" auto-grow persistent-hint
            @update:model-value="clearFeedback" />
          <div class="flex flex-wrap items-center gap-2">
            <v-btn prepend-icon="mdi-file-upload-outline" variant="outlined" color="primary" height="40" type="button"
              :disabled="busy" @click="fileInput?.click()">
              {{ t('projectSettings.dictionaries.uploadJson') }}
            </v-btn>
            <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="readFile" />
            <span v-if="fileName" class="text-xs text-medium-emphasis [overflow-wrap:anywhere]">{{ fileName }}</span>
          </div>
          <div v-if="result" class="rounded bg-success px-3 py-2 text-sm" role="status">
            {{ t('projectSettings.dictionaries.importResult', { ...result }) }}
          </div>
        </v-card-text>
        <v-card-actions class="flex-wrap justify-end gap-y-2">
          <v-btn variant="outlined" color="primary" height="40" min-width="110" :disabled="busy" @click="emit('close')">
            {{ t('common.actions.close') }}
          </v-btn>
          <v-btn variant="flat" color="primary" class="text-white!" height="40" min-width="170" type="submit"
            :disabled="busy || !jsonText.trim()" :loading="importing">
            {{ t('projectSettings.dictionaries.importAction') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-form>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { projectDictionaries, type DictionaryImportResult, type DictionaryRowInput } from '@/services/project-dictionaries.service';

const props = defineProps<{ workspaceSlug: string; projectId: string; dictionaryId: string }>();
const emit = defineEmits<{ close: []; imported: [] }>();
const { t } = useI18n();
const replace = ref(false);
const jsonText = ref('');
const error = ref('');
const fileName = ref('');
const fileInput = ref<HTMLInputElement>();
const importing = ref(false);
const reading = ref(false);
const busy = computed(() => importing.value || reading.value);
const result = shallowRef<DictionaryImportResult>();
const exampleWithAttributes = computed(() =>
  `[{"value": "${t('projectSettings.dictionaries.value')}", "attrs": {"${t('projectSettings.dictionaries.exampleKey')}": "${t('projectSettings.dictionaries.exampleValue')}"}}]`,
);
const IMPORT_LIMIT = 10_000;
let disposed = false;
onScopeDispose(() => { disposed = true; });

function clearFeedback() {
  error.value = '';
  result.value = undefined;
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

function readRows(): DictionaryRowInput[] | undefined {
  error.value = '';
  if (!jsonText.value.trim()) return;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText.value.trim());
  } catch {
    error.value = t('projectSettings.dictionaries.invalidJson');
    return;
  }
  if (!Array.isArray(parsed)) {
    error.value = t('projectSettings.dictionaries.expectedArray', {
      example: `[{"value": "${t('projectSettings.dictionaries.value')}"}]`,
    });
    return;
  }
  if (!parsed.length) {
    error.value = t('projectSettings.dictionaries.emptyImport');
    return;
  }
  if (parsed.length > IMPORT_LIMIT) {
    error.value = t('projectSettings.dictionaries.tooManyRows', { limit: IMPORT_LIMIT });
    return;
  }
  const rows: DictionaryRowInput[] = [];
  for (const [index, raw] of parsed.entries()) {
    if (!isRecord(raw) || typeof raw.value !== 'string' || !raw.value.trim()) {
      error.value = t('projectSettings.dictionaries.missingValue', { number: index + 1 });
      return;
    }
    const attrs = raw.attrs;
    if (attrs !== undefined && attrs !== null && !isRecord(attrs)) {
      error.value = t('projectSettings.dictionaries.invalidAttrs', { number: index + 1 });
      return;
    }
    rows.push({ value: raw.value, attrs });
  }
  return rows;
}

async function readFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || busy.value) return;
  reading.value = true;
  clearFeedback();
  try {
    jsonText.value = await file.text();
    fileName.value = file.name;
    readRows();
  } catch {
    error.value = t('projectSettings.dictionaries.fileReadFailed');
  } finally {
    reading.value = false;
  }
}

async function submit() {
  if (busy.value) return;
  clearFeedback();
  const rows = readRows();
  if (!rows) return;
  importing.value = true;
  try {
    const { workspaceSlug, projectId, dictionaryId } = props;
    const imported = await projectDictionaries.importRows(workspaceSlug, projectId, dictionaryId, replace.value, rows);
    if (disposed) return;
    result.value = imported;
    emit('imported');
  } catch {
    if (!disposed) error.value = t('projectSettings.dictionaries.importFailed');
  } finally {
    importing.value = false;
  }
}
</script>
