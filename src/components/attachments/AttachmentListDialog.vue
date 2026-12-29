<template>
  <v-dialog v-model="open" width="800" max-width="calc(100% - 24px)" :aria-labelledby="titleId" scrollable>
    <v-card rounded="xl">
      <v-card-title class="attachment-list-title">
        <h3 :id="titleId">{{ t('attachments.title') }}</h3>
      </v-card-title>
      <v-card-text class="attachment-list-content">
        <v-data-table
          v-model:page="page"
          class="attachment-list-table"
          :headers="headers"
          :items="rows"
          :items-per-page="pageSize || -1"
          item-value="key"
          density="comfortable"
          hide-default-footer
        >
          <template #item.name="{ item }">
            <div class="flex items-center gap-2">
              <AttachmentTypeIcon :extension="item.extension" :size="20" class="shrink-0" aria-hidden="true" />
              <span class="min-w-0 truncate" :title="item.baseName">{{ item.baseName }}</span>
            </div>
          </template>
          <template #item.contentType="{ item, value }">
            <v-menu v-if="compactActions && value?.includes('/')" max-width="min(280px, calc(100vw - 32px))">
              <template #activator="{ props: menu }">
                <button v-bind="menu" type="button" class="attachment-type-button"
                  :aria-label="t('attachments.showType', { type: item.shortType, name: item.name })">
                  <span class="truncate">{{ item.shortType }}</span>
                  <v-icon icon="mdi-chevron-down" size="14" class="shrink-0" aria-hidden="true" />
                </button>
              </template>
              <v-card rounded="lg" class="px-3 py-2 text-sm wrap-anywhere">{{ value }}</v-card>
            </v-menu>
            <span v-else class="block truncate" :title="value">{{ compactActions ? item.shortType : value }}</span>
          </template>
          <template #item.size="{ value }">{{ formatAttachmentSize(value, locale, 2) }}</template>
          <template #item.actions="{ item }">
            <v-menu v-if="compactActions" location="bottom end">
              <template #activator="{ props: menu }">
                <v-btn v-bind="menu" icon="mdi-dots-vertical" :size="30" variant="text" color="icon"
                  :aria-label="t('attachments.rowActions', { name: item.name })" />
              </template>
              <v-list>
                <v-list-item v-for="action in rowActions(item)" :key="action.icon"
                  :href="action.href" :download="action.download" :title="action.label"
                  @click="action.run">
                  <template #prepend><v-icon :icon="action.icon" :color="action.color" size="20" /></template>
                </v-list-item>
              </v-list>
            </v-menu>
            <div v-else class="flex justify-center">
              <v-btn v-for="action in rowActions(item)" :key="action.icon"
                :icon="action.icon" :size="30" variant="text" :color="action.color"
                :href="action.href" :download="action.download" :aria-label="action.label" :title="action.label"
                @click="action.run" />
            </div>
          </template>
        </v-data-table>
      </v-card-text>
      <PaginationDefault
        v-model:selected-page="page"
        v-model:rows-per-page="pageSize"
        :rows-number="rows.length"
        :rows-per-page-options="xs ? [5, 10, 15, 0] : [10, 15, 20, 25, 50, 0]"
        class="attachment-list-pagination"
        :class="{ 'attachment-list-pagination--with-download': showDownloadAll }"
        compact
        show-row-range
      />
      <v-card-actions v-if="showDownloadAll" class="px-4 pb-4">
        <v-btn block variant="flat" color="primary" prepend-icon="mdi-download-outline"
          :loading="downloading" :disabled="downloading" @click="emit('download-all')">
          {{ t('attachments.downloadAll') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import PaginationDefault from '@/components/pagination/PaginationDefault.vue';
import AttachmentTypeIcon from './AttachmentTypeIcon.vue';
import { attachmentNameParts, attachmentPreviewKind, formatAttachmentSize, type SavedAttachment } from './entity-attachments';

const props = defineProps<{
  files: SavedAttachment[];
  canRemove: boolean;
  canDownloadAll?: boolean;
  downloading?: boolean;
}>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{
  copy: [file: SavedAttachment];
  preview: [file: SavedAttachment];
  remove: [file: SavedAttachment];
  'download-all': [];
}>();
const titleId = useId();
const { t, locale } = useI18n();
const { width, xs } = useDisplay();
const compactActions = computed(() => width.value < 1024);
const showDownloadAll = computed(() => props.canDownloadAll && props.files.length > 0);
const page = ref(1);
const pageSize = ref(xs.value ? 5 : 10);
watch(xs, (narrow) => {
  pageSize.value = narrow ? 5 : 10;
  page.value = 1;
});
const rows = computed(() => props.files.map((file) => {
  const { baseName, extension } = attachmentNameParts(file.name);
  const shortType = (extension || file.contentType?.split('/').at(-1) || '').toUpperCase();
  return { ...file, baseName, extension, shortType };
}));
const headers = computed(() => [
  { title: t('attachments.name'), key: 'name' },
  { title: t('attachments.type'), key: 'contentType' },
  { title: t('attachments.size'), key: 'size', align: 'end' as const },
  { title: t('attachments.actions'), key: 'actions', sortable: false, align: 'center' as const },
]);

type RowAction = { icon: string; label: string; color: string; href?: string; download?: string; run?: () => void };

function rowActions(file: SavedAttachment): RowAction[] {
  const actions: RowAction[] = [
    { icon: 'mdi-link-variant', label: t('sidebar.copyLink'), color: 'icon', run: () => emit('copy', file) },
    { icon: 'mdi-download-outline', label: t('attachments.download'), color: 'icon', href: file.url, download: file.name },
  ];
  if (attachmentPreviewKind(file)) {
    actions.push({ icon: 'mdi-magnify-plus-outline', label: t('attachments.preview'), color: 'icon', run: () => emit('preview', file) });
  }
  if (props.canRemove && file.id) {
    actions.push({ icon: 'mdi-delete-outline', label: t('common.actions.delete'), color: 'error', run: () => emit('remove', file) });
  }
  return actions;
}
</script>

<style scoped>
.attachment-list-content {
  padding: 0;
}

.attachment-list-title {
  padding: 16px;
  border-bottom: 1px solid rgb(var(--v-theme-border));
  font-size: 18px;
  font-weight: 600;
  line-height: 22px;
}

.attachment-list-pagination {
  flex: none;
  padding-bottom: 36px;
}

.attachment-list-table :deep(table) {
  table-layout: fixed;
  font-size: 12px;
}

.attachment-list-table.v-data-table {
  --v-table-row-height: 48px;
  --v-table-header-height: 48px;
}

.attachment-list-table :deep(th) {
  font-weight: 600;
}

.attachment-list-table :deep(th:nth-child(1)) { width: 53%; }
.attachment-list-table :deep(th:nth-child(2)) { width: 17%; }
.attachment-list-table :deep(th:nth-child(3)) { width: 10%; }
.attachment-list-table :deep(th:nth-child(4)) { width: 20%; }
.attachment-list-table :deep(td:nth-child(3)) { white-space: nowrap; }

.attachment-type-button {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  max-width: 100%;
  min-height: 36px;
  cursor: pointer;
}

@media (max-width: 599px) {
  .attachment-list-table :deep(th),
  .attachment-list-table :deep(td) { padding-inline: 8px; }
  .attachment-list-table :deep(th:nth-child(1)) { width: 34%; }
  .attachment-list-table :deep(th:nth-child(2)) { width: 27%; }
  .attachment-list-table :deep(th:nth-child(3)) { width: 19%; }
  .attachment-list-pagination { padding-bottom: 20px; }
}

.attachment-list-pagination--with-download { padding-bottom: 0; }
</style>
