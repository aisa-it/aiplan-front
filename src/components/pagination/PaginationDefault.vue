<template>
  <div>
    <hr />
    <div
      class="flex items-center justify-end gap-2"
      :class="compact ? 'pagination-row--compact flex-wrap px-4 py-1 text-xs' : 'pt-2 max-md:flex-col max-md:content-center'"
    >
      <v-pagination
        v-if="!compact || pagesCount > 1"
        :model-value="selectedPage"
        :length="pagesCount"
        :total-visible="compact ? 0 : maxPages"
        :size="compact ? 24 : undefined"
        density="compact"
        rounded="sm"
        @update:model-value="updateSelectedPage"
        @click.stop
      />

      <div
        v-if="showRowsPerPage"
        class="flex items-center whitespace-nowrap"
        :class="compact ? 'gap-2' : 'gap-4'"
      >
        <span>{{ labelRowsPerPageDisplay }}</span>

        <v-select
          :class="compact ? 'pagination-size-select' : 'mb-2'"
          :model-value="rowsPerPage"
          :items="pageSizeItems"
          :aria-label="labelRowsPerPageDisplay"
          density="compact"
          hide-details
          variant="plain"
          @update:model-value="updateRowsPerPage"
        />
      </div>

      <span v-if="showRowRange && rowsNumber > 0" class="whitespace-nowrap">
        {{ rowRange }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    selectedPage?: number;
    rowsPerPage?: number;
    rowsNumber?: number;
    maxPages?: number;
    rowsPerPageOptions?: readonly number[];
    showRowsPerPage?: boolean;
    showRowRange?: boolean;
    labelRowsPerPage?: string;
    compact?: boolean;
  }>(),
  {
    selectedPage: 1,
    rowsPerPage: 10,
    rowsNumber: 10,
    maxPages: 6,
    rowsPerPageOptions: () => [10, 25, 50, 100],
    showRowsPerPage: true,
  },
);

const emit = defineEmits<{
  'update:selectedPage': [value: number];
  'update:rowsPerPage': [value: number];
  request: [options: { page: number; rowsPerPage?: number }];
}>();

const labelRowsPerPageDisplay = computed(
  () => props.labelRowsPerPage ?? t('pagination.rowsPerPage'),
);
const pageSizeItems = computed(() => props.rowsPerPageOptions.map((value) => ({
  value,
  title: value === 0 ? t('$vuetify.dataFooter.itemsPerPageAll') : String(value),
})));

const pagesCount = computed(() =>
  props.rowsPerPage > 0
    ? Math.max(1, Math.ceil(props.rowsNumber / props.rowsPerPage))
    : 1,
);

const rowRange = computed(() => {
  const page = Math.min(props.selectedPage, pagesCount.value);
  const pageSize = props.rowsPerPage > 0 ? props.rowsPerPage : props.rowsNumber;
  return t('pagination.rowRange', {
    start: (page - 1) * pageSize + 1,
    end: Math.min(page * pageSize, props.rowsNumber),
    total: props.rowsNumber,
  });
});

const updateSelectedPage = (value: number) => {
  emit('update:selectedPage', value);
  emit('request', { page: value });
};

const updateRowsPerPage = (value: number) => {
  emit('update:rowsPerPage', value);
  emit('update:selectedPage', 1);
  emit('request', { page: 1, rowsPerPage: value });
};
</script>

<style scoped>
.pagination-size-select,
.pagination-size-select :deep(.v-field) {
  font-size: inherit;
  line-height: inherit;
}

.pagination-size-select :deep(.v-field) {
  --v-input-control-height: 24px;
  --v-input-padding-top: 0px;
}

.pagination-size-select :deep(.v-field__append-inner) {
  align-items: center;
}

.pagination-size-select :deep(.v-select__menu-icon) {
  margin-inline-start: 2px;
  font-size: 16px;
}
</style>
