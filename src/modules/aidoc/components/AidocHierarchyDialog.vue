<template>
  <v-dialog
    :model-value="true"
    :aria-labelledby="titleId"
    :persistent="saving || moves.length > 0"
    class="aidoc-hierarchy-dialog"
    width="var(--aidoc-hierarchy-width)"
    max-width="calc(100% - 32px)"
    @update:model-value="closeIfDismissed"
  >
    <v-card rounded="xl" class="pa-2">
      <v-card-title>
        <h2 :id="titleId" class="aidoc-hierarchy-heading">{{ t('aidoc.hierarchy.title') }}</h2>
      </v-card-title>
      <v-card-text>
        <p v-if="moves.length" class="aidoc-hierarchy-count text-caption text-warning" role="status">
          {{ t('aidoc.hierarchy.moved', { count: moves.length }) }}
        </p>
        <p v-if="saveFailed" class="text-error mb-2" role="alert">{{ t('aidoc.hierarchy.saveError') }}</p>
        <div v-if="loading" class="text-center pa-2">
          <DefaultLoader :aria-label="t('aidoc.loading')" />
        </div>
        <div v-else-if="loadFailed" role="alert">
          {{ t('aidoc.hierarchy.loadError') }}
          <v-btn variant="text" color="primary" @click="reset">{{ t('aidoc.retry') }}</v-btn>
        </div>
        <AidocHierarchyList v-else :hierarchy="hierarchy" :group="titleId" />
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn
          min-width="103"
          variant="outlined"
          color="primary"
          :disabled="saving || !moves.length"
          @click="reset"
        >{{ t('aidoc.cancel') }}</v-btn>
        <v-btn
          min-width="103"
          variant="flat"
          color="primary"
          :disabled="!moves.length"
          :loading="saving"
          @click="save"
        >{{ t('common.actions.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { useId } from 'vue';
import { useI18n } from 'vue-i18n';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { useAidocHierarchy } from '../composables/useAidocHierarchy';
import AidocHierarchyList from './AidocHierarchyList.vue';

const props = defineProps<{ workspace: string }>();
const emit = defineEmits<{ close: []; saved: [] }>();
const { t } = useI18n();
const titleId = useId();
const hierarchy = useAidocHierarchy(props.workspace, () => emit('saved'));
const { moves, loading, loadFailed, saving, saveFailed, reset, save } = hierarchy;

function closeIfDismissed(open: boolean) {
  if (!open && !saving.value && !moves.value.length) emit('close');
}
</script>

<style scoped>
.aidoc-hierarchy-dialog { --aidoc-hierarchy-width: min(560px, 70vw); }

.aidoc-hierarchy-heading {
  font-size: 20px;
  font-weight: 500;
  line-height: 1.4;
}

.aidoc-hierarchy-count {
  margin-block: -12px 12px;
}

@media (width < 600px) {
  .aidoc-hierarchy-dialog { --aidoc-hierarchy-width: 90vw; }
}
</style>
