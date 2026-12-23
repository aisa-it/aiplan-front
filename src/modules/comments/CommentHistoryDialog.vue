<template>
  <v-dialog :model-value="true" :width="xs ? '100%' : '60vw'" :aria-labelledby="titleId" scrollable
    @update:model-value="visible => { if (!visible) emit('close'); }">
    <v-card rounded="xl">
      <header class="flex shrink-0 items-center justify-between gap-2 p-4">
        <h3 :id="titleId" class="text-xl font-bold">{{ t('comments.historyTitle') }}</h3>
        <v-btn icon="mdi-close" size="36" variant="text" color="icon" :aria-label="t('common.actions.close')"
          @click="emit('close')" />
      </header>
      <v-card-text class="comment-history-list discussion-pattern pa-4">
        <DefaultLoader v-if="loading" :aria-label="t('common.states.loading')" />
        <div v-else-if="failed" role="status">
          {{ t('comments.historyFailed') }}
          <v-btn color="primary" variant="text" @click="load">{{ t('activities.ui.retry') }}</v-btn>
        </div>
        <p v-else-if="!entries.length">{{ t('comments.noHistory') }}</p>
        <ul v-else class="space-y-2">
          <CommentItem v-for="(entry, index) in entries" :key="index" :comment="historyComment(entry)"
            :context="context" :user-id="userId" :can-comment="false" :busy="false"
            :history-entry="{ edited: index < entries.length - 1 }" />
        </ul>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { DtoCommentHistory } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { onMounted, onScopeDispose, ref, shallowRef, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import CommentItem from './CommentItem.vue';
import type { CommentEditorContext, CommentSource, EntityComment } from './comment.types';

const props = defineProps<{
  commentId: string;
  history: CommentSource['history'];
  context: CommentEditorContext;
  userId?: string;
}>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const { xs } = useDisplay();
const titleId = useId();
const entries = shallowRef<DtoCommentHistory[]>([]);
const loading = ref(true);
const failed = ref(false);
const controller = new AbortController();
const { signal } = controller;

onMounted(load);
onScopeDispose(() => controller.abort());

function historyComment(entry: DtoCommentHistory): EntityComment {
  return {
    actor_detail: entry.actor_update,
    comment_html: entry.comment_html,
    comment_stripped: entry.comment_stripped,
    created_at: entry.created_at,
    updated_at: entry.created_at,
  };
}

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    entries.value = await props.history(props.commentId, signal);
  } catch {
    if (!signal.aborted) failed.value = true;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}
</script>

<style scoped>
.comment-history-list {
  max-height: 70dvh;
}
</style>
