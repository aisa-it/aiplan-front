import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import { getActivityVerbText, getDetailString } from '../../activity-value.helpers';
import {
  createIssueLink,
  createIssueSubjectContextParts,
  createIssueWorkspaceContextParts,
  getIssueFieldActionText,
  isCurrentIssue,
} from './issue-message.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';
import type { ActivityRenderContext } from '../../../model/activity.types';
import type { DtoActivityEventFull } from '@aisa-it/aiplan-api-ts/src/data-contracts';

const resolveProjectName = (
  detail: unknown,
  identifier: DtoActivityEventFull['old_identifier'] | string,
  context: ActivityRenderContext,
) => {
  const name = getDetailString(detail, 'name');
  if (name || context.scope !== 'entity' || context.entity.type !== 'issue') return name;
  const id = typeof identifier === 'string' ? identifier : identifier?.uuid;
  return id ? context.entity.getProjectName?.(id) : undefined;
};

export const renderIssueField: ActivityRenderer = (activity, context) =>
  createActivityMessage(
    createTextPart(
      `${getIssueFieldActionText(activity.verb)} ${i18n.global.t(
        'issueActivity.issueTarget',
      )} ${
        activity.old_value
          ? `${activity.project_detail?.identifier ?? ''}-${activity.old_value}`
          : ''
      }`,
    ),
    ...createIssueWorkspaceContextParts(activity, context),
  );

export const renderIssueCreated: ActivityRenderer = (activity, context) =>
  createActivityMessage(
    createTextPart(
      `${getActivityVerbText(activity.verb)} ${i18n.global.t(
        'issueActivity.issueTarget',
      )}`,
    ),
    ...createIssueSubjectContextParts(activity, context),
  );

export const renderIssueMoved: ActivityRenderer = (activity, context) => {
  const project = activity.project_detail;
  const oldProjectName =
    resolveProjectName(activity.old_entity_detail, activity.old_identifier, context) ||
    i18n.global.t('issueActivity.hiddenProjectFrom');
  const newProjectName =
    project?.name || i18n.global.t('issueActivity.hiddenProjectTo');
  if (isCurrentIssue(context)) {
    return createActivityMessage(createTextPart(i18n.global.t('issueActivity.feed.projectMoved', {
      previous: oldProjectName,
      next: newProjectName,
    })));
  }
  const isCurrentTargetProject =
    context.scope === 'entity' &&
    context.entity.type === 'project' &&
    context.entity.identifier === project?.identifier;

  return createActivityMessage(
    createTextPart(
      `${getActivityVerbText(activity.verb)} ${i18n.global.t(
        'issueActivity.issueTarget',
      )} `,
    ),
    createIssueLink(activity),
    createTextPart(
      `${i18n.global.t('issueActivity.movedFrom', {
        previous: oldProjectName,
      })}${
        isCurrentTargetProject
          ? ''
          : i18n.global.t('issueActivity.movedTo', {
              next: newProjectName,
            })
      }`,
    ),
    ...createIssueWorkspaceContextParts(activity, context),
  );
};

export const renderIssueTransfer: ActivityRenderer = (activity, context) => {
  const previous = resolveProjectName(activity.old_entity_detail, activity.old_identifier, context);
  const next = resolveProjectName(activity.new_entity_detail, activity.new_identifier, context) || activity.project_detail?.name;
  const from = previous
    ? i18n.global.t('issueActivity.feed.fromProject', { value: previous })
    : i18n.global.t('issueActivity.feed.fromHiddenProject');
  const to = next
    ? i18n.global.t('issueActivity.feed.toProject', { value: next })
    : i18n.global.t('issueActivity.feed.toHiddenProject');
  const message = activity.verb === 'copied'
    ? i18n.global.t('issueActivity.feed.copied', { from })
    : i18n.global.t('issueActivity.feed.transferred', { from, to: activity.verb === 'move' ? '' : ` ${to}` });
  return createActivityMessage(createTextPart(message));
};
