<template>
  <section class="grid min-w-0 gap-3" :aria-label="t('issues.property.title')">
    <h3 class="flex items-center gap-2 text-sm">
      <DotListIcon class="shrink-0 text-icon" aria-hidden="true" />
      {{ t('issues.property.title') }}
    </h3>
    <div v-if="loading" class="grid gap-2" role="status" :aria-label="t('common.states.loading')">
      <v-skeleton-loader v-for="row in 3" :key="row" type="text" />
    </div>
    <div v-else-if="loadFailed" class="flex flex-wrap items-center justify-between gap-2">
      <p role="status" class="text-error">{{ t('issues.property.loadError') }}</p>
      <v-btn variant="text" color="primary" @click="load">{{ t('issues.create.retry') }}</v-btn>
    </div>
    <div
      v-for="field in loading || loadFailed ? [] : fields" :key="field.template_id"
      class="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-x-2 gap-y-1 max-sm:grid-cols-1"
    >
      <span class="min-w-0 wrap-anywhere">{{ field.name }}</span>
      <div class="min-w-0">
        <v-checkbox
          v-if="field.type === 'boolean'" :model-value="field.value === true || field.value === 'true'"
          :aria-label="field.name" :disabled="inputDisabled" color="primary" density="compact" hide-details
          @update:model-value="save(field.template_id, $event === true)"
        />
        <v-select
          v-else-if="field.type === 'select'" :model-value="stringValue(field.value)" :items="allowedOptions(field)"
          :aria-label="field.name" :disabled="optionsDisabled(field)" :loading="options[field.template_id]?.loading"
          variant="underlined" density="compact" hide-details clearable
          @update:model-value="save(field.template_id, $event ?? null)"
        />
        <IssuePropertyMultiValue
          v-else-if="field.type === 'multiselect'" :values="arrayValue(field.value)" :options="allowedOptions(field)"
          :label="field.name" :editable="editable" :disabled="optionsDisabled(field)" :unique="!!field.unique_values"
          :revision="revisions[field.template_id] ?? 0" :save="(values) => save(field.template_id, values)"
        />
        <IssuePropertyLookup
          v-else-if="field.type === 'lookup'" :target="target" :template-id="field.template_id"
          :label="field.name" :value="stringValue(field.value)" :value-label="field.value_label"
          :revision="revisions[field.template_id] ?? 0" :disabled="inputDisabled"
          @select="(value, label) => save(field.template_id, value, undefined, label)"
        />
        <IssuePropertyDate
          v-else-if="field.type === 'date' || field.type === 'datetime'" :type="field.type"
          :label="field.name ?? ''" :value="stringValue(field.value)" :disabled="inputDisabled"
          :saving="saving === field.template_id" :save="(value) => save(field.template_id, value)"
        />
        <IssueLinks
          v-else-if="field.type === 'link'" :model-value="[linkValue(field)]" compact single
          :can-edit="editable" :disabled="inputDisabled"
          :operations="{ save: ({ title, url }) => save(field.template_id, { name: title, url }) }"
        />
        <v-text-field
          v-else :model-value="drafts.get(field.template_id) ?? stringValue(field.value) ?? ''"
          :aria-label="field.name" :disabled="!editable" :loading="saving === field.template_id"
          variant="underlined" density="compact" hide-details
          @update:model-value="setText(field.template_id, $event)"
          @keydown.enter.prevent="flushText"
        />

        <div v-if="options[field.template_id]?.failed && editable" class="flex flex-wrap items-center gap-2">
          <p role="status" class="text-error">{{ t('issues.property.optionsError') }}</p>
          <v-btn variant="text" color="primary" size="small" @click="loadOptions(field.template_id)">
            {{ t('issues.create.retry') }}
          </v-btn>
        </div>
        <div v-if="error?.id === field.template_id && field.type !== 'link'" class="flex flex-wrap items-center gap-2">
          <p role="alert" class="text-error">
            {{ t(error.incompatible ? 'issues.property.incompatible' : 'issues.property.saveError') }}
          </p>
          <v-btn v-if="drafts.has(field.template_id) && editable" variant="text" color="primary" size="small"
            @click="flushText">{{ t('issues.create.retry') }}</v-btn>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import DotListIcon from '@/components/icons/DotListIcon.vue';
import type { IssueCustomProperty } from '../api/issue-custom-properties.service';
import type { IssueTarget } from '../api/issue-service';
import { useIssueCustomProperties } from '../composables/useIssueCustomProperties';
import IssuePropertyDate from './fields/IssuePropertyDate.vue';
import IssuePropertyLookup from './fields/IssuePropertyLookup.vue';
import IssuePropertyMultiValue from './fields/IssuePropertyMultiValue.vue';
import IssueLinks from './IssueLinks.vue';

const props = defineProps<{ target: IssueTarget; editable: boolean }>();
const emit = defineEmits<{ changed: [] }>();
const { t } = useI18n();
const {
  fields, options, revisions, drafts, loading, loadFailed, saving, error,
  load, loadOptions, save, setText, flushText, beforeLeave, discardPending,
} = useIssueCustomProperties(props.target, () => props.editable, () => emit('changed'));
const inputDisabled = computed(() => !props.editable || !!saving.value);

function stringValue(value: unknown) {
  return typeof value === 'string' && value !== '' ? value : null;
}

function arrayValue(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function linkValue(field: IssueCustomProperty) {
  const value = field.value;
  if (!value || typeof value !== 'object') return { id: field.template_id };
  return {
    id: field.template_id,
    title: 'name' in value && typeof value.name === 'string' ? value.name : undefined,
    url: 'url' in value && typeof value.url === 'string' ? value.url : undefined,
  };
}

function allowedOptions(field: IssueCustomProperty) {
  return options[field.template_id]?.items ?? field.options ?? [];
}

function optionsDisabled(field: IssueCustomProperty) {
  const state = options[field.template_id];
  return inputDisabled.value || !!state?.loading || (!!field.dependency && !!state?.failed);
}

defineExpose({ beforeLeave, discardPending });
</script>
