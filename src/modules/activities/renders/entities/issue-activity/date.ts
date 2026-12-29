import dayjs from 'dayjs';

import { i18n } from '@/i18n';
import { formatDateTime } from '@/utils/time';

import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import {
  createIssueContextParts,
  createIssueSubjectContextParts,
  isCurrentIssue,
} from './issue-message.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';

const formatActivityValueDate = (value: string | undefined, dateOnly: boolean) => {
  const normalizedValue = value?.replace(/"/g, '') ?? '';

  const date = dayjs(normalizedValue);
  if (!date.isValid()) return dateOnly ? '' : normalizedValue;
  return dateOnly ? date.format('DD.MM.YYYY') : formatDateTime(normalizedValue);
};

export const renderIssueTargetDate: ActivityRenderer = (
  activity,
  context,
) => {
  const dateOnly = isCurrentIssue(context);
  const oldDate = formatActivityValueDate(activity.old_value, dateOnly);
  const newDate = formatActivityValueDate(activity.new_value, dateOnly);

  if (activity.old_value === '<nil>' || !activity.old_value) {
    return createActivityMessage(
      createTextPart(
        newDate || !dateOnly
          ? i18n.global.t('issueActivity.dueDateSet', { value: newDate })
          : i18n.global.t('issueActivity.feed.dueDateSet'),
      ),
      ...createIssueContextParts(activity, context, 'for'),
    );
  }

  if (!activity.new_value && oldDate) {
    return createActivityMessage(
      createTextPart(
        i18n.global.t('issueActivity.dueDateRemoved', { value: oldDate }),
      ),
      ...createIssueContextParts(activity, context, 'from'),
    );
  }

  return createActivityMessage(
    createTextPart(
      dateOnly && (!oldDate || !newDate)
        ? i18n.global.t('issueActivity.feed.dueDateChanged')
        : i18n.global.t('issueActivity.dueDateChanged', { previous: oldDate, next: newDate }),
    ),
    ...createIssueContextParts(activity, context, 'in'),
  );
};

export const renderIssueStartDate: ActivityRenderer = (activity, context) =>
  createActivityMessage(
    createTextPart(i18n.global.t('issueActivity.started')),
    ...createIssueSubjectContextParts(activity, context),
  );

export const renderIssueCompletedAt: ActivityRenderer = (
  activity,
  context,
) =>
  createActivityMessage(
    createTextPart(i18n.global.t('issueActivity.completed')),
    ...createIssueSubjectContextParts(activity, context),
  );
