import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createExternalLinkPart,
  createTextPart,
} from '../../activity-message.helpers';
import {
  getActivityVerbText,
  getDetailString,
} from '../../activity-value.helpers';
import {
  createIssueContextParts,
  createOptionalIssueLinkParts,
  getChangedDetail,
  getChangedValue,
  isCurrentIssue,
} from './issue-message.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';

const renderIssueSprint = (isAdded: boolean): ActivityRenderer => {
  return (activity, context) => {
    const detail = getChangedDetail(activity);
    const id = getDetailString(detail, 'id');
    const name = getDetailString(detail, 'name') || getChangedValue(activity);
    if (isCurrentIssue(context)) {
      return createActivityMessage(createTextPart(i18n.global.t(
        isAdded ? 'issueActivity.feed.sprintAdded' : 'issueActivity.feed.sprintRemoved', { value: name },
      )));
    }
    const workspaceSlug = activity.workspace_detail?.slug;
    const href =
      getDetailString(detail, 'url') ??
      (workspaceSlug && id ? `/${workspaceSlug}/sprints/${id}` : undefined);
    const issueParts = createOptionalIssueLinkParts(activity, context);

    return createActivityMessage(
      createTextPart(
        `${getActivityVerbText(activity.verb)} ${i18n.global.t(
          'issueActivity.issueTarget',
        )}`,
      ),
      ...(issueParts.length ? [createTextPart(' '), ...issueParts] : []),
      createTextPart(
        ` ${i18n.global.t(
          isAdded ? 'issueActivity.sprintTo' : 'issueActivity.sprintFrom',
        )} `,
      ),
      createExternalLinkPart(href, `"${name}"`),
    );
  };
};

export const renderIssueSprintAdded = renderIssueSprint(true);

export const renderIssueSprintRemoved = renderIssueSprint(false);

export const renderIssueSprintUpdated: ActivityRenderer = (activity, context) =>
  createActivityMessage(
    createTextPart(i18n.global.t('issueActivity.feed.sprintChanged', {
      previous: getDetailString(activity.old_entity_detail, 'name') || activity.old_value || '',
      next: getDetailString(activity.new_entity_detail, 'name') || activity.new_value || '',
    })),
    ...createIssueContextParts(activity, context, 'in'),
  );
