<template>
  <v-overlay
    ref="overlay" :model-value="isOpen" :scrim="false" persistent no-click-animation
    :close-on-back="false" scroll-strategy="none" transition="issue-preview-slide"
    class="issue-preview" content-class="issue-preview__content"
    :content-props="{ 'data-autosave-container': '' }"
    :style="{ '--issue-preview-top': mainRect.top + 'px', '--issue-preview-width': drawerWidth + 'px' }"
    @click:outside="onClickOutside" @after-leave="finishClosing"
  >
    <aside v-if="active" class="issue-preview__drawer" :inert="!isOpen" :aria-label="t('issues.preview.title')">
      <div
        class="issue-preview__resize" role="separator" aria-orientation="vertical" tabindex="0"
        :aria-label="t('issues.preview.resize')" :aria-controls="drawerId"
        :aria-valuemin="minWidth" :aria-valuemax="maxWidth" :aria-valuenow="drawerWidth"
        @pointerdown="startResize" @pointermove="resize" @lostpointercapture="drag = undefined"
        @keydown.left.prevent="setDrawerWidth(drawerWidth + 24)"
        @keydown.right.prevent="setDrawerWidth(drawerWidth - 24)"
      />
      <header class="flex min-h-[50px] shrink-0 items-center justify-between gap-2 px-4 py-2">
        <h2 class="truncate text-lg/6 font-bold">{{ issueNumber }}</h2>
        <div class="flex shrink-0 gap-2">
          <v-btn icon variant="outlined" color="primary" size="32"
            :aria-label="t('issues.preview.expand')" @click="expand($event)">
            <span class="material-symbols-rounded text-lg!" aria-hidden="true">open_in_full</span>
            <v-tooltip activator="parent" location="bottom" :text="t('issues.preview.expand')" />
          </v-btn>
          <v-btn icon variant="outlined" color="primary" size="32"
            :aria-label="t('common.actions.close')" @click="close()">
            <span class="material-symbols-rounded text-lg!" aria-hidden="true">close</span>
            <v-tooltip activator="parent" location="bottom" :text="t('common.actions.close')" />
          </v-btn>
        </div>
      </header>
      <IssueCard
        :id="drawerId" ref="card" v-model="issue" preview
        :workspace-slug="active.target.workspaceSlug" :project-key="active.route.params.project"
        :project="project" :workspace-role="userStore.workspaceRoleName" :project-role="projectRole"
        :load-failed="loadFailed" @retry="reloadCount++" @changed="changes.emit($event)" @removed="removePreview"
      />
    </aside>
  </v-overlay>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onScopeDispose, ref, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { useEventBus, useEventListener, useLocalStorage } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDisplay, useLayout } from 'vuetify';
import type { DtoIssue } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useIssueBreadcrumb } from '@/composables/useBreadcrumbs';
import { NOT_FOUND_ERROR_CODES } from '@/constants/notFoundErrorCodes';
import { ProjectService, type ProjectDetails } from '@/services/project.service';
import { useProjectStore } from '@/stores/project-store';
import { useUserStore } from '@/stores/user-store';
import { checkPermissionByProject, defineRole } from '@/utils/permissions';
import { issueService, type IssueTarget } from '../api/issue-service';
import {
  ISSUE_PREVIEW_BREAKPOINT, issuePreviewChanged, openIssuePageInNewTab, openIssuePreview, type IssuePreviewRequest,
} from '../model/issue-preview';
import { issueRoute } from '../model/issue-route';

const IssueCard = defineAsyncComponent(() => import('./IssueCard.vue'));
const { t } = useI18n();
const router = useRouter();
const { width } = useDisplay();
const { mainRect } = useLayout();
const userStore = useUserStore();
const projectStore = useProjectStore();
const isOpen = ref(false);
const active = shallowRef<IssuePreviewRequest>();
const issue = shallowRef<DtoIssue>();
const project = shallowRef<ProjectDetails>();
const projectRole = ref('');
const loadFailed = ref(false);
const reloadCount = ref(0);
const card = useTemplateRef('card');
const overlay = useTemplateRef('overlay');
const drawerId = useId();
const storedWidth = useLocalStorage('drawerWidth', 0, {
  serializer: {
    read(raw) {
      const value = Number(raw.replace(/^__q_numb\|/, ''));
      return Number.isFinite(value) && value > 0 ? value : 0;
    },
    write: String,
  },
});
const maxWidth = computed(() => Math.max(0, width.value - mainRect.value.left));
const minWidth = computed(() => Math.min(maxWidth.value, Math.max(900, Math.round(width.value / 2))));
const clampWidth = (value: number) => Math.min(maxWidth.value, Math.max(minWidth.value, value));
const drawerWidth = computed(() => clampWidth(storedWidth.value || minWidth.value));
const smallScreen = computed(() => width.value <= ISSUE_PREVIEW_BREAKPOINT);
const changes = useEventBus(issuePreviewChanged);
let pendingLeave: Promise<boolean> | undefined;
let nextPreview: IssuePreviewRequest | undefined;
let selection = 0;
let drag: { pointerId: number; x: number; width: number } | undefined;

const issueNumber = computed(() => {
  const identifier = project.value?.identifier || issue.value?.project_detail?.identifier;
  if (identifier && issue.value?.sequence_id != null) return identifier + '-' + issue.value.sequence_id;
  return active.value?.issueNumber || t('issues.preview.title');
});

useIssueBreadcrumb(() => {
  const request = active.value;
  if (!request) return;
  return {
    workspace: request.target.workspaceSlug,
    project: request.route.params.project,
    issueKey: String(request.route.params.issue),
    issue: issue.value,
    projectIdentifier: project.value?.identifier,
    issueNumber: request.issueNumber,
    close: () => { void close(); },
  };
}, 'preview');

async function loadProjectContext(target: IssueTarget, signal: AbortSignal) {
  const { workspaceSlug, projectId } = target;
  const cached = projectStore.project;
  if (projectStore.loadedProjectRoute?.workspaceSlug === workspaceSlug &&
    (cached?.id === projectId || cached?.identifier === projectId) && projectStore.meInProject) {
    return [cached, projectStore.meInProject] as const;
  }
  return Promise.all([
    ProjectService.getProject(workspaceSlug, projectId, signal, NOT_FOUND_ERROR_CODES),
    ProjectService.getMeInProject(workspaceSlug, projectId, signal, NOT_FOUND_ERROR_CODES),
  ]);
}

watch([active, reloadCount], async ([request], _, onCleanup) => {
  issue.value = undefined;
  project.value = undefined;
  projectRole.value = '';
  loadFailed.value = false;
  if (!request) return;
  const controller = new AbortController();
  const { signal } = controller;
  onCleanup(() => controller.abort());
  try {
    const [loaded, [details, membership]] = await Promise.all([
      issueService.get(request.target, signal, NOT_FOUND_ERROR_CODES),
      loadProjectContext(request.target, signal),
    ]);
    if (signal.aborted) return;
    const role = membership.is_project_lead ? 'lead' : defineRole(membership.role ?? 0);
    if (!loaded.id || !details || !checkPermissionByProject(role, 'show-project')) {
      loadFailed.value = true;
      return;
    }
    project.value = details;
    projectRole.value = role;
    issue.value = loaded;
  } catch {
    if (!signal.aborted) loadFailed.value = true;
    controller.abort();
  }
}, { flush: 'sync' });

function beforeLeave() {
  if (!issue.value || !card.value) return Promise.resolve(true);
  pendingLeave ??= card.value.beforeLeave().finally(() => { pendingLeave = undefined; });
  return pendingLeave;
}

function openPreview(request: IssuePreviewRequest) {
  active.value = request;
  isOpen.value = true;
}

function finishClosing() {
  if (isOpen.value) return;
  const request = nextPreview;
  nextPreview = undefined;
  if (request && !smallScreen.value) openPreview(request);
  else active.value = undefined;
}

function hidePreview(next?: IssuePreviewRequest) {
  nextPreview = next;
  if (!isOpen.value) return;
  isOpen.value = false;
  const content = overlay.value?.contentEl;
  // An opening cancelled before the overlay renders has no leave transition.
  if (!content || content.style.display === 'none') finishClosing();
}

function clearPreview() {
  selection++;
  hidePreview();
}

async function close() {
  const version = ++selection;
  if (!isOpen.value || (await beforeLeave() && selection === version)) hidePreview();
}

async function show(request: IssuePreviewRequest) {
  const version = ++selection;
  const current = active.value;
  if (!current) {
    openPreview(request);
    return;
  }
  if (!isOpen.value) {
    nextPreview = request;
    return;
  }
  if (current.target.workspaceSlug === request.target.workspaceSlug &&
    current.target.projectId === request.target.projectId && current.target.issueId === request.target.issueId) {
    if (request.expandCurrent) await expand();
    return;
  }
  if (await beforeLeave() && selection === version) hidePreview(request);
}

async function openInNewTab(target: ReturnType<typeof issueRoute>) {
  const href = router.resolve(target).href;
  if (!isOpen.value) {
    window.open(href, '_blank', 'noopener');
    clearPreview();
    return;
  }

  const tab = window.open('about:blank', '_blank');
  if (!tab) return;
  tab.opener = null;
  const version = ++selection;
  const canLeave = await beforeLeave().catch(() => false);
  if (!canLeave || selection !== version) {
    tab.close();
    return;
  }
  tab.location.replace(href);
  clearPreview();
}

async function expand(event?: MouseEvent) {
  const request = active.value;
  if (!request || !isOpen.value) return;
  const target = issue.value?.id
    ? issueRoute(request.target.workspaceSlug, project.value?.identifier || request.route.params.project,
      issue.value.sequence_id ?? issue.value.id)
    : request.route;

  if (userStore.user?.theme?.open_in_new || event?.ctrlKey || event?.metaKey || event?.shiftKey) {
    return openInNewTab(target);
  }

  await router.push(target);
}

function removePreview(target: IssueTarget) {
  clearPreview();
  changes.emit(target);
}

function onClickOutside(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest(
    '[data-issue-preview-trigger], .v-app-bar, .v-overlay__content',
  )) return;
  void close();
}

function setDrawerWidth(value: number) {
  storedWidth.value = clampWidth(Math.round(value));
}

function startResize(event: PointerEvent) {
  if (event.button !== 0) return;
  event.preventDefault();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  drag = { pointerId: event.pointerId, x: event.clientX, width: drawerWidth.value };
}

function resize(event: PointerEvent) {
  if (drag?.pointerId === event.pointerId) setDrawerWidth(drag.width + drag.x - event.clientX);
}

useEventBus(openIssuePreview).on((request) => { void show(request); });
useEventBus(openIssuePageInNewTab).on((target) => { void openInNewTab(target); });
watch(smallScreen, (small) => { if (small) void close(); });
useEventListener('keydown', (event) => {
  if (event.key === 'Escape' && overlay.value?.globalTop && !event.defaultPrevented) {
    event.preventDefault();
    void close();
  }
});
const stopBeforeNavigation = router.beforeEach((to, from) => {
  if (isOpen.value && to.fullPath !== from.fullPath) return beforeLeave();
});
const stopAfterNavigation = router.afterEach((to, from, failure) => {
  if (!failure && to.fullPath !== from.fullPath) clearPreview();
});
onScopeDispose(() => {
  selection++;
  stopBeforeNavigation();
  stopAfterNavigation();
});
</script>

<style scoped>
.issue-preview {
  inset-block-start: var(--issue-preview-top);
  justify-content: flex-end;
  overflow: clip;
}

.issue-preview :deep(.issue-preview__content) {
  inset-block-start: 0;
  inset-inline-end: 0;
  width: var(--issue-preview-width);
  height: 100%;
}

.issue-preview :deep(.issue-preview-slide-enter-active),
.issue-preview :deep(.issue-preview-slide-leave-active) {
  transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.issue-preview :deep(.issue-preview-slide-enter-from),
.issue-preview :deep(.issue-preview-slide-leave-to) {
  transform: translateX(100%);
}

.issue-preview :deep(.issue-preview-slide-leave-active) {
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .issue-preview :deep(.issue-preview-slide-enter-active),
  .issue-preview :deep(.issue-preview-slide-leave-active) {
    transition: none;
  }
}

.issue-preview__drawer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgb(var(--v-theme-background));
  border-inline-start: 1px solid rgb(var(--v-theme-border));
  box-shadow: -2px 0 12px rgb(0 0 0 / 16%);
}

.issue-preview__resize {
  position: absolute;
  inset-block: 0;
  inset-inline-start: -3px;
  z-index: 1;
  width: 6px;
  cursor: col-resize;
  user-select: none;
  touch-action: none;
}
</style>
