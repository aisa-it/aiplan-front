<template>
  <v-layout class="issue-page">
    <v-navigation-drawer
      id="issue-properties-panel" v-model="panelOpen" location="right"
      :width="panelWidth" :temporary="temporaryPanel" :mobile="temporaryPanel"
      color="background" border="s" :aria-label="t('issues.details.properties')"
    >
      <IssueActionHeader
        v-if="issue && project && target" :key="target.issueId"
        :issue="issue" :project="project" :target="target"
        :workspace-role="userStore.workspaceRoleName" :project-role="userStore.projectRoleName"
        :prepare-transfer="prepareTransfer" @draft-changed="updateDraft" @removed="leaveRemovedIssue"
        @transferred="({ source, moved }) => moved && leaveRemovedIssue(source)"
      />
      <IssueProperties
        v-if="issue && project && target" :key="`properties-${target.issueId}`"
        ref="properties" :issue="issue" :project="project" :target="target"
        :workspace-role="userStore.workspaceRoleName" :project-role="userStore.projectRoleName"
        :active="panelOpen" @updated="updateProperties"
      />
    </v-navigation-drawer>
    <v-main class="flex min-w-0 flex-col">
      <IssueDetails
        v-if="issue && project && target" :key="target.issueId"
        ref="details" :issue="issue" :project="project" :target="target"
        :workspace-role="userStore.workspaceRoleName" :project-role="userStore.projectRoleName"
        @updated="issue = $event"
      >
        <template #header-actions>
          <v-btn
            icon variant="text" color="icon" size="32"
            :aria-label="t(panelOpen ? 'issues.details.closeProperties' : 'issues.details.openProperties')"
            :aria-expanded="panelOpen" aria-controls="issue-properties-panel"
            @click="panelOpen = !panelOpen"
          ><MenuIcon :width="18" :height="18" /></v-btn>
        </template>
      </IssueDetails>
      <div v-else-if="loadFailed" class="flex flex-wrap items-center gap-2 p-4">
        <p role="status">{{ t('issues.details.loadError') }}</p>
        <v-btn color="primary" variant="text" @click="retryCount++">{{ t('issues.create.retry') }}</v-btn>
      </div>
      <div v-else class="px-2 pt-3" role="status" :aria-label="t('common.states.loading')">
        <v-skeleton-loader type="heading, text, image" />
      </div>
    </v-main>
  </v-layout>
</template>

<script setup lang="ts">
import { isAxiosError } from 'axios';
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useTitle } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import type { DtoIssue } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import MenuIcon from '@/components/icons/MenuIcon.vue';
import { useIssueBreadcrumb } from '@/composables/useBreadcrumbs';
import { issueService, type IssueTarget } from '@/modules/issues/api/issue-service';
import IssueActionHeader from '@/modules/issues/components/IssueActionHeader.vue';
import IssueDetails from '@/modules/issues/components/IssueDetails.vue';
import IssueProperties from '@/modules/issues/components/IssueProperties.vue';
import { useProjectStore } from '@/stores/project-store';
import { useUserStore } from '@/stores/user-store';

const props = defineProps<{ workspaceSlug: string; projectKey: string; issueKey: string }>();
const router = useRouter();
const { t } = useI18n();
const { width } = useDisplay();
const projectStore = useProjectStore();
const userStore = useUserStore();
const details = useTemplateRef('details');
const properties = useTemplateRef('properties');
const issue = shallowRef<DtoIssue>();
const loadFailed = ref(false);
const retryCount = ref(0);
const temporaryPanel = computed(() => width.value < 1024);
const panelOpen = ref(width.value > 1323);
const panelWidth = computed(() => width.value > 760 ? 400 : Math.round(width.value * 0.9));

watch(temporaryPanel, (temporary) => {
  if (temporary) panelOpen.value = false;
});

const project = computed(() => {
  const loaded = projectStore.loadedProjectRoute;
  if (loaded?.workspaceSlug === props.workspaceSlug && loaded.projectKey === props.projectKey) {
    return projectStore.project;
  }
});
const target = computed(() => {
  if (!issue.value?.id) return;
  return {
    workspaceSlug: props.workspaceSlug,
    projectId: issue.value.project || project.value?.id || props.projectKey,
    issueId: issue.value.id,
  };
});

function updateDraft(draft: boolean) {
  if (issue.value) issue.value = { ...issue.value, draft };
}

function updateProperties(patch: Partial<DtoIssue>) {
  if (issue.value) issue.value = { ...issue.value, ...patch };
}

async function prepareTransfer(moving: boolean) {
  if ((await properties.value?.beforeLeave()) === false) return false;
  return (await details.value?.prepareTransfer(moving)) ?? true;
}

async function beforeLeaveIssue() {
  if (!issue.value) return true;
  if ((await properties.value?.beforeLeave()) === false) return false;
  return details.value?.beforeLeave();
}

async function leaveRemovedIssue(source: IssueTarget) {
  const current = target.value;
  if (!current || source.issueId !== current.issueId || source.projectId !== current.projectId ||
    source.workspaceSlug !== current.workspaceSlug) return;
  const projectKey = props.projectKey;
  properties.value?.discardPending();
  details.value?.discardRemovedIssue();
  issue.value = undefined;
  await router.replace({ name: 'project', params: { workspace: source.workspaceSlug, project: projectKey } });
}

watch(
  [() => props.workspaceSlug, () => props.projectKey, () => props.issueKey, retryCount],
  async ([workspaceSlug, projectId, issueId], _, onCleanup) => {
    const controller = new AbortController();
    const { signal } = controller;
    onCleanup(() => controller.abort());
    issue.value = undefined;
    loadFailed.value = false;
    try {
      const loaded = await issueService.get({ workspaceSlug, projectId, issueId }, signal);
      if (signal.aborted) return;
      if (loaded.id) issue.value = loaded;
      else loadFailed.value = true;
    } catch (error) {
      if (signal.aborted) return;
      if (isAxiosError(error) && error.response?.status === 404) {
        await router.replace({ name: 'not-found' });
      } else {
        loadFailed.value = true;
      }
    }
  },
  { immediate: true },
);

useIssueBreadcrumb(() => ({
  workspace: props.workspaceSlug,
  project: props.projectKey,
  issueKey: props.issueKey,
  issue: issue.value,
}));

useTitle(computed(() => {
  const identifier = issue.value?.project_detail?.identifier || project.value?.identifier;
  if (!issue.value || !identifier) return t('common.states.loading');
  return `${identifier}-${issue.value.sequence_id}: ${issue.value.name ?? ''}`;
}), { restoreOnUnmount: (originalTitle) => originalTitle });

onBeforeRouteLeave(beforeLeaveIssue);
onBeforeRouteUpdate((to, from) => {
  if (to.params.workspace !== from.params.workspace || to.params.project !== from.params.project ||
    to.params.issue !== from.params.issue) return beforeLeaveIssue();
});
</script>

<style scoped>
.issue-page {
  min-height: calc(100dvh - var(--v-layout-top, 50px));
}
</style>
