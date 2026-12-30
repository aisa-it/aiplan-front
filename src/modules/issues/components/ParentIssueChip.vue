<template>
  <component
    :is="target ? RouterLink : 'span'" :to="target"
    :target="target && (forceNewTab || openInNew) ? '_blank' : undefined"
    :rel="target && (forceNewTab || openInNew) ? 'noopener' : undefined"
    v-if="issue.parent_detail?.sequence_id && !hideParent"
    class="inline-flex min-h-8 items-center rounded-2xl border border-border text-primary"
    :class="compact ? 'px-1.5 py-px' : 'px-2'"
    :title="t('issues.parent', {
      identifier: issue.project_detail?.identifier,
      sequence: issue.parent_detail.sequence_id,
    })"
    @click.stop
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
}>();

const { t } = useI18n();
const { routeFor, openInNew } = useIssueNavigation();
const target = computed(() => routeFor(props.issue, true));
</script>
