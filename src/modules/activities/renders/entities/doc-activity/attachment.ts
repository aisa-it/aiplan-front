import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import { getDetailString } from '../../activity-value.helpers';
import { createCurrentDocParts, isCurrentDoc } from './doc-message.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';

export const renderDocAttachmentCreated: ActivityRenderer = (
  activity,
  context,
) => {
  const assetName =
    getDetailString(activity.new_entity_detail?.asset, 'name') ??
    activity.new_value ??
    '';

  return createActivityMessage(
    createTextPart(
      i18n.global.t(isCurrentDoc(context) ? 'docActivity.attachmentAddedInFeed' : 'docActivity.attachmentAdded', { value: assetName }),
    ),
    ...createCurrentDocParts(activity, context),
  );
};

export const renderDocAttachmentDeleted: ActivityRenderer = (
  activity,
  context,
) =>
  createActivityMessage(
    createTextPart(
      i18n.global.t(isCurrentDoc(context) ? 'docActivity.attachmentDeletedInFeed' : 'docActivity.attachmentDeleted', {
        value: getDetailString(activity.old_entity_detail?.asset, 'name') || activity.old_value || '',
      }),
    ),
    ...createCurrentDocParts(activity, context),
  );
