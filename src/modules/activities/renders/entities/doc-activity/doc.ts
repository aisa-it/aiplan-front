import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import { getActivityVerbText } from '../../activity-value.helpers';
import { createDocLink } from '../../entity-link.helpers';
import {
  createCurrentDocParts,
  createDocLocationPart,
  isCurrentDoc,
} from './doc-message.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';

export const renderDocMoved: ActivityRenderer = (activity, context) =>
  createActivityMessage(
    createTextPart(
      `${getActivityVerbText(activity.verb)} ${i18n.global.t(
        'docActivity.docTarget',
      )}`,
    ),
    ...createCurrentDocParts(activity, context),
    createTextPart(i18n.global.t('docActivity.moveFrom')),
    createDocLocationPart(
      activity,
      activity.old_entity_detail,
      activity.old_value,
      'docActivity.rootFolderFrom',
    ),
    createTextPart(i18n.global.t('docActivity.moveTo')),
    createDocLocationPart(
      activity,
      activity.new_entity_detail,
      activity.new_value,
      'docActivity.rootFolderTo',
    ),
  );

export const renderChildDocDeleted: ActivityRenderer = (activity, context) =>
  createActivityMessage(
    createTextPart(
      `${getActivityVerbText(activity.verb)} ${i18n.global.t(
        'docActivity.childDoc',
      )} `,
    ),
    isCurrentDoc(context)
      ? createDocLink(activity, activity.old_entity_detail, activity.old_value ?? '')
      : createTextPart(activity.old_value ?? ''),
  );

export const renderChildDocRemoved: ActivityRenderer = (activity, context) =>
  createActivityMessage(
    createTextPart(
      `${getActivityVerbText(activity.verb)} ${i18n.global.t(
        'docActivity.childDoc',
      )} `,
    ),
    createDocLink(
      activity,
      activity.old_entity_detail,
      activity.old_value ?? '',
    ),
    ...createCurrentDocParts(activity, context, 'docActivity.removedFromDoc'),
  );

const createChildDocAddedRenderer = (
  action: 'added' | 'created',
): ActivityRenderer =>
  (activity, context) =>
    createActivityMessage(
      createTextPart(
        `${getActivityVerbText(action)} ${i18n.global.t(
          'docActivity.childDoc',
        )} `,
      ),
      createDocLink(
        activity,
        activity.new_entity_detail,
        activity.new_value ?? '',
      ),
      ...createCurrentDocParts(activity, context, 'docActivity.addedToDoc'),
    );

export const renderChildDocAdded = createChildDocAddedRenderer('added');
export const renderChildDocCreated = createChildDocAddedRenderer('created');
