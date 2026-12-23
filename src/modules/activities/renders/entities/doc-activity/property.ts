import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import { getRoleText } from '../../activity-value.helpers';
import { createCurrentDocParts, isCurrentDoc } from './doc-message.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';
import type { MessageKey } from '@/i18n';

const renderDocProperty = (
  labelKey: MessageKey,
): ActivityRenderer =>
  (activity, context) =>
    createActivityMessage(
      createTextPart(
        i18n.global.t('docActivity.changedField', {
          target: i18n.global.t(labelKey),
        }),
      ),
      ...createCurrentDocParts(activity, context),
    );

const renderDocRole = (
  roleKey: MessageKey,
): ActivityRenderer =>
  (activity, context) =>
    createActivityMessage(
      createTextPart(
        i18n.global.t('docActivity.roleChanged', {
          target: i18n.global.t(roleKey),
        }),
      ),
      ...createCurrentDocParts(activity, context),
      createTextPart(
        ` ${i18n.global.t('docActivity.fromToQuoted', {
          previous: getRoleText(activity.old_value),
          next: getRoleText(activity.new_value),
        })}`,
      ),
    );

export const renderDocDescription = renderDocProperty(
  'docActivity.fields.description',
);
export const renderDocTitle = renderDocProperty(
  'docActivity.fields.title',
);
export const renderDocReaderRole = renderDocRole(
  'docActivity.roles.read',
);
export const renderDocEditorRole = renderDocRole(
  'docActivity.roles.edit',
);

export const renderDocSort: ActivityRenderer = (activity, context) =>
  createActivityMessage(
    createTextPart(i18n.global.t(isCurrentDoc(context) ? 'docActivity.sortedChildDocsInFeed' : 'docActivity.sortedChildDocs')),
    ...createCurrentDocParts(activity, context),
  );

export const renderDocPosition: ActivityRenderer = (activity, context) => {
  const previous = activity.old_value?.trim();
  const next = activity.new_value?.trim();
  if (!previous || !next || !Number.isInteger(Number(previous)) || !Number.isInteger(Number(next))) return null;
  return createActivityMessage(
    createTextPart(i18n.global.t('docActivity.positionChanged', { previous: Number(previous) + 1, next: Number(next) + 1 })),
    ...createCurrentDocParts(activity, context),
  );
};

export const renderDocDirectory: ActivityRenderer = (activity, context) => createActivityMessage(
  createTextPart(activity.new_value === activity.workspace_detail?.name
    ? i18n.global.t('docActivity.movedToRoot')
    : i18n.global.t('docActivity.movedToDirectory', { name: activity.new_value ?? '' })),
  ...createCurrentDocParts(activity, context),
);
