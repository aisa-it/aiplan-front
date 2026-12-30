<template>
  <IssueCard ref="card" v-model="issue" :workspace-slug="workspaceSlug" :project-key="projectKey"
    :project="project" :workspace-role="userStore.workspaceRoleName" :project-role="userStore.projectRoleName"
    :load-failed="loadFailed" @retry="retryCount++" @removed="leaveRemovedIssue" />
</template>

<script setup lang="ts">
import { isAxiosError } from 'axios';
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useTitle } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router';
import type { DtoIssue } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useIssueBreadcrumb } from '@/composables/useBreadcrumbs';
import { issueService, type IssueTarget } from '@/modules/issues/api/issue-service';
import IssueCard from '@/modules/issues/components/IssueCard.vue';
import { useProjectStore } from '@/stores/project-store';
import { useUserStore } from '@/stores/user-store';

const props = defineProps<{ workspaceSlug: string; projectKey: string; issueKey: string }>();
const router = useRouter();
const { t } = useI18n();
const projectStore = useProjectStore();
const userStore = useUserStore();
const card = useTemplateRef('card');
const issue = shallowRef<DtoIssue>();
const loadFailed = ref(false);
const retryCount = ref(0);
const project = computed(() => {
  const loaded = projectStore.loadedProjectRoute;
  if (loaded?.workspaceSlug === props.workspaceSlug && loaded.projectKey === props.projectKey) {
    return projectStore.project;
  }
});

function beforeLeaveIssue() {
  return issue.value ? card.value?.beforeLeave() : true;
}

function leaveRemovedIssue(source: IssueTarget) {
  return router.replace({ name: 'project', params: { workspace: source.workspaceSlug, project: props.projectKey } });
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
