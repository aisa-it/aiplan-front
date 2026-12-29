import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import {
  getActivityUserName,
  getActivityVerbText,
} from '../../activity-value.helpers';
import { createIssueContextParts } from './issue-message.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';
import type { MessageKey } from '@/i18n';

const renderIssueMember = (
  targetKey: MessageKey,
  verb: 'added' | 'removed' | 'updated',
): ActivityRenderer => {
  return (activity, context) => {
    const target = i18n.global.t(targetKey);
    const previous = getActivityUserName(activity.old_entity_detail, activity.old_value);
    const next = getActivityUserName(activity.new_entity_detail, activity.new_value);
    if (verb === 'updated' && Boolean(previous) === Boolean(next)) {
      const message = previous
        ? i18n.global.t('issueActivity.memberChanged', { target, previous, next })
        : i18n.global.t('issueActivity.changedField', { target });
      return createActivityMessage(
        createTextPart(message),
        ...createIssueContextParts(activity, context, 'in'),
      );
    }

    const added = verb === 'added' || (verb === 'updated' && !!next);
    const action = getActivityVerbText(added ? 'added' : 'removed');
    const name = added ? next : previous;

    return createActivityMessage(
      createTextPart(`${action} ${target}${name ? ` ${name}` : ''}`),
      ...createIssueContextParts(
        activity,
        context,
        added ? 'into' : 'from',
      ),
    );
  };
};

export const renderIssueAssigneeAdded = renderIssueMember(
  'issueActivity.members.assignee',
  'added',
);

export const renderIssueAssigneeRemoved = renderIssueMember(
  'issueActivity.members.assignee',
  'removed',
);

export const renderIssueWatcherAdded = renderIssueMember(
  'issueActivity.members.watcher',
  'added',
);

export const renderIssueWatcherRemoved = renderIssueMember(
  'issueActivity.members.watcher',
  'removed',
);

export const renderIssueAssigneeChanged = renderIssueMember('issueActivity.members.assignee', 'updated');

export const renderIssueWatcherChanged = renderIssueMember('issueActivity.members.watcher', 'updated');
