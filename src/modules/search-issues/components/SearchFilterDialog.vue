<template>
  <v-dialog
    v-model="open"
    :width="dialogWidth"
    :max-width="dialogWidth"
    :height="dialogHeight"
    :max-height="dialogHeight"
    :aria-label="title"
  >
    <v-card
      rounded="xl"
      class="search-filter-dialog flex! flex-row!"
    >
      <SearchFilterCatalog
        v-if="!isEdit && catalogOpen"
        :aql="aql"
        class="search-filter-dialog__catalog border-e border-border p-3"
        @select="fill"
      />
      <div class="flex min-w-0 flex-1 flex-col">
        <header class="flex min-h-12 shrink-0 items-center gap-2 px-3 pt-1">
          <v-btn
            v-if="!isEdit"
            icon
            variant="text"
            color="icon"
            density="compact"
            :aria-label="t('searchIssues.menu')"
            @click="catalogOpen = !catalogOpen"
          ><MenuIcon /></v-btn>
          <h2 class="flex-1 text-lg font-semibold">{{ title }}</h2>
          <v-btn icon variant="text" color="icon" density="compact" :aria-label="t('searchIssues.close')" @click="open = false">
            <CloseIcon />
          </v-btn>
        </header>
        <v-form ref="formRef" class="flex min-h-0 flex-1 flex-col" @submit.prevent="save">
          <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pt-2">
            <div class="mb-1 flex items-start gap-2">
              <v-text-field
                v-model="name"
                :label="t('issues.columns.name')"
                :rules="[nameRule]"
                density="compact"
                variant="underlined"
                class="min-w-0 flex-1"
              />
              <v-btn
                v-if="isEdit"
                icon
                variant="outlined"
                density="comfortable"
                color="primary"
                :aria-label="t('searchIssues.copyLink')"
                :disabled="aql ? !query.trim() : !initial?.public || !(initial.short_url || initial.url)"
                @click="copyLink"
              ><LinkIcon /><v-tooltip activator="parent">{{ t('searchIssues.copyLink') }}</v-tooltip></v-btn>
            </div>
            <v-textarea
              v-model="description"
              :label="t('searchIssues.description')"
              variant="underlined"
              density="compact"
              :rows="aql ? 2 : 5"
              hide-details
              class="mb-2 shrink-0"
            />
            <template v-if="aql">
              <p class="text-sm">{{ t('searchIssues.aql.query') }}</p>
              <AqlEditor :model-value="query" :error="queryError" @update:model-value="updateQuery" @submit="save" />
              <p v-if="queryRequired" class="mt-1 text-sm text-error" role="alert">{{ t('searchIssues.aql.queryRequired') }}</p>
              <p v-if="oldConditions" class="mt-2 text-xs text-medium-emphasis">{{ t('searchIssues.aql.legacyHint') }}</p>
            </template>
            <SearchFilterFields v-else v-model="filter" :key="fieldsKey" />
          </div>
          <v-card-actions class="flex-wrap items-end gap-2">
            <div class="me-auto flex flex-col gap-1">
              <v-checkbox
                v-bind="searchCheckboxIcons"
                v-model="isPublic"
                :label="t('searchIssues.publicFilter')"
                color="primary"
                base-color="icon"
                density="compact"
                hide-details
              />
              <v-btn v-if="!aql" variant="flat" color="error" min-width="110" @click="reset">
                {{ t('issues.filters.reset') }}
              </v-btn>
            </div>
            <v-btn v-if="!isEdit && !aql" variant="outlined" color="primary" min-width="110" @click="apply">
              {{ t('searchIssues.apply') }}
            </v-btn>
            <v-btn
              color="primary"
              variant="flat"
              type="submit"
              min-width="110"
              :loading="saving"
            >{{ t('searchIssues.save') }}</v-btn>
          </v-card-actions>
        </v-form>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useDisplay } from 'vuetify';
import { useI18n } from 'vue-i18n';
import type { SearchIssueFilters } from '../model/search-issue-filters';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import { searchCheckboxIcons } from '../icons/quasar-icons';
import MenuIcon from '@/components/icons/MenuIcon.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import { toast } from '@/modules/toast';
import { readAqlError, saveAqlFilter } from '../api/search.service';
import { writeSearchFilter } from '../api/search-filters.service';
import { hasSearchConditions, type AqlQueryError, type SearchFilter } from '../model/search.types';
import { normalizeFilterDates } from '../model/search-filter-form';
import { useSearchLinks } from '../model/search-links';
import { useSearchFiltersStore } from '../stores/search-filters.store';
import AqlEditor from '../aql/components/AqlEditor.vue';
import SearchFilterCatalog from './SearchFilterCatalog.vue';
import SearchFilterFields from './SearchFilterFields.vue';

const props = defineProps<{
  initial?: SearchFilter;
  initialQuery?: string;
  aql?: boolean;
  linked?: boolean;
  workspaceId?: string;
}>();
const emit = defineEmits<{ apply: [SearchIssueFilters] }>();
const open = defineModel<boolean>({ required: true });
const { t, locale } = useI18n();
const { width } = useDisplay();
const dialogWidth = computed(() => width.value <= 760 ? '95vw' : props.aql ? 720 : '60vw');
const dialogHeight = computed(() => width.value <= 600 ? '85dvh' : props.aql ? 'min(72dvh, 460px)' : '72dvh');
const { copy, copyAql } = useSearchLinks();
const filtersStore = useSearchFiltersStore();
const formRef = ref<{ validate: () => Promise<{ valid: boolean }>; resetValidation: () => void }>();
const name = ref('');
const description = ref('');
const isPublic = ref(false);
const filter = ref<SearchIssueFilters>({});
const query = ref('');
const queryError = ref<AqlQueryError>();
const queryRequired = ref(false);
const saving = ref(false);
const catalogOpen = ref(false);
const fieldsKey = ref(0);
const isEdit = computed(() => Boolean(props.initial?.id && !props.linked));
const title = computed(() => t(isEdit.value ? 'searchIssues.editFilterTitle' : 'searchIssues.newFilter'));
const oldConditions = computed(() => isEdit.value && hasSearchConditions(props.initial?.filter));

const updateQuery = (text: string) => {
  query.value = text;
  queryError.value = undefined;
  queryRequired.value = false;
};
const fill = (initial?: SearchFilter, useWorkspaceDefault = true) => {
  name.value = initial?.name ?? '';
  description.value = initial?.description ?? '';
  isPublic.value = Boolean(initial?.public);
  filter.value = initial?.filter
    ? { ...initial.filter }
    : useWorkspaceDefault && props.workspaceId ? { workspaces: [props.workspaceId] } : {};
  fieldsKey.value += 1;
  updateQuery(initial?.aql ?? (initial ? '' : props.initialQuery ?? ''));
  if (width.value <= 600) catalogOpen.value = false;
  void nextTick(() => formRef.value?.resetValidation());
};
const reset = () => fill(props.initial, false);
watch(() => [open.value, props.initial] as const, ([shown]) => {
  if (!shown) return;
  catalogOpen.value = width.value > 600;
  fill(props.initial);
}, { immediate: true });

const nameRule = (value: string) =>
  Boolean(props.aql ? value?.trim() : value) || t('issues.create.nameRequired');

const apply = () => {
  emit('apply', normalizeFilterDates(filter.value));
  open.value = false;
};
const copyLink = () => {
  if (props.aql) void copyAql(query.value);
  else {
    const url = props.initial?.short_url || props.initial?.url;
    if (url) void copy(url, true);
  }
};

const save = async () => {
  if (saving.value) return;
  saving.value = true;
  try {
    const { valid } = await formRef.value?.validate() ?? { valid: false };
    if (props.aql) {
      query.value = query.value.trim();
      queryRequired.value = !query.value;
      if (!valid || queryRequired.value) return;
    } else if (!valid) return;

    const id = isEdit.value ? props.initial?.id : undefined;
    const metadata = { name: name.value, description: description.value, public: isPublic.value };
    if (props.aql) {
      queryError.value = undefined;
      const previousConditions = props.initial?.filter;
      const keepConditions = oldConditions.value && query.value === props.initial?.aql?.trim();
      try {
        await saveAqlFilter(id, {
          ...metadata, name: name.value.trim(), aql: query.value,
          ...(keepConditions ? { filter: previousConditions } : {}),
        });
        if (id && !keepConditions && hasSearchConditions(previousConditions)) {
          filtersStore.updatePersonalConditions(id, undefined);
        }
      } catch (error) {
        const problem = await readAqlError(error, locale.value);
        if (problem.query) queryError.value = problem.query;
        else toast.error(problem.message || t('searchIssues.aql.saveFailed'));
        return;
      }
    } else {
      const conditions = normalizeFilterDates(filter.value);
      await writeSearchFilter(id, { ...metadata, filter: conditions });
      if (id) filtersStore.updatePersonalConditions(id, conditions);
    }
    await filtersStore.refresh();
    open.value = false;
  } catch {
    // The ordinary filter client reports server errors.
  } finally {
    saving.value = false;
  }
};
</script>

<style scoped>
.search-filter-dialog { height: 100%; }
.search-filter-dialog__catalog { width: 200px; flex-shrink: 0; }
@media (max-width: 600px) {
  .search-filter-dialog__catalog {
    position: absolute;
    z-index: 1;
    inset: 48px auto 0 0;
    max-width: 80vw;
    background: rgb(var(--v-theme-background));
    box-shadow: 4px 0 10px rgba(0, 0, 0, 0.15);
  }
}
</style>
