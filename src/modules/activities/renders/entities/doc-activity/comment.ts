import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import { createCurrentDocParts, isCurrentDoc } from './doc-message.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';
import type { MessageKey } from '@/i18n';

const renderDocComment = (messageKey: MessageKey, feedKey: MessageKey): ActivityRenderer =>
  (activity, context) =>
    createActivityMessage(
      createTextPart(i18n.global.t(isCurrentDoc(context) ? feedKey : messageKey)),
      ...createCurrentDocParts(activity, context),
    );

export const renderDocCommentCreated = renderDocComment(
  'docActivity.commentAdded',
  'docActivity.commentAddedInFeed',
);
export const renderDocCommentUpdated = renderDocComment(
  'docActivity.commentUpdated',
  'docActivity.commentUpdatedInFeed',
);
export const renderDocCommentDeleted = renderDocComment(
  'docActivity.commentDeleted',
  'docActivity.commentDeletedInFeed',
);
