<template>
  <v-dialog v-model="open" :width="xs ? '100%' : 'calc(66vw - 25px)'"
    :aria-labelledby="quote ? undefined : titleId" :aria-label="quote ? t('editor.commentPreview') : undefined"
    scrollable>
    <v-card class="editor-comment-preview" :class="{ 'editor-comment-preview--quote': quote }">
      <header v-if="!quote" class="editor-comment-preview__header">
        <h2 :id="titleId">{{ contextTitle }}</h2>
        <v-btn icon="mdi-close" variant="text" size="32" color="icon" :aria-label="t('editor.closeComment')" @click="open = false" />
      </header>

      <v-card-text class="editor-comment-preview__content">
        <v-btn v-if="parentTrail.length" variant="text" color="icon" prepend-icon="mdi-arrow-left" size="small"
          @click="parentTrail = parentTrail.slice(0, -1)">{{ t('common.actions.back') }}</v-btn>
        <v-progress-circular v-if="loading" indeterminate size="24" width="2" />
        <p v-else-if="error" role="alert">
          {{ error }}
          <a v-if="fallbackHref" :href="fallbackHref" target="_blank" rel="noopener noreferrer" class="editor-comment-preview__link">
            {{ t('editor.openOriginalLink') }}
          </a>
        </p>
        <template v-else-if="comment">
          <p v-if="!quote" class="editor-comment-preview__context">
            <span class="editor-comment-preview__meta">
              {{ link?.contextType === 'aidoc' ? t('editor.documentContext') : t('editor.taskContext') }}
            </span>
            <a v-if="contextHref" :href="contextHref" target="_blank" rel="noopener noreferrer" class="editor-comment-preview__link">
              {{ contextName }}
            </a>
            <span v-else class="editor-comment-preview__meta">{{ contextName }}</span>
          </p>
          <i18n-t v-if="!quote && author" keypath="editor.author" scope="global" tag="p" class="editor-comment-preview__meta">
            <template #author><span class="editor-comment-preview__author">{{ author }}</span></template>
          </i18n-t>
          <button v-if="quotedComment?.id" type="button" class="editor-comment-preview__quote"
            @click="openParent(quotedComment)">
            <strong>{{ authorName(quotedComment.actor_detail) }}</strong>
            <span>{{ quotedComment.comment_stripped }}</span>
          </button>
          <div class="editor-comment-preview__body">
            <component v-if="comment.comment_html"
              :is="ReadonlyEditor"
              :model-value="comment.comment_html"
              :can-edit="false"
              read-only-editor
              :workspace-slug="link?.workspaceSlug"
              :document-slug="link?.documentId"
              :project-identifier="link?.projectIdentifier"
            />
            <p v-else class="whitespace-pre-wrap">{{ comment.comment_stripped }}</p>
          </div>
          <p v-if="!quote && (createdAt || comment.updated_by_id)" class="editor-comment-preview__meta">
            {{ createdAt }}
            <span v-if="comment.updated_by_id" class="editor-comment-preview__edited">
              {{ t('editor.edited') }}
              <v-tooltip v-if="updatedAt" activator="parent">{{ updatedAt }}</v-tooltip>
            </span>
          </p>
        </template>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

import { computed, defineAsyncComponent, ref, useId, watch } from 'vue';
import type { DtoDocComment, DtoIssueComment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useDisplay } from 'vuetify';
import { formatDateTimeWithDay } from '@/utils/time';

import type { EditorSpecialLink } from '../model/editor.types';
import { resolveEditorCommentLink } from '../utils/editorIntegration';
import { getEditorCommentContextHref, getEditorCommentFailure } from '../utils/editorSpecialLinks';

type PreviewComment = DtoDocComment | DtoIssueComment;

const { t } = useI18n();
const { xs } = useDisplay();
const titleId = useId();

const props = defineProps<{
  modelValue: boolean;
  link?: EditorSpecialLink;
  initialComment?: PreviewComment;
  documentTitle?: string;
  quote?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; notFound: [] }>();
const ReadonlyEditor = defineAsyncComponent(() => import('./EditorTipTap.vue'));

const open = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
});
const comment = ref<PreviewComment>();
const quotedComment = ref<PreviewComment>();
const documentTitle = ref('');
const loading = ref(false);
const error = ref('');
const fallbackHref = ref<string>();
const parentTrail = ref<PreviewComment[]>([]);
const preview = computed(() => parentTrail.value.at(-1) ?? props.initialComment);
const activeLink = computed(() => {
  const parentId = parentTrail.value.at(-1)?.id;
  return props.link && parentId ? { ...props.link, commentId: parentId, originalUrl: undefined } : props.link;
});

const contextTitle = computed(() =>
  props.link?.contextType === 'aidoc' ? t('editor.commentOnADocument') : t('editor.commentOnATask'),
);
const contextName = computed(() =>
  props.link?.contextType === 'aidoc'
    ? props.documentTitle || documentTitle.value || props.link.documentId || ''
    : [props.link?.projectIdentifier, props.link?.issueId].filter(Boolean).join('-'),
);
const contextHref = computed(() => getEditorCommentContextHref(props.link));
function authorName(user: DtoDocComment['actor_detail'] | DtoIssueComment['actor_detail']) {
  const { first_name, last_name, username } = user ?? {};
  const names = props.link?.contextType === 'issue' ? [first_name, last_name] : [last_name, first_name];
  return names.filter(Boolean).join(' ') || username || '';
}
const author = computed(() => authorName(comment.value?.actor_detail));
const createdAt = computed(() => comment.value?.created_at
  ? formatDateTimeWithDay(comment.value.created_at) : '');
const updatedAt = computed(() => comment.value?.updated_at
  ? formatDateTimeWithDay(comment.value.updated_at) : '');

watch([() => props.modelValue, () => props.link], () => {
  parentTrail.value = [];
  documentTitle.value = '';
});

function openParent(parent: PreviewComment) {
  const id = parent.id;
  if (!id || id === props.link?.commentId || parentTrail.value.some((entry) => entry.id === id)) return;
  parentTrail.value = [...parentTrail.value, parent];
}

watch(
  [() => props.modelValue, activeLink, preview],
  async ([visible, link, snapshot], _, onCleanup) => {
    let cancelled = false;
    onCleanup(() => { cancelled = true; });
    comment.value = undefined;
    quotedComment.value = undefined;
    error.value = '';
    fallbackHref.value = undefined;
    loading.value = false;
    if (!visible || !link) return;

    const hasSnapshot = snapshot?.id === link.commentId
      && (snapshot?.comment_html != null || snapshot?.comment_stripped != null);
    if (hasSnapshot) {
      comment.value = snapshot;
      quotedComment.value = snapshot.original_comment ?? undefined;
      if (snapshot.original_comment || ('reply_to_comment_id' in snapshot && snapshot.reply_to_comment_id === null)) return;
    }

    loading.value = !hasSnapshot;
    const rootLink = props.link;
    try {
      const needsDocumentTitle = !props.quote && props.documentTitle === undefined && !documentTitle.value;
      const result = await resolveEditorCommentLink(link, needsDocumentTitle);
      void result?.documentTitle?.then((title) => {
        if (title && props.modelValue && props.link === rootLink) documentTitle.value = title;
      });
      if (cancelled) return;
      if (hasSnapshot) {
        quotedComment.value = result?.comment.original_comment ?? undefined;
      } else if (result?.comment) {
        comment.value = result.comment;
        quotedComment.value = result.comment.original_comment ?? undefined;
      } else {
        error.value = t('editor.couldNotFindTheComment');
      }
    } catch (reason) {
      if (!cancelled && !hasSnapshot) {
        const failure = getEditorCommentFailure(reason, link.originalUrl);
        if (failure.notFound) {
          error.value = t('editor.commentNotFound');
          if (!parentTrail.value.length) emit('notFound');
          fallbackHref.value = failure.fallbackHref;
          if (fallbackHref.value) window.open(fallbackHref.value, '_blank', 'noopener,noreferrer');
        } else {
          error.value = t('editor.couldNotLoadTheComment');
        }
      }
    } finally {
      if (!cancelled) loading.value = false;
    }
  },
  { immediate: true },
);
</script>

<style scoped>
.editor-comment-preview__header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 16px 16px 4px;
}

.editor-comment-preview__header h2 {
  font-size: 18px;
  font-weight: 600;
  line-height: 24px;
}

.editor-comment-preview__content {
  padding: 0 16px 16px;
  font-size: 14px;
  line-height: 21px;
}

.editor-comment-preview--quote .editor-comment-preview__content {
  padding: 16px;
}

.editor-comment-preview__context {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 10px;
}

.editor-comment-preview__link {
  color: rgb(var(--v-theme-primary));
  overflow-wrap: anywhere;
}

.editor-comment-preview__meta {
  color: rgba(var(--v-theme-text), 0.6);
}

.editor-comment-preview__author {
  margin-inline-start: 6px;
}

.editor-comment-preview__body {
  block-size: min(25rem, 65dvh);
  margin-block: 8px;
  overflow: auto;
  overflow-wrap: anywhere;
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 8px;
}

.editor-comment-preview--quote .editor-comment-preview__body {
  margin-block: 0;
}

.editor-comment-preview__body :deep(.editor-tiptap) {
  border: 0;
  background-color: transparent;
}

.editor-comment-preview__body :deep(.editor-tiptap__body),
.editor-comment-preview__body :deep(.editor-tiptap .editor-tiptap__content) {
  min-height: 0;
}

.editor-comment-preview__body > p {
  padding: 12px 16px;
}

.editor-comment-preview__quote {
  display: grid;
  width: 100%;
  padding: 4px 8px;
  border-inline-start: 2px solid rgb(var(--v-theme-primary));
  text-align: start;
}

.editor-comment-preview__quote span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editor-comment-preview__edited {
  margin-left: 6px;
}
</style>
