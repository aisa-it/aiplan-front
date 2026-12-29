import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import {
  createIssueContextParts,
  createIssueLink,
  createIssueWorkspaceContextParts,
  getChangedValue,
  isCurrentIssue,
} from './issue-message.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';
import type { MessageKey } from '@/i18n';

const renderIssueRelation = (
  feedKeys: readonly [added: MessageKey, removed: MessageKey],
  addedTarget: MessageKey,
  removedTarget: MessageKey = addedTarget,
): ActivityRenderer => {
  return (activity, context) => {
    const isAdded = Boolean(activity.new_value);
    if (isCurrentIssue(context)) {
      return createActivityMessage(createTextPart(i18n.global.t(feedKeys[isAdded ? 0 : 1], {
        value: getChangedValue(activity),
      })));
    }
    const actionKey = isAdded
      ? 'issueActivity.fieldActions.added'
      : 'issueActivity.fieldActions.removed';

    return createActivityMessage(
      createTextPart(
        `${i18n.global.t(actionKey)} ${i18n.global.t(
          isAdded ? addedTarget : removedTarget,
        )} ${getChangedValue(activity)}`,
      ),
      ...createIssueContextParts(activity, context, 'for'),
    );
  };
};

const renderIssueParentAddedOrRemoved = renderIssueRelation(
  ['issueActivity.feed.parentAdded', 'issueActivity.feed.parentRemoved'],
  'issueActivity.relationTargets.parentAdded',
  'issueActivity.relationTargets.parentRemoved',
);

export const renderIssueParent: ActivityRenderer = (activity, context) => {
  const { old_value: previous, new_value: next } = activity;
  if (activity.verb === 'updated' && previous && next) {
    return createActivityMessage(
      createTextPart(i18n.global.t('issueActivity.parentChanged', { previous, next })),
      ...createIssueContextParts(activity, context, 'for'),
    );
  }
  return renderIssueParentAddedOrRemoved(activity, context);
};

export const renderIssueSubIssue = renderIssueRelation(
  ['issueActivity.feed.subIssueAdded', 'issueActivity.feed.subIssueRemoved'],
  'issueActivity.relationTargets.subIssue',
);

export const renderIssueLinked = renderIssueRelation(
  ['issueActivity.feed.linkedIssueAdded', 'issueActivity.feed.linkedIssueRemoved'],
  'issueActivity.relationTargets.linked',
);

export const renderIssueBlocking: ActivityRenderer = (activity, context) => {
  const isAdded = Boolean(activity.new_value);
  if (isCurrentIssue(context)) {
    return createActivityMessage(createTextPart(i18n.global.t(
      isAdded ? 'issueActivity.feed.blockingAdded' : 'issueActivity.feed.blockingRemoved',
      { value: getChangedValue(activity) },
    )));
  }

  return createActivityMessage(
    createTextPart(
      i18n.global.t(
        isAdded
          ? 'issueActivity.blockingSet'
          : 'issueActivity.blockingUnset',
      ),
    ),
    createIssueLink(activity),
    createTextPart(
      i18n.global.t('issueActivity.blocksSuffix', {
        value: getChangedValue(activity),
      }),
    ),
    ...createIssueWorkspaceContextParts(activity, context),
  );
};

export const renderIssueBlocks: ActivityRenderer = (activity, context) => {
  const isAdded = Boolean(activity.new_value);
  const messageKey = isCurrentIssue(context)
    ? (isAdded ? 'issueActivity.feed.blockerAdded' : 'issueActivity.feed.blockerRemoved')
    : (isAdded ? 'issueActivity.blockerSet' : 'issueActivity.blockerRemoved');

  return createActivityMessage(
    createTextPart(
      i18n.global.t(messageKey, { value: getChangedValue(activity) }),
    ),
    ...createIssueContextParts(activity, context, 'for'),
  );
};
