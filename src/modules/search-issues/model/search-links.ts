import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useI18n } from 'vue-i18n';
import { toast } from '@/modules/toast';
import { issueRowRoute } from '@/modules/issues/model/issue-route';

export const issueSearchLink = (issue: DtoIssueWithCount) => {
  const route = issueRowRoute(issue);
  if (!route) return;
  const { workspace, project, issue: issueKey } = route.params;
  return `/${encodeURIComponent(workspace)}/projects/${encodeURIComponent(project)}/issues/${encodeURIComponent(issueKey)}`;
};

export const useSearchLinks = () => {
  const { t } = useI18n();
  const copy = async (value: string, filter = false) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t(filter ? 'searchIssues.filterLinkCopied' : 'searchIssues.linkCopied'));
    } catch {
      toast.error(t('searchIssues.copyFailed'));
    }
  };
  const copyAql = (query: string) => copy(
    new URL('/s/?aql=' + encodeURIComponent(query), window.location.origin).href,
  );
  return { copy, copyAql };
};
