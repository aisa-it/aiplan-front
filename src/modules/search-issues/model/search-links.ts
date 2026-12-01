import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useI18n } from 'vue-i18n';
import { toast } from '@/modules/toast';

export const issueSearchLink = (issue: DtoIssueWithCount, parent = false) => {
  const workspace = issue.workspace_detail?.slug;
  const project = issue.project_detail?.identifier || issue.project_detail?.id || issue.project;
  const issueKey = parent
    ? issue.parent_detail?.sequence_id || issue.parent_detail?.id ||
      (typeof issue.parent === 'string' ? issue.parent : issue.parent?.uuid)
    : issue.sequence_id || issue.id;
  if (!workspace || !project || !issueKey) return undefined;
  return '/' + encodeURIComponent(workspace) + '/projects/' + encodeURIComponent(project) +
    '/issues/' + encodeURIComponent(issueKey);
};

export const setAqlInAddress = (query?: string) => {
  const url = new URL(window.location.href);
  if (query === undefined) url.searchParams.delete('aql');
  else url.searchParams.set('aql', query);
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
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
