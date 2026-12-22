<template>
  <v-dialog v-model="open" max-width="820" :aria-labelledby="titleId" scrollable>
    <v-card rounded="xl" class="pb-9">
      <v-card-title class="flex items-center justify-between gap-2">
        <h3 :id="titleId">{{ t('attachments.title') }}</h3>
        <v-btn icon="mdi-close" size="small" variant="text" color="icon"
          :aria-label="t('common.actions.close')" @click="open = false" />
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
        >
          <template #item.name="{ item }">
            <div class="flex items-center gap-2">
              <FilePictureIcon v-if="item.icon === 'mdi-file-image'" class="shrink-0" :width="20" :height="20" aria-hidden="true" />
              <v-icon v-else :icon="item.icon" class="shrink-0" size="20" color="icon" />
              <span class="min-w-0 truncate" :title="item.baseName">{{ item.baseName }}</span>
            </div>
          </template>
          <template #item.size="{ value }">{{ formatAttachmentSize(value, locale, 2) }}</template>
          <template #item.actions="{ item }">
            <div class="attachment-list-actions">
              <v-btn type="button" icon="mdi-link-variant" :size="30" variant="text" color="icon"
                :aria-label="t('sidebar.copyLink')" :title="t('sidebar.copyLink')" @click="emit('copy', item)" />
              <v-btn icon="mdi-download-outline" :size="30" variant="text" color="icon" :href="item.url" :download="item.name"
                :aria-label="t('attachments.download')" :title="t('attachments.download')" />
              <v-btn v-if="attachmentPreviewKind(item)" type="button" icon="mdi-magnify-plus-outline" :size="30" variant="text" color="icon"
                :aria-label="t('attachments.preview')" :title="t('attachments.preview')" @click="emit('preview', item)" />
              <v-btn v-if="canRemove && item.id" type="button" icon="mdi-delete-outline" :size="30" variant="text" color="error"
                :aria-label="t('common.actions.delete')" :title="t('common.actions.delete')" @click="emit('remove', item)" />
            </div>
          </template>
          <template #bottom>
            <PaginationDefault
              v-model:selected-page="page"
              v-model:rows-per-page="pageSize"
              :rows-number="rows.length"
              :rows-per-page-options="xs ? [5, 10, 15, 0] : [10, 15, 20, 25, 50, 0]"
              compact
              show-row-range
            />
          </template>
        </v-data-table>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import FilePictureIcon from '@/components/icons/FilePictureIcon.vue';
import PaginationDefault from '@/components/pagination/PaginationDefault.vue';
import { attachmentIcon, attachmentNameParts, attachmentPreviewKind, formatAttachmentSize, type SavedAttachment } from './entity-attachments';

const props = defineProps<{ files: SavedAttachment[]; canRemove: boolean }>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ copy: [file: SavedAttachment]; preview: [file: SavedAttachment]; remove: [file: SavedAttachment] }>();
const titleId = useId();
const { t, locale } = useI18n();
const { xs } = useDisplay();
const page = ref(1);
const pageSize = ref(10);
const rows = computed(() => props.files.map((file) => {
  const { baseName, extension } = attachmentNameParts(file.name);
  return { ...file, baseName, icon: attachmentIcon(extension) };
}));
const headers = computed(() => [
  { title: t('attachments.name'), key: 'name' },
  { title: t('attachments.type'), key: 'contentType' },
  { title: t('attachments.size'), key: 'size', align: 'end' as const },
  { title: t('attachments.actions'), key: 'actions', sortable: false, align: 'center' as const },
]);
</script>

<style scoped>
.attachment-list-content {
  padding: 0;
}

.attachment-list-table :deep(table) {
  table-layout: fixed;
  font-size: 12px;
}

.attachment-list-table :deep(th) {
  font-weight: 600;
}

.attachment-list-table :deep(th:nth-child(1)) { width: 53%; }
.attachment-list-table :deep(th:nth-child(2)) { width: 17%; }
.attachment-list-table :deep(th:nth-child(3)) { width: 10%; }
.attachment-list-table :deep(th:nth-child(4)) { width: 20%; }
.attachment-list-table :deep(td:nth-child(2)) { overflow-wrap: anywhere; }
.attachment-list-table :deep(td:nth-child(3)) { white-space: nowrap; }

.attachment-list-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
}

@media (max-width: 599px) {
  .attachment-list-table :deep(th),
  .attachment-list-table :deep(td) { padding-inline: 8px; }
  .attachment-list-table :deep(th:nth-child(1)) { width: 34%; }
  .attachment-list-table :deep(th:nth-child(2)) { width: 20%; }
  .attachment-list-table :deep(th:nth-child(3)) { width: 18%; }
  .attachment-list-table :deep(th:nth-child(4)) { width: 28%; }
}
</style>
