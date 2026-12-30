<template>
  <v-layout :class="preview ? 'issue-card--preview' : 'issue-card--page'">
    <v-navigation-drawer
      :id="panelId" v-model="panelOpen" location="right" :width="panelWidth"
      :temporary="temporaryPanel" :mobile="temporaryPanel" :permanent="preview" :touchless="preview"
      color="background" border="s" :aria-label="t('issues.details.properties')"
    >
      <IssueActionHeader
        v-if="issue && project && target" :key="`actions-${target.issueId}`"
        :issue="issue" :project="project" :target="target" :preview="preview"
        :workspace-role="workspaceRole" :project-role="projectRole"
        :prepare-transfer="prepareTransfer" @draft-changed="updateDraft" @removed="removeFromCard"
        @transferred="({ source, moved }) => moved ? removeFromCard(source) : emit('changed', source)"
      />
      <IssueProperties
        v-if="issue && project && target" :key="target.issueId"
        ref="properties" :issue="issue" :project="project" :target="target"
        :workspace-role="workspaceRole" :project-role="projectRole"
        :active="panelOpen" @updated="updateProperties" @changed="notifyChange"
      />
    </v-navigation-drawer>
    <v-main class="flex min-w-0 flex-col" :scrollable="preview">
      <IssueDetails
        v-if="issue && project && target" :key="target.issueId"
        ref="details" :issue="issue" :project="project" :target="target" :preview="preview"
        :workspace-role="workspaceRole" :project-role="projectRole"
        @updated="updateDetails" @changed="notifyChange"
      >
        <template v-if="!preview" #header-actions>
          <v-btn
            icon variant="text" color="icon" size="32"
            :aria-label="t(panelOpen ? 'issues.details.closeProperties' : 'issues.details.openProperties')"
            :aria-expanded="panelOpen" :aria-controls="panelId"
            @click="panelOpen = !panelOpen"
          ><MenuIcon :width="18" :height="18" /></v-btn>
        </template>
      </IssueDetails>
      <div v-else-if="loadFailed" class="flex flex-wrap items-center gap-2 p-4">
        <p role="status">{{ t('issues.details.loadError') }}</p>
        <v-btn color="primary" variant="text" @click="emit('retry')">{{ t('issues.create.retry') }}</v-btn>
      </div>
      <div v-else class="px-2 pt-3" role="status" :aria-label="t('common.states.loading')">
        <v-skeleton-loader type="heading, text, image" />
      </div>
    </v-main>
  </v-layout>
</template>

<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import type { DtoIssue } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import MenuIcon from '@/components/icons/MenuIcon.vue';
import type { ProjectDetails } from '@/services/project.service';
import type { IssueTarget } from '../api/issue-service';
import IssueActionHeader from './IssueActionHeader.vue';
import IssueDetails from './IssueDetails.vue';
import IssueProperties from './IssueProperties.vue';

const props = defineProps<{
  workspaceSlug: string;
  projectKey: string;
  project?: ProjectDetails;
  workspaceRole: string;
  projectRole: string;
  loadFailed: boolean;
  preview?: boolean;
}>();
const issue = defineModel<DtoIssue | undefined>({ required: true });
const emit = defineEmits<{ retry: []; changed: [target: IssueTarget]; removed: [target: IssueTarget] }>();
const { t } = useI18n();
const { width } = useDisplay();
const details = useTemplateRef('details');
const properties = useTemplateRef('properties');
const panelId = useId();
const temporaryPanel = computed(() => !props.preview && width.value < 1024);
const panelOpen = ref(props.preview || width.value > 1323);
const panelWidth = computed(() => width.value > 760 ? 400 : Math.round(width.value * (props.preview ? 0.4 : 0.9)));

watch(temporaryPanel, (temporary) => {
  if (temporary) panelOpen.value = false;
});

const target = computed<IssueTarget | undefined>(() => {
  if (!issue.value?.id) return;
  return {
    workspaceSlug: props.workspaceSlug,
    projectId: issue.value.project || props.project?.id || props.projectKey,
    issueId: issue.value.id,
  };
});

function updateDetails(value: DtoIssue) {
  if (issue.value) issue.value = value;
}

function updateProperties(patch: Partial<DtoIssue>) {
  if (issue.value) issue.value = { ...issue.value, ...patch };
}

function updateDraft(draft: boolean) {
  updateProperties({ draft });
  notifyChange();
}

function notifyChange() {
  if (target.value) emit('changed', target.value);
}

async function prepareTransfer(moving: boolean) {
  if ((await properties.value?.beforeLeave()) === false) return false;
  return (await details.value?.prepareTransfer(moving)) ?? true;
}

async function beforeLeave() {
  if (!issue.value) return true;
  if ((await properties.value?.beforeLeave()) === false) return false;
  return (await details.value?.beforeLeave()) ?? true;
}

function removeFromCard(source: IssueTarget) {
  const current = target.value;
  if (!current || source.issueId !== current.issueId || source.projectId !== current.projectId ||
    source.workspaceSlug !== current.workspaceSlug) return;
  properties.value?.discardPending();
  details.value?.discardRemovedIssue();
  issue.value = undefined;
  emit('removed', source);
}

defineExpose({ beforeLeave });
</script>

<style scoped>
.issue-card--page {
  min-height: calc(100dvh - var(--v-layout-top, 50px));
}

.issue-card--preview {
  flex: 1;
  min-height: 0;
}

.issue-card--preview :deep(.v-main__scroller) {
  display: flex;
  flex-direction: column;
}

.issue-card--preview :deep(.v-main__scroller),
.issue-card--preview :deep(.v-navigation-drawer__content) {
  scrollbar-width: none;
}

.issue-card--preview :deep(.v-main__scroller::-webkit-scrollbar),
.issue-card--preview :deep(.v-navigation-drawer__content::-webkit-scrollbar) {
  display: none;
}
</style>
