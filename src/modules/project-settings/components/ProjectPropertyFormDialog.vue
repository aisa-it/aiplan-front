<template>
  <v-dialog
    :model-value="true"
    :aria-label="title"
    :persistent="pending"
    max-width="400"
    scrollable
    @update:model-value="(open) => { if (!open) emit('close'); }"
  >
    <v-card rounded="xl">
      <v-form class="flex min-h-0 flex-col overflow-hidden" :disabled="pending" @submit.prevent="submit">
        <v-card-title class="flex items-center justify-between gap-2 whitespace-normal text-lg font-semibold">
          {{ title }}
          <v-btn icon="mdi-close" variant="text" color="icon" size="32" :disabled="pending"
            :aria-label="t('common.actions.close')" @click="emit('close')" />
        </v-card-title>
        <v-card-text class="grid gap-4">
          <v-text-field
            v-model="name" :label="t('projectSettings.properties.name')"
            maxlength="255" density="compact" hide-details
          />
          <v-select
            v-model="type" :items="typeOptions" :label="t('projectSettings.properties.type')"
            density="compact" hide-details
          />
          <v-switch
            v-if="type === 'multiselect'" v-model="uniqueValues"
            :label="t('projectSettings.properties.uniqueValues')" color="primary" density="compact" hide-details
          />
          <div v-if="isOptionsType" class="grid gap-2">
            <p class="text-sm text-medium-emphasis">{{ t('projectSettings.properties.options') }}</p>
            <div v-for="(option, index) in options" :key="option.id" class="flex items-start gap-2">
              <v-text-field
                v-model="option.value" class="min-w-0 flex-1"
                :label="t('projectSettings.properties.option', { number: index + 1 })"
                :rules="[(value: string) => !!value.trim() || t('projectSettings.properties.emptyOption')]"
                density="compact" hide-details="auto" validate-on="blur"
              />
              <v-btn icon="mdi-close" variant="text" color="icon" size="32" :disabled="pending"
                :aria-label="t('projectSettings.properties.removeOption', { number: index + 1 })"
                @click="options.splice(index, 1)" />
            </div>
            <v-btn class="justify-self-start" prepend-icon="mdi-plus" color="primary" variant="text" density="comfortable"
              :disabled="pending" @click="addOption">
              {{ t('projectSettings.properties.addOption') }}
            </v-btn>
          </div>
          <div v-if="type === 'lookup'">
            <v-select
              v-model="dictionaryId" :items="dictionaries" item-title="name" item-value="id"
              :label="t('projectSettings.properties.dictionary')" :loading="dictionariesLoading"
              :readonly="dictionariesLoading || dictionariesFailed" density="compact" hide-details
            >
              <template #selection>
                <span class="truncate">
                  {{ selectedDictionary?.name ?? (dictionariesLoading ? '' : t('projectSettings.properties.dictionaryUnavailable')) }}
                </span>
              </template>
            </v-select>
            <div v-if="dictionariesFailed" class="flex flex-wrap items-center gap-2">
              <span role="status">{{ t('projectSettings.properties.loadFailed') }}</span>
              <v-btn variant="text" color="primary" @click="loadDictionaries">{{ t('activities.ui.retry') }}</v-btn>
            </div>
          </div>
          <div v-if="mode" class="grid gap-2">
            <p class="text-sm text-medium-emphasis">{{ t('projectSettings.properties.dependency') }}</p>
            <v-select
              :model-value="parentId" :items="parents" item-title="name" item-value="id"
              :label="t('projectSettings.properties.parent')" density="compact" hide-details clearable
              @update:model-value="setParent"
            >
              <template #selection>
                <span class="truncate">{{ parent?.name ?? t('projectSettings.properties.parentUnavailable') }}</span>
              </template>
            </v-select>
            <p class="text-xs text-medium-emphasis">
              {{ t('projectSettings.properties.mode', { name: t(`projectSettings.properties.modes.${mode}`) }) }}
            </p>
            <template v-if="mode === 'options_map'">
              <div v-for="{ value, selectedIds, needsReview } in dependencyRows" :key="value"
                class="grid grid-cols-[1fr_2fr] items-center gap-2">
                <span class="text-sm text-medium-emphasis [overflow-wrap:anywhere]">{{ value }}</span>
                <v-select
                  :model-value="selectedIds" :items="availableOptions" item-value="id"
                  :label="t('projectSettings.properties.allowedOptions')"
                  :error-messages="needsReview ? t('projectSettings.properties.reviewOptions') : undefined"
                  density="compact" hide-details="auto" multiple clearable
                  @update:model-value="(selected) => optionsMap.set(value, selected ?? [])"
                />
              </div>
              <p v-if="parent && !hasOptionsMap" class="text-xs text-medium-emphasis">
                {{ t('projectSettings.properties.mapRequired') }}
              </p>
            </template>
            <v-text-field
              v-else v-model="rowFilterAttr" :label="t('projectSettings.properties.rowFilterAttr')"
              density="compact" hide-details
            />
          </div>
          <v-radio-group v-model="onlyAdmin" :label="t('projectSettings.properties.visibility')"
            inline density="compact" hide-details color="primary" class="project-property-visibility">
            <v-radio :value="false" :label="t('projectSettings.properties.everyone')" />
            <v-radio :value="true" :label="t('projectSettings.properties.onlyAdmins')" />
          </v-radio-group>
          <p v-if="saveFailed" class="text-error" role="status">{{ t('projectSettings.properties.saveFailed') }}</p>
        </v-card-text>
        <v-card-actions class="justify-end gap-2 px-4 pb-4">
          <v-btn color="primary" variant="outlined" height="40" min-width="110" :disabled="pending" @click="emit('close')">
            {{ t('projectSettings.properties.cancel') }}
          </v-btn>
          <v-btn color="primary" variant="flat" class="text-white!" height="40" min-width="110" type="submit"
            :disabled="pending || !canSubmit" :loading="pending">
            {{ t(property ? 'common.actions.save' : 'common.actions.create') }}
          </v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { projectDictionaries, type ProjectDictionary } from '@/services/project-dictionaries.service';
import { PROPERTY_TYPES, isPropertyType, type ProjectProperty, type ProjectPropertyForm } from '../model/project-properties';

const props = defineProps<{
  workspaceSlug: string;
  projectId: string;
  property?: ProjectProperty;
  properties: ProjectProperty[];
  pending: boolean;
  saveFailed: boolean;
}>();
const emit = defineEmits<{ close: []; submit: [data: ProjectPropertyForm] }>();
const { t } = useI18n();
const title = computed(() => t(props.property ? 'projectSettings.properties.editTitle' : 'projectSettings.properties.createTitle'));
const typeOptions = computed(() => PROPERTY_TYPES.map((value) => ({ value, title: t(`projectSettings.properties.types.${value}`) })));

const dependency = props.property?.dependency;
const name = ref(props.property?.name ?? '');
const type = ref(props.property ? props.property.type : 'string');
const onlyAdmin = ref(props.property?.only_admin ?? true);
const uniqueValues = ref(!!props.property?.unique_values);
const dictionaryId = ref(props.property?.dictionary_id ?? null);
const parentId = ref(dependency?.parent_template_id ?? null);
const rowFilterAttr = ref(dependency?.mode === 'row_filter' ? dependency.row_filter_attr : '');
const initialOptions = props.property?.options ?? [];
const options = ref(initialOptions.map((value, id) => ({ id, value })));
const optionsMap = reactive(new Map(
  Object.entries(dependency?.mode === 'options_map' ? dependency.options_map ?? {} : {})
    .map(([value, selected]) => [value, (selected ?? []).map((option) => initialOptions.indexOf(option))]),
));
let nextOptionId = options.value.length;
const addOption = () => options.value.push({ id: nextOptionId++, value: '' });
const values = computed(() => options.value.map(({ value }) => value.trim()));
const availableOptions = computed(() =>
  options.value.map(({ id, value }) => ({ id, title: value.trim() })).filter(({ title }) => !!title),
);
const isOptionsType = computed(() => type.value === 'select' || type.value === 'multiselect');
const mode = computed(() => {
  if (isOptionsType.value) return 'options_map';
  if (type.value === 'lookup') return 'row_filter';
});
const parents = computed(() => props.properties.filter((property) =>
  property.id !== props.property?.id &&
  (property.type === 'select' || (mode.value === 'row_filter' && property.type === 'lookup')),
));
const parent = computed(() => parents.value.find(({ id }) => id === parentId.value));
const dependencyRows = computed(() => {
  const optionsById = new Map(availableOptions.value.map((option) => [option.id, option]));
  return (parent.value?.options ?? []).map((value) => {
    const savedIds = optionsMap.get(value);
    const selected = (savedIds ?? []).flatMap((id) => {
      const option = optionsById.get(id);
      return option ? [option] : [];
    });
    return {
      value,
      selectedIds: selected.map(({ id }) => id),
      allowedValues: selected.map(({ title }) => title),
      configured: savedIds !== undefined,
      needsReview: selected.length !== (savedIds?.length ?? 0),
    };
  });
});
const hasOptionsMap = computed(() => dependencyRows.value.some(({ configured }) => configured));

const dictionaries = shallowRef<ProjectDictionary[]>([]);
const dictionariesLoading = ref(false);
const dictionariesFailed = ref(false);
const selectedDictionary = computed(() => dictionaries.value.find(({ id }) => id === dictionaryId.value));
const controller = new AbortController();
let dictionariesLoaded = false;
onScopeDispose(() => controller.abort());

async function loadDictionaries() {
  if (dictionariesLoading.value || dictionariesLoaded) return;
  dictionariesLoading.value = true;
  dictionariesFailed.value = false;
  try {
    dictionaries.value = await projectDictionaries.list(props.workspaceSlug, props.projectId, controller.signal);
    dictionariesLoaded = true;
  } catch {
    if (!controller.signal.aborted) dictionariesFailed.value = true;
  } finally {
    dictionariesLoading.value = false;
  }
}

function setParent(id: string | null) {
  if (id === parentId.value) return;
  parentId.value = id;
  optionsMap.clear();
}

watch(type, () => {
  if (isOptionsType.value && !options.value.length) addOption();
  if (type.value === 'lookup') void loadDictionaries();
}, { immediate: true });

watch(mode, (value) => {
  if (!value || !parent.value) setParent(null);
});

const canSubmit = computed(() => {
  if (!name.value.trim() || !isPropertyType(type.value)) return false;
  if (isOptionsType.value && (!values.value.length || values.value.some((value) => !value))) return false;
  if (type.value === 'lookup' && !selectedDictionary.value) return false;
  if (!parentId.value) return true;
  if (!parent.value) return false;
  if (mode.value === 'options_map') {
    return hasOptionsMap.value && !dependencyRows.value.some(({ needsReview }) => needsReview);
  }
  return !!rowFilterAttr.value.trim();
});

function submit() {
  if (!canSubmit.value || props.pending || !isPropertyType(type.value)) return;
  const data: ProjectPropertyForm = {
    name: name.value.trim(),
    type: type.value,
    only_admin: onlyAdmin.value,
    unique_values: type.value === 'multiselect' && uniqueValues.value,
  };
  if (isOptionsType.value) data.options = values.value;
  if (type.value === 'lookup' && dictionaryId.value) data.dictionary_id = dictionaryId.value;

  if (parentId.value && mode.value === 'options_map') {
    const allowedOptionsMap = Object.fromEntries(dependencyRows.value.flatMap(({ value, allowedValues, configured }) =>
      configured ? [[value, [...new Set(allowedValues)]]] : [],
    ));
    data.dependency = { parent_template_id: parentId.value, mode: mode.value, options_map: allowedOptionsMap };
  } else if (parentId.value && mode.value === 'row_filter') {
    data.dependency = { parent_template_id: parentId.value, mode: mode.value, row_filter_attr: rowFilterAttr.value.trim() };
  } else if (dependency?.parent_template_id) {
    data.dependency = { parent_template_id: null };
  }
  emit('submit', data);
}
</script>

<style scoped>
.project-property-visibility :deep(.v-label) {
  font-size: 0.875rem;
}

.project-property-visibility :deep(.v-input__control > .v-label) {
  margin-inline-start: 0;
}

.project-property-visibility :deep(.v-label + .v-selection-control-group) {
  column-gap: 12px;
  margin-top: 4px;
  padding-inline-start: 0;
}

.project-property-visibility :deep(.v-selection-control) {
  --v-selection-control-size: 24px;
}
</style>
