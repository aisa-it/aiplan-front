import { computed } from 'vue';
import type { DtoIssue } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useUserStore } from '@/stores/user-store';
import { checkPermissionByIssue } from '@/utils/permissions';

export function useIssuePermissions(props: {
  issue: DtoIssue;
  workspaceRole: string;
  projectRole: string;
}) {
  const userStore = useUserStore();
  function roleForIssue(issue: DtoIssue) {
    const userId = userStore.user?.id;
    if (!userId || !['member', 'admin', 'lead'].includes(props.projectRole)) return '';
    if (issue.author_detail?.id === userId) return 'author';
    return issue.assignee_details?.some(({ id }) => id === userId) ? 'assignee' : '';
  }
  const issueRole = computed(() => roleForIssue(props.issue));

  return (action: string, issue?: DtoIssue) => checkPermissionByIssue(
    props.workspaceRole, props.projectRole, issue ? roleForIssue(issue) : issueRole.value, action,
  );
}
