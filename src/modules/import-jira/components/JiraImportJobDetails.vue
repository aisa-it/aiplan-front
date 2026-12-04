<template>
  <template v-if="view === 'history'">
    <div v-if="!job.finished" class="jira-history-details mb-2">
      <p v-if="stageLabel">
        {{ t('importJira.history.stage', { stage: stageLabel }) }}
      </p>
      <v-progress-linear
        v-if="job.progress"
        :model-value="job.progress"
        :aria-label="t('importJira.status.stageProgress')"
        color="#f2c037"
        height="10"
      />
      <p>{{ t('importJira.status.totalProgress') }}</p>
      <v-progress-linear
        v-if="job.global_progress"
        :model-value="job.global_progress"
        :aria-label="t('importJira.status.totalProgress')"
        color="#f2c037"
        height="10"
      />
    </div>
    <dl>
      <dt class="jira-history-details">
        {{ t('importJira.history.projectName') }}
      </dt>
      <dd><slot name="project" /></dd>
      <dt class="jira-history-details">
        {{ t('importJira.history.workspaceName') }}
      </dt>
      <dd v-if="workspaceName">{{ workspaceName }}</dd>
    </dl>
    <div class="jira-history-details mt-1">
      <p v-if="duration">
        {{ t('importJira.history.duration', { duration }) }}
      </p>
      <div
        v-if="issueCount || attachmentCount || $slots.attachments"
        class="flex items-center justify-between gap-3"
      >
        <div class="flex flex-wrap gap-x-2">
          <span v-if="issueCount">{{
            t('importJira.history.issues', { count: issueCount })
          }}</span>
          <span v-if="attachmentCount">{{
            t('importJira.history.attachments', { count: attachmentCount })
          }}</span>
        </div>
        <slot name="attachments" />
      </div>
    </div>
  </template>

  <template v-else-if="view === 'status'">
    <p>{{ t('importJira.status.stage', { stage: stageLabel }) }}</p>
    <p v-if="issueCount">
      {{ t('importJira.status.issues', { count: issueCount }) }}
    </p>
    <p v-if="attachmentCount">
      {{ t('importJira.status.attachments', { count: attachmentCount }) }}
    </p>
    <v-progress-linear
      class="mb-3"
      :model-value="job.progress ?? 0"
      :aria-label="t('importJira.status.stageProgress')"
      color="var(--jira-import-primary)"
      height="32"
    >
      <span class="jira-progress-value">{{
        completedPercent(job.progress)
      }}</span>
    </v-progress-linear>
    <p>{{ t('importJira.status.totalProgress') }}</p>
    <v-progress-linear
      :model-value="job.global_progress ?? 0"
      :aria-label="t('importJira.status.totalProgress')"
      color="var(--jira-import-primary)"
      height="32"
    >
      <span class="jira-progress-value">{{
        completedPercent(job.global_progress)
      }}</span>
    </v-progress-linear>
  </template>

  <template v-else>
    <p v-if="duration" class="mb-1">
      {{ t('importJira.status.duration', { duration }) }}
    </p>
    <p v-if="importedItems" class="mb-1">
      {{ t('importJira.status.imported', { items: importedItems }) }}
    </p>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { JiraImportJob } from '../api/jira-import.service';
import { jiraImportStages, type JiraImportStage } from '../model/jira-import';

const props = defineProps<{
  job: JiraImportJob;
  view: 'history' | 'status' | 'result';
  workspaceName?: string;
}>();
const { t, locale } = useI18n();
const number = computed(() => new Intl.NumberFormat(locale.value));
const percent = computed(
  () => new Intl.NumberFormat(locale.value, { style: 'percent' }),
);
const stageLabel = computed(() => {
  const stage = props.job.stage;
  return jiraImportStages.includes(stage as JiraImportStage)
    ? t(`importJira.status.stages.${stage}`)
    : (stage ?? '');
});

const duration = computed(() => {
  const { start_at, end_at } = props.job;
  if (!start_at || !end_at) return '';
  const elapsed = Date.parse(end_at) - Date.parse(start_at);
  if (!Number.isFinite(elapsed) || elapsed < 0) return '';

  const minutes = Math.floor(elapsed / 60000);
  const parts = [
    { key: 'importJira.duration.days', value: Math.floor(minutes / 1440) },
    { key: 'importJira.duration.hours', value: Math.floor(minutes / 60) % 24 },
    { key: 'importJira.duration.minutes', value: minutes % 60 },
  ] as const;
  return (
    parts
      .filter(({ value }) => value > 0)
      .map(({ key, value }) => t(key, { n: number.value.format(value) }, value))
      .join(', ') || t('importJira.duration.underMinute')
  );
});

const issueCount = computed(() =>
  count(props.job.done_issues, props.job.total_issues),
);
const attachmentCount = computed(() =>
  count(props.job.imported_attachments, props.job.total_attachments),
);
const importedItems = computed(() => {
  const { done_issues, imported_attachments } = props.job;
  const issues = done_issues
    ? t(
        'importJira.status.issueCount',
        { n: number.value.format(done_issues) },
        done_issues,
      )
    : '';
  const attachments = imported_attachments
    ? t(
        'importJira.status.attachmentCount',
        { n: number.value.format(imported_attachments) },
        imported_attachments,
      )
    : '';
  return issues && attachments
    ? t('importJira.status.items', { issues, attachments })
    : issues || attachments;
});

function completedPercent(value = 0) {
  return t('importJira.status.completedPercent', {
    progress: percent.value.format(value / 100),
  });
}

function count(done = 0, total?: number) {
  if (!done) return '';
  const value = number.value.format(done);
  return total
    ? t('importJira.status.count', {
        done: value,
        total: number.value.format(total),
      })
    : value;
}
</script>

<style scoped>
.jira-history-details {
  font-size: 12px;
  line-height: 16px;
  letter-spacing: 0.4px;
}

.jira-progress-value {
  padding: 2px 6px;
  border-radius: 4px;
  background-color: white;
  color: #9c27b0;
  font-size: 12px;
  line-height: 12px;
}
</style>
