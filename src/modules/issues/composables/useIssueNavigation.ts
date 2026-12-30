import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useEventBus } from '@vueuse/core';
import { computed, inject, onScopeDispose, provide, type InjectionKey } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDisplay } from 'vuetify';
import { useUserStore } from '@/stores/user-store';
import { getStringParam } from '@/utils/object';
import { issueRoute, issueRowRoute } from '../model/issue-route';
import { ISSUE_PREVIEW_BREAKPOINT, openIssuePageInNewTab, openIssuePreview } from '../model/issue-preview';

const issueNavigationKey: InjectionKey<ReturnType<typeof createIssueNavigation>> = Symbol('issue-list-navigation');

function isIssueClick(event: MouseEvent) {
  return !event.defaultPrevented && !(event.target instanceof Element &&
    event.target.closest('button, a, input, select, textarea, [role="button"], [contenteditable="true"]'));
}

function opensInNewTab(event?: MouseEvent) {
  return event?.ctrlKey || event?.metaKey || event?.shiftKey;
}

export function provideIssueNavigation() {
  // Keep the delayed click alive when a refresh replaces the list rows or cards.
  provide(issueNavigationKey, createIssueNavigation());
}

export function useIssueNavigation() {
  return inject(issueNavigationKey, undefined) ?? createIssueNavigation();
}

function createIssueNavigation() {
  const route = useRoute();
  const router = useRouter();
  const userStore = useUserStore();
  const { width } = useDisplay();
  const preview = useEventBus(openIssuePreview);
  const newTab = useEventBus(openIssuePageInNewTab);
  const openInNew = computed(() => userStore.user?.theme?.open_in_new === true);
  let clickTimer: ReturnType<typeof setTimeout> | undefined;
  onScopeDispose(() => clearTimeout(clickTimer));

  const routeFor = (issue: DtoIssueWithCount, parent = false) =>
    issueRowRoute(issue, getStringParam(route.params.workspace), getStringParam(route.params.project), parent);

  function openIssue(issue: DtoIssueWithCount, event?: MouseEvent) {
    if (event && !isIssueClick(event)) return;
    const target = routeFor(issue);
    if (target) navigate(target, event);
  }

  function navigate(target: ReturnType<typeof issueRoute>, event?: MouseEvent) {
    if (openInNew.value || opensInNewTab(event)) {
      window.open(router.resolve(target).href, '_blank', 'noopener');
    } else void router.push(target);
  }

  function showPreview(issue: DtoIssueWithCount, event?: MouseEvent, options?: { parent?: boolean; expandCurrent?: boolean }) {
    if (event && !isIssueClick(event)) return;
    clearTimeout(clickTimer);
    const destination = routeFor(issue, options?.parent);
    if (!destination) return;
    if (width.value <= ISSUE_PREVIEW_BREAKPOINT || opensInNewTab(event)) {
      navigate(destination, event);
      return;
    }

    const sequence = options?.parent ? issue.parent_detail?.sequence_id : issue.sequence_id;
    const id = options?.parent ? issue.parent_detail?.id : issue.id;
    const { workspace, project, issue: issueKey } = destination.params;
    preview.emit({
      target: {
        workspaceSlug: workspace,
        projectId: issue.project || issue.project_detail?.id || project,
        issueId: id || String(issueKey),
      },
      route: destination,
      issueNumber: sequence == null ? undefined : `${project}-${sequence}`,
      expandCurrent: options?.expandCurrent,
    });
  }

  function onIssueClick(issue: DtoIssueWithCount, event: MouseEvent) {
    if (event.detail > 1 || !isIssueClick(event)) return;
    clearTimeout(clickTimer);
    if (width.value <= ISSUE_PREVIEW_BREAKPOINT || opensInNewTab(event) || event.detail === 0) {
      showPreview(issue, event);
    } else {
      clickTimer = setTimeout(() => showPreview(issue), 250);
    }
  }

  function onIssueDoubleClick(issue: DtoIssueWithCount, event: MouseEvent) {
    if (width.value <= ISSUE_PREVIEW_BREAKPOINT || opensInNewTab(event) || !isIssueClick(event)) return;
    clearTimeout(clickTimer);
    const target = routeFor(issue);
    if (!target) return;
    if (openInNew.value) newTab.emit(target);
    else navigate(target);
  }

  return { routeFor, openIssue, openInNew, showPreview, onIssueClick, onIssueDoubleClick };
}
