<template>
  <component
    :is="target ? RouterLink : 'span'" :to="target"
    :target="target && (forceNewTab || openInNew) ? '_blank' : undefined"
    :rel="target && (forceNewTab || openInNew) ? 'noopener' : undefined"
    :data-issue-preview-trigger="preview ? '' : undefined"
    v-if="issue.parent_detail?.sequence_id && !hideParent"
    class="parent-issue-chip inline-flex min-h-8 items-center rounded-2xl border border-border text-primary"
    :class="compact ? 'px-1.5 py-px' : 'px-2'"
    :title="t('issues.parent', {
      identifier: issue.project_detail?.identifier,
      sequence: issue.parent_detail.sequence_id,
    })"
    @click.stop
    @click.capture="openParentPreview"
  >
    <ConnectIcon :width="16" :height="16" class="mx-0.5" />
    {{ issue.parent_detail.sequence_id }}
  </component>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import ConnectIcon from '@/components/icons/ConnectIcon.vue';
import { useIssueNavigation } from '../composables/useIssueNavigation';

const props = defineProps<{
  issue: DtoIssueWithCount;
  hideParent?: boolean;
  compact?: boolean;
  forceNewTab?: boolean;
  preview?: boolean;
}>();

const { t } = useI18n();
const { routeFor, openInNew, showPreview } = useIssueNavigation();
const target = computed(() => routeFor(props.issue, true));

function openParentPreview(event: MouseEvent) {
  if (!props.preview || !target.value || props.forceNewTab || event.button !== 0 ||
    event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
  event.preventDefault();
  showPreview(props.issue, undefined, { parent: true });
}
</script>

<style scoped>
a.parent-issue-chip:is(:hover, :focus-visible) {
  background-color: rgba(var(--v-theme-on-surface), 0.16);
  border-color: rgba(var(--v-theme-on-surface), 0.5);
}
</style>
