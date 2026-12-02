<template>
  <ol class="jira-import-steps flex items-center justify-between">
    <li
      v-for="(item, index) in jiraImportSteps"
      :key="item"
      class="flex min-w-0 items-center gap-2"
      :aria-current="step === item ? 'step' : undefined"
    >
      <component
        :is="
          index < stepIndex
            ? FinishedStepIcon
            : item === 'result' && step === item
              ? SuccessImportIcon
              : stepIcons[item]
        "
        class="shrink-0"
        :class="{ 'jira-import-current': step === item }"
        aria-hidden="true"
      />
      <span
        class="jira-import-step-label"
        :class="{ 'jira-import-current': step === item }"
      >
        {{ t(`importJira.steps.${item}`) }}
      </span>
    </li>
  </ol>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue';
import { useI18n } from 'vue-i18n';
import { jiraImportSteps, type JiraImportStep } from '../model/jira-import';
import AiplanIcon from '../icons/AiplanIcon.vue';
import AuthIcon from '../icons/AuthIcon.vue';
import FinishedStepIcon from '../icons/FinishedStepIcon.vue';
import FinishIcon from '../icons/FinishIcon.vue';
import ImportIcon from '../icons/ImportIcon.vue';
import ImportSettingsIcon from '../icons/ImportSettingsIcon.vue';
import JiraIcon from '../icons/JiraIcon.vue';
import SuccessImportIcon from '../icons/SuccessImportIcon.vue';

const props = defineProps<{ step: JiraImportStep }>();
const { t } = useI18n();
const stepIndex = computed(() => jiraImportSteps.indexOf(props.step));
const stepIcons: Record<JiraImportStep, Component> = {
  auth: AuthIcon,
  project: JiraIcon,
  workspace: AiplanIcon,
  settings: ImportSettingsIcon,
  status: ImportIcon,
  result: FinishIcon,
};
</script>
