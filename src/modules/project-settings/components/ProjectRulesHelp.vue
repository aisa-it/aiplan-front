<template>
  <section class="min-w-0">
    <h2 class="my-[0.375em] text-lg font-semibold">{{ t('projectSettings.rules.scripts') }}</h2>
    <div class="mb-4 flex items-start gap-4 rounded-lg bg-[#fff3e0] px-4 py-2 text-sm text-[#ef6c00]">
      <v-icon color="warning" size="24" icon="mdi-alert" aria-hidden="true" />
      <p>{{ t('projectSettings.rules.adminWarning') }}</p>
    </div>
    <div class="text-sm text-medium-emphasis">
      <p>{{ t('projectSettings.rules.eventsTitle') }}</p>
      <ul class="mb-4 list-disc ps-10">
        <i18n-t v-for="event in events" :key="event.key" :keypath="event.key" scope="global" tag="li">
          <template #name><b>{{ event.name }}</b></template>
        </i18n-t>
      </ul>
      <p class="mb-4">{{ t('projectSettings.rules.eventParameters') }}</p>
      <p>{{ t('projectSettings.rules.methodsTitle') }}</p>
      <ul class="mb-4 list-disc ps-10">
        <i18n-t v-for="method in methods" :key="method.key" :keypath="method.key" scope="global" tag="li">
          <template #name><b>{{ method.name }}</b></template>
        </i18n-t>
      </ul>
      <p>{{ t('projectSettings.rules.contextTitle') }}</p>
      <ul class="mb-4 list-disc ps-10">
        <i18n-t v-for="field in context" :key="field.key" :keypath="field.key" scope="global" tag="li">
          <template #name><b>{{ field.name }}</b></template>
        </i18n-t>
      </ul>
      <p>{{ t('projectSettings.rules.resultTitle') }}</p>
      <ul class="mb-4 list-disc ps-10">
        <i18n-t keypath="projectSettings.rules.resultStatus" scope="global" tag="li">
          <template #name><b>status</b></template>
        </i18n-t>
        <i18n-t keypath="projectSettings.rules.resultError" scope="global" tag="li">
          <template #name><b>error</b></template>
        </i18n-t>
      </ul>
      <p>{{ t('projectSettings.rules.exampleTitle') }}</p>
      <ProjectRulesCodeEditor class="mt-2" :model-value="example" example />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ProjectRulesCodeEditor from './ProjectRulesCodeEditor.vue';

const { t } = useI18n();
const events = [
  { key: 'projectSettings.rules.beforeStatus', name: 'BeforeStatusChange(params, newstatus)' },
  { key: 'projectSettings.rules.afterStatus', name: 'AfterStatusChange(params, newstatus)' },
  { key: 'projectSettings.rules.beforeAssignees', name: 'BeforeAssigneesChange(params)' },
  { key: 'projectSettings.rules.beforeWatchers', name: 'BeforeWatchersChange(params)' },
  { key: 'projectSettings.rules.beforeLabels', name: 'BeforeLabelsChange(params)' },
  { key: 'projectSettings.rules.beforeProperty', name: 'BeforeIssuePropertyChange(params, property)' },
];
const methods = [
  { key: 'projectSettings.rules.checkName', name: 'checkName' },
  { key: 'projectSettings.rules.checkEmail', name: 'checkEmail' },
  { key: 'projectSettings.rules.compareStatus', name: 'compareStatusName' },
  { key: 'projectSettings.rules.compareEmail', name: 'compareUserEmail' },
];
const context = computed(() => [
  { key: 'projectSettings.rules.getProp', name: 'params:getProp("' + t('projectSettings.rules.exampleFieldName') + '")' },
  { key: 'projectSettings.rules.properties', name: 'params.properties' },
  { key: 'projectSettings.rules.attachmentCount', name: 'params.issue.attachment_count' },
]);

const example = computed(() => [
  'function BeforeStatusChange(params, newstatus)',
  '  if newstatus.group == "completed" then',
  '    if params.issue.attachment_count == 0 then',
  '      return { status = false, error = "' + t('projectSettings.rules.exampleAttachmentError') + '" }',
  '    end',
  '    local resolution = params:getProp("' + t('projectSettings.rules.exampleResolution') + '")',
  '    if resolution == nil or resolution == "" then',
  '      return { status = false, error = "' + t('projectSettings.rules.exampleResolutionError') + '" }',
  '    end',
  '  end',
  '  return { status = true }',
  'end',
].join('\n'));
</script>
