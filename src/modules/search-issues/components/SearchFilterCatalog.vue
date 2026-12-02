<template>
  <div class="flex min-h-0 flex-col">
    <p class="mb-2 text-sm">{{ t('searchIssues.chooseFilter') }}</p>
    <div v-if="filtersStore.loading && !available.length" class="grid flex-1 place-content-center">
      <DefaultLoader />
    </div>
    <div v-else-if="!available.length" class="grid flex-1 place-content-center text-lg">
      {{ t('searchIssues.noFilters') }}
    </div>
    <div v-else class="min-h-0 flex-1 overflow-y-auto">
      <div v-for="filter in available" :key="filter.id" class="flex min-h-12 min-w-0 items-center">
        <button
          type="button"
          class="flex min-w-0 flex-1 items-center gap-1 text-start"
          :aria-pressed="selectedId === filter.id"
          @click="pick(filter)"
        >
          <v-icon :icon="selectedId === filter.id ? quasarIcons.radioChecked : quasarIcons.radioUnchecked" :color="selectedId === filter.id ? 'primary' : 'icon'" size="17" />
          <span class="truncate text-sm" :title="filter.name">{{ filter.name }}</span>
        </button>
        <v-btn
          v-if="!mineById.has(filter.id)"
          icon
          color="icon"
          size="x-small"
          variant="text"
          :loading="pending.has(filter.id)"
          :aria-label="t('searchIssues.addToMyFilters')"
          @click="changeMembership(filter.id, true)"
        ><AddIcon color="currentColor" :width="16" :height="16" /><v-tooltip activator="parent">{{ t('searchIssues.addToMyFilters') }}</v-tooltip></v-btn>
        <v-btn
          v-else-if="mineById.get(filter.id)?.author_id !== userStore.user?.id"
          icon
          size="x-small"
          variant="text"
          color="error"
          :loading="pending.has(filter.id)"
          :aria-label="t('searchIssues.removeFromMyFilters')"
          @click="changeMembership(filter.id, false)"
        ><BinIcon color="currentColor" :width="16" :height="16" /><v-tooltip activator="parent">{{ t('searchIssues.removeFromMyFilters') }}</v-tooltip></v-btn>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AddIcon from '@/components/icons/AddIcon.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { quasarIcons } from '../icons/quasar-icons';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { useUserStore } from '@/stores/user-store';
import { addPersonalFilter } from '../api/search-filters.service';
import { useSearchFiltersStore } from '../stores/search-filters.store';
import { hasSearchConditions, type SearchFilter } from '../model/search.types';

const props = defineProps<{ aql?: boolean }>();
const emit = defineEmits<{ select: [SearchFilter] }>();
const { t } = useI18n();
const filtersStore = useSearchFiltersStore();
const userStore = useUserStore();
const selectedId = ref<string>();
const pending = reactive(new Set<string>());

const available = computed(() => filtersStore.catalog.filter(
  (filter): filter is SearchFilter & { id: string } =>
    Boolean(filter.id && (props.aql || hasSearchConditions(filter.filter))),
));
const mineById = computed(() => new Map(filtersStore.personal.map((filter) => [filter.id, filter])));

const pick = (filter: SearchFilter) => {
  selectedId.value = filter.id;
  emit('select', filter);
};

const changeMembership = async (id: string, add: boolean) => {
  if (pending.has(id)) return;
  pending.add(id);
  try {
    if (add) {
      await addPersonalFilter(id);
      await filtersStore.refresh();
    } else {
      await filtersStore.removePersonal(id);
    }
  } catch {
    // The client presents the request error.
  } finally {
    pending.delete(id);
  }
};
</script>
