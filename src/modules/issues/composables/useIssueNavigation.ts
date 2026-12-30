import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useUserStore } from '@/stores/user-store';
import { getStringParam } from '@/utils/object';
import { issueRowRoute } from '../model/issue-route';

export function useIssueNavigation() {
  const route = useRoute();
  const router = useRouter();
  const userStore = useUserStore();
  const openInNew = computed(() => userStore.user?.theme?.open_in_new === true);

  const routeFor = (issue: DtoIssueWithCount, parent = false) =>
    issueRowRoute(issue, getStringParam(route.params.workspace), getStringParam(route.params.project), parent);

  function openIssue(issue: DtoIssueWithCount, event?: MouseEvent) {
    if (event?.defaultPrevented || (event?.target instanceof Element &&
      event.target.closest('button, a, input, select, textarea, [role="button"], [contenteditable="true"]'))) return;
    const target = routeFor(issue);
    if (!target) return;
    if (openInNew.value || event?.ctrlKey || event?.metaKey || event?.shiftKey) {
      window.open(router.resolve(target).href, '_blank', 'noopener');
    } else {
      void router.push(target);
    }
  }

  return { routeFor, openIssue, openInNew };
}
