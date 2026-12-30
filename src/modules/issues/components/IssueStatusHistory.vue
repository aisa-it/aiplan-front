<template>
  <EntityActivityFeed :load="loadHistory" :context="activityContext" :active="active"
    :empty-text="t('issues.statusHistory.empty')">
    <template #item="{ activity }">
      <ActivityItem :activity="activity" card show-avatar-hat hide-verb-badge>
        <template #message>{{ t('issues.statusHistory.changed') }}</template>
        <template #details>
          <div class="my-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <template v-for="({ name, color }, index) in getTransition(activity)" :key="index">
              <template v-if="index === 1">
                <v-icon icon="mdi-arrow-right" size="24" aria-hidden="true" />
                <span class="sr-only">{{ t('issues.statusHistory.to') }}</span>
              </template>
              <div class="flex min-w-0 items-center gap-2">
                <span class="size-2 shrink-0 rounded-full"
                  :style="{ backgroundColor: color || 'rgb(var(--v-theme-primary))' }" aria-hidden="true" />
                <span class="min-w-0 wrap-break-word">{{ name }}</span>
              </div>
            </template>
          </div>
        </template>
        <template #date-details>
          <span>{{ t('issues.statusHistory.timeInStatus', { duration: formatDuration(activity.state_lag_ms) }) }}</span>
        </template>
      </ActivityItem>
    </template>
  </EntityActivityFeed>
</template>

<script setup lang="ts">
import type { DtoActivityEventFull, DtoStateLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { ActivityItem, EntityActivityFeed, type ActivityRenderContext, type LoadActivityPage } from '@/modules/activities';
import { projectsApi } from '@/services/clients';
import { issueService, type IssueTarget } from '../api/issue-service';

const props = defineProps<{ target: IssueTarget; active: boolean }>();
const { t } = useI18n();
const activityContext: ActivityRenderContext = { scope: 'entity', entity: { type: 'issue' } };
const states = shallowRef(new Map<string, DtoStateLight>());
const loadHistory: LoadActivityPage = (query, signal) =>
  issueService.listActivity(props.target, { ...query, field: 'state' }, signal);

watch(() => props.active, async (active, _, onCleanup) => {
  if (!active) return;
  const { workspaceSlug, projectId } = props.target;
  const controller = new AbortController();
  onCleanup(() => controller.abort());
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
  const response = await projectsApi.getStateList(workspaceSlug, projectId, undefined, { signal })
    .catch(() => undefined);
  if (!response || signal.aborted) return;
  states.value = new Map(Object.values(response.data ?? {}).flat().flatMap(
    (state) => state.id ? [[state.id, state] as const] : [],
  ));
}, { immediate: true });

function getStatus(
  identifier: DtoActivityEventFull['old_identifier'] | string,
  recordedName?: string,
  detail?: DtoStateLight | null,
) {
  const id = (typeof identifier === 'string' ? identifier : identifier?.uuid) || detail?.id;
  const state = id ? states.value.get(id) : undefined;
  return {
    name: recordedName || detail?.name || state?.name || '—',
    color: state?.color || detail?.color,
  };
}

function getTransition(activity: DtoActivityEventFull) {
  return [
    getStatus(activity.old_identifier, activity.old_value, activity.old_entity_detail),
    getStatus(activity.new_identifier, activity.new_value, activity.new_entity_detail),
  ];
}

function formatDuration(ms = 0) {
  const minutes = Math.floor(ms / 60_000);
  const units = [
    ['issues.statusHistory.days', Math.floor(minutes / 1440)],
    ['issues.statusHistory.hours', Math.floor(minutes / 60) % 24],
    ['issues.statusHistory.minutes', minutes % 60],
  ] as const;
  const parts = units.flatMap(([key, count]) => count > 0 ? [t(key, count)] : []);
  return parts.join(', ') || t('issues.statusHistory.underMinute');
}
</script>
